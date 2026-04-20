import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Send, Bot, Loader2, Volume2, VolumeX } from "lucide-react";

export default function OverlayPage() {
  const [cid, setCid] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [lastAiText, setLastAiText] = useState("M.O.D.E. is ready. Speak or type your message.");
  const [isThinking, setIsThinking] = useState(false);
  const recognitionRef = useRef<any>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.title = "M.O.D.E. Overlay";

    const params = new URLSearchParams(window.location.search);
    const cidParam = params.get("cid");
    if (cidParam) {
      setCid(Number(cidParam));
    } else {
      fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Screen Share Chat" }),
      })
        .then(r => r.json())
        .then(c => setCid(c.id));
    }

    const bc = new BroadcastChannel("mode_overlay");
    channelRef.current = bc;
    bc.onmessage = (e) => {
      if (e.data.type === "conversation") setCid(e.data.id);
    };

    return () => bc.close();
  }, []);

  const speakText = (text: string) => {
    if (isMuted) return;
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const stripped = text.replace(/[#*_`~\[\]()>]/g, "").trim();
    const utter = new SpeechSynthesisUtterance(stripped);
    utter.rate = 1.05;
    utter.pitch = 1;
    window.speechSynthesis.speak(utter);
  };

  const sendMessage = async (content: string) => {
    if (!content.trim() || !cid || isSending) return;
    const msg = content.trim();
    setText("");
    setIsSending(true);
    setIsThinking(true);
    setLastAiText("Thinking…");
    try {
      const res = await fetch(`/api/conversations/${cid}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: msg }),
      });
      const aiMsg = await res.json();
      const aiText = aiMsg?.content || "No response received.";
      setLastAiText(aiText);
      speakText(aiText);
      channelRef.current?.postMessage({ type: "message_sent", cid });
    } catch {
      setLastAiText("Connection error. Please try again.");
    } finally {
      setIsSending(false);
      setIsThinking(false);
      inputRef.current?.focus();
    }
  };

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      alert("Speech recognition not supported in this browser. Please use Chrome.");
      return;
    }
    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (e: any) => {
      const transcript = e.results[0][0].transcript;
      sendMessage(transcript);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#070b14",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        fontFamily: "'JetBrains Mono', 'Fira Mono', 'Courier New', monospace",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 480,
          background: "#0d1526",
          border: "1px solid rgba(0,200,255,0.18)",
          borderRadius: 20,
          boxShadow: "0 0 40px rgba(0,200,255,0.08), 0 0 1px rgba(0,200,255,0.3)",
          overflow: "hidden",
        }}
      >
        {/* Header strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 16px",
            borderBottom: "1px solid rgba(0,200,255,0.1)",
            background: "rgba(0,0,0,0.4)",
          }}
        >
          <Bot size={14} color="#00c8ff" />
          <span style={{ fontSize: 11, letterSpacing: "0.25em", color: "#00c8ff", fontWeight: 700 }}>
            M.O.D.E.
          </span>
          <span style={{ fontSize: 9, letterSpacing: "0.2em", color: "#0a3a4a", marginLeft: 4 }}>
            SCREEN SHARE OVERLAY
          </span>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: "#ef4444",
                display: "inline-block",
                animation: "pulse 1.5s infinite",
              }}
            />
            <span style={{ fontSize: 9, letterSpacing: "0.15em", color: "#ef4444" }}>LIVE</span>
          </div>
        </div>

        {/* AI Response area */}
        <div
          style={{
            padding: "14px 16px",
            minHeight: 70,
            maxHeight: 120,
            overflowY: "auto",
          }}
        >
          {isThinking ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Loader2 size={12} color="#00c8ff" style={{ animation: "spin 1s linear infinite" }} />
              <span style={{ fontSize: 11, color: "rgba(0,200,255,0.5)", letterSpacing: "0.1em" }}>
                PROCESSING…
              </span>
            </div>
          ) : (
            <p style={{ fontSize: 11, color: "rgba(0,200,255,0.8)", lineHeight: 1.6, margin: 0 }}>
              {lastAiText}
            </p>
          )}
        </div>

        {/* Input row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 12px",
            borderTop: "1px solid rgba(0,200,255,0.08)",
            background: "rgba(0,0,0,0.2)",
          }}
        >
          {/* Mute TTS */}
          <button
            onClick={() => { setIsMuted(m => !m); window.speechSynthesis?.cancel(); }}
            title={isMuted ? "Unmute voice" : "Mute voice"}
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              border: `1px solid ${isMuted ? "rgba(239,68,68,0.5)" : "rgba(0,200,255,0.25)"}`,
              background: isMuted ? "rgba(239,68,68,0.1)" : "transparent",
              color: isMuted ? "#ef4444" : "rgba(0,200,255,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>

          {/* Mic */}
          <button
            onClick={toggleMic}
            title={isListening ? "Stop listening" : "Speak to M.O.D.E."}
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              border: isListening
                ? "1px solid rgba(239,68,68,0.7)"
                : "1px solid rgba(0,200,255,0.3)",
              background: isListening
                ? "rgba(239,68,68,0.15)"
                : "rgba(0,200,255,0.05)",
              color: isListening ? "#ef4444" : "#00c8ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
              boxShadow: isListening ? "0 0 12px rgba(239,68,68,0.3)" : "0 0 8px rgba(0,200,255,0.1)",
            }}
          >
            {isListening ? <MicOff size={15} /> : <Mic size={15} />}
          </button>

          {/* Text input */}
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage(text);
              }
            }}
            placeholder={isListening ? "Listening…" : "Type a message…"}
            disabled={isSending || isListening}
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              fontSize: 11,
              color: "#e2f6ff",
              fontFamily: "inherit",
              letterSpacing: "0.04em",
            }}
          />

          {/* Send */}
          <button
            onClick={() => sendMessage(text)}
            disabled={isSending || !text.trim()}
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              border: "1px solid rgba(0,200,255,0.3)",
              background: text.trim() && !isSending ? "rgba(0,200,255,0.1)" : "transparent",
              color: "#00c8ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: text.trim() && !isSending ? "pointer" : "not-allowed",
              opacity: text.trim() && !isSending ? 1 : 0.3,
              flexShrink: 0,
            }}
          >
            {isSending ? <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> : <Send size={13} />}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(0,200,255,0.2); border-radius: 2px; }
      `}</style>
    </div>
  );
}
