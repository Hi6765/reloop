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

// Motion direction cycle for canvas pan/zoom per scene
const MOTIONS = ["zoom-in", "pan-up", "pan-right", "zoom-in", "pan-left", "zoom-out", "pan-up", "zoom-in"] as const;
type Motion = typeof MOTIONS[number];

function drawSceneFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  W: number,
  H: number,
  progress: number,
  motion: Motion,
  alpha: number
) {
  if (!img.complete || !img.naturalWidth) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, H / 2);

  let scale = 1.08;
  let dx = 0;
  let dy = 0;

  if (motion === "zoom-in") {
    scale = 1.04 + 0.08 * progress;
  } else if (motion === "zoom-out") {
    scale = 1.12 - 0.08 * progress;
  } else if (motion === "pan-up") {
    scale = 1.1;
    dy = -H * 0.06 * progress;
  } else if (motion === "pan-right") {
    scale = 1.1;
    dx = W * 0.06 * progress;
  } else if (motion === "pan-left") {
    scale = 1.1;
    dx = -W * 0.06 * progress;
  }

  ctx.scale(scale, scale);
  ctx.drawImage(img, -W / 2 + dx / scale, -H / 2 + dy / scale, W, H);
  ctx.restore();
}

function VideoSlideshow({ data, id }: { data: string; id: number }) {
  const { urls, sceneDuration, orientation } = JSON.parse(data) as {
    urls: string[]; sceneDuration: number; orientation?: "landscape" | "portrait";
  };
  const isPortrait = orientation === "portrait";

  // Canvas logical size (CSS pixels — doubled internally for retina)
  const CW = isPortrait ? 192 : 320;
  const CH = isPortrait ? 320 : 180;

  const sceneMs = sceneDuration * 1000;
  const totalMs = urls.length * sceneMs;
  // For very fast scenes (≤100ms) use a 15ms hard cut; otherwise up to 45% of scene length
  const crossfadeMs = sceneMs <= 100 ? 15 : Math.min(700, sceneMs * 0.45);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgsRef = useRef<HTMLImageElement[]>([]);
  const [loadedCount, setLoadedCount] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [curIdx, setCurIdx] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const elapsedRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const playingRef = useRef(false);

  // Preload all images
  useEffect(() => {
    imgsRef.current = urls.map((url) => {
      const img = new Image();
      img.onload = () => setLoadedCount((c) => c + 1);
      img.onerror = () => setLoadedCount((c) => c + 1);
      img.src = url;
      return img;
    });
  }, [urls]);

  // Draw a static frame when paused
  const drawStatic = useMemo(() => (idx: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = imgsRef.current[idx];
    if (!img?.complete || !img.naturalWidth) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawSceneFrame(ctx, img, canvas.width, canvas.height, 0, MOTIONS[idx % MOTIONS.length], 1);
  }, []);

  // Draw static on pause or after load
  useEffect(() => {
    if (!playing) drawStatic(curIdx);
  }, [curIdx, loadedCount, playing, drawStatic]);

  // Animation loop
  useEffect(() => {
    playingRef.current = playing;
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;

    // Target 24fps → 15s × 24 = 360 rendered frames total
    const TARGET_FRAME_MS = 1000 / 24;
    let lastRenderTs = 0;

    const tick = (ts: number) => {
      if (!playingRef.current) return;

      // Throttle to 24fps — skip the draw if not enough time has passed
      const sinceLast = ts - lastRenderTs;
      if (sinceLast < TARGET_FRAME_MS - 1) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      lastRenderTs = ts;

      if (lastTsRef.current === null) lastTsRef.current = ts;
      const delta = Math.min(ts - lastTsRef.current, 80);
      lastTsRef.current = ts;

      const next = Math.min(elapsedRef.current + delta, totalMs);
      elapsedRef.current = next;

      const sceneIdx = Math.min(Math.floor(next / sceneMs), urls.length - 1);
      const inScene = next - sceneIdx * sceneMs;
      const remaining = sceneMs - inScene;
      const inSceneProgress = inScene / sceneMs;

      ctx.clearRect(0, 0, W, H);

      // Draw current scene with motion
      const curImg = imgsRef.current[sceneIdx];
      drawSceneFrame(ctx, curImg, W, H, inSceneProgress, MOTIONS[sceneIdx % MOTIONS.length], 1);

      // Blend next scene on top during crossfade
      if (remaining <= crossfadeMs && sceneIdx < urls.length - 1) {
        const xfAlpha = 1 - remaining / crossfadeMs;
        const nextImg = imgsRef.current[sceneIdx + 1];
        drawSceneFrame(ctx, nextImg, W, H, 0, MOTIONS[(sceneIdx + 1) % MOTIONS.length], xfAlpha);
      }

      setElapsedMs(next);
      setCurIdx(sceneIdx);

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
    setPlaying(false);
    playingRef.current = false;
    elapsedRef.current = i * sceneMs;
    setElapsedMs(i * sceneMs);
    setCurIdx(i);
    setTimeout(() => drawStatic(i), 16);
  };

  const progressPct = (elapsedMs / totalMs) * 100;
  const allLoaded = loadedCount >= urls.length;
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  return (
    <div
      className={cn(
        "rounded-xl border border-cyan-900/60 overflow-hidden bg-black shadow-[0_0_30px_rgba(0,200,255,0.12)]",
        isPortrait ? "w-48" : "w-80 max-w-sm"
      )}
      data-testid={`video-slideshow-${id}`}
    >
      {/* Canvas viewport */}
      <div className="relative" style={{ width: CW, height: CH }}>
        <canvas
          ref={canvasRef}
          width={CW * 2}
          height={CH * 2}
          style={{ width: CW, height: CH, display: "block", background: "#000" }}
        />

        {/* Loading overlay */}
        {!allLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/85 z-20">
            <div className="w-5 h-5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-mono text-cyan-400">
              LOADING {loadedCount}/{urls.length}…
            </span>
          </div>
        )}

        {/* First-play overlay */}
        {!playing && allLoaded && elapsedMs === 0 && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <button
              onClick={() => setPlaying(true)}
              className="w-14 h-14 rounded-full bg-black/60 backdrop-blur-sm border border-cyan-400/40 flex items-center justify-center hover:bg-black/80 transition-colors shadow-[0_0_20px_rgba(0,200,255,0.3)]"
              data-testid={`button-video-play-${id}`}
            >
              <Play className="h-6 w-6 text-cyan-300 ml-1" />
            </button>
          </div>
        )}

        {/* Scene badge */}
        <div className="absolute top-2 right-2 z-10 bg-black/70 backdrop-blur-sm rounded px-2 py-0.5 text-[10px] font-mono text-cyan-300 tracking-widest pointer-events-none">
          {curIdx + 1}/{urls.length}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-0.5 bg-white/10">
        <div className="h-full bg-cyan-400" style={{ width: `${progressPct}%`, transition: "none" }} />
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2 px-3 py-2 bg-black/95">
        <button
          onClick={() => goTo(Math.max(0, curIdx - 1))}
          className="text-white/60 hover:text-white transition-colors"
          data-testid={`button-video-prev-${id}`}
        >
          <SkipBack className="h-4 w-4" />
        </button>
        <button
          onClick={() => setPlaying(p => !p)}
          className="text-cyan-300 hover:text-cyan-100 transition-colors"
          data-testid={`button-video-playpause-${id}`}
        >
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
        <button
          onClick={() => goTo(Math.min(urls.length - 1, curIdx + 1))}
          className="text-white/60 hover:text-white transition-colors"
          data-testid={`button-video-next-${id}`}
        >
          <SkipForward className="h-4 w-4" />
        </button>

        <div className="flex gap-1 ml-1 flex-wrap">
          {urls.slice(0, 12).map((_, i) => (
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
          {fmt(elapsedMs / 1000)} / {fmt(totalMs / 1000)}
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
