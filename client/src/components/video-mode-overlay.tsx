import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { X, Mic, Volume2, RefreshCw, Video } from "lucide-react";
import { cn } from "@/lib/utils";

type Phase = "listening" | "thinking" | "speaking";

interface VideoModeOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (message: string, files?: File[]) => void;
  latestAiResponse?: string;
  isLoading: boolean;
}

export function VideoModeOverlay({ isOpen, onClose, onSend, latestAiResponse, isLoading }: VideoModeOverlayProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const spokenRef = useRef<string>("");
  const isOpenRef = useRef(isOpen);
  const phaseRef = useRef<Phase>("listening");

  const [phase, setPhaseState] = useState<Phase>("listening");
  const [transcript, setTranscript] = useState("");
  const [aiText, setAiText] = useState("");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const [camError, setCamError] = useState<string | null>(null);

  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };

  useEffect(() => { isOpenRef.current = isOpen; }, [isOpen]);

  // ── Camera ────────────────────────────────────────────────────────────────
  const startCamera = useCallback(async (facing: "user" | "environment") => {
    setCamError(null);
    streamRef.current?.getTracks().forEach(t => t.stop());
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err: any) {
      setCamError(err.message || "Camera unavailable");
    }
  }, []);

  // ── Capture a frame from the live video as a File ─────────────────────────
  const captureFrame = (): File | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return null;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    if (facingMode === "user") { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0);
    // Convert synchronously via dataURL
    const dataUrl = canvas.toDataURL("image/jpeg", 0.75);
    const byteString = atob(dataUrl.split(",")[1]);
    const ab = new Uint8Array(byteString.length);
    for (let i = 0; i < byteString.length; i++) ab[i] = byteString.charCodeAt(i);
    return new File([ab], `frame-${Date.now()}.jpg`, { type: "image/jpeg" });
  };

  // ── Speech recognition ────────────────────────────────────────────────────
  const startListening = useCallback(() => {
    if (!recognitionRef.current || !isOpenRef.current) return;
    try { recognitionRef.current.start(); setPhase("listening"); } catch (_) {}
  }, []);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "en-US";

    rec.onresult = (event: any) => {
      const text = event.results[0]?.[0]?.transcript || "";
      if (!text.trim() || !isOpenRef.current) return;
      setTranscript(text);
      setPhase("thinking");

      const frame = captureFrame();
      if (frame) {
        onSend(text, [frame]);
      } else {
        onSend(text);
      }
    };

    rec.onerror = (event: any) => {
      if (event.error === "no-speech" && isOpenRef.current) {
        setTimeout(() => { if (isOpenRef.current && phaseRef.current === "listening") startListening(); }, 400);
      }
    };

    rec.onend = () => {
      // onresult handles restart after thinking/speaking
    };

    recognitionRef.current = rec;
  }, [onSend, startListening]);

  // ── TTS: speak AI response then restart listening ─────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    if (!latestAiResponse || latestAiResponse === spokenRef.current) return;
    if (isLoading) return; // Wait until loading is fully done

    spokenRef.current = latestAiResponse;
    setAiText(latestAiResponse);

    try { recognitionRef.current?.stop(); } catch (_) {}
    window.speechSynthesis.cancel();
    setPhase("speaking");
    setTranscript("");

    const utt = new SpeechSynthesisUtterance(latestAiResponse);
    utt.rate = 1.05;
    utt.pitch = 0.9;
    utt.onend = () => { if (isOpenRef.current) setTimeout(startListening, 400); };
    utt.onerror = () => { if (isOpenRef.current) setTimeout(startListening, 400); };
    setTimeout(() => window.speechSynthesis.speak(utt), 100);
  }, [latestAiResponse, isLoading, isOpen, startListening]);

  // ── Lifecycle: open/close ─────────────────────────────────────────────────
  useEffect(() => {
    if (isOpen) {
      spokenRef.current = "";
      setTranscript("");
      setAiText("");
      setPhase("listening");
      startCamera(facingMode).then(() => { setTimeout(startListening, 600); });
    } else {
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
      try { recognitionRef.current?.stop(); } catch (_) {}
      window.speechSynthesis.cancel();
    }
  }, [isOpen]);

  const handleFlip = () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    startCamera(next);
  };

  if (!isOpen) return null;

  const phaseConfig = {
    listening: { color: "text-green-400", border: "border-green-500/50", label: "LISTENING", icon: <Mic className="h-4 w-4" />, dot: "bg-green-400" },
    thinking:  { color: "text-yellow-400", border: "border-yellow-500/50", label: "THINKING", icon: <span className="text-xs">···</span>, dot: "bg-yellow-400" },
    speaking:  { color: "text-blue-400",  border: "border-blue-500/50",  label: "SPEAKING", icon: <Volume2 className="h-4 w-4" />, dot: "bg-blue-400" },
  }[phase];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col bg-black"
    >
      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 z-20 bg-gradient-to-b from-black/70 to-transparent">
        <button onClick={onClose} className="p-2 text-white/60 hover:text-white transition-colors" data-testid="button-close-video">
          <X className="h-7 w-7" />
        </button>

        {/* Status pill */}
        <div className={cn("flex items-center gap-2 px-4 py-1.5 rounded-full border bg-black/60 font-mono text-xs", phaseConfig.border, phaseConfig.color)}>
          <motion.div
            className={cn("w-2 h-2 rounded-full", phaseConfig.dot)}
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          />
          {phaseConfig.icon}
          {phaseConfig.label}
        </div>

        <button onClick={handleFlip} className="p-2 text-white/60 hover:text-white transition-colors" data-testid="button-flip-video">
          <RefreshCw className="h-6 w-6" />
        </button>
      </div>

      {/* Live video */}
      <div className="flex-1 relative overflow-hidden">
        {camError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
            <Video className="h-12 w-12 text-red-400" />
            <p className="text-red-400 font-mono text-sm">{camError}</p>
          </div>
        ) : (
          <video
            ref={videoRef}
            playsInline muted
            className={cn("w-full h-full object-cover", facingMode === "user" && "scale-x-[-1]")}
          />
        )}

        {/* Corner guides */}
        <div className="absolute inset-6 pointer-events-none">
          <div className={cn("absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2", phaseConfig.color.replace("text-", "border-"))} />
          <div className={cn("absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2", phaseConfig.color.replace("text-", "border-"))} />
          <div className={cn("absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2", phaseConfig.color.replace("text-", "border-"))} />
          <div className={cn("absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2", phaseConfig.color.replace("text-", "border-"))} />
        </div>

        {/* Hidden canvas for frame capture */}
        <canvas ref={canvasRef} className="hidden" />
      </div>

      {/* Bottom HUD */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent px-6 pb-10 pt-16 space-y-3">
        {/* User transcript */}
        {transcript && (
          <div className="text-white/60 font-mono text-xs text-right">
            You: {transcript}
          </div>
        )}

        {/* AI response text */}
        {aiText && phase !== "listening" && (
          <div className={cn("font-mono text-sm leading-relaxed rounded-xl border p-3 bg-black/60 line-clamp-4", phaseConfig.border, phaseConfig.color)}>
            {aiText}
          </div>
        )}

        {/* Listening indicator */}
        {phase === "listening" && (
          <div className="flex justify-center gap-1.5 py-2">
            {[0, 1, 2, 3, 4].map(i => (
              <motion.div
                key={i}
                className="w-1 bg-green-400 rounded-full"
                animate={{ height: ["8px", "20px", "8px"] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
