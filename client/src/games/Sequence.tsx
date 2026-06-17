import { useState } from "react";
import type { SequenceState, SeqCard, Player } from "@shared/schema";
import { SEQUENCE_BOARD } from "@shared/schema";
import { isOneEyedJack, isTwoEyedJack, isJack, getBoardPositions, cardKey } from "@shared/games/sequence";
import { ChevronDown, ChevronUp } from "lucide-react";

interface Props {
  state: SequenceState;
  playerId: string;
  onAction: (action: any) => void;
  players: Player[];
}

const TEAM_COLORS = ['#3b82f6', '#ef4444', '#22c55e'];
const TEAM_NAMES = ['Blue', 'Red', 'Green'];
const SUIT_SYMBOLS: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
const SUIT_COLORS: Record<string, string> = { S: '#e2e8f0', H: '#f87171', D: '#f87171', C: '#e2e8f0' };

export default function SequenceGame({ state, playerId, onAction }: Props) {
  const [selectedCard, setSelectedCard] = useState<SeqCard | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  const currentPlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = currentPlayer?.id === playerId;
  const myHand = state.myHand || [];
  const myPlayer = state.players.find(p => p.id === playerId);

  const highlightedCells = new Set<string>();
  if (selectedCard && isMyTurn) {
    if (isTwoEyedJack(selectedCard)) {
      for (let r = 0; r < 10; r++)
        for (let c = 0; c < 10; c++)
          if (SEQUENCE_BOARD[r][c] !== null && state.board[r][c] === null)
            highlightedCells.add(`${r},${c}`);
    } else if (isOneEyedJack(selectedCard)) {
      for (let r = 0; r < 10; r++)
        for (let c = 0; c < 10; c++)
          if (state.board[r][c] !== null && state.board[r][c] !== myPlayer?.team)
            highlightedCells.add(`${r},${c}`);
    } else if (!isJack(selectedCard)) {
      for (const [r, c] of getBoardPositions(cardKey(selectedCard)))
        if (state.board[r][c] === null) highlightedCells.add(`${r},${c}`);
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

  const statusText = !isMyTurn
    ? `⏳ ${currentPlayer?.name}'s turn…`
    : selectedCard
      ? isOneEyedJack(selectedCard) ? '🗑️ Click an opponent chip to remove'
        : isTwoEyedJack(selectedCard) ? '✨ Click any empty cell to place'
        : '📍 Click a highlighted cell'
      : '🎴 Select a card from your hand';

  return (
    <div className="flex flex-col h-full min-h-0" style={{ minHeight: 'calc(100vh - 57px)' }}>

      {/* Collapsible teams + players dropdown */}
      <div className="border-b border-border bg-card/80 sticky top-0 z-10">
        <button
          onClick={() => setInfoOpen(o => !o)}
          className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-muted/30 transition-colors"
          data-testid="button-info-toggle"
        >
          <div className="flex items-center gap-3">
            {state.teams.map(team => (
              <div key={team.id} className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full" style={{ background: TEAM_COLORS[team.id] }} />
                <span className="text-xs font-semibold">{TEAM_NAMES[team.id]}</span>
                <span className="text-xs text-muted-foreground">{team.sequences}/{state.sequencesNeeded}</span>
              </div>
            ))}
            <span className="text-xs text-muted-foreground">·</span>
            <span className="text-xs text-muted-foreground">{state.players.length} players</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground hidden sm:block">
              {isMyTurn ? '✨ Your turn' : `${currentPlayer?.name}'s turn`}
            </span>
            {infoOpen ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
          </div>
        </button>

        {infoOpen && (
          <div className="px-4 pb-4 border-t border-border/50 pt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Teams */}
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Teams Progress</p>
                <div className="space-y-2">
                  {state.teams.map(team => (
                    <div key={team.id} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: TEAM_COLORS[team.id] }} />
                      <span className="text-sm font-medium">Team {TEAM_NAMES[team.id]}</span>
                      <div className="flex-1 mx-2 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ background: TEAM_COLORS[team.id], width: `${(team.sequences / state.sequencesNeeded) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground font-mono">{team.sequences}/{state.sequencesNeeded}</span>
                    </div>
                  ))}
                </div>
              </div>
              {/* Players */}
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Players</p>
                <div className="space-y-1.5">
                  {state.players.map((p, i) => (
                    <div
                      key={p.id}
                      className={`flex items-center gap-2 px-2 py-1 rounded-lg text-sm ${i === state.currentPlayerIndex ? 'bg-primary/10 border border-primary/20' : ''}`}
                    >
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: TEAM_COLORS[p.team] || '#888' }} />
                      <span className="flex-1 truncate font-medium">
                        {p.name}{p.id === playerId ? ' (you)' : ''}
                      </span>
                      <span className="text-xs text-muted-foreground">{(p.hand as SeqCard[]).length || myHand.length || '?'} cards</span>
                      {i === state.currentPlayerIndex && <span className="text-xs text-primary">●</span>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Status bar */}
      <div className={`px-4 py-2 text-sm font-medium border-b border-border transition-colors ${isMyTurn ? 'bg-primary/10 text-primary' : 'bg-card/40 text-muted-foreground'}`}>
        {statusText}
        {state.lastMessage && !isMyTurn && (
          <span className="ml-2 text-xs opacity-70">— {state.lastMessage}</span>
        )}
      </div>

      {/* Board */}
      <div className="flex-1 overflow-auto flex items-start justify-center p-2 sm:p-4">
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
                    className={`w-11 h-11 sm:w-12 sm:h-12 border border-border/20 flex flex-col items-center justify-center relative select-none
                      ${isCorner ? 'bg-violet-900/40 cursor-default' : 'bg-muted/10'}
                      ${isHighlighted ? 'cursor-pointer bg-primary/25 border-primary/60 ring-1 ring-inset ring-primary/50 animate-pulse' : ''}
                      ${!isCorner && !isHighlighted && selectedCard && isMyTurn ? 'hover:bg-muted/30 cursor-pointer' : ''}
                    `}
                  >
                    {isCorner ? (
                      <span className="text-sm">⭐</span>
                    ) : (
                      <>
                        {cell && chip === null && (
                          <div className="flex flex-col items-center leading-none pointer-events-none">
                            <span className="text-[9px] font-bold" style={{ color: SUIT_COLORS[cell.slice(-1)] }}>
                              {cell.slice(0, -1)}
                            </span>
                            <span className="text-[8px]" style={{ color: SUIT_COLORS[cell.slice(-1)] }}>
                              {SUIT_SYMBOLS[cell.slice(-1)]}
                            </span>
                          </div>
                        )}
                        {chip !== null && (
                          <div
                            className="absolute inset-1 rounded-full border-2 border-background/60 shadow-sm"
                            style={{ background: TEAM_COLORS[chip] || '#888' }}
                          />
                        )}
                        {chip !== null && cell && (
                          <span className="relative z-10 text-[7px] font-bold text-white/60 pointer-events-none">
                            {cell.slice(0, -1)}
                          </span>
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

      {/* Hand — always visible at bottom */}
      <div className="border-t border-border bg-card sticky bottom-0 z-10">
        <div className="px-3 py-2.5">
          <div className="flex items-center gap-1 mb-1.5">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Your Hand
            </span>
            {selectedCard && isMyTurn && (
              <span className="text-[10px] text-primary ml-1">— {selectedCard.rank}{SUIT_SYMBOLS[selectedCard.suit]} selected</span>
            )}
            {!isMyTurn && (
              <span className="text-[10px] text-muted-foreground ml-1">— not your turn</span>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {myHand.length === 0 ? (
              <span className="text-xs text-muted-foreground italic py-3 px-1">No cards</span>
            ) : (
              myHand.map(card => (
                <SeqCardView
                  key={card.id}
                  card={card}
                  selected={selectedCard?.id === card.id}
                  disabled={!isMyTurn}
                  onClick={() => handleCardSelect(card)}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SeqCardView({ card, selected, disabled, onClick }: { card: SeqCard; selected: boolean; disabled: boolean; onClick: () => void }) {
  const suitColor = SUIT_COLORS[card.suit];
  const suit = SUIT_SYMBOLS[card.suit];
  const isSpecial = card.rank === 'J';

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      data-testid={`seq-card-${card.id}`}
      className={`flex-shrink-0 w-11 h-16 rounded-lg border-2 flex flex-col items-center justify-center gap-0.5 transition-all
        ${disabled ? 'opacity-50 cursor-not-allowed border-border bg-muted/20' : 'hover:scale-105 hover:border-primary/50 cursor-pointer'}
        ${selected ? 'border-primary scale-110 bg-primary/20 shadow-lg shadow-primary/30 -translate-y-2' : 'border-border bg-card'}
        ${isSpecial && !disabled ? 'border-amber-400/70 bg-amber-400/10' : ''}
      `}
    >
      <span className="text-xs font-bold leading-none" style={{ color: suitColor }}>{card.rank}</span>
      <span className="text-xs leading-none" style={{ color: suitColor }}>{suit}</span>
    </button>
  );
}
