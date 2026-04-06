import { useEffect, useRef, useState } from "react";
import { useMessages, useSendMessage, useCreateConversation, useConversations } from "@/hooks/use-messages";
import { ChatInput } from "@/components/chat-input";
import { MessageBubble } from "@/components/message-bubble";
import { Bot, Sparkles, Clapperboard } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const VIDEO_DURATIONS = [1, 2, 5, 10, 15, 30, 45, 60] as const;
type VideoDuration = typeof VIDEO_DURATIONS[number];

interface HomeProps {
  conversationId: number | null;
}

export default function Home({ conversationId }: HomeProps) {
  const { mutate: createConversation } = useCreateConversation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // If no conversation selected, show empty state
  if (!conversationId) {
    return (
      <div className="flex h-full w-full flex-col bg-background relative overflow-hidden font-sans">
        <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-background to-background pointer-events-none" />

        <header className="sticky top-0 z-10 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
          <div className="flex h-14 items-center justify-between px-4 md:px-6 max-w-3xl mx-auto">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                <Sparkles className="h-4 w-4" />
              </div>
              <h1 className="text-sm font-semibold tracking-tight">AI Assistant</h1>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto z-0 px-2 sm:px-4">
          <div className="flex min-h-full flex-col py-6 items-center justify-center space-y-6 text-center p-8">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-primary/20 to-secondary border border-primary/10 shadow-xl"
            >
              <Bot className="h-10 w-10 text-primary" />
            </motion.div>
            <div className="space-y-2 max-w-sm">
              <h2 className="text-xl font-semibold tracking-tight">Select a conversation</h2>
              <p className="text-sm text-muted-foreground">Click "New Chat" in the sidebar to start chatting with the AI assistant</p>
            </div>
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

  // Track the latest AI response directly from mutation success for reliable TTS
  const [latestAiResponse, setLatestAiResponse] = useState<string | undefined>(undefined);
  const [videoDuration, setVideoDuration] = useState<VideoDuration>(15);
  const [showVideoOptions, setShowVideoOptions] = useState(false);
  
  const currentConversation = conversations.find(c => c.id === conversationId);
  const mode = currentConversation?.mode || "fast";

  const handleModeChange = async (newMode: string) => {
    await fetch(`/api/conversations/${conversationId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: newMode })
    });
    queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isPending]);

  const handleSend = (content: string, files?: File[]) => {
    // Always include video duration so server can use it if this is a video request
    const taggedContent = `[VIDEO_LENGTH:${videoDuration}] ${content}`;
    sendMessage({ content: taggedContent, files }, {
      onSuccess: (aiMsg) => {
        setLatestAiResponse(aiMsg.content);
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
            <Bot className="h-8 w-8 text-primary animate-pulse" />
          </div>
          <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading chat...</p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background p-4">
        <div className="max-w-md text-center space-y-4">
          <h2 className="text-xl font-bold text-destructive">Connection Error</h2>
          <p className="text-muted-foreground">Unable to load messages. Please check your connection and try again.</p>
        </div>
      </div>
    );
  }

  const isEmpty = messages.length === 0;

  return (
    <div className="flex h-full w-full flex-col bg-background relative overflow-hidden font-sans">
      <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-background to-background pointer-events-none" />

      <header className="sticky top-0 z-10 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="flex h-14 items-center justify-between px-4 md:px-6 max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <h1 className="text-sm font-semibold tracking-tight">AI Assistant</h1>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto z-0 px-2 sm:px-4">
        <div className="flex min-h-full flex-col py-6">
          {isEmpty ? (
            <div className="flex flex-1 flex-col items-center justify-center space-y-6 text-center p-8 mt-10 sm:mt-20">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-primary/20 to-secondary border border-primary/10 shadow-xl"
              >
                <Bot className="h-10 w-10 text-primary" />
              </motion.div>
              <div className="space-y-2 max-w-sm">
                <h2 className="text-xl font-semibold tracking-tight">How can I help you today?</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  I can help you write code, draft emails, analyze data, or just have a conversation. You can also attach files!
                </p>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg mt-8">
                {["Summarize this article", "Write a Python script", "Explain quantum physics", "Draft a warm email"].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => handleSend(suggestion)}
                    className="flex items-center justify-center rounded-xl border border-border/60 bg-card p-3 text-sm text-muted-foreground hover:border-primary/50 hover:bg-accent/50 hover:text-foreground transition-all duration-200"
                    data-testid={`button-suggestion-${suggestion.toLowerCase().replace(/\s+/g, '-')}`}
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
                  <div className="flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full border border-border bg-background shadow-sm">
                    <Bot className="h-4 w-4 animate-pulse text-muted-foreground" />
                  </div>
                  <div className="flex items-center space-x-1 h-10">
                    <div className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                    <div className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                    <div className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce"></div>
                  </div>
                </motion.div>
              )}
              
              <div ref={messagesEndRef} className="h-4" />
            </div>
          )}
        </div>
      </main>

      <footer className="w-full bg-background/80 backdrop-blur-lg pb-6 pt-2 px-4 z-10">
        <div className="max-w-3xl mx-auto space-y-1.5">
          {/* Video duration selector */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowVideoOptions(v => !v)}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors",
                showVideoOptions
                  ? "border-primary/60 text-primary bg-primary/10"
                  : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
              data-testid="button-video-duration-toggle"
              title="Video length"
            >
              <Clapperboard className="h-3 w-3" />
              Video: {videoDuration}s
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
                        : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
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
