import { db } from "./db";
import { messages, files, conversations, events, tasks, notes, type InsertMessage, type Message, type InsertFile, type File, type Conversation, type InsertConversation, type Event, type InsertEvent, type Task, type InsertTask, type Note, type InsertNote } from "@shared/schema";
import { eq, inArray, desc, asc } from "drizzle-orm";

export interface IStorage {
  getConversations(): Promise<Conversation[]>;
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  deleteConversation(id: number): Promise<void>;
  renameConversation(id: number, title: string): Promise<void>;
  getConversation(id: number): Promise<Conversation | undefined>;
  updateConversationMode(id: number, mode: string): Promise<void>;
  getMessages(conversationId: number): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  uploadFile(file: InsertFile): Promise<File>;
  getFile(id: number): Promise<File | undefined>;
  getFilesByIds(ids: number[]): Promise<File[]>;
  // Events
  getEvents(): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: number, data: Partial<InsertEvent>): Promise<void>;
  deleteEvent(id: number): Promise<void>;
  // Tasks
  getTasks(): Promise<Task[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: number, data: Partial<InsertTask>): Promise<void>;
  deleteTask(id: number): Promise<void>;
  // Notes
  getNotes(): Promise<Note[]>;
  createNote(note: InsertNote): Promise<Note>;
  updateNote(id: number, data: Partial<InsertNote>): Promise<void>;
  deleteNote(id: number): Promise<void>;
}

const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };

export class DatabaseStorage implements IStorage {
  async getConversations(): Promise<Conversation[]> {
    return await db.select().from(conversations).orderBy(desc(conversations.updatedAt));
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    const [created] = await db.insert(conversations).values(conversation).returning();
    return created;
  }

  async deleteConversation(id: number): Promise<void> {
    await db.delete(messages).where(eq(messages.conversationId, id));
    await db.delete(conversations).where(eq(conversations.id, id));
  }

  async getMessages(conversationId: number): Promise<Message[]> {
    return await db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(messages.createdAt);
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const [message] = await db.insert(messages).values(insertMessage).returning();
    return message;
  }

  async uploadFile(file: InsertFile): Promise<File> {
    const [uploaded] = await db.insert(files).values(file).returning();
    return uploaded;
  }

  async getFile(id: number): Promise<File | undefined> {
    const [file] = await db.select().from(files).where(eq(files.id, id));
    return file;
  }

  async getFilesByIds(ids: number[]): Promise<File[]> {
    if (ids.length === 0) return [];
    return await db.select().from(files).where(inArray(files.id, ids));
  }

  async getConversation(id: number): Promise<Conversation | undefined> {
    const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conversation;
  }

  async renameConversation(id: number, title: string): Promise<void> {
    await db.update(conversations).set({ title }).where(eq(conversations.id, id));
  }

  async updateConversationMode(id: number, mode: string): Promise<void> {
    await db.update(conversations).set({ mode }).where(eq(conversations.id, id));
  }

  // ── Events ──────────────────────────────────────────────────────────────────
  async getEvents(): Promise<Event[]> {
    const rows = await db.select().from(events).orderBy(asc(events.date));
    return rows.sort((a, b) => (PRIORITY_ORDER[a.priority ?? 'medium'] ?? 1) - (PRIORITY_ORDER[b.priority ?? 'medium'] ?? 1));
  }

  async createEvent(event: InsertEvent): Promise<Event> {
    const [created] = await db.insert(events).values(event).returning();
    return created;
  }

  async updateEvent(id: number, data: Partial<InsertEvent>): Promise<void> {
    await db.update(events).set(data).where(eq(events.id, id));
  }

  async deleteEvent(id: number): Promise<void> {
    await db.delete(events).where(eq(events.id, id));
  }

  // ── Tasks ───────────────────────────────────────────────────────────────────
  async getTasks(): Promise<Task[]> {
    const rows = await db.select().from(tasks).orderBy(asc(tasks.createdAt));
    return rows.sort((a, b) => (PRIORITY_ORDER[a.priority ?? 'medium'] ?? 1) - (PRIORITY_ORDER[b.priority ?? 'medium'] ?? 1));
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [created] = await db.insert(tasks).values(task).returning();
    return created;
  }

  async updateTask(id: number, data: Partial<InsertTask>): Promise<void> {
    await db.update(tasks).set(data).where(eq(tasks.id, id));
  }

  async deleteTask(id: number): Promise<void> {
    await db.delete(tasks).where(eq(tasks.id, id));
  }

  // ── Notes ───────────────────────────────────────────────────────────────────
  async getNotes(): Promise<Note[]> {
    return await db.select().from(notes).orderBy(desc(notes.createdAt));
  }

  async createNote(note: InsertNote): Promise<Note> {
    const [created] = await db.insert(notes).values(note).returning();
    return created;
  }

  async updateNote(id: number, data: Partial<InsertNote>): Promise<void> {
    await db.update(notes).set(data).where(eq(notes.id, id));
  }

  async deleteNote(id: number): Promise<void> {
    await db.delete(notes).where(eq(notes.id, id));
  }
}

export const storage = new DatabaseStorage();
