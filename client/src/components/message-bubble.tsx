import { cn } from "@/lib/utils";
import { type Message } from "@shared/schema";
import { Bot, User, RefreshCw, ImageOff, Play, Pause, SkipBack, SkipForward } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";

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

function VideoSlideshow({ data, id }: { data: string; id: number }) {
  const { urls, sceneDuration, orientation } = JSON.parse(data) as { urls: string[]; sceneDuration: number; orientation?: "landscape" | "portrait" };
  const isPortrait = orientation === "portrait";
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState<Set<number>>(new Set());
  const [secondsIn, setSecondsIn] = useState(0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!playing) return;
    tickRef.current = setInterval(() => {
      setSecondsIn(s => {
        const next = s + 1;
        const newScene = Math.floor(next / sceneDuration) % urls.length;
        setCurrentIndex(newScene);
        return next;
      });
    }, 1000);
    return () => clearInterval(tickRef.current!);
  }, [playing, sceneDuration, urls.length]);

  const goTo = (i: number) => {
    setCurrentIndex(i);
    setSecondsIn(i * sceneDuration);
  };

  const totalSeconds = urls.length * sceneDuration;
  const progressPct = ((secondsIn % totalSeconds) / totalSeconds) * 100;
  const loadedCount = loaded.size;
  const allLoaded = loadedCount >= urls.length;

  return (
    <div
      className={cn(
        "rounded-xl border border-border overflow-hidden bg-black shadow-md",
        isPortrait ? "w-44" : "w-80 max-w-sm"
      )}
      data-testid={`video-slideshow-${id}`}
    >
      {/* Slide area */}
      <div className={cn(
        "relative bg-black overflow-hidden",
        isPortrait ? "w-44 h-80" : "w-80 h-44"
      )}>
        {urls.map((url, i) => (
          <img
            key={i}
            src={url}
            alt={`Scene ${i + 1}`}
            className={cn(
              "absolute inset-0 w-full h-full object-cover transition-opacity duration-1000",
              i === currentIndex ? "opacity-100" : "opacity-0"
            )}
            onLoad={() => setLoaded(prev => new Set([...prev, i]))}
          />
        ))}

        {/* Loading overlay */}
        {!allLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70">
            <div className="w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-mono text-blue-400">Loading scenes {loadedCount}/{urls.length}…</span>
          </div>
        )}

        {/* Scene badge */}
        <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-sm rounded px-2 py-0.5 text-[10px] font-mono text-white">
          Scene {currentIndex + 1} / {urls.length}
        </div>

        {/* Play overlay for first time */}
        {!playing && allLoaded && secondsIn === 0 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <button
              onClick={() => setPlaying(true)}
              className="w-14 h-14 rounded-full bg-black/50 backdrop-blur-sm border border-white/30 flex items-center justify-center hover:bg-black/70 transition-colors"
            >
              <Play className="h-6 w-6 text-white ml-1" />
            </button>
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-border/50">
        <div
          className="h-full bg-primary transition-all duration-1000"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2 px-3 py-2 bg-black/90">
        <button
          onClick={() => goTo(Math.max(0, currentIndex - 1))}
          className="text-white/70 hover:text-white transition-colors"
          data-testid={`button-video-prev-${id}`}
        >
          <SkipBack className="h-4 w-4" />
        </button>

        <button
          onClick={() => setPlaying(p => !p)}
          className="text-white hover:text-white/80 transition-colors"
          data-testid={`button-video-play-${id}`}
        >
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>

        <button
          onClick={() => goTo(Math.min(urls.length - 1, currentIndex + 1))}
          className="text-white/70 hover:text-white transition-colors"
          data-testid={`button-video-next-${id}`}
        >
          <SkipForward className="h-4 w-4" />
        </button>

        {/* Scene dots */}
        <div className="flex gap-1 ml-1">
          {urls.map((_, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              className={cn(
                "w-1.5 h-1.5 rounded-full transition-colors",
                i === currentIndex ? "bg-primary" : "bg-white/30 hover:bg-white/60"
              )}
            />
          ))}
        </div>

        <span className="ml-auto text-[10px] font-mono text-white/50 tabular-nums">
          {Math.floor(secondsIn / 60)}:{String(secondsIn % 60).padStart(2, "0")} / {Math.floor(totalSeconds / 60)}:{String(totalSeconds % 60).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
}

export function MessageBubble({ message, isLast, mode = "fast" }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const { data: files = [] } = useMessageFiles(message.fileIds);
  const imageFiles = files.filter(f => f.mimeType.startsWith("image/") || f.mimeType === "image/url-ref");
  const videoFiles = files.filter(f => f.mimeType === "video/slideshow");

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

        {/* AI video slideshows */}
        {videoFiles.length > 0 && (
          <div className={cn("flex flex-wrap gap-2", isUser ? "justify-end" : "justify-start")}>
            {videoFiles.map(f => <VideoSlideshow key={f.id} data={f.data} id={f.id} />)}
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
