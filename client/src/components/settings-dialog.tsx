import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Settings, Moon, Sun, Volume2, VolumeX, Tv2, Smartphone } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const PERSONALITIES = [
  { id: "default",    label: "M.O.D.E.",    desc: "Precise robotic shell",    emoji: "🤖" },
  { id: "sage",       label: "Sage",         desc: "Wise & philosophical",     emoji: "🔮" },
  { id: "buddy",      label: "Buddy",        desc: "Casual & friendly",        emoji: "😎" },
  { id: "professor",  label: "Professor",    desc: "Scholarly & detailed",     emoji: "🎓" },
  { id: "commander",  label: "Commander",    desc: "Direct & decisive",        emoji: "⚡" },
  { id: "hal",        label: "HAL",          desc: "Cryptic space AI",         emoji: "🔴" },
  { id: "aria",       label: "Aria",         desc: "Warm & empathetic",        emoji: "💙" },
] as const;

type PersonalityId = typeof PERSONALITIES[number]["id"];

export function SettingsDialog() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [fontSize, setFontSize] = useState(16);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [videoOrientation, setVideoOrientation] = useState<"landscape" | "portrait">("landscape");
  const [personality, setPersonality] = useState<PersonalityId>("default");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState("");

  useEffect(() => {
    const savedTheme = (localStorage.getItem("theme") as "light" | "dark" | null) ?? "dark";
    const savedFontSize = localStorage.getItem("fontSize");
    const savedSound = localStorage.getItem("soundEnabled");
    const savedOrientation = localStorage.getItem("videoOrientation") as "landscape" | "portrait" | null;
    const savedPersonality = (localStorage.getItem("aiPersonality") as PersonalityId | null) ?? "default";
    const savedVoice = localStorage.getItem("ttsVoiceName") ?? "";

    setTheme(savedTheme);
    applyTheme(savedTheme);
    if (savedFontSize) { const sz = Number(savedFontSize); setFontSize(sz); applyFontSize(sz); }
    setSoundEnabled(savedSound !== "false");
    if (savedOrientation) setVideoOrientation(savedOrientation);
    setPersonality(savedPersonality);
    setSelectedVoice(savedVoice);
  }, []);

  // Load TTS voices (async in some browsers)
  useEffect(() => {
    const loadVoices = () => {
      const v = window.speechSynthesis?.getVoices() ?? [];
      if (v.length) setVoices(v);
    };
    loadVoices();
    window.speechSynthesis?.addEventListener("voiceschanged", loadVoices);
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", loadVoices);
  }, []);

  const applyTheme = (t: "light" | "dark") => {
    document.documentElement.classList.toggle("dark", t === "dark");
    localStorage.setItem("theme", t);
  };

  const applyFontSize = (size: number) => {
    document.documentElement.style.fontSize = `${size}px`;
    localStorage.setItem("fontSize", String(size));
  };

  const handleThemeChange = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    applyTheme(next);
  };

  const handleFontSizeChange = (value: number[]) => {
    setFontSize(value[0]);
    applyFontSize(value[0]);
  };

  const handleSoundToggle = (val: boolean) => {
    setSoundEnabled(val);
    localStorage.setItem("soundEnabled", String(val));
  };

  const handleOrientationChange = (orientation: "landscape" | "portrait") => {
    setVideoOrientation(orientation);
    localStorage.setItem("videoOrientation", orientation);
  };

  const handlePersonalityChange = (id: PersonalityId) => {
    setPersonality(id);
    localStorage.setItem("aiPersonality", id);
  };

  const handleVoiceChange = (name: string) => {
    setSelectedVoice(name);
    localStorage.setItem("ttsVoiceName", name);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" data-testid="button-settings">
          <Settings className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent data-testid="dialog-settings" className="max-w-sm max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-mono tracking-widest text-primary">SETTINGS</DialogTitle>
          <DialogDescription className="sr-only">Configure M.O.D.E. preferences</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-2">

          {/* AI Personality */}
          <div className="space-y-2">
            <Label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">AI Personality</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {PERSONALITIES.map(p => (
                <button
                  key={p.id}
                  onClick={() => handlePersonalityChange(p.id)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg border text-left transition-colors",
                    personality === p.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  )}
                  data-testid={`button-personality-${p.id}`}
                >
                  <span className="text-base leading-none">{p.emoji}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold truncate">{p.label}</div>
                    <div className="text-[9px] font-mono opacity-60 truncate">{p.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* TTS Voice */}
          <div className="space-y-2">
            <Label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Voice (TTS)</Label>
            {voices.length === 0 ? (
              <p className="text-xs text-muted-foreground font-mono">No voices available in this browser</p>
            ) : (
              <select
                value={selectedVoice}
                onChange={e => handleVoiceChange(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:border-primary/60"
                data-testid="select-voice"
              >
                <option value="">Auto (system default)</option>
                {voices.map(v => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            )}
            <p className="text-[10px] text-muted-foreground font-mono">Used for screen share overlay voice</p>
          </div>

          {/* Appearance */}
          <div className="space-y-2">
            <Label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Appearance</Label>
            <Button
              onClick={handleThemeChange}
              variant="outline"
              className="w-full gap-2 justify-start font-mono text-sm"
              data-testid="button-theme-toggle"
            >
              {theme === "dark" ? (
                <><Moon className="h-4 w-4 text-primary" /> Dark Mode — Space</>
              ) : (
                <><Sun className="h-4 w-4 text-yellow-400" /> Light Mode</>
              )}
            </Button>
          </div>

          {/* Font Size */}
          <div className="space-y-3">
            <Label htmlFor="font-size" className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
              Font Size
            </Label>
            <div className="flex items-center gap-4">
              <Slider
                id="font-size"
                min={12}
                max={20}
                step={1}
                value={[fontSize]}
                onValueChange={handleFontSizeChange}
                className="flex-1"
                data-testid="slider-font-size"
              />
              <span className="text-sm font-mono w-12 text-right text-primary">{fontSize}px</span>
            </div>
          </div>

          {/* Video Orientation */}
          <div className="space-y-2">
            <Label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Video Format</Label>
            <div className="flex gap-2">
              <button
                onClick={() => handleOrientationChange("landscape")}
                className={cn(
                  "flex-1 flex flex-col items-center gap-1.5 py-3 rounded-lg border text-xs font-mono transition-colors",
                  videoOrientation === "landscape"
                    ? "border-primary text-primary bg-primary/10"
                    : "border-border text-muted-foreground hover:border-primary/40"
                )}
                data-testid="button-orientation-landscape"
              >
                <Tv2 className="h-4 w-4" />
                Widescreen
              </button>
              <button
                onClick={() => handleOrientationChange("portrait")}
                className={cn(
                  "flex-1 flex flex-col items-center gap-1.5 py-3 rounded-lg border text-xs font-mono transition-colors",
                  videoOrientation === "portrait"
                    ? "border-primary text-primary bg-primary/10"
                    : "border-border text-muted-foreground hover:border-primary/40"
                )}
                data-testid="button-orientation-portrait"
              >
                <Smartphone className="h-4 w-4" />
                Phone Mode
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground font-mono">Applied to next generated video</p>
          </div>

          {/* Sound Notifications */}
          <div className="flex items-center justify-between py-1">
            <div className="space-y-0.5">
              <Label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
                Message Sounds
              </Label>
              <p className="text-xs text-muted-foreground">Ding on send &amp; receive</p>
            </div>
            <div className="flex items-center gap-2">
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-primary" />
              ) : (
                <VolumeX className="h-4 w-4 text-muted-foreground" />
              )}
              <Switch
                checked={soundEnabled}
                onCheckedChange={handleSoundToggle}
                data-testid="switch-sound-toggle"
              />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
