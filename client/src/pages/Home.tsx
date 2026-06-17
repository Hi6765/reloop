import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectOption } from "@/components/ui/select";
import { Dialog, DialogTitle } from "@/components/ui/dialog";
import { useSocket } from "@/contexts/GameSocketContext";
import { GAME_INFO, type GameType } from "@shared/schema";
import { Users, Plus, ArrowRight } from "lucide-react";

const GAMES = Object.entries(GAME_INFO) as [GameType, typeof GAME_INFO[GameType]][];

export default function Home() {
  const [, navigate] = useLocation();
  const socket = useSocket();

  const [playerName, setPlayerName] = useState(() => localStorage.getItem("playerName") || "");
  const [mode, setMode] = useState<"play-options" | "create" | "join" | null>(null);
  const [selectedGame, setSelectedGame] = useState<GameType>("snakes-ladders");
  const [joinCode, setJoinCode] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [numTeams, setNumTeams] = useState(2);

  // Navigate when we join a room
  useEffect(() => {
    if (socket.room && socket.playerId) {
      navigate("/lobby");
    }
  }, [socket.room, socket.playerId, navigate]);

  function saveName(name: string) {
    setPlayerName(name);
    localStorage.setItem("playerName", name);
  }

  function handleSelectGame(game: GameType) {
    setSelectedGame(game);
    setMode("play-options");
  }

  function handleCreate() {
    if (!playerName.trim()) return;
    const info = GAME_INFO[selectedGame];
    socket.createRoom(playerName.trim(), {
      gameType: selectedGame,
      maxPlayers: Math.min(maxPlayers, info.maxPlayers),
      numTeams: info.supportsTeams ? numTeams : undefined,
      sequencesNeeded: info.supportsTeams ? (numTeams === 3 ? 1 : 2) : undefined,
    });
  }

  function handleJoin() {
    if (!playerName.trim() || !joinCode.trim()) return;
    socket.joinRoom(playerName.trim(), joinCode.trim());
  }

  const gameInfo = GAME_INFO[selectedGame];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="text-2xl">🎮</div>
          <div>
            <h1 className="text-xl font-bold text-foreground">GameNight</h1>
            <p className="text-xs text-muted-foreground">Board & Card Games</p>
          </div>
          <div className="ml-auto">
            <div className={`w-2 h-2 rounded-full ${socket.status === "connected" ? "bg-green-500" : "bg-yellow-500 animate-pulse"}`} title={socket.status} />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
        <div className="mb-10 max-w-sm">
          <Label htmlFor="name" className="text-sm text-muted-foreground mb-2 block">Your name</Label>
          <Input
            id="name"
            placeholder="Enter your name…"
            value={playerName}
            onChange={e => saveName(e.target.value)}
            data-testid="input-player-name"
            className="text-base h-12"
          />
        </div>

        <h2 className="text-2xl font-bold mb-6">Choose a Game</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {GAMES.map(([type, info]) => (
            <button
              key={type}
              data-testid={`card-game-${type}`}
              onClick={() => playerName.trim() ? handleSelectGame(type) : undefined}
              className="group text-left rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-card/80 transition-all p-6 cursor-pointer"
            >
              <div className="text-5xl mb-4">{info.emoji}</div>
              <h3 className="font-bold text-lg text-foreground group-hover:text-primary transition-colors">{info.name}</h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{info.description}</p>
              <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                <Users className="h-3 w-3" />
                <span>{info.minPlayers}–{info.maxPlayers} players</span>
                {info.supportsTeams && <span className="text-primary font-medium">• Teams</span>}
              </div>
            </button>
          ))}
        </div>

        {!playerName.trim() && (
          <p className="mt-4 text-sm text-amber-400">↑ Enter your name to start playing</p>
        )}

        {socket.error && (
          <div className="mt-4 p-3 rounded-lg bg-destructive/20 border border-destructive/50 text-sm text-red-300">
            {socket.error}
            <button className="ml-2 underline" onClick={socket.clearError}>Dismiss</button>
          </div>
        )}
      </main>

      {/* Play Options Dialog */}
      <Dialog open={mode === "play-options"} onClose={() => setMode(null)}>
        <DialogTitle>{gameInfo.emoji} {gameInfo.name}</DialogTitle>
        <p className="text-sm text-muted-foreground mb-6">{gameInfo.description}</p>
        <div className="flex flex-col gap-3">
          <Button size="lg" className="w-full justify-start gap-3" onClick={() => setMode("create")} data-testid="button-create-room">
            <Plus className="h-5 w-5" />
            Create a Room
            <span className="ml-auto text-xs opacity-70">Get an invite code</span>
          </Button>
          <Button size="lg" variant="outline" className="w-full justify-start gap-3" onClick={() => setMode("join")} data-testid="button-join-room">
            <ArrowRight className="h-5 w-5" />
            Join a Room
            <span className="ml-auto text-xs opacity-70">Enter invite code</span>
          </Button>
        </div>
      </Dialog>

      {/* Create Room Dialog */}
      <Dialog open={mode === "create"} onClose={() => setMode("play-options")}>
        <DialogTitle>{gameInfo.emoji} New Room — {gameInfo.name}</DialogTitle>
        <div className="space-y-4">
          <div>
            <Label className="mb-2 block">Max Players</Label>
            <Select value={maxPlayers} onChange={e => setMaxPlayers(Number(e.target.value))}>
              {Array.from({ length: gameInfo.maxPlayers - gameInfo.minPlayers + 1 }, (_, i) => i + gameInfo.minPlayers).map(n => (
                <SelectOption key={n} value={n}>{n} players</SelectOption>
              ))}
            </Select>
          </div>
          {gameInfo.supportsTeams && (
            <div>
              <Label className="mb-2 block">Number of Teams</Label>
              <Select value={numTeams} onChange={e => setNumTeams(Number(e.target.value))}>
                <SelectOption value={2}>2 Teams</SelectOption>
                <SelectOption value={3}>3 Teams</SelectOption>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">Players assigned to teams automatically. Bots fill empty spots.</p>
            </div>
          )}
          <Button className="w-full" onClick={handleCreate} data-testid="button-confirm-create">
            Create Room
          </Button>
        </div>
      </Dialog>

      {/* Join Room Dialog */}
      <Dialog open={mode === "join"} onClose={() => setMode("play-options")}>
        <DialogTitle>Join a Room</DialogTitle>
        <div className="space-y-4">
          <div>
            <Label className="mb-2 block">Invite Code</Label>
            <Input
              placeholder="e.g. ABC123"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase())}
              maxLength={6}
              className="text-xl font-mono text-center tracking-widest"
              data-testid="input-join-code"
            />
          </div>
          <Button className="w-full" onClick={handleJoin} disabled={joinCode.length < 4} data-testid="button-confirm-join">
            Join Game
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
