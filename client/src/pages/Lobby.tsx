import { useEffect } from "react";
import { useLocation } from "wouter";
import { useSocket } from "@/contexts/GameSocketContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GAME_INFO } from "@shared/schema";
import { Copy, Crown, Bot, Users, Play, ArrowLeft, UserMinus } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function Lobby() {
  const [, navigate] = useLocation();
  const socket = useSocket();

  useEffect(() => {
    if (socket.room?.status === "playing") {
      navigate("/game");
    }
  }, [socket.room?.status, navigate]);

  useEffect(() => {
    if (!socket.room && !socket.playerId) {
      navigate("/");
    }
  }, [socket.room, socket.playerId, navigate]);

  if (!socket.room) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">Connecting…</p>
          <Button variant="outline" onClick={() => navigate("/")}>Back to Home</Button>
        </div>
      </div>
    );
  }

  const { room, playerId } = socket;
  const isHost = room.hostId === playerId;
  const gameInfo = GAME_INFO[room.settings.gameType];
  const canStart = room.players.length >= 2;

  function copyCode() {
    navigator.clipboard.writeText(room.code);
    toast({ title: "Copied!", description: `Code ${room.code} copied to clipboard.` });
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-8">
          <button
            onClick={() => { socket.leaveRoom(); navigate("/"); }}
            className="p-2 rounded-lg hover:bg-muted transition-colors"
            data-testid="button-leave-lobby"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold">{gameInfo.emoji} {gameInfo.name}</h1>
            <p className="text-sm text-muted-foreground">Game Lobby</p>
          </div>
        </div>

        {/* Invite Code */}
        <div className="rounded-xl border border-border bg-card p-6 mb-6">
          <p className="text-sm text-muted-foreground mb-2 flex items-center gap-2">
            <Users className="h-4 w-4" /> Share this code with friends
          </p>
          <div className="flex items-center gap-3">
            <div className="flex-1 font-mono text-4xl font-bold tracking-[0.3em] text-primary py-2">
              {room.code}
            </div>
            <Button variant="outline" size="icon" onClick={copyCode} data-testid="button-copy-code">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Players */}
        <div className="rounded-xl border border-border bg-card p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-lg">Players ({room.players.length}/{room.settings.maxPlayers})</h2>
            {isHost && room.players.length < room.settings.maxPlayers && (
              <Button size="sm" variant="outline" onClick={socket.addBot} data-testid="button-add-bot">
                <Bot className="h-4 w-4 mr-1" /> Add Bot
              </Button>
            )}
          </div>
          <div className="space-y-2">
            {room.players.map((player) => (
              <div
                key={player.id}
                data-testid={`player-row-${player.id}`}
                className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                  style={{ background: colorToHex(player.color) }}
                >
                  {player.isBot ? <Bot className="h-4 w-4" /> : player.name[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="font-medium">{player.name}</span>
                  {player.id === playerId && <span className="text-xs text-muted-foreground ml-2">(you)</span>}
                  {gameInfo.supportsTeams && room.settings.numTeams && (
                    <span className="text-xs text-muted-foreground ml-2">Team {(player.team ?? 0) + 1}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {player.id === room.hostId && (
                    <Badge variant="outline" className="text-amber-400 border-amber-400/50">
                      <Crown className="h-3 w-3 mr-1" /> Host
                    </Badge>
                  )}
                  {player.isBot && <Badge variant="secondary"><Bot className="h-3 w-3 mr-1" />Bot</Badge>}
                  {isHost && player.id !== playerId && (
                    <button
                      onClick={() => socket.removePlayer(player.id)}
                      className="p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                      data-testid={`button-remove-${player.id}`}
                    >
                      <UserMinus className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {room.players.length < 2 && (
            <p className="text-sm text-muted-foreground mt-3 text-center">
              Need at least 2 players. Add a bot or share the code!
            </p>
          )}
        </div>

        {/* Settings summary */}
        <div className="rounded-xl border border-border bg-card p-4 mb-6 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Game: </span>{gameInfo.name}
          <span className="mx-3">·</span>
          <span className="font-medium text-foreground">Max: </span>{room.settings.maxPlayers} players
          {room.settings.numTeams && (
            <><span className="mx-3">·</span><span className="font-medium text-foreground">Teams: </span>{room.settings.numTeams}</>
          )}
        </div>

        {isHost ? (
          <Button size="lg" className="w-full" disabled={!canStart} onClick={socket.startGame} data-testid="button-start-game">
            <Play className="h-5 w-5 mr-2" />
            {canStart ? "Start Game" : "Waiting for players…"}
          </Button>
        ) : (
          <div className="text-center p-4 rounded-xl border border-border bg-card text-muted-foreground">
            Waiting for the host to start…
          </div>
        )}

        {socket.error && (
          <div className="mt-4 p-3 rounded-lg bg-destructive/20 border border-destructive/50 text-sm text-red-300">
            {socket.error}
          </div>
        )}
      </div>
    </div>
  );
}

function colorToHex(color: string): string {
  const map: Record<string, string> = {
    red: "#ef4444", blue: "#3b82f6", green: "#22c55e", yellow: "#eab308",
    purple: "#a855f7", orange: "#f97316", pink: "#ec4899", teal: "#14b8a6",
    indigo: "#6366f1", lime: "#84cc16", amber: "#f59e0b", cyan: "#06b6d4",
  };
  return map[color] || "#6366f1";
}
