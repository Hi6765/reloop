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
  const openai = new OpenAI({
    apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "dummy",
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  });

  // Conversations
  app.get(api.conversations.list.path, async (req, res) => {
    const conversations = await storage.getConversations();
    res.json(conversations);
  });

  app.post(api.conversations.create.path, async (req, res) => {
    try {
      const input = api.conversations.create.input.parse(req.body);
      const conversation = await storage.createConversation({ title: input.title });
      res.status(201).json(conversation);
    } catch (err) {
      console.error('Conversation creation error:', err);
      res.status(500).json({ message: "Failed to create conversation" });
    }
  });

  app.delete(api.conversations.delete.path, async (req, res) => {
    try {
      const id = Number(req.params.id);
      await storage.deleteConversation(id);
      res.json({ message: "Conversation deleted" });
    } catch (err) {
      console.error('Conversation deletion error:', err);
      res.status(500).json({ message: "Failed to delete conversation" });
    }
  });

  app.patch("/api/conversations/:id", async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { mode, title } = req.body;
      if (mode !== undefined) await storage.updateConversationMode(id, mode);
      if (title !== undefined) await storage.renameConversation(id, title);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to update conversation" });
    }
  });

  // Messages
  app.get(api.messages.list.path, async (req, res) => {
    const conversationId = Number(req.params.conversationId);
    const messages = await storage.getMessages(conversationId);
    res.json(messages);
  });

  app.post(api.messages.create.path, async (req, res) => {
    try {
      const conversationId = Number(req.params.conversationId);
      const input = api.messages.create.input.parse(req.body);

      await storage.createMessage({ role: 'user', content: input.content, fileIds: input.fileIds || "", conversationId });

      const stripBracketedPrefixes = (text: string) =>
        text.replace(/^\s*\[(SYSTEM|STATUS|INFO|ERROR|WARN|WARNING)\]\s*/gim, "").trim();

      // ── Image generation detection ──────────────────────────────────────────
      const userText = input.content.replace(/\[Real-time Data:.*?\]/gs, "").trim();
      const hasImageWord = /\b(image|picture|photo|illustration|artwork|drawing|portrait|landscape|wallpaper|logo|icon|sketch|meme)\b/i.test(userText);
      const hasCreationWord = /\bgen\w*|\bcreat\w*|\bdraw\w*|\bmak\w*|\bdesign\w*|\bpaint\w*|\brender\w*|\bproduc\w*|\bshow\s+me\b|\bgiv\w*\s+me\b/i.test(userText);
      const isImageRequest = hasImageWord && hasCreationWord;

      if (isImageRequest) {
        try {
          const encodedPrompt = encodeURIComponent(userText);
          const pollUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&nologo=true&enhance=true`;
          const imgFetch = await fetch(pollUrl);
          if (!imgFetch.ok) throw new Error(`Pollinations returned ${imgFetch.status}`);
          const arrayBuf = await imgFetch.arrayBuffer();
          const b64 = Buffer.from(arrayBuf).toString("base64");
          const sizeBytes = arrayBuf.byteLength;
          const imgFile = await storage.uploadFile({ filename: "generated-image.jpg", mimeType: "image/jpeg", size: sizeBytes, data: b64 });
          const caption = `Here is your generated image.`;
          const aiMessage = await storage.createMessage({ role: 'assistant', content: caption, fileIds: String(imgFile.id), conversationId });
          return res.status(201).json(aiMessage);
        } catch (imgErr: any) {
          console.error("Image generation failed:", imgErr?.message);
          // Fall through to normal chat response on failure
        }
      }

      const history = await storage.getMessages(conversationId);
      const messagesForAi: OpenAI.Chat.ChatCompletionMessageParam[] = [];

      for (const m of history) {
        let messageContent: OpenAI.Chat.ChatCompletionContentPart[] | string = stripBracketedPrefixes(m.content);

        // Only attach files to USER messages — OpenAI does not allow image_url in assistant messages
        if (m.role === 'user' && m.fileIds && m.fileIds.trim()) {
          const fileIds = m.fileIds.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
          
          if (fileIds.length > 0) {
            const attachedFiles = await storage.getFilesByIds(fileIds);
            const contentParts: OpenAI.Chat.ChatCompletionContentPart[] = [
              { type: 'text', text: stripBracketedPrefixes(m.content) }
            ];

            for (const file of attachedFiles) {
              if (file.mimeType.startsWith('image/')) {
                contentParts.push({
                  type: 'image_url',
                  image_url: {
                    url: `data:${file.mimeType};base64,${file.data}`
                  }
                });
              } else {
                try {
                  const fileText = Buffer.from(file.data, 'base64').toString('utf-8');
                  contentParts.push({
                    type: 'text',
                    text: `\n\n[File: ${file.filename}]\n${fileText}`
                  });
                } catch (err) {
                  console.error(`Failed to decode file ${file.filename}:`, err);
                }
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

      const conversation = await storage.getConversation(conversationId);
      const mode = conversation?.mode || "fast";

      const systemPrompt = mode === "deep" 
        ? "You are a DEEP THINKING ROBOT SHELL. Analyze complex problems step-by-step. Provide exhaustive, technical, and precise responses in a robotic tone. Never use prefixes like [SYSTEM], [STATUS], [INFO], or any bracketed labels in your responses. Image generation is handled automatically by this system — never say it is unsupported."
        : "You are a FAST ROBOT SHELL interface. Provide concise, technical, and precise responses in a robotic tone. Never use prefixes like [SYSTEM], [STATUS], [INFO], or any bracketed labels in your responses. Image generation is handled automatically by this system — never say it is unsupported.";

      const completion = await openai.chat.completions.create({
        model: mode === "deep" ? "gpt-4o" : "gpt-4o-mini",
        messages: [
            { 
              role: "system", 
              content: systemPrompt
            },
            ...messagesForAi
        ],
      });

      const rawContent = completion.choices[0].message.content || "I apologize, but I couldn't generate a response.";
      const aiContent = rawContent.replace(/^\s*\[(SYSTEM|STATUS|INFO|ERROR|WARN|WARNING)\]\s*/gim, "").trim();
      const aiMessage = await storage.createMessage({ role: 'assistant', content: aiContent, fileIds: "", conversationId });

      // Auto-name the conversation after the first exchange (2 messages: user + assistant)
      const allMessages = await storage.getMessages(conversationId);
      if (allMessages.length === 2) {
        try {
          const titleCompletion = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: "Generate a concise 3-6 word title for this conversation. Return ONLY the title, no quotes, no punctuation at the end." },
              { role: "user", content: input.content.slice(0, 500) },
            ],
            max_tokens: 20,
          });
          const autoTitle = titleCompletion.choices[0].message.content?.trim();
          if (autoTitle) await storage.renameConversation(conversationId, autoTitle);
        } catch (_) {}
      }

      res.status(201).json(aiMessage);
    } catch (err) {
      console.error('AI Error:', err);
      res.status(500).json({ message: "Internal Server Error" });
    }
  });

  // Files
  app.post(api.files.upload.path, async (req, res) => {
    try {
      let { filename, mimeType, data } = req.body;

      if (!filename || !mimeType || !data) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      let base64Data = data;
      if (data.includes(',')) {
        base64Data = data.split(',')[1];
      }

      if (filename.endsWith('.docx') || mimeType.includes('wordprocessingml') || mimeType.includes('word')) {
        try {
          const buffer = Buffer.from(base64Data, 'base64');
          const result = await mammoth.extractRawText({ buffer });
          base64Data = Buffer.from(result.value).toString('base64');
          mimeType = 'text/plain';
        } catch (err) {
          console.error(`Failed to extract text from ${filename}:`, err);
        }
      }

      const sizeInBytes = Buffer.byteLength(base64Data, 'base64');
      const file = await storage.uploadFile({ filename, mimeType, size: sizeInBytes, data: base64Data });

      res.status(201).json(file);
    } catch (err) {
      console.error('File upload error:', err);
      res.status(500).json({ message: "Failed to upload file" });
    }
  });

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

  return httpServer;
}
