import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import OpenAI from "openai";
import mammoth from "mammoth";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // OpenAI client initialization using Replit AI Integrations
  const openai = new OpenAI({
    apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "dummy",
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  });

  // Get all messages
  app.get(api.messages.list.path, async (req, res) => {
    const messages = await storage.getMessages();
    res.json(messages);
  });

  // Create message and get AI response
  app.post(api.messages.create.path, async (req, res) => {
    try {
      const input = api.messages.create.input.parse(req.body);

      // 1. Save User Message
      await storage.createMessage({ role: 'user', content: input.content, fileIds: input.fileIds || "" });

      // 2. Build messages for AI, including file content
      const history = await storage.getMessages();
      const messagesForAi: OpenAI.Chat.ChatCompletionMessageParam[] = [];

      for (const m of history) {
        let messageContent: OpenAI.Chat.ChatCompletionContentPart[] | string = m.content;

        // If message has files, include them in the content
        if (m.fileIds && m.fileIds.trim()) {
          const fileIds = m.fileIds.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
          
          console.log(`Processing message with fileIds: ${fileIds.join(',')}`);
          
          if (fileIds.length > 0) {
            const attachedFiles = await storage.getFilesByIds(fileIds);
            console.log(`Retrieved ${attachedFiles.length} files from database`);
            
            const contentParts: OpenAI.Chat.ChatCompletionContentPart[] = [
              { type: 'text', text: m.content }
            ];

            // Add file contents to the message
            for (const file of attachedFiles) {
              console.log(`Processing file: ${file.filename} (${file.mimeType})`);
              
              if (file.mimeType.startsWith('image/')) {
                // For images, include as base64 data URL
                contentParts.push({
                  type: 'image_url',
                  image_url: {
                    url: `data:${file.mimeType};base64,${file.data}`
                  }
                });
                console.log(`Added image to message: ${file.filename}`);
              } else if (file.mimeType.startsWith('text/') || file.mimeType === 'text/plain') {
                // For text files, decode and include as text
                try {
                  const fileText = Buffer.from(file.data, 'base64').toString('utf-8');
                  contentParts.push({
                    type: 'text',
                    text: `\n\n[File: ${file.filename}]\n${fileText}`
                  });
                  console.log(`Added text file to message: ${file.filename}`);
                } catch (err) {
                  console.error(`Failed to decode text file ${file.filename}:`, err);
                }
              } else if (file.mimeType === 'application/json' || file.mimeType === 'application/pdf' || file.mimeType.includes('document') || file.mimeType.includes('word')) {
                // For JSON, PDF, Word docs, and other text-based formats, try to decode
                try {
                  const fileText = Buffer.from(file.data, 'base64').toString('utf-8');
                  contentParts.push({
                    type: 'text',
                    text: `\n\n[File: ${file.filename}]\nContent extracted from file:\n${fileText.substring(0, 5000)}`
                  });
                  console.log(`Added document file to message: ${file.filename}`);
                } catch (err) {
                  console.error(`Failed to decode file ${file.filename}:`, err);
                  contentParts.push({
                    type: 'text',
                    text: `\n\n[File: ${file.filename}] - File type not directly readable, but AI can reference it`
                  });
                }
              } else {
                // Other file types - just mention them
                contentParts.push({
                  type: 'text',
                  text: `\n\n[File attached: ${file.filename} (${file.mimeType})]`
                });
              }
            }

            messageContent = contentParts;
          }
        }

        messagesForAi.push({
          role: m.role as 'user' | 'assistant' | 'system',
          content: messageContent
        });
      }

      // 3. Call OpenAI with history and file content
      console.log(`Sending ${messagesForAi.length} messages to OpenAI`);
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
            { role: "system", content: "You are a helpful AI assistant that can analyze files and images. Provide clear, detailed analysis of any files shared with you." },
            ...messagesForAi
        ],
      });

      const aiContent = completion.choices[0].message.content || "I apologize, but I couldn't generate a response.";

      // 4. Save Assistant Message
      const aiMessage = await storage.createMessage({ role: 'assistant', content: aiContent, fileIds: "" });

      res.status(201).json(aiMessage);
    } catch (err) {
      console.error('AI Error:', err);
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      res.status(500).json({ message: "Internal Server Error" });
    }
  });

  // Upload file
  app.post(api.files.upload.path, async (req, res) => {
    try {
      let { filename, mimeType, data } = req.body;

      if (!filename || !mimeType || !data) {
        return res.status(400).json({ message: "Missing required fields: filename, mimeType, data" });
      }

      // Extract from data URL if needed
      let base64Data = data;
      if (data.includes(',')) {
        base64Data = data.split(',')[1];
      }

      // For Word documents, extract text content
      if (filename.endsWith('.docx') || mimeType.includes('wordprocessingml') || mimeType.includes('word')) {
        try {
          console.log(`Extracting text from Word document: ${filename}`);
          const buffer = Buffer.from(base64Data, 'base64');
          const result = await mammoth.extractRawText({ buffer });
          const extractedText = result.value;
          
          // Store the extracted text as a text file reference
          base64Data = Buffer.from(extractedText).toString('base64');
          mimeType = 'text/plain';
          console.log(`Successfully extracted ${extractedText.length} characters from ${filename}`);
        } catch (err) {
          console.error(`Failed to extract text from ${filename}:`, err);
          // Fall through to store as-is if extraction fails
        }
      }

      // Data should be base64 encoded
      const sizeInBytes = Buffer.byteLength(base64Data, 'base64');
      
      const file = await storage.uploadFile({
        filename,
        mimeType,
        size: sizeInBytes,
        data: base64Data,
      });

      console.log(`File uploaded: ${filename} (ID: ${file.id}, Size: ${sizeInBytes} bytes)`);
      res.status(201).json(file);
    } catch (err) {
      console.error('File upload error:', err);
      res.status(500).json({ message: "Failed to upload file" });
    }
  });

  // Get file by ID
  app.get(api.files.get.path, async (req, res) => {
    try {
      const file = await storage.getFile(Number(req.params.id));
      if (!file) {
        return res.status(404).json({ message: "File not found" });
      }
      res.json(file);
    } catch (err) {
      console.error('File retrieval error:', err);
      res.status(500).json({ message: "Failed to retrieve file" });
    }
  });

  // Seed welcome message if empty
  const existing = await storage.getMessages();
  if (existing.length === 0) {
    await storage.createMessage({ role: 'assistant', content: "Hello! I'm your AI assistant. I can help you analyze files, images, and documents. Feel free to upload any files you'd like me to look at!", fileIds: "" });
  }

  return httpServer;
}
