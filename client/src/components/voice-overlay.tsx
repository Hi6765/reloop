import { motion, AnimatePresence } from "framer-motion";
import { X, Mic } from "lucide-react";

interface VoiceOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onTranscript: (text: string) => void;
}

export function VoiceOverlay({ isOpen, onClose, onTranscript }: VoiceOverlayProps) {
  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm"
    >
      <button 
        onClick={onClose}
        className="absolute top-6 right-6 p-2 text-white/50 hover:text-white transition-colors"
      >
        <X className="h-8 w-8" />
      </button>

      <div className="flex flex-col items-center gap-12">
        <div className="relative">
          <motion.div
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.3, 0.6, 0.3],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="absolute inset-0 bg-green-500 rounded-full blur-2xl"
          />
          <div className="relative h-32 w-32 bg-green-500 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(34,197,94,0.5)]">
            <Mic className="h-12 w-12 text-black" />
          </div>
        </div>
        
        <div className="text-center space-y-4">
          <h2 className="text-2xl font-mono text-green-500">LISTENING...</h2>
          <p className="text-white/40 font-mono text-sm uppercase tracking-widest">Continuous Voice Interface Active</p>
        </div>

        {/* Bouncing dots animation */}
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              animate={{
                y: [0, -10, 0],
              }}
              transition={{
                duration: 0.6,
                repeat: Infinity,
                delay: i * 0.1,
              }}
              className="w-3 h-3 bg-green-500 rounded-full"
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}
