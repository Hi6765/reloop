import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Settings, Moon, Sun, Volume2, VolumeX, Tv2, Smartphone } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export function SettingsDialog() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [fontSize, setFontSize] = useState(16);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [videoOrientation, setVideoOrientation] = useState<"landscape" | "portrait">("landscape");

  useEffect(() => {
    const savedTheme = (localStorage.getItem("theme") as "light" | "dark" | null) ?? "dark";
    const savedFontSize = localStorage.getItem("fontSize");
    const savedSound = localStorage.getItem("soundEnabled");
    const savedOrientation = localStorage.getItem("videoOrientation") as "landscape" | "portrait" | null;

    setTheme(savedTheme);
    applyTheme(savedTheme);

    if (savedFontSize) {
      const sz = Number(savedFontSize);
      setFontSize(sz);
      applyFontSize(sz);
    }

    setSoundEnabled(savedSound !== "false");
    if (savedOrientation) setVideoOrientation(savedOrientation);
  }, []);

  const applyTheme = (t: "light" | "dark") => {
    if (t === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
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

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" data-testid="button-settings">
          <Settings className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent data-testid="dialog-settings" className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-mono tracking-widest text-primary">SETTINGS</DialogTitle>
          <DialogDescription className="sr-only">Configure M.O.D.E. preferences</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Theme */}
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
