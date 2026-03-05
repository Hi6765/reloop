import { useState, useRef, useEffect } from "react";
import { SendHorizontal, Loader2, Paperclip, X, Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatInputProps {
  onSend: (message: string, files?: File[]) => void;
  isLoading: boolean;
  disabled?: boolean;
}

export function ChatInput({ onSend, isLoading, disabled }: ChatInputProps) {
  const [input, setInput] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event: any) => {
        let interimTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            setInput(prev => prev + event.results[i][0].transcript);
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
      };

      recognitionRef.current.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsRecording(false);
      };
    }
  }, []);

  const toggleRecording = () => {
    if (!recognitionRef.current) return;

    if (isRecording) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
      setIsRecording(true);
    }
  };

  const adjustHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [input]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading || disabled) return;
    
    onSend(input, selectedFiles.length > 0 ? selectedFiles : undefined);
    setInput("");
    setSelectedFiles([]);
    
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setSelectedFiles(prev => [...prev, ...files]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="relative w-full max-w-3xl mx-auto space-y-2">
      {/* File list */}
      {selectedFiles.length > 0 && (
        <div className="flex flex-wrap gap-2 px-2">
          {selectedFiles.map((file, index) => (
            <div key={index} className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-1 text-xs">
              <Paperclip className="h-3 w-3" />
              <span className="truncate max-w-[120px]">{file.name}</span>
              <button
                onClick={() => removeFile(index)}
                className="hover:text-destructive transition-colors"
              >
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
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading || disabled}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
            "text-muted-foreground hover:text-foreground",
            "hover:bg-muted hover:scale-105 active:scale-95",
            "disabled:text-muted-foreground disabled:scale-100 disabled:cursor-not-allowed",
            "ml-1"
          )}
          data-testid="button-attach-file"
        >
          <Paperclip className="h-5 w-5" />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          disabled={isLoading || disabled}
        />

        <button
          type="button"
          onClick={toggleRecording}
          disabled={isLoading || disabled || !recognitionRef.current}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
            isRecording ? "text-destructive animate-pulse" : "text-muted-foreground hover:text-foreground",
            "hover:bg-muted hover:scale-105 active:scale-95",
            "disabled:text-muted-foreground/30 disabled:scale-100 disabled:cursor-not-allowed"
          )}
          title={recognitionRef.current ? (isRecording ? "Stop recording" : "Start voice typing") : "Speech recognition not supported"}
          data-testid="button-voice-input"
        >
          {isRecording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={isRecording ? "Listening..." : "Ask anything..."}
          disabled={isLoading || disabled}
          rows={1}
          className="flex-1 min-h-[44px] max-h-[120px] w-full resize-none bg-transparent px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed"
          data-testid="input-message"
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading || disabled}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
            "bg-primary text-primary-foreground shadow-md",
            "hover:bg-primary/90 hover:scale-105 active:scale-95",
            "disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none disabled:scale-100 disabled:cursor-not-allowed",
            "mb-1 mr-1"
          )}
          data-testid="button-send"
        >
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <SendHorizontal className="h-5 w-5" />
          )}
        </button>
      </form>
      <div className="absolute -bottom-6 left-0 right-0 text-center">
        <p className="text-[10px] text-muted-foreground/60">
          AI can make mistakes. Check important info.
        </p>
      </div>
    </div>
  );
}
