import { motion } from "framer-motion";
import { X, Mic, Volume2 } from "lucide-react";

export type VoicePhase = "listening" | "thinking" | "speaking";

interface VoiceOverlayProps {
  isOpen: boolean;
  phase: VoicePhase;
  onClose: () => void;
  transcript?: string;
}

export function VoiceOverlay({ isOpen, phase, onClose, transcript }: VoiceOverlayProps) {
  if (!isOpen) return null;

  const config = {
    listening: {
      color: "green",
      label: "LISTENING...",
      sub: "Speak now — I'm ready",
      icon: <Mic className="h-12 w-12 text-black" />,
      glow: "rgba(34,197,94,0.5)",
      bg: "bg-green-500",
      blur: "bg-green-500",
      dots: "bg-green-500",
      text: "text-green-500",
    },
    thinking: {
      color: "yellow",
      label: "PROCESSING...",
      sub: "Analyzing your input",
      icon: (
        <div className="flex gap-1">
          {[0, 1, 2].map(i => (
            <motion.div
              key={i}
              className="w-3 h-3 bg-black rounded-full"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.1 }}
            />
          ))}
        </div>
      ),
      glow: "rgba(234,179,8,0.5)",
      bg: "bg-yellow-400",
      blur: "bg-yellow-400",
      dots: "bg-yellow-400",
      text: "text-yellow-400",
    },
    speaking: {
      color: "blue",
      label: "SPEAKING...",
      sub: "Listening again when done",
      icon: <Volume2 className="h-12 w-12 text-black" />,
      glow: "rgba(59,130,246,0.5)",
      bg: "bg-blue-500",
      blur: "bg-blue-500",
      dots: "bg-blue-500",
      text: "text-blue-400",
    },
  }[phase];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm"
    >
      <button
        onClick={onClose}
        className="absolute top-6 right-6 p-2 text-white/50 hover:text-white transition-colors"
        data-testid="button-close-voice"
      >
        <X className="h-8 w-8" />
      </button>

      <div className="flex flex-col items-center gap-10 px-8 max-w-lg w-full">
        {/* Pulsing orb */}
        <div className="relative">
          <motion.div
            animate={{ scale: [1, 1.25, 1], opacity: [0.25, 0.55, 0.25] }}
            transition={{ duration: phase === "thinking" ? 0.6 : 2, repeat: Infinity, ease: "easeInOut" }}
            className={`absolute inset-0 ${config.blur} rounded-full blur-2xl`}
          />
          <div
            className={`relative h-32 w-32 ${config.bg} rounded-full flex items-center justify-center`}
            style={{ boxShadow: `0 0 40px ${config.glow}` }}
          >
            {config.icon}
          </div>
        </div>

        {/* Status label */}
        <div className="text-center space-y-2">
          <h2 className={`text-2xl font-mono ${config.text}`}>{config.label}</h2>
          <p className="text-white/40 font-mono text-xs uppercase tracking-widest">{config.sub}</p>
        </div>

        {/* Transcript preview */}
        {transcript && (
          <div className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 font-mono text-sm text-white/70 text-center">
            {transcript}
          </div>
        )}

        {/* Bouncing dots */}
        <div className="flex gap-2">
          {[0, 1, 2].map(i => (
            <motion.div
              key={i}
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12 }}
              className={`w-3 h-3 ${config.dots} rounded-full`}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}
