import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { Message } from "@shared/schema";
import { z } from "zod";

export function useMessages() {
  return useQuery({
    queryKey: [api.messages.list.path],
    queryFn: async () => {
      const res = await fetch(api.messages.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch messages");
      return api.messages.list.responses[200].parse(await res.json());
    },
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (content: string) => {
      const validated = api.messages.create.input.parse({ content });
      const res = await fetch(api.messages.create.path, {
        method: api.messages.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 500) {
          const error = api.messages.create.responses[500].parse(await res.json());
          throw new Error(error.message);
        }
        throw new Error("Failed to send message");
      }
      
      return api.messages.create.responses[201].parse(await res.json());
    },
    // We optimistically update the UI or invalidate. 
    // Since this is a simple chat, invalidating is safest to get both user message (if backend saved it) and AI response.
    // However, for better UX, we might want to manually update the cache in onSuccess to avoid a full refetch flicker.
    onSuccess: (assistantMessage) => {
      queryClient.setQueryData<Message[]>([api.messages.list.path], (old) => {
        if (!old) return [assistantMessage];
        // Note: We assume the backend also saved the user message, but the response only returns assistant message per schema?
        // Actually, usually POST returns the created resource. 
        // If schema implies POST returns assistant message, we should refetch to get the user message too, 
        // OR rely on the backend returning everything. 
        // Given the prompt: "The POST endpoint returns the Assistant's response message."
        // We will invalidate to be safe and ensure we get the user message that was saved.
        return [...old, assistantMessage];
      });
      return queryClient.invalidateQueries({ queryKey: [api.messages.list.path] });
    },
  });
}
