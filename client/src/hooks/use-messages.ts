import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { Message, Conversation } from "@shared/schema";
import { detectRealWorldQuery, fetchWeather, fetchTime } from "@/lib/realworld";
import { z } from "zod";

export function useConversations() {
  return useQuery({
    queryKey: [api.conversations.list.path],
    queryFn: async () => {
      const res = await fetch(api.conversations.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch conversations");
      return api.conversations.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (title: string) => {
      const res = await fetch(api.conversations.create.path, {
        method: api.conversations.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
        credentials: "include",
      });

      if (!res.ok) throw new Error("Failed to create conversation");
      return api.conversations.create.responses[201].parse(await res.json());
    },
    onSuccess: (newConversation) => {
      queryClient.setQueryData<Conversation[]>([api.conversations.list.path], (old) => {
        if (!old) return [newConversation];
        return [newConversation, ...old];
      });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (conversationId: number) => {
      const res = await fetch(api.conversations.delete.path.replace(':id', String(conversationId)), {
        method: api.conversations.delete.method,
        credentials: "include",
      });

      if (!res.ok) throw new Error("Failed to delete conversation");
      return res.json();
    },
    onSuccess: (_, conversationId) => {
      queryClient.setQueryData<Conversation[]>([api.conversations.list.path], (old) => {
        if (!old) return [];
        return old.filter(c => c.id !== conversationId);
      });
    },
  });
}

export function useMessages(conversationId: number) {
  return useQuery({
    queryKey: [api.messages.list.path, conversationId],
    queryFn: async () => {
      const res = await fetch(api.messages.list.path.replace(':conversationId', String(conversationId)), { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch messages");
      return api.messages.list.responses[200].parse(await res.json());
    },
    enabled: !!conversationId,
  });
}

export function useRenameConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, title }: { id: number; title: string }) => {
      const res = await fetch(`/api/conversations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to rename conversation");
      return res.json();
    },
    onSuccess: (_, { id, title }) => {
      queryClient.setQueryData<Conversation[]>([api.conversations.list.path], (old) => {
        if (!old) return [];
        return old.map(c => c.id === id ? { ...c, title } : c);
      });
    },
  });
}

export function useSendMessage(conversationId: number) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (params: { content: string; files?: File[] }) => {
      const { content, files } = params;
      let fileIds = "";
      let enrichedContent = content;

      // Detect and fetch real-world data
      const realWorldQuery = detectRealWorldQuery(content);
      if (realWorldQuery.type === 'weather' && realWorldQuery.location) {
        const weatherData = await fetchWeather(realWorldQuery.location);
        enrichedContent = `${content}\n\n[Real-time Data: ${weatherData}]`;
      } else if (realWorldQuery.type === 'time' && realWorldQuery.location) {
        const timeData = await fetchTime(realWorldQuery.location);
        enrichedContent = `${content}\n\n[Real-time Data: ${timeData}]`;
      }

      if (files && files.length > 0) {
        const uploadedFileIds: string[] = [];
        for (const file of files) {
          const reader = new FileReader();
          const fileData = await new Promise<string>((resolve, reject) => {
            reader.onload = () => {
              const result = reader.result as string;
              const base64Part = result.split(',')[1] || result;
              resolve(base64Part);
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });

          const res = await fetch(api.files.upload.path, {
            method: api.files.upload.method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: file.name,
              mimeType: file.type || 'application/octet-stream',
              data: fileData,
            }),
            credentials: "include",
          });

          if (res.ok) {
            const uploadedFile = await res.json();
            uploadedFileIds.push(uploadedFile.id);
          }
        }
        fileIds = uploadedFileIds.join(",");
      }

      const validated = api.messages.create.input.parse({ content: enrichedContent, fileIds: fileIds || undefined });
      const path = api.messages.create.path.replace(':conversationId', String(conversationId));
      const res = await fetch(path, {
        method: api.messages.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Failed to send message");
      }
      
      return api.messages.create.responses[201].parse(await res.json());
    },
    onSuccess: (assistantMessage) => {
      queryClient.invalidateQueries({ queryKey: [api.messages.list.path, conversationId] });
      queryClient.invalidateQueries({ queryKey: [api.conversations.list.path] });
      // Refresh tools in case AI added events, tasks, or notes
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notes"] });
    },
  });
}
