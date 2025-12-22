import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Settings, Moon, Sun } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

export function SettingsDialog() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [fontSize, setFontSize] = useState(16);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme") as "light" | "dark" | null;
    const savedFontSize = localStorage.getItem("fontSize");
    
    if (savedTheme) {
      setTheme(savedTheme);
      applyTheme(savedTheme);
    }
    
    if (savedFontSize) {
      setFontSize(Number(savedFontSize));
      applyFontSize(Number(savedFontSize));
    }
  }, []);

  const applyTheme = (newTheme: "light" | "dark") => {
    if (newTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("theme", newTheme);
  };

  const applyFontSize = (size: number) => {
    document.documentElement.style.fontSize = `${size}px`;
    localStorage.setItem("fontSize", String(size));
  };

  const handleThemeChange = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    applyTheme(newTheme);
  };

  const handleFontSizeChange = (value: number[]) => {
    setFontSize(value[0]);
    applyFontSize(value[0]);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" data-testid="button-settings">
          <Settings className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent data-testid="dialog-settings">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          {/* Theme Toggle */}
          <div className="space-y-3">
            <Label className="text-base font-semibold">Appearance</Label>
            <Button
              onClick={handleThemeChange}
              variant="outline"
              className="w-full gap-2 justify-start"
              data-testid="button-theme-toggle"
            >
              {theme === "light" ? (
                <>
                  <Sun className="h-4 w-4" />
                  Light Mode
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4" />
                  Dark Mode
                </>
              )}
            </Button>
          </div>

          {/* Font Size Control */}
          <div className="space-y-3">
            <Label htmlFor="font-size" className="text-base font-semibold">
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
              <span className="text-sm font-medium w-12 text-right">{fontSize}px</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Adjust text size for better readability
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
