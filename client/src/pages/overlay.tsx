import { useState, useEffect, useRef, useCallback } from "react";
import { Mic, MicOff, Bot, Loader2, Volume2, VolumeX, Send } from "lucide-react";

export default function OverlayPage() {
  const [cid, setCid] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [statusText, setStatusText] = useState("Starting…");
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognitionRef = useRef<any>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const isMutedRef = useRef(false);
  const isSendingRef = useRef(false);
  const cidRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep refs in sync
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);
  useEffect(() => { isSendingRef.current = isSending; }, [isSending]);
  useEffect(() => { cidRef.current = cid; }, [cid]);

  const startListening = useCallback(() => {
    if (isSendingRef.current) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onstart = () => {
      setIsListening(true);
      setStatusText("Listening…");
    };

    recognition.onresult = (e: any) => {
      const transcript = e.results[0][0].transcript;
      setIsListening(false);
      sendMessage(transcript);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setStatusText("Ready — tap mic or type");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (_) {}
  }, []);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
    setStatusText("Ready — tap mic or type");
  }, []);

  const speakText = useCallback((aiText: string, onDone?: () => void) => {
    if (!window.speechSynthesis) { onDone?.(); return; }
    window.speechSynthesis.cancel();

    const stripped = aiText.replace(/[#*_`~\[\]()>]/g, "").trim();
    const utter = new SpeechSynthesisUtterance(stripped);
    utter.rate = 1.05;
    utter.pitch = 1;

    // Load saved voice
    const savedVoice = localStorage.getItem("ttsVoiceName");
    if (savedVoice) {
      const voice = window.speechSynthesis.getVoices().find(v => v.name === savedVoice);
      if (voice) utter.voice = voice;
    }

    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => {
      setIsSpeaking(false);
      onDone?.();
    };
    utter.onerror = () => {
      setIsSpeaking(false);
      onDone?.();
    };

    window.speechSynthesis.speak(utter);
  }, []);

  const sendMessage = useCallback(async (content: string) => {
    const currentCid = cidRef.current;
    if (!content.trim() || !currentCid || isSendingRef.current) return;

    isSendingRef.current = true;
    setIsSending(true);
    setText("");
    setStatusText("Thinking…");

    const personality = localStorage.getItem("aiPersonality") || "default";

    try {
      const res = await fetch(`/api/conversations/${currentCid}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: `[PERSONALITY:${personality}] ${content}` }),
      });
      const aiMsg = await res.json();
      const aiText = aiMsg?.content || "No response.";
      setStatusText(aiText.length > 80 ? aiText.slice(0, 77) + "…" : aiText);

      channelRef.current?.postMessage({ type: "message_sent", cid: currentCid });

      if (!isMutedRef.current) {
        speakText(aiText, () => {
          // Auto restart listening after response
          if (!isMutedRef.current) startListening();
        });
      } else {
        startListening();
      }
    } catch {
      setStatusText("Error — please try again");
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  }, [speakText, startListening]);

  // Init: load conversation + BroadcastChannel + auto-start
  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.title = "M.O.D.E.";

    const params = new URLSearchParams(window.location.search);
    const cidParam = params.get("cid");

    const init = (id: number) => {
      setCid(id);
      cidRef.current = id;
      setStatusText("Ready — listening…");
      setTimeout(() => startListening(), 600);
    };

    if (cidParam) {
      init(Number(cidParam));
    } else {
      fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Screen Share Chat" }),
      })
        .then(r => r.json())
        .then(c => init(c.id));
    }

    const bc = new BroadcastChannel("mode_overlay");
    channelRef.current = bc;
    bc.onmessage = (e) => {
      if (e.data.type === "conversation") {
        setCid(e.data.id);
        cidRef.current = e.data.id;
      }
    };

    return () => { bc.close(); window.speechSynthesis?.cancel(); };
  }, [startListening]);

  const toggleMic = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    isMutedRef.current = next;
    if (next) window.speechSynthesis?.cancel();
  };

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      background: "rgba(5, 10, 20, 0.97)",
      display: "flex",
      alignItems: "center",
      padding: "0 12px",
      gap: 10,
      fontFamily: "'JetBrains Mono','Fira Mono','Courier New',monospace",
      borderTop: "1px solid rgba(0,200,255,0.15)",
      boxShadow: "0 -4px 24px rgba(0,200,255,0.06)",
    }}>

      {/* M.O.D.E. brand + LIVE */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
        <Bot size={13} color="#00c8ff" />
        <span style={{ fontSize: 10, letterSpacing: "0.22em", color: "#00c8ff", fontWeight: 700 }}>M.O.D.E.</span>
        <span style={{
          width: 6, height: 6, borderRadius: "50%", background: "#ef4444",
          display: "inline-block",
          boxShadow: "0 0 6px rgba(239,68,68,0.8)",
          animation: "livepulse 1.5s ease-in-out infinite",
        }} />
      </div>

      {/* Mic button */}
      <button
        onClick={toggleMic}
        title={isListening ? "Stop listening" : "Start listening"}
        style={{
          width: 40, height: 40, borderRadius: "50%", border: "none", cursor: "pointer",
          background: isListening
            ? "radial-gradient(circle, rgba(239,68,68,0.3) 0%, rgba(239,68,68,0.1) 100%)"
            : "radial-gradient(circle, rgba(0,200,255,0.2) 0%, rgba(0,200,255,0.05) 100%)",
          color: isListening ? "#ff6b6b" : "#00c8ff",
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          boxShadow: isListening
            ? "0 0 0 2px rgba(239,68,68,0.4), 0 0 20px rgba(239,68,68,0.3)"
            : "0 0 0 1px rgba(0,200,255,0.25)",
          animation: isListening ? "micpulse 1s ease-in-out infinite" : "none",
          transition: "all 0.2s",
        }}
      >
        {isSending
          ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} />
          : isListening ? <MicOff size={16} /> : <Mic size={16} />
        }
      </button>

      {/* Status / AI response text */}
      <div style={{ flex: 1, overflow: "hidden" }}>
        <p style={{
          margin: 0,
          fontSize: 11,
          color: isSending ? "rgba(0,200,255,0.5)" : isSpeaking ? "#00c8ff" : "rgba(200,230,255,0.75)",
          letterSpacing: "0.03em",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          lineHeight: 1.4,
          transition: "color 0.3s",
        }}>
          {statusText}
        </p>
      </div>

      {/* Text input */}
      <div style={{
        display: "flex", alignItems: "center", gap: 6,
        background: "rgba(0,200,255,0.04)",
        border: "1px solid rgba(0,200,255,0.14)",
        borderRadius: 20, padding: "0 10px",
        height: 34, flexShrink: 0, width: 200,
      }}>
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              stopListening();
              sendMessage(text);
            }
          }}
          placeholder="Type a message…"
          disabled={isSending}
          style={{
            flex: 1, background: "transparent", border: "none", outline: "none",
            fontSize: 11, color: "#e2f6ff", fontFamily: "inherit",
          }}
        />
        <button
          onClick={() => { stopListening(); sendMessage(text); }}
          disabled={isSending || !text.trim()}
          style={{
            background: "none", border: "none", cursor: text.trim() && !isSending ? "pointer" : "default",
            color: text.trim() && !isSending ? "#00c8ff" : "rgba(0,200,255,0.25)",
            display: "flex", alignItems: "center", padding: 0,
          }}
        >
          <Send size={12} />
        </button>
      </div>

      {/* Mute TTS */}
      <button
        onClick={toggleMute}
        title={isMuted ? "Unmute voice" : "Mute voice"}
        style={{
          width: 32, height: 32, borderRadius: "50%", border: "none", cursor: "pointer",
          background: isMuted ? "rgba(239,68,68,0.12)" : "transparent",
          color: isMuted ? "#ef4444" : "rgba(0,200,255,0.45)",
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
        }}
      >
        {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
      </button>

      <style>{`
        @keyframes livepulse { 0%,100%{opacity:1;} 50%{opacity:0.25;} }
        @keyframes micpulse { 0%,100%{box-shadow:0 0 0 2px rgba(239,68,68,0.4),0 0 20px rgba(239,68,68,0.3);} 50%{box-shadow:0 0 0 4px rgba(239,68,68,0.2),0 0 30px rgba(239,68,68,0.5);} }
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        input::placeholder { color: rgba(0,200,255,0.25); }
        ::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
}
