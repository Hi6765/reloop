import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import OpenAI from "openai";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // OpenAI client initialization using Replit AI Integrations
  const openai = new OpenAI({
    apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "dummy",
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  });

  app.get(api.messages.list.path, async (req, res) => {
    const messages = await storage.getMessages();
    res.json(messages);
  });

  app.post(api.messages.create.path, async (req, res) => {
    try {
      const input = api.messages.create.input.parse(req.body);

      // 1. Save User Message
      await storage.createMessage({ role: 'user', content: input.content });

      // 2. Call OpenAI with history
      const history = await storage.getMessages();
      const messagesForAi = history.map(m => ({ 
        role: m.role as 'user' | 'assistant' | 'system', 
        content: m.content 
      }));

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
            { role: "system", content: "You are a helpful AI assistant." },
            ...messagesForAi
        ],
      });

      const aiContent = completion.choices[0].message.content || "I apologize, but I couldn't generate a response.";

      // 3. Save Assistant Message
      const aiMessage = await storage.createMessage({ role: 'assistant', content: aiContent });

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

  // Seed welcome message if empty
  const existing = await storage.getMessages();
  if (existing.length === 0) {
    await storage.createMessage({ role: 'assistant', content: "Hello! I'm your AI assistant. How can I help you today?" });
  }

  return httpServer;
}
