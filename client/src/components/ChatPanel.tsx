import { useState, useRef, useEffect } from "react";
import { MessageCircle, Send, X, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChatMessage, FlyingEmojiItem } from "@/lib/chat";

export type { ChatMessage, FlyingEmojiItem };

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '👏'];
const THROWABLES = ['🍅', '🥚', '💩', '💥', '⚡', '🌟', '🥊', '🎯', '🧨', '🪃'];

interface Props {
  messages: ChatMessage[];
  playerId: string;
  players: Array<{ id: string; name: string; color?: string }>;
  onSend: (opts: { text?: string; reaction?: string; throwItem?: { emoji: string; targetId: string; targetName: string } }) => void;
  flyingEmojis: FlyingEmojiItem[];
  onFlyingDone: (id: string) => void;
}

function colorToHex(color: string): string {
  const map: Record<string, string> = {
    red: "#ef4444", blue: "#3b82f6", green: "#22c55e", yellow: "#eab308",
    purple: "#a855f7", orange: "#f97316", pink: "#ec4899", teal: "#14b8a6",
    indigo: "#6366f1", lime: "#84cc16", amber: "#f59e0b", cyan: "#06b6d4",
  };
  return map[color] || "#6366f1";
}

export default function ChatPanel({ messages, playerId, players, onSend, flyingEmojis, onFlyingDone }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [throwMode, setThrowMode] = useState(false);
  const [throwEmoji, setThrowEmoji] = useState('🍅');
  const [throwTarget, setThrowTarget] = useState('');
  const [unread, setUnread] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevLenRef = useRef(0);

  useEffect(() => {
    if (messages.length > prevLenRef.current && !open) {
      setUnread(n => n + (messages.length - prevLenRef.current));
    }
    prevLenRef.current = messages.length;
  }, [messages.length, open]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    }
  }, [open, messages.length]);

  const others = players.filter(p => p.id !== playerId);

  function handleSend() {
    if (!text.trim()) return;
    onSend({ text: text.trim() });
    setText('');
  }

  function handleThrow() {
    const target = others.find(p => p.id === throwTarget) || others[0];
    if (!target) return;
    onSend({ throwItem: { emoji: throwEmoji, targetId: target.id, targetName: target.name } });
    setThrowMode(false);
  }

  return (
    <>
      {flyingEmojis.map(fe => (
        <FlyingEmojiAnim key={fe.id} {...fe} onDone={() => onFlyingDone(fe.id)} />
      ))}

      <button
        onClick={() => setOpen(o => !o)}
        data-testid="button-chat-toggle"
        className="fixed bottom-4 right-4 z-40 w-12 h-12 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:scale-110 transition-transform"
      >
        <MessageCircle className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] font-bold flex items-center justify-center text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed bottom-20 right-4 z-40 w-80 max-h-[70vh] flex flex-col bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="font-bold text-sm">Chat 💬</span>
            <button onClick={() => setOpen(false)} className="p-1 hover:text-destructive transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[100px]">
            {messages.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-6">No messages yet. Say hi! 👋</p>
            )}
            {messages.map(m => (
              <div key={m.id} className={`flex gap-2 ${m.fromId === playerId ? 'flex-row-reverse' : ''}`}>
                <div
                  className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-bold text-white"
                  style={{ background: colorToHex(m.fromColor) }}
                >
                  {m.fromName[0]?.toUpperCase()}
                </div>
                <div className={`max-w-[70%] flex flex-col gap-0.5 ${m.fromId === playerId ? 'items-end' : 'items-start'}`}>
                  <span className="text-[10px] text-muted-foreground px-1">{m.fromName}</span>
                  {m.text && (
                    <div className={`px-3 py-1.5 rounded-2xl text-sm leading-snug ${m.fromId === playerId ? 'bg-primary text-primary-foreground rounded-br-none' : 'bg-muted rounded-bl-none'}`}>
                      {m.text}
                    </div>
                  )}
                  {m.reaction && <div className="text-2xl leading-none px-1">{m.reaction}</div>}
                  {m.throwItem && (
                    <div className="bg-amber-500/20 border border-amber-500/30 rounded-lg px-2 py-1 text-xs text-amber-300">
                      {m.throwItem.emoji} → {m.throwItem.targetName}!
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="px-3 py-2 border-t border-border flex gap-1 flex-wrap">
            {QUICK_REACTIONS.map(emoji => (
              <button key={emoji} onClick={() => onSend({ reaction: emoji })}
                className="text-lg hover:scale-125 transition-transform leading-none"
                data-testid={`reaction-${emoji}`}
              >{emoji}</button>
            ))}
          </div>

          {throwMode ? (
            <div className="px-3 pb-3 border-t border-border pt-2 space-y-2">
              <p className="text-xs text-muted-foreground">🎯 Pick emoji &amp; target:</p>
              <div className="flex flex-wrap gap-1">
                {THROWABLES.map(e => (
                  <button key={e} onClick={() => setThrowEmoji(e)}
                    className={`text-xl hover:scale-125 transition-transform ${throwEmoji === e ? 'scale-125 ring-1 ring-primary rounded-sm' : ''}`}
                  >{e}</button>
                ))}
              </div>
              {others.length > 0 && (
                <select
                  value={throwTarget || others[0]?.id}
                  onChange={e => setThrowTarget(e.target.value)}
                  className="w-full px-2 py-1 text-sm bg-muted rounded-lg border border-border text-foreground"
                >
                  {others.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={handleThrow}>Launch {throwEmoji}</Button>
                <Button size="sm" variant="outline" onClick={() => setThrowMode(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <div className="px-3 pb-3 border-t border-border pt-2 flex gap-2">
              <Input
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
                placeholder="Say something…"
                className="flex-1 h-8 text-sm"
                data-testid="input-chat"
              />
              <button
                onClick={() => setThrowMode(true)}
                title="Throw something!"
                className="px-2 py-1 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                data-testid="button-throw"
              >
                <Target className="h-4 w-4" />
              </button>
              <Button size="sm" onClick={handleSend} disabled={!text.trim()} className="px-2" data-testid="button-send-chat">
                <Send className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function FlyingEmojiAnim({ emoji, fromName, targetName, isTarget, onDone }: FlyingEmojiItem & { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2400);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="fixed inset-0 pointer-events-none z-50 flex flex-col items-center justify-center gap-3" aria-hidden>
      <div style={{ animation: 'flyEmoji 2.4s ease-out forwards' }} className="text-8xl select-none drop-shadow-2xl">
        {emoji}
      </div>
      <div className={`text-sm font-semibold px-4 py-1.5 rounded-full shadow-lg ${isTarget ? 'bg-red-500 text-white animate-pulse' : 'bg-black/60 text-white'}`}>
        {isTarget ? `💥 You got hit by ${fromName}!` : `${fromName} → ${targetName} 🎯`}
      </div>
    </div>
  );
}
