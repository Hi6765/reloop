import { useEffect, useRef, useState, useCallback } from "react";
import { useMessages, useSendMessage, useCreateConversation, useConversations } from "@/hooks/use-messages";
import { ChatInput } from "@/components/chat-input";
import { MessageBubble } from "@/components/message-bubble";
import { Bot, Clapperboard, Monitor, MonitorOff } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { playDing } from "@/lib/sounds";

const VIDEO_DURATIONS = [1, 2, 5, 10, 15, 30, 45, 60] as const;
type VideoDuration = typeof VIDEO_DURATIONS[number];

interface HomeProps {
  conversationId: number | null;
}

export default function Home({ conversationId }: HomeProps) {
  if (!conversationId) {
    return (
      <div className="flex h-full w-full flex-col bg-background relative overflow-hidden">
        <header className="sticky top-0 z-10 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
          <div className="flex h-14 items-center px-4 md:px-6 max-w-3xl mx-auto gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20 border border-primary/40">
              <Bot className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h1 className="text-sm font-mono font-bold tracking-[0.2em] text-primary">M.O.D.E.</h1>
              <p className="text-[10px] font-mono text-muted-foreground tracking-widest">MULTI-OPERATIONAL DIGITAL ENGINE</p>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto flex items-center justify-center p-8">
          <div className="space-y-4 text-center max-w-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mx-auto w-24 h-24 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center shadow-[0_0_40px_rgba(0,200,255,0.15)]"
            >
              <Bot className="h-12 w-12 text-primary" />
            </motion.div>
            <h2 className="text-lg font-mono font-bold text-foreground tracking-widest">SYSTEM READY</h2>
            <p className="text-sm text-muted-foreground font-mono">Select a conversation or start a new chat.</p>
          </div>
        </main>
      </div>
    );
  }

  return <ChatWindow conversationId={conversationId} />;
}

