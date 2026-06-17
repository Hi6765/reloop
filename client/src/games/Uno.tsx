import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTitle } from "@/components/ui/dialog";
import type { UnoState, UnoCard, UnoColor } from "@shared/schema";

interface Props {
  state: UnoState;
  playerId: string;
  onAction: (action: any) => void;
}

const COLOR_LABELS: Record<UnoColor, string> = {
  red: '❤️ Red', green: '💚 Green', blue: '💙 Blue', yellow: '💛 Yellow', wild: '🌈 Wild',
};

const COLOR_CLASSES: Record<string, string> = {
  red: 'uno-card red', green: 'uno-card green', blue: 'uno-card blue',
  yellow: 'uno-card yellow', wild: 'uno-card wild',
};

const VALUE_DISPLAY: Record<string, string> = {
  skip: '🚫', reverse: '🔄', draw2: '+2', wild: '🌈', wild4: '+4🌈',
};

export default function UnoGame({ state, playerId, onAction }: Props) {
  const [colorPickerCard, setColorPickerCard] = useState<string | null>(null);
  const currentPlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = currentPlayer?.id === playerId;
  const myHand = state.myHand || [];
  const topCard = state.discardPile[state.discardPile.length - 1];

  function handlePlayCard(card: UnoCard) {
    if (!isMyTurn) return;
    if (card.value === 'wild' || card.value === 'wild4') {
      setColorPickerCard(card.id);
      return;
    }
    onAction({ game: 'uno', type: 'PLAY_CARD', cardId: card.id });
  }

  function handleColorPick(color: UnoColor) {
    if (!colorPickerCard) return;
    onAction({ game: 'uno', type: 'PLAY_CARD', cardId: colorPickerCard, chosenColor: color });
    setColorPickerCard(null);
  }

  function handleDraw() {
    if (!isMyTurn) return;
    onAction({ game: 'uno', type: 'DRAW_CARD' });
  }

  function isPlayable(card: UnoCard): boolean {
    if (!isMyTurn) return false;
    if (card.value === 'wild' || card.value === 'wild4') return true;
    if (!topCard) return true;
    if (card.color === state.activeColor) return true;
    if (card.value === topCard.value) return true;
    return false;
  }

  return (
    <div className="min-h-[calc(100vh-60px)] flex flex-col p-4 max-w-4xl mx-auto">
      {/* Top: other players */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {state.players.filter(p => p.id !== playerId).map((p) => (
          <div
            key={p.id}
            className={`flex-shrink-0 rounded-xl border p-3 min-w-[120px] text-center transition-all ${
              p.id === currentPlayer?.id ? 'border-primary bg-primary/10' : 'border-border bg-card'
            }`}
          >
            <div className="font-medium text-sm truncate">{p.name}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {(p.hand as UnoCard[]).length || '?'} cards
            </div>
            {p.id === currentPlayer?.id && (
              <div className="text-xs text-primary animate-pulse mt-1">Playing…</div>
            )}
          </div>
        ))}
      </div>

      {/* Center: discard pile + draw pile */}
      <div className="flex-1 flex items-center justify-center gap-8 mb-4">
        {/* Draw pile */}
        <div className="flex flex-col items-center gap-2">
          <div
            className="w-20 h-28 rounded-xl bg-gradient-to-br from-violet-800 to-purple-950 border-2 border-purple-500 flex items-center justify-center shadow-xl cursor-pointer hover:scale-105 transition-transform"
            onClick={handleDraw}
            data-testid="button-draw-card"
          >
            <span className="text-white text-2xl font-black">UNO</span>
          </div>
          <span className="text-xs text-muted-foreground">{state.drawPileCount} cards</span>
          {isMyTurn && <span className="text-xs text-primary">Click to draw</span>}
        </div>

        {/* Active color + top card */}
        <div className="flex flex-col items-center gap-2">
          <div
            className={`w-20 h-28 rounded-xl border-4 flex flex-col items-center justify-center shadow-xl ${COLOR_CLASSES[topCard?.color || 'wild']}`}
            style={{
              borderColor: getColorHex(state.activeColor),
              boxShadow: `0 0 20px ${getColorHex(state.activeColor)}60`,
            }}
            data-testid="display-top-card"
          >
            <span className="text-3xl font-black">{VALUE_DISPLAY[topCard?.value ?? ''] ?? topCard?.value}</span>
          </div>
          <div
            className="px-3 py-1 rounded-full text-xs font-semibold"
            style={{ background: getColorHex(state.activeColor), color: state.activeColor === 'yellow' ? '#1a1a1a' : 'white' }}
          >
            {COLOR_LABELS[state.activeColor]}
          </div>
        </div>

        {/* Direction indicator */}
        <div className="text-3xl" title="Direction">{state.direction === 1 ? '↻' : '↺'}</div>
      </div>

      {/* Status message */}
      <div className="text-center text-sm text-muted-foreground mb-3 px-4">
        {state.lastMessage}
      </div>

      {/* My hand */}
      <div className="border-t border-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium">Your Hand ({myHand.length} cards)</span>
          {isMyTurn && <span className="text-xs text-primary font-semibold animate-pulse">Your turn!</span>}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 flex-wrap">
          {myHand.map((card) => {
            const playable = isPlayable(card);
            return (
              <button
                key={card.id}
                data-testid={`card-${card.id}`}
                onClick={() => playable && handlePlayCard(card)}
                className={`flex-shrink-0 w-16 h-24 rounded-xl flex flex-col items-center justify-center shadow-md transition-all select-none ${COLOR_CLASSES[card.color]} ${
                  !playable ? 'opacity-40 cursor-not-allowed' : 'hover:-translate-y-2 cursor-pointer'
                }`}
              >
                <span className="text-xl font-black leading-none">
                  {VALUE_DISPLAY[card.value] ?? card.value}
                </span>
                <span className="text-[10px] mt-1 opacity-80">{card.color !== 'wild' ? card.color : ''}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Color Picker Dialog */}
      <Dialog open={!!colorPickerCard} onClose={() => setColorPickerCard(null)} className="max-w-xs">
        <DialogTitle>Choose a Color</DialogTitle>
        <div className="grid grid-cols-2 gap-3">
          {(['red','green','blue','yellow'] as UnoColor[]).map(color => (
            <button
              key={color}
              data-testid={`button-color-${color}`}
              onClick={() => handleColorPick(color)}
              className="p-4 rounded-xl font-bold text-white text-lg transition-transform hover:scale-105"
              style={{ background: getColorHex(color), color: color === 'yellow' ? '#1a1a1a' : 'white' }}
            >
              {COLOR_LABELS[color]}
            </button>
          ))}
        </div>
      </Dialog>
    </div>
  );
}

function getColorHex(color: string): string {
  const map: Record<string, string> = {
    red: '#ef4444', green: '#22c55e', blue: '#3b82f6', yellow: '#eab308', wild: '#a855f7',
  };
  return map[color] || '#a855f7';
}
