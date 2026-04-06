import { cn } from "@/lib/utils";
import { type Message } from "@shared/schema";
import { Bot, User, RefreshCw, ImageOff, VideoOff } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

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

function GeneratedImage({ src, id }: { src: string; id: number }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [retryKey, setRetryKey] = useState(0);

  return (
    <div className="relative max-w-xs">
      {status === "loading" && (
        <div className="w-64 h-64 rounded-xl border border-border bg-black/60 flex flex-col items-center justify-center gap-2 text-green-500 font-mono text-xs">
          <div className="w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          <span>Rendering image…</span>
        </div>
      )}
      {status === "error" && (
        <div className="w-64 h-64 rounded-xl border border-red-900 bg-black/60 flex flex-col items-center justify-center gap-3 text-red-400 font-mono text-xs p-4">
          <ImageOff className="w-8 h-8 opacity-60" />
          <span className="text-center">Image failed to load</span>
          <button
            onClick={() => { setStatus("loading"); setRetryKey(k => k + 1); }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-800 hover:bg-red-900/30 transition-colors"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}
      <a href={src} target="_blank" rel="noopener noreferrer" className={status !== "loaded" ? "hidden" : "block"}>
        <img
          key={retryKey}
          src={src}
          alt="Generated image"
          className="max-w-xs rounded-xl border border-border shadow-md hover:scale-[1.02] transition-transform cursor-pointer"
          data-testid={`img-generated-${id}`}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("error")}
        />
      </a>
    </div>
  );
}

function GeneratedVideo({ src, id }: { src: string; id: number }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [retryKey, setRetryKey] = useState(0);

  return (
    <div className="relative max-w-sm">
      {status === "loading" && (
        <div className="w-80 h-48 rounded-xl border border-border bg-black/60 flex flex-col items-center justify-center gap-2 text-blue-400 font-mono text-xs">
          <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
          <span>Rendering video…</span>
          <span className="text-muted-foreground text-[10px]">This may take 30–60 seconds</span>
        </div>
      )}
      {status === "error" && (
        <div className="w-80 h-48 rounded-xl border border-red-900 bg-black/60 flex flex-col items-center justify-center gap-3 text-red-400 font-mono text-xs p-4">
          <VideoOff className="w-8 h-8 opacity-60" />
          <span className="text-center">Video failed to load</span>
          <button
            onClick={() => { setStatus("loading"); setRetryKey(k => k + 1); }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-800 hover:bg-red-900/30 transition-colors"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}
      <video
        key={retryKey}
        src={src}
        controls
        className={cn(
          "max-w-sm rounded-xl border border-border shadow-md",
          status !== "loaded" ? "hidden" : "block"
        )}
        data-testid={`video-generated-${id}`}
        onCanPlay={() => setStatus("loaded")}
        onError={() => setStatus("error")}
      />
    </div>
  );
}

export function MessageBubble({ message, isLast, mode = "fast" }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const { data: files = [] } = useMessageFiles(message.fileIds);
  const imageFiles = files.filter(f => f.mimeType.startsWith("image/") || f.mimeType === "image/url-ref");
  const videoFiles = files.filter(f => f.mimeType === "video/url-ref");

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

        {/* Generated videos */}
        {videoFiles.length > 0 && (
          <div className={cn("flex flex-wrap gap-2", isUser ? "justify-end" : "justify-start")}>
            {videoFiles.map(f => (
              <GeneratedVideo key={f.id} src={f.data} id={f.id} />
            ))}
          </div>
        )}

        {/* Generated / attached images */}
        {imageFiles.length > 0 && (
          <div className={cn("flex flex-wrap gap-2", isUser ? "justify-end" : "justify-start")}>
            {imageFiles.map(f => {
              const isUrlRef = f.mimeType === "image/url-ref";
              if (isUrlRef) {
                return <GeneratedImage key={f.id} src={f.data} id={f.id} />;
              }
              const src = `data:${f.mimeType};base64,${f.data}`;
              return (
                <a
                  key={f.id}
                  href={src}
                  download={f.filename}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                >
                  <img
                    src={src}
                    alt={f.filename}
                    className="max-w-xs rounded-xl border border-border shadow-md hover:scale-[1.02] transition-transform cursor-pointer"
                    data-testid={`img-generated-${f.id}`}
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
