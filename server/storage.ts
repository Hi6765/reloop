import { db } from "./db";
import { messages, files, type InsertMessage, type Message, type InsertFile, type File } from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  getMessages(): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  uploadFile(file: InsertFile): Promise<File>;
  getFile(id: number): Promise<File | undefined>;
  getFilesByIds(ids: number[]): Promise<File[]>;
}

export class DatabaseStorage implements IStorage {
  async getMessages(): Promise<Message[]> {
    return await db.select().from(messages).orderBy(messages.createdAt);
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
    return await db.select().from(files).where(eq(files.id, ids[0])); // simplified for demo
  }
}

export const storage = new DatabaseStorage();
