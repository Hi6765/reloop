import { useState, useEffect } from "react";

export interface Toast {
  id: string;
  title?: string;
  description?: string;
  variant?: "default" | "destructive";
}

let listeners: Array<(toasts: Toast[]) => void> = [];
let toasts: Toast[] = [];

function notify() {
  for (const l of listeners) l([...toasts]);
}

export function toast(t: Omit<Toast, "id">) {
  const id = Math.random().toString(36).substr(2, 9);
  toasts = [...toasts, { ...t, id }];
  notify();
  setTimeout(() => {
    toasts = toasts.filter(x => x.id !== id);
    notify();
  }, 4000);
}

export function useToast() {
  const [items, setItems] = useState<Toast[]>(toasts);

  useEffect(() => {
    const handler = (t: Toast[]) => setItems(t);
    listeners.push(handler);
    return () => {
      listeners = listeners.filter(l => l !== handler);
    };
  }, []);

  return { toasts: items, toast };
}
