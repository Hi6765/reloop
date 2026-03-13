import { useState, useRef, useEffect, useCallback } from "react";
import { SendHorizontal, Loader2, Paperclip, X, Mic, Zap, Brain, Camera, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { VoiceOverlay, type VoicePhase } from "./voice-overlay";
import { CameraOverlay } from "./camera-overlay";
import { VideoModeOverlay } from "./video-mode-overlay";

interface ChatInputProps {
  onSend: (message: string, files?: File[]) => void;
  isLoading: boolean;
  disabled?: boolean;
  mode: string;
  onModeChange: (mode: string) => void;
  /** Latest AI response text — when this changes and voice overlay is active, it is spoken aloud */
  latestAiResponse?: string;
}

export function ChatInput({ onSend, isLoading, disabled, mode, onModeChange, latestAiResponse }: ChatInputProps) {
  const [input, setInput] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [showVoiceOverlay, setShowVoiceOverlay] = useState(false);
  const [showCameraOverlay, setShowCameraOverlay] = useState(false);
  const [showVideoMode, setShowVideoMode] = useState(false);
  const [voicePhase, setVoicePhase] = useState<VoicePhase>("listening");
  const [voiceTranscript, setVoiceTranscript] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const spokenResponseRef = useRef<string>("");
  const voiceOverlayRef = useRef(showVoiceOverlay);

  useEffect(() => { voiceOverlayRef.current = showVoiceOverlay; }, [showVoiceOverlay]);

  // ── Speech recognition setup ──────────────────────────────────────────────
  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.start();
      setVoicePhase("listening");
    } catch (_) {}
  }, []);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "en-US";

    rec.onresult = (event: any) => {
      const transcript = event.results[0]?.[0]?.transcript || "";
      if (!transcript.trim()) return;

      setVoiceTranscript(transcript);

      if (voiceOverlayRef.current) {
        setVoicePhase("thinking");
        onSend(transcript);
      } else {
        setInput(prev => prev + transcript);
        setTimeout(() => {
          if (textareaRef.current?.value.trim()) handleSubmit();
        }, 800);
      }
    };

    rec.onend = () => {
      // Only auto-restart if still in overlay AND not currently thinking/speaking
      // (those phases restart manually after TTS finishes)
    };

    rec.onerror = (event: any) => {
      if (event.error !== "no-speech") {
        console.error("Speech recognition error:", event.error);
      }
      if (voiceOverlayRef.current && event.error === "no-speech") {
        // Restart on silence
        setTimeout(() => { if (voiceOverlayRef.current) startListening(); }, 300);
      }
    };

    recognitionRef.current = rec;
  }, []);

  // ── Text-to-speech: fire when latestAiResponse changes in voice mode ──────
  useEffect(() => {
    if (!showVoiceOverlay) return;
    if (!latestAiResponse) return;
    if (latestAiResponse === spokenResponseRef.current) return;

    spokenResponseRef.current = latestAiResponse;

    // Stop any ongoing listening before speaking
    try { recognitionRef.current?.stop(); } catch (_) {}
    window.speechSynthesis.cancel();

    setVoicePhase("speaking");
    setVoiceTranscript("");

    const utterance = new SpeechSynthesisUtterance(latestAiResponse);
    utterance.rate = 1.05;
    utterance.pitch = 0.9;

    utterance.onend = () => {
      if (voiceOverlayRef.current) {
        setTimeout(startListening, 400);
      }
    };

    utterance.onerror = () => {
      if (voiceOverlayRef.current) setTimeout(startListening, 400);
    };

    // SpeechSynthesis needs a tiny delay after cancel()
    setTimeout(() => window.speechSynthesis.speak(utterance), 100);
  }, [latestAiResponse, showVoiceOverlay, startListening]);

  // ── When loading state finishes and we're in voice mode, phase transitions to speaking ──
  useEffect(() => {
    if (showVoiceOverlay && !isLoading && voicePhase === "thinking") {
      // The latestAiResponse effect will handle the TTS; just stay in thinking until it fires
    }
  }, [isLoading, showVoiceOverlay, voicePhase]);

  // ── Open / close voice overlay ────────────────────────────────────────────
  const openVoiceOverlay = () => {
    if (!recognitionRef.current) return;
    window.speechSynthesis.cancel();
    spokenResponseRef.current = "";
    setVoiceTranscript("");
    setShowVoiceOverlay(true);
    setVoicePhase("listening");
    setTimeout(startListening, 150);
  };

  const closeVoiceOverlay = () => {
    setShowVoiceOverlay(false);
    try { recognitionRef.current?.stop(); } catch (_) {}
    window.speechSynthesis.cancel();
    setVoiceTranscript("");
    setVoicePhase("listening");
  };

  // ── Standard text input helpers ───────────────────────────────────────────
  const adjustHeight = () => {
    const ta = textareaRef.current;
    if (ta) { ta.style.height = "auto"; ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`; }
  };
  useEffect(adjustHeight, [input]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading || disabled) return;
    onSend(input, selectedFiles.length > 0 ? selectedFiles : undefined);
    setInput("");
    setSelectedFiles([]);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedFiles(prev => [...prev, ...Array.from(e.target.files || [])]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (i: number) => setSelectedFiles(prev => prev.filter((_, idx) => idx !== i));

  return (
    <div className="relative w-full max-w-3xl mx-auto space-y-2">

      <VoiceOverlay
        isOpen={showVoiceOverlay}
        phase={voicePhase}
        onClose={closeVoiceOverlay}
        transcript={voiceTranscript}
      />

      <CameraOverlay
        isOpen={showCameraOverlay}
        onClose={() => setShowCameraOverlay(false)}
        onCapture={(file, prompt) => {
          if (prompt) {
            onSend(prompt, [file]);
          } else {
            setSelectedFiles(prev => [...prev, file]);
          }
        }}
      />

      <VideoModeOverlay
        isOpen={showVideoMode}
        onClose={() => setShowVideoMode(false)}
        onSend={onSend}
        latestAiResponse={latestAiResponse}
        isLoading={isLoading}
      />

      {/* Mode selector */}
      <div className="flex items-center gap-2 mb-2 px-2">
        <button
          onClick={() => onModeChange("fast")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono border transition-all",
            mode === "fast"
              ? "bg-green-500/20 text-green-500 border-green-500/50"
              : "text-muted-foreground border-border hover:border-muted-foreground/50"
          )}
          data-testid="button-mode-fast"
        >
          <Zap className="h-3 w-3" />
          FAST_MODE
        </button>
        <button
          onClick={() => onModeChange("deep")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono border transition-all",
            mode === "deep"
              ? "bg-blue-500/20 text-blue-500 border-blue-500/50"
              : "text-muted-foreground border-border hover:border-muted-foreground/50"
          )}
          data-testid="button-mode-deep"
        >
          <Brain className="h-3 w-3" />
          DEEP_THINK
        </button>
      </div>

      {/* Attached files */}
      {selectedFiles.length > 0 && (
        <div className="flex flex-wrap gap-2 px-2">
          {selectedFiles.map((file, i) => (
            <div key={i} className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-1 text-xs">
              <Paperclip className="h-3 w-3" />
              <span className="truncate max-w-[120px]">{file.name}</span>
              <button onClick={() => removeFile(i)} className="hover:text-destructive transition-colors">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={cn(
          "relative flex items-end w-full p-2 bg-background",
          "border border-input rounded-2xl shadow-sm transition-all duration-200",
          "focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/5",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      >
        {/* Attach file */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading || disabled}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ml-1",
            "text-muted-foreground hover:text-foreground hover:bg-muted hover:scale-105 active:scale-95",
            "disabled:text-muted-foreground disabled:scale-100 disabled:cursor-not-allowed"
          )}
          data-testid="button-attach-file"
        >
          <Paperclip className="h-5 w-5" />
        </button>
        <input ref={fileInputRef} type="file" multiple onChange={handleFileSelect} className="hidden" disabled={isLoading || disabled} />

        {/* Voice button */}
        <button
          type="button"
          onClick={openVoiceOverlay}
          disabled={isLoading || disabled || !recognitionRef.current}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
            "text-muted-foreground hover:text-foreground hover:bg-muted hover:scale-105 active:scale-95",
            "disabled:text-muted-foreground/30 disabled:scale-100 disabled:cursor-not-allowed"
          )}
          title="Open voice conversation"
          data-testid="button-voice-input"
        >
          <Mic className="h-5 w-5" />
        </button>

        {/* Camera button */}
        <button
          type="button"
          onClick={() => setShowCameraOverlay(true)}
          disabled={isLoading || disabled}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
            "text-muted-foreground hover:text-foreground hover:bg-muted hover:scale-105 active:scale-95",
            "disabled:text-muted-foreground/30 disabled:scale-100 disabled:cursor-not-allowed"
          )}
          title="Take a photo for AI analysis"
          data-testid="button-camera"
        >
          <Camera className="h-5 w-5" />
        </button>

        {/* Video mode button */}
        <button
          type="button"
          onClick={() => setShowVideoMode(true)}
          disabled={isLoading || disabled}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
            "text-muted-foreground hover:text-foreground hover:bg-muted hover:scale-105 active:scale-95",
            "disabled:text-muted-foreground/30 disabled:scale-100 disabled:cursor-not-allowed"
          )}
          title="Live video + voice conversation"
          data-testid="button-video-mode"
        >
          <Video className="h-5 w-5" />
        </button>

        {/* Text area */}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask anything..."
          disabled={isLoading || disabled}
          rows={1}
          className="flex-1 min-h-[44px] max-h-[120px] w-full resize-none bg-transparent px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed"
          data-testid="input-message"
        />

        {/* Send */}
        <button
          type="submit"
          disabled={!input.trim() || isLoading || disabled}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200 mb-1 mr-1",
            "bg-primary text-primary-foreground shadow-md",
            "hover:bg-primary/90 hover:scale-105 active:scale-95",
            "disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none disabled:scale-100 disabled:cursor-not-allowed"
          )}
          data-testid="button-send"
        >
          {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <SendHorizontal className="h-5 w-5" />}
        </button>
      </form>

      <div className="absolute -bottom-6 left-0 right-0 text-center">
        <p className="text-[10px] text-muted-foreground/60">AI can make mistakes. Check important info.</p>
      </div>
    </div>
  );
}
