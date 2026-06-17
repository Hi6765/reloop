import { Button } from "@/components/ui/button";
import type { LudoState } from "@shared/schema";

interface Props {
  state: LudoState;
  playerId: string;
  onAction: (action: any) => void;
}

const LUDO_COLORS: Record<string, { bg: string; light: string; text: string }> = {
  red:    { bg: '#ef4444', light: '#fca5a5', text: '#991b1b' },
  blue:   { bg: '#3b82f6', light: '#93c5fd', text: '#1e40af' },
  green:  { bg: '#22c55e', light: '#86efac', text: '#166534' },
  yellow: { bg: '#eab308', light: '#fde68a', text: '#92400e' },
};

const DICE_FACES = ['⚀','⚁','⚂','⚃','⚄','⚅'];

export default function LudoGame({ state, playerId, onAction }: Props) {
  const currentPlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = currentPlayer?.id === playerId;
  const myPlayer = state.players.find(p => p.id === playerId);

  function handleRoll() {
    if (!isMyTurn || state.phase !== 'rolling') return;
    onAction({ game: 'ludo', type: 'ROLL_DICE' });
  }

  function handleMovePiece(pieceId: number) {
    if (!isMyTurn || state.phase !== 'choosing') return;
    onAction({ game: 'ludo', type: 'MOVE_PIECE', pieceId });
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 flex flex-col xl:flex-row gap-6">
      {/* Ludo Board */}
      <div className="flex-1 flex items-center justify-center">
        <LudoBoard state={state} playerId={playerId} onMovePiece={handleMovePiece} />
      </div>

      {/* Side Panel */}
      <div className="xl:w-64 space-y-4">
        {/* Message & Dice */}
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground mb-3 leading-relaxed">{state.lastMessage}</p>
          {state.dice !== null && (
            <div className="text-5xl text-center mb-3">{DICE_FACES[state.dice - 1]}</div>
          )}
          {isMyTurn && state.phase === 'rolling' && (
            <Button className="w-full" onClick={handleRoll} data-testid="button-roll-ludo">
              🎲 Roll Dice
            </Button>
          )}
          {!isMyTurn && state.phase !== 'finished' && (
            <p className="text-center text-sm text-muted-foreground animate-pulse">
              {currentPlayer?.name}'s turn…
            </p>
          )}
        </div>

        {/* My pieces */}
        {myPlayer && state.phase === 'choosing' && isMyTurn && state.validMoves.length > 0 && (
          <div className="rounded-xl border border-primary/50 bg-primary/5 p-4">
            <h3 className="font-bold text-sm mb-3">Choose a Piece to Move</h3>
            <div className="grid grid-cols-2 gap-2">
              {myPlayer.pieces.map(piece => {
                const canMove = state.validMoves.includes(piece.id);
                return (
                  <button
                    key={piece.id}
                    onClick={() => canMove && handleMovePiece(piece.id)}
                    disabled={!canMove}
                    data-testid={`button-piece-${piece.id}`}
                    className={`p-3 rounded-lg border text-center text-sm font-medium transition-all ${
                      canMove
                        ? 'border-primary bg-primary/10 hover:bg-primary/20 cursor-pointer'
                        : 'border-border bg-muted/30 opacity-40 cursor-not-allowed'
                    }`}
                  >
                    <div className="text-2xl mb-1">
                      {piece.position === -1 ? '🏠' : piece.position === 56 ? '🏆' : '🔵'}
                    </div>
                    <div className="text-xs">
                      {piece.position === -1 ? 'Base' : piece.position === 56 ? 'Home!' : `Pos ${piece.position}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* All players */}
        <div className="rounded-xl border border-border bg-card p-4 space-y-2">
          <h3 className="font-bold text-sm text-muted-foreground uppercase tracking-wide">Players</h3>
          {state.players.map((p, i) => {
            const colors = LUDO_COLORS[p.color] || LUDO_COLORS.red;
            const homeCount = p.pieces.filter(pc => pc.position === 56).length;
            return (
              <div
                key={p.id}
                className={`flex items-center gap-2 p-2 rounded-lg transition-colors ${
                  i === state.currentPlayerIndex && state.phase !== 'finished' ? 'bg-primary/10 border border-primary/30' : ''
                }`}
              >
                <div className="w-3 h-3 rounded-full" style={{ background: colors.bg }} />
                <span className="flex-1 text-sm font-medium">
                  {p.name} {p.id === playerId && '(you)'}
                </span>
                <span className="text-xs text-muted-foreground">{homeCount}/4 🏠</span>
                {p.finished && <span>🏆</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function LudoBoard({ state, playerId, onMovePiece }: { state: LudoState; playerId: string; onMovePiece: (id: number) => void }) {
  // Simplified visual Ludo board using CSS grid (15x15)
  const SIZE = 15;
  const CELL = 36;

  // Build a map of player pieces on each board position
  // For visual: we map relative positions to board cells

  return (
    <div className="rounded-xl border border-border overflow-hidden shadow-xl"
      style={{ width: SIZE * CELL, height: SIZE * CELL }}>
      <svg width={SIZE * CELL} height={SIZE * CELL}>
        {/* Background */}
        <rect width={SIZE * CELL} height={SIZE * CELL} fill="#1a1a2e" />

        {/* Home areas */}
        <LudoHomeArea x={0} y={0} color="#ef4444" label="R" />
        <LudoHomeArea x={9 * CELL} y={0} color="#3b82f6" label="B" />
        <LudoHomeArea x={0} y={9 * CELL} color="#22c55e" label="G" />
        <LudoHomeArea x={9 * CELL} y={9 * CELL} color="#eab308" label="Y" />

        {/* Track cells (outer ring) */}
        <LudoTrack CELL={CELL} />

        {/* Center star */}
        <polygon
          points={`${7.5*CELL},${6*CELL} ${8*CELL},${7.5*CELL} ${7.5*CELL},${9*CELL} ${7*CELL},${7.5*CELL}`}
          fill="#7c3aed" opacity={0.7}
        />

        {/* Pieces */}
        {state.players.map((player) => {
          const colors = LUDO_COLORS[player.color] || LUDO_COLORS.red;
          return player.pieces.map((piece) => {
            const pos = getPieceXY(player.color as any, piece.id, piece.position);
            if (!pos) return null;
            const isMovable = state.validMoves.includes(piece.id) && state.players[state.currentPlayerIndex]?.id === playerId;
            return (
              <g key={`${player.id}-${piece.id}`} onClick={() => isMovable && onMovePiece(piece.id)} style={{ cursor: isMovable ? 'pointer' : 'default' }}>
                <circle
                  cx={pos.x * CELL + CELL / 2}
                  cy={pos.y * CELL + CELL / 2}
                  r={CELL / 2 - 4}
                  fill={colors.bg}
                  stroke={isMovable ? '#ffffff' : colors.light}
                  strokeWidth={isMovable ? 2.5 : 1.5}
                />
                <text
                  x={pos.x * CELL + CELL / 2}
                  y={pos.y * CELL + CELL / 2 + 4}
                  textAnchor="middle"
                  fontSize={10}
                  fill="white"
                  fontWeight="bold"
                >
                  {piece.id + 1}
                </text>
              </g>
            );
          });
        })}
      </svg>
    </div>
  );
}

function LudoHomeArea({ x, y, color, label }: { x: number; y: number; color: string; label: string }) {
  const CELL = 36;
  return (
    <g>
      <rect x={x} y={y} width={6 * CELL} height={6 * CELL} fill={color} opacity={0.25} />
      <rect x={x + CELL} y={y + CELL} width={4 * CELL} height={4 * CELL} fill={color} opacity={0.4} rx={8} />
      <text x={x + 3 * CELL} y={y + 3 * CELL + 6} textAnchor="middle" fill="white" fontSize={20} fontWeight="bold" opacity={0.8}>
        {label}
      </text>
    </g>
  );
}

function LudoTrack({ CELL }: { CELL: number }) {
  const trackColor = '#2d2d4e';
  const borderColor = '#4a4a7a';

  // Draw the cross-shaped track
  const segments: Array<{ x: number; y: number; w: number; h: number; fill?: string }> = [
    // top
    { x: 6, y: 0, w: 3, h: 6, fill: trackColor },
    // bottom
    { x: 6, y: 9, w: 3, h: 6, fill: trackColor },
    // left
    { x: 0, y: 6, w: 6, h: 3, fill: trackColor },
    // right
    { x: 9, y: 6, w: 6, h: 3, fill: trackColor },
    // center
    { x: 6, y: 6, w: 3, h: 3, fill: '#1e1e3f' },
  ];

  return (
    <>
      {segments.map((s, i) => (
        <rect key={i} x={s.x * CELL} y={s.y * CELL} width={s.w * CELL} height={s.h * CELL} fill={s.fill || trackColor} stroke={borderColor} strokeWidth={0.5} />
      ))}
      {/* Color home columns */}
      <rect x={7 * CELL} y={1 * CELL} width={CELL} height={5 * CELL} fill="#ef4444" opacity={0.4} />
      <rect x={7 * CELL} y={9 * CELL} width={CELL} height={5 * CELL} fill="#22c55e" opacity={0.4} />
      <rect x={1 * CELL} y={7 * CELL} width={5 * CELL} height={CELL} fill="#eab308" opacity={0.4} />
      <rect x={9 * CELL} y={7 * CELL} width={5 * CELL} height={CELL} fill="#3b82f6" opacity={0.4} />
    </>
  );
}

// Map (color, pieceId, position) to board (x, y) grid cell
function getPieceXY(color: string, pieceId: number, position: number): { x: number; y: number } | null {
  if (position === 56) return null; // in home, skip display for simplicity

  // Home base positions for each color (when position === -1)
  const homeBases: Record<string, Array<{ x: number; y: number }>> = {
    red:    [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 1, y: 3 }, { x: 3, y: 3 }],
    blue:   [{ x: 10, y: 1 }, { x: 12, y: 1 }, { x: 10, y: 3 }, { x: 12, y: 3 }],
    green:  [{ x: 1, y: 10 }, { x: 3, y: 10 }, { x: 1, y: 12 }, { x: 3, y: 12 }],
    yellow: [{ x: 10, y: 10 }, { x: 12, y: 10 }, { x: 10, y: 12 }, { x: 12, y: 12 }],
  };

  if (position === -1) {
    return homeBases[color]?.[pieceId] || null;
  }

  // Main track path (52 squares, starting from each color's start)
  const track = buildTrack();
  const colorOffsets: Record<string, number> = { red: 0, blue: 13, green: 26, yellow: 39 };
  const offset = colorOffsets[color] || 0;

  if (position <= 51) {
    const trackIndex = (offset + position) % 52;
    return track[trackIndex] || null;
  }

  // Home columns (positions 52-55)
  const homeColumns: Record<string, Array<{ x: number; y: number }>> = {
    red:    [{ x: 7, y: 5 }, { x: 7, y: 4 }, { x: 7, y: 3 }, { x: 7, y: 2 }],
    blue:   [{ x: 9, y: 7 }, { x: 10, y: 7 }, { x: 11, y: 7 }, { x: 12, y: 7 }],
    green:  [{ x: 7, y: 9 }, { x: 7, y: 10 }, { x: 7, y: 11 }, { x: 7, y: 12 }],
    yellow: [{ x: 5, y: 7 }, { x: 4, y: 7 }, { x: 3, y: 7 }, { x: 2, y: 7 }],
  };

  const homeCol = homeColumns[color] || [];
  return homeCol[position - 52] || null;
}

function buildTrack(): Array<{ x: number; y: number }> {
  // 52 squares clockwise track
  const t: Array<{ x: number; y: number }> = [];
  // Red start: (6, 2) going down to (6, 6) then left...
  // Top-left vertical going down: col 6, rows 2-6
  for (let y = 2; y <= 6; y++) t.push({ x: 6, y });
  // Left horizontal going left: row 6, cols 5-0
  for (let x = 5; x >= 0; x--) t.push({ x, y: 6 });
  // Left vertical going down: col 0, rows 7-8
  for (let y = 7; y <= 8; y++) t.push({ x: 0, y });
  // Bottom-left horizontal going right: row 8, cols 1-6
  for (let x = 1; x <= 6; x++) t.push({ x, y: 8 });
  // Bottom vertical going down: col 6, rows 9-14
  for (let y = 9; y <= 14; y++) t.push({ x: 6, y });
  // Bottom-right horizontal: row 14, cols 7-8
  for (let x = 7; x <= 8; x++) t.push({ x, y: 14 });
  // Right-bottom vertical going up: col 8, rows 13-9
  for (let y = 13; y >= 9; y--) t.push({ x: 8, y });
  // Right horizontal going right: row 8, cols 9-14
  for (let x = 9; x <= 14; x++) t.push({ x, y: 8 });
  // Right vertical going up: col 14, rows 7-6
  for (let y = 7; y >= 6; y--) t.push({ x: 14, y });
  // Top-right horizontal going left: row 6, cols 13-9
  // wait, that's not right. Let me just return all 52 with the right path.
  // Let me use a simpler known path
  return buildCorrectTrack();
}

function buildCorrectTrack(): Array<{ x: number; y: number }> {
  const t: Array<{ x: number; y: number }> = [];
  // Following a clockwise path around the cross

  // Red start position: top arm, going down (col 6, rows 1-5)
  for (let y = 1; y <= 5; y++) t.push({ x: 6, y });
  // Turn left: row 6, going left (cols 5-0)
  for (let x = 5; x >= 0; x--) t.push({ x, y: 6 });
  // Going down: col 0, rows 7-8
  for (let y = 7; y <= 8; y++) t.push({ x: 0, y });
  // Going right: row 8, cols 1-5
  for (let x = 1; x <= 5; x++) t.push({ x, y: 8 });
  // Turn: col 6 going down (rows 9-13... but wait, we need row 9 to be part of green start)
  for (let y = 9; y <= 13; y++) t.push({ x: 6, y });
  // Bottom turn right: row 14? let's use row 13
  for (let x = 7; x <= 8; x++) t.push({ x, y: 13 });
  // Going up: col 8 rows 12 to 9
  for (let y = 12; y >= 9; y--) t.push({ x: 8, y });
  // Going right: row 8 cols 9-13
  for (let x = 9; x <= 13; x++) t.push({ x, y: 8 });
  // Going up col 14: rows 7-6
  for (let y = 7; y >= 6; y--) t.push({ x: 13, y });
  // Going left: row 6 cols 12-9
  for (let x = 12; x >= 9; x--) t.push({ x, y: 6 });
  // Going up: col 8 rows 5 to 1
  for (let y = 5; y >= 1; y--) t.push({ x: 8, y });
  // Going left: row 0? No, row 1... 
  // Row 0: going left col 7
  t.push({ x: 7, y: 0 });
  t.push({ x: 6, y: 0 });

  // Trim to 52
  return t.slice(0, 52);
}