function ChatWindow({ conversationId }: { conversationId: number }) {
  const { data: messages = [], isLoading, isError } = useMessages(conversationId);
  const { mutate: sendMessage, isPending } = useSendMessage(conversationId);
  const { data: conversations = [] } = useConversations();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [latestAiResponse, setLatestAiResponse] = useState<string | undefined>(undefined);
  const [videoDuration, setVideoDuration] = useState<VideoDuration>(15);
  const [showVideoOptions, setShowVideoOptions] = useState(false);

  // Screen share state
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);

  const currentConversation = conversations.find(c => c.id === conversationId);
  const mode = currentConversation?.mode || "fast";

  const handleModeChange = async (newMode: string) => {
    await fetch(`/api/conversations/${conversationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: newMode }),
    });
    queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
  };

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isPending]);

  // Pipe screen share to video element
  useEffect(() => {
    if (screenVideoRef.current && screenStream) {
      screenVideoRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

  const handleSend = (content: string, files?: File[]) => {
    const orientation = localStorage.getItem("videoOrientation") || "landscape";
    const taggedContent = `[VIDEO_LENGTH:${videoDuration}][VIDEO_ORIENTATION:${orientation}] ${content}`;
    playDing("send");
    sendMessage({ content: taggedContent, files }, {
      onSuccess: (aiMsg) => {
        setLatestAiResponse(aiMsg.content);
        playDing("receive");
      },
    });
  };

  const startScreenShare = useCallback(async () => {
    try {
      const stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: false });
      stream.getVideoTracks()[0].addEventListener("ended", () => setScreenStream(null));
      setScreenStream(stream);
    } catch (_) {}
  }, []);

  const stopScreenShare = useCallback(() => {
    screenStream?.getTracks().forEach(t => t.stop());
    setScreenStream(null);
  }, [screenStream]);

  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Bot className="h-10 w-10 text-primary animate-pulse" />
          <p className="text-xs font-mono text-muted-foreground animate-pulse tracking-widest">LOADING…</p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background p-4">
        <div className="max-w-md text-center space-y-4">
          <h2 className="text-xl font-bold text-destructive font-mono">CONNECTION ERROR</h2>
          <p className="text-muted-foreground text-sm">Unable to load messages. Please check your connection.</p>
        </div>
      </div>
    );
  }

  const isEmpty = messages.length === 0;

  return (
    <div className="flex h-full w-full flex-col bg-background relative overflow-hidden">
      {/* Nebula glow overlay */}
      <div className="absolute inset-0 z-0 space-glow pointer-events-none" />

      {/* Header */}
      <header className="sticky top-0 z-10 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="flex h-14 items-center justify-between px-4 md:px-6 max-w-3xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20 border border-primary/40 shadow-[0_0_12px_rgba(0,200,255,0.2)]">
              <Bot className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h1 className="text-sm font-mono font-bold tracking-[0.2em] text-primary leading-none">M.O.D.E.</h1>
              <p className="text-[9px] font-mono text-muted-foreground tracking-widest leading-none mt-0.5">MULTI-OPERATIONAL DIGITAL ENGINE</p>
            </div>
          </div>

          {/* Screen Share button */}
          <button
            onClick={screenStream ? stopScreenShare : startScreenShare}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors",
              screenStream
                ? "border-destructive/60 text-destructive bg-destructive/10 hover:bg-destructive/20"
                : "border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
            )}
            data-testid="button-screen-share"
            title={screenStream ? "Stop sharing" : "Share screen"}
          >
            {screenStream ? (
              <><MonitorOff className="h-3.5 w-3.5" /> Stop Share</>
            ) : (
              <><Monitor className="h-3.5 w-3.5" /> Share Screen</>
            )}
          </button>
        </div>
      </header>

      {/* Screen share preview */}
      {screenStream && (
        <div className="sticky top-14 z-10 px-4 py-2 bg-background/90 border-b border-destructive/30">
          <div className="max-w-3xl mx-auto">
            <div className="relative rounded-lg overflow-hidden border border-destructive/40 bg-black" style={{ aspectRatio: "16/9", maxHeight: 160 }}>
              <video
                ref={screenVideoRef}
                autoPlay
                muted
                className="w-full h-full object-contain"
                data-testid="video-screen-share"
              />
              <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-destructive/80 px-2 py-0.5 rounded text-[10px] font-mono text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse inline-block" />
                SHARING
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <main className="flex-1 overflow-y-auto z-0 px-2 sm:px-4">
        <div className="flex min-h-full flex-col py-6">
          {isEmpty ? (
            <div className="flex flex-1 flex-col items-center justify-center space-y-6 text-center p-8 mt-4 sm:mt-12">
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative w-24 h-24 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center shadow-[0_0_50px_rgba(0,200,255,0.18)]"
              >
                <Bot className="h-12 w-12 text-primary" />
                <div className="absolute inset-0 rounded-full border border-primary/20 animate-ping" style={{ animationDuration: "3s" }} />
              </motion.div>
              <div className="space-y-2 max-w-sm">
                <h2 className="text-lg font-mono font-bold tracking-widest text-foreground">ONLINE — AWAITING INPUT</h2>
                <p className="text-sm text-muted-foreground font-mono leading-relaxed">
                  I am M.O.D.E. — your Multi-Operational Digital Engine. How can I assist?
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg mt-4">
                {[
                  "Explain black holes",
                  "Write a Python script",
                  "Generate a space image",
                  "Create a 10-second video",
                ].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => handleSend(suggestion)}
                    className="flex items-center justify-center rounded-lg border border-border/60 bg-card/50 p-3 text-xs font-mono text-muted-foreground hover:border-primary/50 hover:text-primary hover:bg-primary/5 transition-all"
                    data-testid={`button-suggestion-${suggestion.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col space-y-6 pb-4">
              <AnimatePresence initial={false}>
                {messages.map((message, index) => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    isLast={index === messages.length - 1}
                    mode={mode}
                  />
                ))}
              </AnimatePresence>

              {isPending && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex w-full gap-4 md:max-w-3xl md:mx-auto p-4 md:p-6"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 shadow-[0_0_10px_rgba(0,200,255,0.15)]">
                    <Bot className="h-4 w-4 text-primary animate-pulse" />
                  </div>
                  <div className="flex items-center gap-1 h-10">
                    {["-0.3s", "-0.15s", "0s"].map((delay, i) => (
                      <div
                        key={i}
                        className="w-2 h-2 bg-primary/60 rounded-full animate-bounce"
                        style={{ animationDelay: delay }}
                      />
                    ))}
                  </div>
                </motion.div>
              )}

              <div ref={messagesEndRef} className="h-4" />
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-background/80 backdrop-blur-lg pb-6 pt-2 px-4 z-10 border-t border-border/40">
        <div className="max-w-3xl mx-auto space-y-1.5">
          {/* Video duration selector */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowVideoOptions(v => !v)}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors",
                showVideoOptions
                  ? "border-primary/60 text-primary bg-primary/10"
                  : "border-border text-muted-foreground hover:border-primary/40 hover:text-primary"
              )}
              data-testid="button-video-duration-toggle"
              title="Video length"
            >
              <Clapperboard className="h-3 w-3" />
              VIDEO: {videoDuration}s
            </button>

            {showVideoOptions && (
              <div className="flex items-center gap-1 flex-wrap">
                {VIDEO_DURATIONS.map(d => (
                  <button
                    key={d}
                    onClick={() => { setVideoDuration(d); setShowVideoOptions(false); }}
                    className={cn(
                      "px-2 py-0.5 rounded text-[11px] font-mono border transition-colors",
                      d === videoDuration
                        ? "border-primary text-primary bg-primary/10"
                        : "border-border text-muted-foreground hover:border-primary/40 hover:text-primary"
                    )}
                    data-testid={`button-video-duration-${d}`}
                  >
                    {d}s
                  </button>
                ))}
              </div>
            )}
          </div>

          <ChatInput
            onSend={handleSend}
            isLoading={isPending}
            disabled={isLoading || isError}
            mode={mode}
            onModeChange={handleModeChange}
            latestAiResponse={latestAiResponse}
          />
        </div>
      </footer>
    </div>
  );
}
