import { cn } from "@/lib/utils";
import { type Message } from "@shared/schema";
import { Bot, User, RefreshCw, ImageOff, Play, Pause, SkipBack, SkipForward } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useRef, useMemo } from "react";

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

const KB_ANIMS = ["kb0", "kb1", "kb2", "kb3", "kb4"] as const;

function VideoSlideshow({ data, id }: { data: string; id: number }) {
  const { urls, sceneDuration, orientation } = JSON.parse(data) as {
    urls: string[]; sceneDuration: number; orientation?: "landscape" | "portrait";
  };
  const isPortrait = orientation === "portrait";

  const sceneMs = sceneDuration * 1000;
  const totalMs = urls.length * sceneMs;
  const crossfadeMs = Math.min(900, sceneMs * 0.35);

  // Stable KB animation assignments per scene
  const kbAssign = useMemo(() =>
    urls.map((_, i) => KB_ANIMS[i % KB_ANIMS.length]),
    [urls.length]
  );

  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState<Set<number>>(new Set());
  // Display state — updated every RAF tick
  const [elapsedMs, setElapsedMs] = useState(0);
  const [curIdx, setCurIdx] = useState(0);
  const [nxtIdx, setNxtIdx] = useState<number | null>(null);
  const [nxtOpacity, setNxtOpacity] = useState(0);
  // Stable key per scene to reset CSS animation when scene re-enters
  const [animKeys, setAnimKeys] = useState<number[]>(() => urls.map(() => 0));

  const elapsedRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const playingRef = useRef(false);

  useEffect(() => {
    playingRef.current = playing;
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
      return;
    }

    const tick = (ts: number) => {
      if (!playingRef.current) return;
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const delta = Math.min(ts - lastTsRef.current, 100);
      lastTsRef.current = ts;

      const next = Math.min(elapsedRef.current + delta, totalMs);
      elapsedRef.current = next;

      const scene = Math.min(Math.floor(next / sceneMs), urls.length - 1);
      const inScene = next - scene * sceneMs;
      const remaining = sceneMs - inScene;

      setElapsedMs(next);
      setCurIdx(scene);

      if (remaining <= crossfadeMs && scene < urls.length - 1) {
        const progress = 1 - remaining / crossfadeMs;
        setNxtIdx(scene + 1);
        setNxtOpacity(progress);
      } else {
        setNxtIdx(null);
        setNxtOpacity(0);
      }

      if (next < totalMs) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setPlaying(false);
        playingRef.current = false;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [playing, sceneMs, totalMs, crossfadeMs, urls.length]);

  const goTo = (i: number) => {
    elapsedRef.current = i * sceneMs;
    setElapsedMs(i * sceneMs);
    setCurIdx(i);
    setNxtIdx(null);
    setNxtOpacity(0);
    // Bump anim key to restart Ken Burns
    setAnimKeys(prev => prev.map((k, idx) => idx === i ? k + 1 : k));
  };

  const progressPct = (elapsedMs / totalMs) * 100;
  const dispSec = elapsedMs / 1000;
  const totSec = totalMs / 1000;
  const allLoaded = loaded.size >= urls.length;

  const fmt = (s: number) =>
    `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  return (
    <div
      className={cn(
        "rounded-xl border border-cyan-900/60 overflow-hidden bg-black shadow-[0_0_30px_rgba(0,200,255,0.12)]",
        isPortrait ? "w-48" : "w-80 max-w-sm"
      )}
      data-testid={`video-slideshow-${id}`}
    >
      {/* Viewer */}
      <div className={cn("relative overflow-hidden bg-black", isPortrait ? "w-48 h-80" : "w-80 h-44")}>
        {urls.map((url, i) => {
          const isCur = i === curIdx;
          const isNxt = i === nxtIdx;
          const opacity = isCur ? 1 : (isNxt ? nxtOpacity : 0);
          const kbAnim = kbAssign[i];
          return (
            <div
              key={i}
              className="absolute inset-0 w-full h-full"
              style={{ opacity, zIndex: isCur ? 2 : isNxt ? 3 : 1 }}
            >
              <img
                key={`${i}-${animKeys[i]}`}
                src={url}
                alt={`Scene ${i + 1}`}
                className="absolute inset-0 w-full h-full object-cover"
                style={
                  isCur
                    ? { animation: `${kbAnim} ${sceneDuration}s linear forwards`, willChange: "transform" }
                    : { transform: "scale(1.0)" }
                }
                onLoad={() => setLoaded(prev => new Set([...prev, i]))}
              />
            </div>
          );
        })}

        {/* Loading */}
        {!allLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 z-20">
            <div className="w-5 h-5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-mono text-cyan-400">RENDERING {loaded.size}/{urls.length}…</span>
          </div>
        )}

        {/* Badge */}
        <div className="absolute top-2 right-2 z-10 bg-black/70 backdrop-blur-sm rounded px-2 py-0.5 text-[10px] font-mono text-cyan-300 tracking-widest">
          {curIdx + 1}/{urls.length}
        </div>

        {/* First-play */}
        {!playing && allLoaded && elapsedMs === 0 && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <button
              onClick={() => setPlaying(true)}
              className="w-14 h-14 rounded-full bg-black/60 backdrop-blur-sm border border-cyan-400/40 flex items-center justify-center hover:bg-black/80 transition-colors shadow-[0_0_20px_rgba(0,200,255,0.3)]"
            >
              <Play className="h-6 w-6 text-cyan-300 ml-1" />
            </button>
          </div>
        )}
      </div>

      {/* Smooth progress bar */}
      <div className="h-0.5 bg-white/10">
        <div className="h-full bg-cyan-400 transition-none" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2 px-3 py-2 bg-black/95">
        <button onClick={() => goTo(Math.max(0, curIdx - 1))} className="text-white/60 hover:text-white transition-colors" data-testid={`button-video-prev-${id}`}>
          <SkipBack className="h-4 w-4" />
        </button>
        <button onClick={() => setPlaying(p => !p)} className="text-cyan-300 hover:text-cyan-100 transition-colors" data-testid={`button-video-play-${id}`}>
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
        <button onClick={() => goTo(Math.min(urls.length - 1, curIdx + 1))} className="text-white/60 hover:text-white transition-colors" data-testid={`button-video-next-${id}`}>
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
                i === curIdx ? "bg-cyan-400" : "bg-white/25 hover:bg-white/50"
              )}
            />
          ))}
        </div>

        <span className="ml-auto text-[10px] font-mono text-white/40 tabular-nums tracking-wider">
          {fmt(dispSec)} / {fmt(totSec)}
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
