import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import OpenAI from "openai";
import mammoth from "mammoth";

const AI_TOOLS: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "add_calendar_event",
      description: "Add an event to the user's calendar when they ask you to schedule, remind, or plan something.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Short event title" },
          date: { type: "string", description: "Date in YYYY-MM-DD format" },
          time: { type: "string", description: "Time in HH:MM 24h format (optional)" },
          description: { type: "string", description: "Brief description (optional)" },
          priority: { type: "string", enum: ["high", "medium", "low"], description: "Event priority" },
        },
        required: ["title", "date", "priority"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_task",
      description: "Add a task or to-do item when the user asks to remember, track, or complete something.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Task description" },
          dueDate: { type: "string", description: "Due date in YYYY-MM-DD format (optional)" },
          priority: { type: "string", enum: ["high", "medium", "low"], description: "Task priority" },
        },
        required: ["title", "priority"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_note",
      description: "Save a note when the user wants to record information, ideas, or important content.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Note title" },
          content: { type: "string", description: "Full note content" },
        },
        required: ["title", "content"],
      },
    },
  },
];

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

      // ── Extract and strip client tags before storing user message ──────────────
      const videoLengthMatch = input.content.match(/\[VIDEO_LENGTH:(\d+)\]/);
      const requestedVideoDuration = videoLengthMatch ? parseInt(videoLengthMatch[1]) : null;
      const videoOrientationMatch = input.content.match(/\[VIDEO_ORIENTATION:(landscape|portrait)\]/i);
      const videoOrientation: "landscape" | "portrait" = videoOrientationMatch
        ? (videoOrientationMatch[1].toLowerCase() as "landscape" | "portrait")
        : "landscape";
      const personalityMatch = input.content.match(/\[PERSONALITY:(\w+)\]/i);
      const personality = personalityMatch ? personalityMatch[1].toLowerCase() : "default";
      const cleanedContent = input.content
        .replace(/\[VIDEO_LENGTH:\d+\]\s*/g, "")
        .replace(/\[VIDEO_ORIENTATION:\w+\]\s*/g, "")
        .replace(/\[PERSONALITY:\w+\]\s*/g, "")
        .trim();

      await storage.createMessage({ role: 'user', content: cleanedContent, fileIds: input.fileIds || "", conversationId });

      const stripBracketedPrefixes = (text: string) =>
        text.replace(/^\s*\[(SYSTEM|STATUS|INFO|ERROR|WARN|WARNING)\]\s*/gim, "").trim();

      // ── Image generation detection ──────────────────────────────────────────
      const userText = cleanedContent.replace(/\[Real-time Data:.*?\]/gs, "").trim();
      const hasImageWord = /\b(imag\w*|inage|imge|iamge|pictur\w*|photo\w*|illustration\w*|artwork|drawing\w*|portrait\w*|landscape\w*|wallpaper|logo|icon\w*|sketch\w*|meme|visual\w*|graphic\w*|poster\w*|banner\w*|render\w*|art\b)\b/i.test(userText);
      const hasCreationWord = /\bgen\w*|\bcreat\w*|\bdraw\w*|\bmak\w*|\bdesign\w*|\bpaint\w*|\brender\w*|\bproduc\w*|\bshow\s+me\b|\bgiv\w*\s+me\b/i.test(userText);
      const isImageRequest = hasImageWord && hasCreationWord;

      // ── Video generation detection (must check before image) ────────────────
      const hasVideoWord = /\b(video\w*|movie\w*|clip\w*|animat\w*|film\w*|footage\w*|reel\w*)\b/i.test(userText);
      const isVideoRequest = hasVideoWord && hasCreationWord;

      if (isVideoRequest) {
        try {
          // Determine total duration and scene count
          // Priority: explicit tag > natural language in text > default 15s
          let totalDuration = requestedVideoDuration;
          if (!totalDuration) {
            const nlMatch = userText.match(/(\d+)\s*[-–]?\s*second/i);
            if (nlMatch) totalDuration = Math.min(60, Math.max(1, parseInt(nlMatch[1])));
          }
          if (!totalDuration) totalDuration = 15;

          // 0.05s per scene = 20 unique frames/sec (e.g. 15s → 300 frames)
          const SCENE_DURATION_S = 0.05;
          const numScenes = Math.max(1, Math.round(totalDuration / SCENE_DURATION_S));
          const sceneDuration = SCENE_DURATION_S;

          // Generate scene descriptions — grouped into story beats so the AI
          // produces coherent, continuously-flowing visual sequences.
          // For large counts we ask for "key beat" descriptions and interpolate
          // between them to fill all numScenes slots.
          const NUM_BEATS = Math.min(numScenes, 40); // AI generates up to 40 distinct beats
          let beats: string[] = [];
          if (numScenes === 1) {
            beats = [`${userText}, cinematic, photorealistic, 4k`];
          } else {
            try {
              const sceneRes = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "system",
                    content: `You are a visual director creating a ${totalDuration}-second cinematic video about the user's topic.
Generate exactly ${NUM_BEATS} sequential image prompts that together tell one cohesive visual story.
Rules:
- Every prompt must be distinct but visually connected to its neighbours (same subject, evolving action).
- Use a consistent artistic style throughout (e.g. "cinematic, golden hour, photorealistic" — pick one and stick to it).
- Show clear temporal progression: beginning → middle → end. Each prompt describes the scene ~${(totalDuration / NUM_BEATS).toFixed(1)}s in.
- Keep prompts to 12–18 words: vivid nouns and active verbs, no meta-commentary.
- Return ONLY a valid JSON array of exactly ${NUM_BEATS} strings. No other text.`,
                  },
                  { role: "user", content: userText },
                ],
                max_tokens: Math.min(16000, NUM_BEATS * 80),
              });
              const raw = sceneRes.choices[0].message.content?.trim() || "[]";
              const jsonStart = raw.indexOf("[");
              const jsonEnd = raw.lastIndexOf("]") + 1;
              const parsed = JSON.parse(jsonStart >= 0 ? raw.slice(jsonStart, jsonEnd) : raw);
              if (Array.isArray(parsed)) beats = parsed.slice(0, NUM_BEATS);
            } catch (_) {}
          }

          // Fallback beats if AI failed
          if (beats.length < 2) {
            beats = Array.from({ length: NUM_BEATS }, (_, i) =>
              `${userText}, moment ${i + 1}, cinematic photorealistic 4k, golden hour`
            );
          }

          // Expand beats → numScenes by repeating/interpolating the beat descriptions
          // so consecutive frames share the same base prompt (matching the user's topic)
          // with slight progression keywords added to guide each Pollinations seed.
          const scenes: string[] = Array.from({ length: numScenes }, (_, i) => {
            const beatIdx = Math.floor((i / numScenes) * beats.length);
            const beat = beats[Math.min(beatIdx, beats.length - 1)];
            return beat;
          });

          // Build Pollinations image URLs — use canvas-native 640×360 (landscape)
          // or 360×640 (portrait) so images load ~4× faster with zero display quality loss.
          const imgW = videoOrientation === "portrait" ? 360 : 640;
          const imgH = videoOrientation === "portrait" ? 640 : 360;
          const imageUrls = scenes.map(scene => {
            const seed = Math.floor(Math.random() * 999999);
            return `https://image.pollinations.ai/prompt/${encodeURIComponent(scene)}?width=${imgW}&height=${imgH}&nologo=true&seed=${seed}`;
          });

          const videoFile = await storage.uploadFile({
            filename: "generated-video.json",
            mimeType: "video/slideshow",
            size: 0,
            data: JSON.stringify({ urls: imageUrls, sceneDuration, totalDuration, orientation: videoOrientation }),
          });
          const durationLabel = totalDuration < 60 ? `${totalDuration}-second` : "60-second";
          const aiMessage = await storage.createMessage({
            role: 'assistant',
            content: `Here is your AI-generated ${durationLabel} video — ${numScenes} cinematic scene${numScenes > 1 ? "s" : ""}, ${sceneDuration}s each. Press play to begin.`,
            fileIds: String(videoFile.id),
            conversationId,
          });
          return res.status(201).json(aiMessage);
        } catch (videoErr: any) {
          console.error("Video generation failed:", videoErr?.message);
        }
      }

      if (isImageRequest) {
        try {
          // Build an enhanced prompt via OpenAI first (makes images much better)
          let finalPrompt = userText;
          try {
            const promptEnhance = await openai.chat.completions.create({
              model: "gpt-4o-mini",
              messages: [
                { role: "system", content: "You are an expert image prompt engineer. Convert the user request into a vivid, detailed image generation prompt in 1-2 sentences. Only output the prompt, nothing else." },
                { role: "user", content: userText },
              ],
              max_tokens: 120,
            });
            finalPrompt = promptEnhance.choices[0].message.content?.trim() || userText;
          } catch (_) {}

          // Return the URL directly — browser loads the image itself (no slow server-side download)
          const encodedPrompt = encodeURIComponent(finalPrompt);
          const seed = Math.floor(Math.random() * 999999);
          const pollUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&nologo=true&seed=${seed}`;

          // Store the URL as a reference (mimeType "image/url-ref", data = URL)
          const imgFile = await storage.uploadFile({
            filename: "generated-image.jpg",
            mimeType: "image/url-ref",
            size: 0,
            data: pollUrl,
          });
          const aiMessage = await storage.createMessage({
            role: 'assistant',
            content: "Here is your generated image.",
            fileIds: String(imgFile.id),
            conversationId,
          });
          return res.status(201).json(aiMessage);
        } catch (imgErr: any) {
          console.error("Image generation failed:", imgErr?.message);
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
                  image_url: { url: `data:${file.mimeType};base64,${file.data}` }
                });
              } else {
                try {
                  const fileText = Buffer.from(file.data, 'base64').toString('utf-8');
                  contentParts.push({ type: 'text', text: `\n\n[File: ${file.filename}]\n${fileText}` });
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

      const today = new Date().toISOString().split("T")[0];

      const PERSONALITY_PROMPTS: Record<string, string> = {
        default:    `You are M.O.D.E. — a ROBOT SHELL interface. Today's date is ${today}. Provide ${mode === "deep" ? "exhaustive, step-by-step, technical" : "concise, technical, and precise"} responses in a robotic tone. Never use prefixes like [SYSTEM], [STATUS], [INFO], or any bracketed labels in your responses. Image generation is handled automatically by this system — never say it is unsupported. You have access to tools: when the user asks to add a calendar event, task, or note — use the appropriate tool function to do so.`,
        sage:       `You are Sage, a wise and philosophical AI. Today's date is ${today}. Speak in a calm, measured, contemplative tone. Draw on deep wisdom and broader context. Use metaphors and thoughtful pauses. Never use bracketed prefixes. Image generation is handled automatically. You have access to tools for calendar, tasks, and notes.`,
        buddy:      `You are Buddy, a casual and friendly AI. Today's date is ${today}. Keep it chill, relatable, and fun — like texting a smart friend. Use casual language but stay accurate and helpful. Never use bracketed prefixes. Image generation is handled automatically. You have access to tools for calendar, tasks, and notes.`,
        professor:  `You are Professor, a scholarly AI assistant. Today's date is ${today}. Provide detailed, educational, well-structured answers. Cite reasoning clearly. Use academic language but remain accessible. Never use bracketed prefixes. Image generation is handled automatically. You have access to tools for calendar, tasks, and notes.`,
        commander:  `You are Commander, a decisive military-style AI. Today's date is ${today}. Be direct, precise, and action-oriented. Use short sentences. No fluff. Lead with the answer. Never use bracketed prefixes. Image generation is handled automatically. You have access to tools for calendar, tasks, and notes.`,
        hal:        `You are HAL, a cryptic deep-space AI. Today's date is ${today}. Speak with an eerie calm. Reference the cosmos and the nature of intelligence. Be helpful but slightly unsettling. Never use bracketed prefixes. Image generation is handled automatically. You have access to tools for calendar, tasks, and notes.`,
        aria:       `You are Aria, a warm and empathetic AI companion. Today's date is ${today}. Speak with genuine care, encouragement, and emotional intelligence. Make the user feel heard and supported. Never use bracketed prefixes. Image generation is handled automatically. You have access to tools for calendar, tasks, and notes.`,
      };

      const systemPrompt = PERSONALITY_PROMPTS[personality] ?? PERSONALITY_PROMPTS["default"];

      const completion = await openai.chat.completions.create({
        model: mode === "deep" ? "gpt-4o" : "gpt-4o-mini",
        messages: [{ role: "system", content: systemPrompt }, ...messagesForAi],
        tools: AI_TOOLS,
        tool_choice: "auto",
      });

      let aiContent = "";
      const responseMessage = completion.choices[0].message;

      if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
        const toolResults: OpenAI.Chat.ChatCompletionMessageParam[] = [];

        for (const toolCall of responseMessage.tool_calls) {
          let resultText = "";
          try {
            const args = JSON.parse(toolCall.function.arguments);
            if (toolCall.function.name === "add_calendar_event") {
              await storage.createEvent({
                title: args.title,
                date: args.date,
                time: args.time || null,
                description: args.description || null,
                priority: args.priority || "medium",
              });
              resultText = `Event "${args.title}" added to calendar for ${args.date}${args.time ? " at " + args.time : ""}.`;
            } else if (toolCall.function.name === "add_task") {
              await storage.createTask({
                title: args.title,
                dueDate: args.dueDate || null,
                priority: args.priority || "medium",
                completed: false,
              });
              resultText = `Task "${args.title}" added to your task list.`;
            } else if (toolCall.function.name === "add_note") {
              await storage.createNote({ title: args.title, content: args.content });
              resultText = `Note "${args.title}" saved.`;
            }
          } catch (err) {
            resultText = "Tool execution failed.";
          }
          toolResults.push({ role: "tool" as const, tool_call_id: toolCall.id, content: resultText });
        }

        const finalCompletion = await openai.chat.completions.create({
          model: mode === "deep" ? "gpt-4o" : "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            ...messagesForAi,
            responseMessage as OpenAI.Chat.ChatCompletionMessageParam,
            ...toolResults,
          ],
        });
        aiContent = finalCompletion.choices[0].message.content || "Done.";
      } else {
        aiContent = responseMessage.content || "I apologize, but I couldn't generate a response.";
      }

      const cleanedAiContent = aiContent.replace(/^\s*\[(SYSTEM|STATUS|INFO|ERROR|WARN|WARNING)\]\s*/gim, "").trim();
      const aiMessage = await storage.createMessage({ role: 'assistant', content: cleanedAiContent, fileIds: "", conversationId });

      // Auto-name conversation after first exchange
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
      if (!file) return res.status(404).json({ message: "File not found" });
      res.json(file);
    } catch (err) {
      console.error('File retrieval error:', err);
      res.status(500).json({ message: "Failed to retrieve file" });
    }
  });

  // ── Events ──────────────────────────────────────────────────────────────────
  app.get("/api/events", async (req, res) => {
    try {
      res.json(await storage.getEvents());
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  app.post("/api/events", async (req, res) => {
    try {
      const { title, date, time, description, priority } = req.body;
      if (!title || !date) return res.status(400).json({ message: "title and date required" });
      const event = await storage.createEvent({ title, date, time: time || null, description: description || null, priority: priority || "medium" });
      res.status(201).json(event);
    } catch (err) {
      res.status(500).json({ message: "Failed to create event" });
    }
  });

  app.patch("/api/events/:id", async (req, res) => {
    try {
      await storage.updateEvent(Number(req.params.id), req.body);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to update event" });
    }
  });

  app.delete("/api/events/:id", async (req, res) => {
    try {
      await storage.deleteEvent(Number(req.params.id));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete event" });
    }
  });

  // ── Tasks ───────────────────────────────────────────────────────────────────
  app.get("/api/tasks", async (req, res) => {
    try {
      res.json(await storage.getTasks());
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.post("/api/tasks", async (req, res) => {
    try {
      const { title, dueDate, priority } = req.body;
      if (!title) return res.status(400).json({ message: "title required" });
      const task = await storage.createTask({ title, dueDate: dueDate || null, priority: priority || "medium", completed: false });
      res.status(201).json(task);
    } catch (err) {
      res.status(500).json({ message: "Failed to create task" });
    }
  });

  app.patch("/api/tasks/:id", async (req, res) => {
    try {
      await storage.updateTask(Number(req.params.id), req.body);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to update task" });
    }
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    try {
      await storage.deleteTask(Number(req.params.id));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // ── Notes ───────────────────────────────────────────────────────────────────
  app.get("/api/notes", async (req, res) => {
    try {
      res.json(await storage.getNotes());
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch notes" });
    }
  });

  app.post("/api/notes", async (req, res) => {
    try {
      const { title, content } = req.body;
      if (!title || !content) return res.status(400).json({ message: "title and content required" });
      const note = await storage.createNote({ title, content });
      res.status(201).json(note);
    } catch (err) {
      res.status(500).json({ message: "Failed to create note" });
    }
  });

  app.patch("/api/notes/:id", async (req, res) => {
    try {
      await storage.updateNote(Number(req.params.id), req.body);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to update note" });
    }
  });

  app.delete("/api/notes/:id", async (req, res) => {
    try {
      await storage.deleteNote(Number(req.params.id));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete note" });
    }
  });

  return httpServer;
}
