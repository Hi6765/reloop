import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { X, Camera, RefreshCw, Send, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

interface CameraOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (file: File, prompt?: string) => void;
}

export function CameraOverlay({ isOpen, onClose, onCapture }: CameraOverlayProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const [error, setError] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [starting, setStarting] = useState(true);

  const startCamera = useCallback(async (facing: "user" | "environment") => {
    setError(null);
    setStarting(true);
    setSnapshot(null);

    // Stop previous stream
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
      setError(err.message || "Could not access camera.");
    } finally {
      setStarting(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      startCamera(facingMode);
    } else {
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
      setSnapshot(null);
      setPrompt("");
      setError(null);
    }
  }, [isOpen]);

  const handleFlip = () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    startCamera(next);
  };

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Mirror if front camera
    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0);

    setSnapshot(canvas.toDataURL("image/jpeg", 0.9));

    // Pause stream
    streamRef.current?.getTracks().forEach(t => (t.enabled = false));
  };

  const handleRetake = () => {
    setSnapshot(null);
    streamRef.current?.getTracks().forEach(t => (t.enabled = true));
  };

  const handleSend = () => {
    if (!snapshot || !canvasRef.current) return;

    canvasRef.current.toBlob(blob => {
      if (!blob) return;
      const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
      onCapture(file, prompt.trim() || undefined);
      onClose();
    }, "image/jpeg", 0.9);
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black"
    >
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 z-10 bg-gradient-to-b from-black/60 to-transparent">
        <button onClick={onClose} className="p-2 text-white/70 hover:text-white transition-colors" data-testid="button-close-camera">
          <X className="h-7 w-7" />
        </button>
        <span className="font-mono text-green-400 text-sm tracking-widest">CAMERA MODE</span>
        <button onClick={handleFlip} disabled={!!snapshot || starting} className="p-2 text-white/70 hover:text-white transition-colors disabled:opacity-30" data-testid="button-flip-camera">
          <RefreshCw className="h-6 w-6" />
        </button>
      </div>

      {/* Video / Snapshot */}
      <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
        {error ? (
          <div className="text-center space-y-3 px-8">
            <Camera className="h-12 w-12 text-red-400 mx-auto" />
            <p className="text-red-400 font-mono text-sm">{error}</p>
            <button onClick={() => startCamera(facingMode)} className="px-4 py-2 rounded-lg bg-green-500 text-black font-mono text-sm">
              Retry
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className={cn(
                "w-full h-full object-cover transition-opacity duration-300",
                snapshot ? "opacity-0 absolute" : "opacity-100",
                facingMode === "user" && !snapshot && "scale-x-[-1]"
              )}
            />
            {snapshot && (
              <img src={snapshot} alt="Captured" className="w-full h-full object-cover" />
            )}
          </>
        )}

        {starting && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <div className="text-green-400 font-mono text-sm animate-pulse">Initializing camera...</div>
          </div>
        )}

        {/* Viewfinder corners */}
        {!snapshot && !error && !starting && (
          <div className="absolute inset-8 pointer-events-none">
            <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-green-400/70" />
            <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-green-400/70" />
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-green-400/70" />
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-green-400/70" />
          </div>
        )}
      </div>

      {/* Hidden canvas for capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Bottom controls */}
      <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent space-y-4">
        {snapshot ? (
          <>
            <input
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Ask something about this image... (optional)"
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-white placeholder:text-white/40 font-mono text-sm focus:outline-none focus:border-green-400/50"
              data-testid="input-camera-prompt"
            />
            <div className="flex gap-4 justify-center">
              <button
                onClick={handleRetake}
                className="flex items-center gap-2 px-5 py-3 rounded-2xl border border-white/20 text-white font-mono text-sm hover:bg-white/10 transition-colors"
                data-testid="button-camera-retake"
              >
                <RotateCcw className="h-4 w-4" />
                Retake
              </button>
              <button
                onClick={handleSend}
                className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-green-500 text-black font-mono text-sm font-bold hover:bg-green-400 transition-colors"
                data-testid="button-camera-send"
              >
                <Send className="h-4 w-4" />
                Send to AI
              </button>
            </div>
          </>
        ) : (
          <div className="flex justify-center">
            <button
              onClick={handleCapture}
              disabled={!!error || starting}
              className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center hover:scale-105 active:scale-95 transition-transform disabled:opacity-30"
              data-testid="button-camera-capture"
            >
              <div className="w-14 h-14 rounded-full bg-white" />
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
