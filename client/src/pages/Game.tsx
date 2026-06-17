import { useEffect } from "react";
import { useLocation } from "wouter";
import { useSocket } from "@/contexts/GameSocketContext";
import { Button } from "@/components/ui/button";
import { GAME_INFO } from "@shared/schema";
import SnakesLadders from "@/games/SnakesLadders";
import LudoGame from "@/games/Ludo";
import UnoGame from "@/games/Uno";
import SequenceGame from "@/games/Sequence";
import ChatPanel from "@/components/ChatPanel";
import { ArrowLeft } from "lucide-react";

export default function Game() {
  const [, navigate] = useLocation();
  const socket = useSocket();

  useEffect(() => {
    if (!socket.room && !socket.playerId) {
      navigate("/");
    }
  }, [socket.room, socket.playerId, navigate]);

  if (!socket.room || !socket.gameState) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="text-4xl animate-pulse">🎮</div>
          <p className="text-muted-foreground">Loading game…</p>
          <Button variant="outline" onClick={() => navigate("/")}>Back to Home</Button>
        </div>
      </div>
    );
  }

  const { room, gameState, playerId } = socket;
  const gameInfo = GAME_INFO[room.settings.gameType];
  const isFinished = room.status === "finished" || gameState.phase === "finished";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-card/60 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => { socket.leaveRoom(); navigate("/"); }}
              className="p-2 rounded-lg hover:bg-muted transition-colors"
              data-testid="button-leave-game"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <span className="font-bold">{gameInfo.emoji} {gameInfo.name}</span>
          </div>
          <div className="text-sm text-muted-foreground">
            Room: <span className="font-mono font-bold text-foreground">{room.code}</span>
          </div>
        </div>
      </header>

      {isFinished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl p-8 text-center max-w-sm w-full mx-4 shadow-2xl">
            <div className="text-6xl mb-4">🏆</div>
            <h2 className="text-2xl font-bold mb-2">Game Over!</h2>
            <p className="text-muted-foreground mb-6 text-lg">{getWinnerText(gameState)}</p>
            <Button className="w-full" onClick={() => { socket.leaveRoom(); navigate("/"); }}>
              Back to Home
            </Button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {room.settings.gameType === "snakes-ladders" && (
          <SnakesLadders state={gameState as any} playerId={playerId!} onAction={socket.gameAction} />
        )}
        {room.settings.gameType === "ludo" && (
          <LudoGame state={gameState as any} playerId={playerId!} onAction={socket.gameAction} />
        )}
        {room.settings.gameType === "uno" && (
          <UnoGame state={gameState as any} playerId={playerId!} onAction={socket.gameAction} />
        )}
        {room.settings.gameType === "sequence" && (
          <SequenceGame state={gameState as any} playerId={playerId!} onAction={socket.gameAction} players={room.players} />
        )}
      </div>

      <ChatPanel
        messages={socket.chatMessages}
        playerId={playerId!}
        players={room.players}
        onSend={socket.sendChat}
        flyingEmojis={socket.flyingEmojis}
        onFlyingDone={socket.dismissFlyingEmoji}
      />
    </div>
  );
}

function getWinnerText(state: any): string {
  if (state.game === "sequence" && state.winner !== null) {
    const team = state.teams?.find((t: any) => t.id === state.winner);
    return team ? `Team ${team.label} wins! 🎉` : "A team wins!";
  }
  if (state.winner) {
    const p = state.players?.find((p: any) => p.id === state.winner);
    return p ? `${p.name} wins! 🎉` : "Someone wins!";
  }
  return "Game over!";
}
