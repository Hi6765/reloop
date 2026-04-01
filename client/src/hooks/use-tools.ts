import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Event, Task, Note } from "@shared/schema";

// ── Events ───────────────────────────────────────────────────────────────────
export function useEvents() {
  return useQuery<Event[]>({ queryKey: ["/api/events"] });
}

export function useCreateEvent() {
  return useMutation({
    mutationFn: (data: { title: string; date: string; time?: string; description?: string; priority: string }) =>
      apiRequest("POST", "/api/events", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/events"] }),
  });
}

export function useUpdateEvent() {
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; [key: string]: any }) =>
      apiRequest("PATCH", `/api/events/${id}`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/events"] }),
  });
}

export function useDeleteEvent() {
  return useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/events/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/events"] }),
  });
}

// ── Tasks ────────────────────────────────────────────────────────────────────
export function useTasks() {
  return useQuery<Task[]>({ queryKey: ["/api/tasks"] });
}

export function useCreateTask() {
  return useMutation({
    mutationFn: (data: { title: string; dueDate?: string; priority: string }) =>
      apiRequest("POST", "/api/tasks", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/tasks"] }),
  });
}

export function useUpdateTask() {
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; [key: string]: any }) =>
      apiRequest("PATCH", `/api/tasks/${id}`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/tasks"] }),
  });
}

export function useDeleteTask() {
  return useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/tasks/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/tasks"] }),
  });
}

// ── Notes ────────────────────────────────────────────────────────────────────
export function useNotes() {
  return useQuery<Note[]>({ queryKey: ["/api/notes"] });
}

export function useCreateNote() {
  return useMutation({
    mutationFn: (data: { title: string; content: string }) =>
      apiRequest("POST", "/api/notes", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/notes"] }),
  });
}

export function useUpdateNote() {
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; [key: string]: any }) =>
      apiRequest("PATCH", `/api/notes/${id}`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/notes"] }),
  });
}

export function useDeleteNote() {
  return useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/notes/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/notes"] }),
  });
}
