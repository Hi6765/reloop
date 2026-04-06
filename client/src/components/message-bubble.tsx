import { cn } from "@/lib/utils";
import { type Message } from "@shared/schema";
import { Bot, User } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";

interface MessageBubbleProps {
  message: Message;
  isLast?: boolean;
  mode?: string;
}

function useMessageFiles(fileIds: string | null | undefined) {
  const ids = (fileIds || "").split(",").map(s => s.trim()).filter(Boolean).map(Number).filter(n => !isNaN(n));
  return useQuery({
    queryKey: ["/api/files", ...ids],
    queryFn: async () => {
      const results = await Promise.all(
        ids.map(id => fetch(`/api/files/${id}`, { credentials: "include" }).then(r => r.ok ? r.json() : null))
      );
      return results.filter(Boolean) as { id: number; filename: string; mimeType: string; data: string }[];
    },
    enabled: ids.length > 0,
  });
}

export function MessageBubble({ message, isLast, mode = "fast" }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const { data: files = [] } = useMessageFiles(message.fileIds);
  const imageFiles = files.filter(f => f.mimeType.startsWith("image/") || f.mimeType === "image/url-ref");

  const getBotStyles = () => {
    if (mode === "deep") {
      return "bg-black text-blue-400 border border-blue-900 shadow-[0_0_10px_rgba(59,130,246,0.1)]";
    }
    return "bg-black text-green-500 border border-green-900 shadow-[0_0_10px_rgba(0,255,0,0.1)]";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={cn(
        "group flex w-full gap-4 md:max-w-3xl md:mx-auto p-4 md:p-6",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full border shadow-sm",
          isUser
            ? "bg-primary text-primary-foreground border-primary"
            : "bg-background text-foreground border-border"
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      <div className={cn(
        "relative flex-1 space-y-2 overflow-hidden",
        isUser ? "text-right" : "text-left"
      )}>
        <div className={cn(
          "inline-block rounded-2xl px-4 py-3 text-sm shadow-sm markdown-content font-mono",
          isUser
            ? "bg-primary text-primary-foreground rounded-tr-sm"
            : cn("rounded-tl-sm", getBotStyles())
        )}>
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <ReactMarkdown>{message.content}</ReactMarkdown>
          )}
        </div>

        {/* Generated / attached images */}
        {imageFiles.length > 0 && (
          <div className={cn("flex flex-wrap gap-2", isUser ? "justify-end" : "justify-start")}>
            {imageFiles.map(f => {
              const isUrlRef = f.mimeType === "image/url-ref";
              const src = isUrlRef ? f.data : `data:${f.mimeType};base64,${f.data}`;
              const href = isUrlRef ? f.data : `data:${f.mimeType};base64,${f.data}`;
              return (
                <a
                  key={f.id}
                  href={href}
                  download={isUrlRef ? undefined : f.filename}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                >
                  <img
                    src={src}
                    alt={f.filename}
                    className="max-w-xs rounded-xl border border-border shadow-md hover:scale-[1.02] transition-transform cursor-pointer"
                    data-testid={`img-generated-${f.id}`}
                    loading="lazy"
                  />
                </a>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}
