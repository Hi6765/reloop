import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useSocket } from "@/contexts/GameSocketContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GAME_INFO } from "@shared/schema";
import { Copy, Crown, Bot, Users, Play, ArrowLeft, UserMinus, Shuffle, ChevronDown, ChevronUp, Settings } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const TEAM_NAMES = ['Blue', 'Red', 'Green'];
const TEAM_COLORS = ['#3b82f6', '#ef4444', '#22c55e'];

function colorToHex(color: string): string {
  const map: Record<string, string> = {
    red: "#ef4444", blue: "#3b82f6", green: "#22c55e", yellow: "#eab308",
    purple: "#a855f7", orange: "#f97316", pink: "#ec4899", teal: "#14b8a6",
    indigo: "#6366f1", lime: "#84cc16", amber: "#f59e0b", cyan: "#06b6d4",
  };
  return map[color] || "#6366f1";
}

export default function Lobby() {
  const [, navigate] = useLocation();
  const socket = useSocket();
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (socket.room?.status === "playing") navigate("/game");
  }, [socket.room?.status, navigate]);

  useEffect(() => {
    if (!socket.room && !socket.playerId) navigate("/");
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
  const numTeams = room.settings.numTeams || 2;
  const isTeamGame = gameInfo.supportsTeams;

  function copyCode() {
    navigator.clipboard.writeText(room.code);
    toast({ title: "Copied!", description: `Code ${room.code} copied to clipboard.` });
  }

  function cycleTeam(pid: string, currentTeam: number) {
    socket.assignTeam(pid, (currentTeam + 1) % numTeams);
  }

  function changeMaxPlayers(delta: number) {
    const current = room.settings.maxPlayers;
    const min = gameInfo.minPlayers;
    const max = gameInfo.maxPlayers;
    const next = Math.max(min, Math.min(max, current + delta));
    if (next !== current) socket.updateSettings({ maxPlayers: next });
  }

  function changeNumTeams(n: number) {
    socket.updateSettings({ numTeams: n });
    setTimeout(() => socket.randomizeTeams(), 100);
  }

  function changeSequencesNeeded(n: number) {
    socket.updateSettings({ sequencesNeeded: n });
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
                </div>
                <div className="flex items-center gap-2">
                  {isTeamGame && (
                    <button
                      onClick={() => isHost ? cycleTeam(player.id, player.team ?? 0) : undefined}
                      disabled={!isHost}
                      data-testid={`button-team-${player.id}`}
                      className={`px-2 py-0.5 rounded-full text-xs font-bold text-white transition-transform ${isHost ? 'hover:scale-105 cursor-pointer' : 'cursor-default'}`}
                      style={{ background: TEAM_COLORS[player.team ?? 0] }}
                      title={isHost ? "Click to change team" : ""}
                    >
                      {TEAM_NAMES[player.team ?? 0]}
                    </button>
                  )}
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

        {/* Team Assignment (Sequence only) */}
        {isTeamGame && (
          <div className="rounded-xl border border-border bg-card p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg">Team Assignment</h2>
              {isHost && (
                <Button size="sm" variant="outline" onClick={socket.randomizeTeams} data-testid="button-randomize-teams">
                  <Shuffle className="h-4 w-4 mr-1" /> Randomize
                </Button>
              )}
            </div>
            <div className={`grid gap-3`} style={{ gridTemplateColumns: `repeat(${numTeams}, 1fr)` }}>
              {Array.from({ length: numTeams }, (_, ti) => (
                <div key={ti} className="rounded-lg border border-border overflow-hidden">
                  <div className="px-3 py-2 text-white text-xs font-bold uppercase tracking-wide" style={{ background: TEAM_COLORS[ti] }}>
                    Team {TEAM_NAMES[ti]}
                  </div>
                  <div className="p-2 space-y-1 min-h-[40px]">
                    {room.players.filter(p => (p.team ?? 0) === ti).map(p => (
                      <div key={p.id} className="text-xs flex items-center gap-1.5">
                        <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ background: colorToHex(p.color) }} />
                        <span className="truncate">{p.name}{p.id === playerId ? ' (you)' : ''}</span>
                        {isHost && (
                          <button
                            onClick={() => cycleTeam(p.id, ti)}
                            className="ml-auto text-muted-foreground hover:text-foreground transition-colors text-[10px] pl-1"
                            title="Move to next team"
                          >→</button>
                        )}
                      </div>
                    ))}
                    {room.players.filter(p => (p.team ?? 0) === ti).length === 0 && (
                      <p className="text-[10px] text-muted-foreground italic">Empty</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {!isHost && <p className="text-xs text-muted-foreground mt-2 text-center">Only the host can change teams</p>}
          </div>
        )}

        {/* Settings (host only) */}
        {isHost && (
          <div className="rounded-xl border border-border bg-card mb-6 overflow-hidden">
            <button
              onClick={() => setSettingsOpen(o => !o)}
              className="w-full flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors"
              data-testid="button-settings-toggle"
            >
              <div className="flex items-center gap-2 font-bold">
                <Settings className="h-4 w-4" /> Game Settings
              </div>
              {settingsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {settingsOpen && (
              <div className="px-6 pb-5 border-t border-border space-y-4 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Max Players</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => changeMaxPlayers(-1)} className="w-7 h-7 rounded-full bg-muted hover:bg-muted/80 flex items-center justify-center font-bold transition-colors">−</button>
                    <span className="w-6 text-center font-mono font-bold">{room.settings.maxPlayers}</span>
                    <button onClick={() => changeMaxPlayers(1)} className="w-7 h-7 rounded-full bg-muted hover:bg-muted/80 flex items-center justify-center font-bold transition-colors">+</button>
                  </div>
                </div>
                {isTeamGame && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Number of Teams</span>
                      <div className="flex items-center gap-2">
                        {[2, 3].map(n => (
                          <button
                            key={n}
                            onClick={() => changeNumTeams(n)}
                            data-testid={`button-teams-${n}`}
                            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${numTeams === n ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80'}`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Sequences to Win</span>
                      <div className="flex items-center gap-2">
                        {[1, 2].map(n => (
                          <button
                            key={n}
                            onClick={() => changeSequencesNeeded(n)}
                            data-testid={`button-seq-needed-${n}`}
                            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${(room.settings.sequencesNeeded ?? 2) === n ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80'}`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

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
