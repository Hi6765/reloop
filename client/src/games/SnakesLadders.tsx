import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { SnakesLaddersState } from "@shared/schema";
import { SNAKES, LADDERS } from "@shared/games/snakesLadders";

interface Props {
  state: SnakesLaddersState;
  playerId: string;
  onAction: (action: any) => void;
}

const COLOR_MAP: Record<string, string> = {
  red: '#ef4444', blue: '#3b82f6', green: '#22c55e', yellow: '#eab308',
  purple: '#a855f7', orange: '#f97316', pink: '#ec4899', teal: '#14b8a6',
};

const CELL_SIZE = 48;
const COLS = 10;
const ROWS = 10;

export default function SnakesLadders({ state, playerId, onAction }: Props) {
  const [rolling, setRolling] = useState(false);
  const currentPlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = currentPlayer?.id === playerId;

  function handleRoll() {
    if (!isMyTurn || state.phase !== 'rolling') return;
    setRolling(true);
    setTimeout(() => {
      setRolling(false);
      onAction({ game: 'snakes-ladders', type: 'ROLL_DICE' });
    }, 400);
  }

  function cellNumber(row: number, col: number): number {
    // Row 9 = row 1 of board (bottom), row 0 = row 10 (top)
    const boardRow = ROWS - 1 - row;
    // Odd rows go right→left
    if (boardRow % 2 === 0) return boardRow * COLS + col + 1;
    return boardRow * COLS + (COLS - col);
  }

  function getPlayersOnCell(num: number) {
    return state.players.filter(p => p.position === num);
  }

  function getCellStyle(num: number): string {
    if (SNAKES[num]) return 'bg-red-900/40 border-red-500/30';
    if (LADDERS[num]) return 'bg-green-900/40 border-green-500/30';
    return 'bg-muted/30 border-border/50';
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 flex flex-col lg:flex-row gap-6">
      {/* Board */}
      <div className="flex-1">
        <div
          className="grid rounded-xl overflow-hidden border border-border shadow-xl"
          style={{ gridTemplateColumns: `repeat(${COLS}, ${CELL_SIZE}px)`, gridTemplateRows: `repeat(${ROWS}, ${CELL_SIZE}px)` }}
        >
          {Array.from({ length: ROWS }, (_, row) =>
            Array.from({ length: COLS }, (_, col) => {
              const num = cellNumber(row, col);
              const players = getPlayersOnCell(num);
              const isSnakeHead = !!SNAKES[num];
              const isLadderBottom = !!LADDERS[num];
              return (
                <div
                  key={`${row}-${col}`}
                  className={`relative border flex flex-col items-center justify-end pb-0.5 ${getCellStyle(num)}`}
                  style={{ width: CELL_SIZE, height: CELL_SIZE }}
                >
                  <span className="text-[9px] text-muted-foreground absolute top-0.5 left-1">{num}</span>
                  {isSnakeHead && <span className="text-sm absolute top-0 right-0">🐍</span>}
                  {isLadderBottom && <span className="text-sm absolute top-0 right-0">🪜</span>}
                  <div className="flex flex-wrap gap-0.5 justify-center">
                    {players.map((p) => (
                      <div
                        key={p.id}
                        className="w-4 h-4 rounded-full border-2 border-background"
                        style={{ background: COLOR_MAP[p.color] || '#6366f1' }}
                        title={p.name}
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Side Panel */}
      <div className="lg:w-64 space-y-4">
        {/* Status */}
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground mb-3">{state.lastMessage}</p>
          {state.dice !== null && (
            <div className={`text-5xl text-center mb-3 ${rolling ? 'dice-rolling' : ''}`}>
              {DICE_FACES[state.dice - 1]}
            </div>
          )}
          {isMyTurn && state.phase === 'rolling' && (
            <Button
              className="w-full"
              onClick={handleRoll}
              disabled={rolling}
              data-testid="button-roll-dice"
            >
              {rolling ? 'Rolling…' : '🎲 Roll Dice'}
            </Button>
          )}
          {!isMyTurn && state.phase === 'rolling' && (
            <div className="text-center text-sm text-muted-foreground animate-pulse">
              {currentPlayer?.name}'s turn…
            </div>
          )}
        </div>

        {/* Players */}
        <div className="rounded-xl border border-border bg-card p-4 space-y-2">
          <h3 className="font-bold text-sm text-muted-foreground uppercase tracking-wide">Players</h3>
          {state.players.map((p, i) => (
            <div
              key={p.id}
              data-testid={`player-status-${p.id}`}
              className={`flex items-center gap-2 p-2 rounded-lg transition-colors ${i === state.currentPlayerIndex && state.phase !== 'finished' ? 'bg-primary/10 border border-primary/30' : ''}`}
            >
              <div className="w-3 h-3 rounded-full" style={{ background: COLOR_MAP[p.color] || '#6366f1' }} />
              <span className="flex-1 text-sm font-medium">{p.name} {p.id === playerId && '(you)'}</span>
              <span className="text-xs font-mono text-muted-foreground">{p.position}</span>
              {p.finished && <span>🏆</span>}
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground space-y-1">
          <div className="flex items-center gap-2"><span>🐍</span> Snake — slides down</div>
          <div className="flex items-center gap-2"><span>🪜</span> Ladder — climbs up</div>
        </div>
      </div>
    </div>
  );
}

const DICE_FACES = ['⚀','⚁','⚂','⚃','⚄','⚅'];
