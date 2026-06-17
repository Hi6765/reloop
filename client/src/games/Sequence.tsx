import { useState } from "react";
import type { SequenceState, SeqCard, Player } from "@shared/schema";
import { SEQUENCE_BOARD } from "@shared/schema";
import { isOneEyedJack, isTwoEyedJack, isJack, getBoardPositions, cardKey } from "@shared/games/sequence";
import { Button } from "@/components/ui/button";

interface Props {
  state: SequenceState;
  playerId: string;
  onAction: (action: any) => void;
  players: Player[];
}

const TEAM_COLORS = ['#3b82f6', '#ef4444', '#22c55e'];
const SUIT_SYMBOLS: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
const SUIT_COLORS: Record<string, string> = { S: '#e2e8f0', H: '#ef4444', D: '#ef4444', C: '#e2e8f0' };

export default function SequenceGame({ state, playerId, onAction, players }: Props) {
  const [selectedCard, setSelectedCard] = useState<SeqCard | null>(null);
  const currentPlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = currentPlayer?.id === playerId;
  const myHand = state.myHand || [];
  const myPlayer = state.players.find(p => p.id === playerId);

  // Compute valid positions for selected card
  const highlightedCells = new Set<string>();
  if (selectedCard && isMyTurn) {
    if (isTwoEyedJack(selectedCard)) {
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          if (SEQUENCE_BOARD[r][c] !== null && state.board[r][c] === null) {
            highlightedCells.add(`${r},${c}`);
          }
        }
      }
    } else if (isOneEyedJack(selectedCard)) {
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          if (state.board[r][c] !== null && state.board[r][c] !== myPlayer?.team) {
            highlightedCells.add(`${r},${c}`);
          }
        }
      }
    } else if (!isJack(selectedCard)) {
      const positions = getBoardPositions(cardKey(selectedCard));
      for (const [r, c] of positions) {
        if (state.board[r][c] === null) highlightedCells.add(`${r},${c}`);
      }
    }
  }

  function handleCellClick(row: number, col: number) {
    if (!selectedCard || !isMyTurn) return;
    if (!highlightedCells.has(`${row},${col}`)) return;
    onAction({ game: 'sequence', type: 'PLAY_CARD', cardId: selectedCard.id, row, col });
    setSelectedCard(null);
  }

  function handleCardSelect(card: SeqCard) {
    if (!isMyTurn) return;
    setSelectedCard(prev => prev?.id === card.id ? null : card);
  }

  return (
    <div className="max-w-6xl mx-auto px-2 py-4 flex flex-col xl:flex-row gap-4">
      {/* Board */}
      <div className="flex-1 overflow-auto">
        <div className="inline-block border border-border rounded-xl overflow-hidden shadow-xl">
          {SEQUENCE_BOARD.map((row, rowIdx) => (
            <div key={rowIdx} className="flex">
              {row.map((cell, colIdx) => {
                const chip = state.board[rowIdx][colIdx];
                const key = `${rowIdx},${colIdx}`;
                const isHighlighted = highlightedCells.has(key);
                const isCorner = cell === null;

                return (
                  <div
                    key={colIdx}
                    onClick={() => handleCellClick(rowIdx, colIdx)}
                    data-testid={`seq-cell-${rowIdx}-${colIdx}`}
                    className={`w-12 h-12 border border-border/30 flex flex-col items-center justify-center relative text-[9px] transition-all select-none
                      ${isCorner ? 'bg-violet-900/50 cursor-default' : 'bg-muted/20'}
                      ${isHighlighted ? 'cursor-pointer bg-primary/30 border-primary ring-1 ring-primary animate-pulse' : ''}
                      ${!isCorner && !isHighlighted && selectedCard ? 'hover:bg-muted/40' : ''}
                    `}
                  >
                    {isCorner ? (
                      <span className="text-base">⭐</span>
                    ) : (
                      <>
                        {cell && (
                          <span className="text-xs font-bold" style={{ color: SUIT_COLORS[cell.slice(-1)] }}>
                            {cell.slice(0, -1)}
                            <span>{SUIT_SYMBOLS[cell.slice(-1)]}</span>
                          </span>
                        )}
                        {chip !== null && (
                          <div
                            className="absolute inset-1 rounded-full border-2 border-background/50"
                            style={{ background: TEAM_COLORS[chip] || '#888', opacity: 0.85 }}
                          />
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Side Panel */}
      <div className="xl:w-72 space-y-4 flex-shrink-0">
        {/* Status */}
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground leading-relaxed">{state.lastMessage}</p>
          {!isMyTurn && (
            <p className="text-sm text-primary animate-pulse mt-2">{currentPlayer?.name}'s turn…</p>
          )}
          {isMyTurn && !selectedCard && (
            <p className="text-sm text-amber-400 mt-2">Select a card from your hand</p>
          )}
          {selectedCard && (
            <p className="text-sm text-primary mt-2">
              {isOneEyedJack(selectedCard) ? 'Click an opponent chip to remove' :
               isTwoEyedJack(selectedCard) ? 'Click any empty cell to place' :
               'Click a highlighted cell to place your chip'}
            </p>
          )}
        </div>

        {/* Teams */}
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-bold text-sm text-muted-foreground uppercase tracking-wide mb-3">Teams</h3>
          {state.teams.map(team => (
            <div key={team.id} className="flex items-center gap-3 mb-2">
              <div className="w-4 h-4 rounded-full" style={{ background: TEAM_COLORS[team.id] }} />
              <span className="text-sm font-medium">Team {team.label}</span>
              <span className="ml-auto text-sm text-muted-foreground">
                {team.sequences}/{state.sequencesNeeded} seq
              </span>
            </div>
          ))}
        </div>

        {/* Players */}
        <div className="rounded-xl border border-border bg-card p-4 space-y-2">
          <h3 className="font-bold text-sm text-muted-foreground uppercase tracking-wide">Players</h3>
          {state.players.map((p, i) => (
            <div
              key={p.id}
              className={`flex items-center gap-2 p-2 rounded-lg transition-colors ${
                i === state.currentPlayerIndex ? 'bg-primary/10 border border-primary/30' : ''
              }`}
            >
              <div className="w-3 h-3 rounded-full" style={{ background: TEAM_COLORS[p.team] || '#888' }} />
              <span className="flex-1 text-sm font-medium text-ellipsis overflow-hidden">
                {p.name} {p.id === playerId && '(you)'}
              </span>
              <span className="text-xs text-muted-foreground">{(p.hand as SeqCard[]).length || '?'}</span>
            </div>
          ))}
        </div>

        {/* My hand */}
        {isMyTurn && (
          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="font-bold text-sm text-muted-foreground uppercase tracking-wide mb-3">
              Your Hand {selectedCard && <span className="text-primary">(card selected)</span>}
            </h3>
            <div className="flex flex-wrap gap-2">
              {myHand.map(card => (
                <SeqCardView
                  key={card.id}
                  card={card}
                  selected={selectedCard?.id === card.id}
                  onClick={() => handleCardSelect(card)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SeqCardView({ card, selected, onClick }: { card: SeqCard; selected: boolean; onClick: () => void }) {
  const suitColor = SUIT_COLORS[card.suit];
  const suit = SUIT_SYMBOLS[card.suit];
  const isSpecial = card.rank === 'J';

  return (
    <button
      onClick={onClick}
      data-testid={`seq-card-${card.id}`}
      className={`w-10 h-14 rounded-lg border-2 flex flex-col items-center justify-center text-[11px] font-bold transition-all
        ${selected ? 'border-primary scale-110 bg-primary/20 shadow-lg shadow-primary/30' : 'border-border bg-card hover:border-primary/50 hover:scale-105'}
        ${isSpecial ? 'border-amber-400/50 bg-amber-400/10' : ''}
      `}
    >
      <span style={{ color: suitColor }}>{card.rank}</span>
      <span style={{ color: suitColor }}>{suit}</span>
    </button>
  );
}
