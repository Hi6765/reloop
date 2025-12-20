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
    mutationFn: async (params: { content: string; files?: File[] }) => {
      const { content, files } = params;
      let fileIds = "";

      // Upload files if provided
      if (files && files.length > 0) {
        const uploadedFileIds: string[] = [];
        for (const file of files) {
          const reader = new FileReader();
          const fileData = await new Promise<string>((resolve, reject) => {
            reader.onload = () => {
              const result = reader.result as string;
              // Extract just the base64 part from data URL
              // data:application/json;base64,<base64> -> <base64>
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
            console.log(`Uploaded file: ${file.name} with ID: ${uploadedFile.id}`);
          } else {
            console.error(`Failed to upload ${file.name}`);
          }
        }
        fileIds = uploadedFileIds.join(",");
      }

      const validated = api.messages.create.input.parse({ content, fileIds: fileIds || undefined });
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
    onSuccess: (assistantMessage) => {
      queryClient.setQueryData<Message[]>([api.messages.list.path], (old) => {
        if (!old) return [assistantMessage];
        return [...old, assistantMessage];
      });
      return queryClient.invalidateQueries({ queryKey: [api.messages.list.path] });
    },
  });
}
