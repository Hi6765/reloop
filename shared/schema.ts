// ─── Game Types ───────────────────────────────────────────────────────────────
export type GameType = 'snakes-ladders' | 'ludo' | 'uno' | 'sequence';

// ─── Cards ────────────────────────────────────────────────────────────────────
export type UnoColor = 'red' | 'green' | 'blue' | 'yellow' | 'wild';
export type UnoValue = '0'|'1'|'2'|'3'|'4'|'5'|'6'|'7'|'8'|'9'|'skip'|'reverse'|'draw2'|'wild'|'wild4';
export interface UnoCard { id: string; color: UnoColor; value: UnoValue; }

export type Suit = 'S' | 'H' | 'D' | 'C';
export type Rank = '2'|'3'|'4'|'5'|'6'|'7'|'8'|'9'|'10'|'J'|'Q'|'K'|'A';
export interface SeqCard { id: string; suit: Suit; rank: Rank; }

// ─── Player ───────────────────────────────────────────────────────────────────
export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  isReady: boolean;
  color: string;       // e.g. 'red','blue','green','yellow','purple','orange'
  team?: number;       // for Sequence / team modes
}

// ─── Room Settings ────────────────────────────────────────────────────────────
export interface RoomSettings {
  gameType: GameType;
  maxPlayers: number;
  numTeams?: number;   // for Sequence
  sequencesNeeded?: number;
}

// ─── Room ─────────────────────────────────────────────────────────────────────
export interface Room {
  id: string;
  code: string;
  hostId: string;
  status: 'lobby' | 'playing' | 'finished';
  players: Player[];
  settings: RoomSettings;
  gameState?: AnyGameState;
}

// ─── Snakes & Ladders ─────────────────────────────────────────────────────────
export interface SLPlayer {
  id: string;
  name: string;
  isBot: boolean;
  color: string;
  position: number;   // 0 = start, 100 = win
  finished: boolean;
}

export interface SnakesLaddersState {
  game: 'snakes-ladders';
  players: SLPlayer[];
  currentPlayerIndex: number;
  dice: number | null;
  phase: 'rolling' | 'moved' | 'finished';
  winner: string | null;
  lastMessage: string;
  snakes: Record<number, number>;  // head -> tail
  ladders: Record<number, number>; // bottom -> top
}

// ─── Ludo ─────────────────────────────────────────────────────────────────────
export const LUDO_COLORS = ['red', 'blue', 'green', 'yellow'] as const;
export type LudoColor = typeof LUDO_COLORS[number];

export interface LudoPiece {
  id: number;
  position: number; // -1=base, 0-55=path, 56=home
}

export interface LudoPlayer {
  id: string;
  name: string;
  isBot: boolean;
  color: LudoColor;
  pieces: LudoPiece[];
  finished: boolean;
}

export interface LudoState {
  game: 'ludo';
  players: LudoPlayer[];
  currentPlayerIndex: number;
  dice: number | null;
  phase: 'rolling' | 'choosing' | 'finished';
  winner: string | null;
  validMoves: number[];   // piece IDs that can move
  consecutiveSixes: number;
  lastMessage: string;
}

// ─── UNO ──────────────────────────────────────────────────────────────────────
export interface UnoPlayer {
  id: string;
  name: string;
  isBot: boolean;
  color: string;
  hand: UnoCard[];
  saidUno: boolean;
}

export interface UnoState {
  game: 'uno';
  players: UnoPlayer[];
  currentPlayerIndex: number;
  direction: 1 | -1;
  discardPile: UnoCard[];
  drawPileCount: number;
  activeColor: UnoColor;
  pendingDraw: number;    // pending draw amount (for chain)
  phase: 'playing' | 'choosing-color' | 'finished';
  winner: string | null;
  lastMessage: string;
  myHand?: UnoCard[];     // set per-player on send
}

// ─── Sequence ─────────────────────────────────────────────────────────────────
export const SEQUENCE_BOARD: (string | null)[][] = [
  [null,'2S','3S','4S','5S','6S','7S','8S','9S',null],
  ['10S','QS','KS','AS','2H','3H','4H','5H','6H','7H'],
  ['5D','4D','3D','2D','AH','KH','QH','10H','9H','8H'],
  ['6D','7D','8D','9D','10D','QD','KD','AD','2C','3C'],
  ['AC','KC','QC','10C','9C','8C','7C','6C','5C','4C'],
  ['2S','3S','4S','5S','6S','7S','8S','9S','10S','QS'],
  ['9H','8H','7H','6H','5H','4H','3H','2H','AS','KS'],
  ['10H','QH','KH','AH','2D','3D','4D','5D','6D','7D'],
  ['5C','4C','3C','2C','AD','KD','QD','10D','9D','8D'],
  [null,'6C','7C','8C','9C','10C','QC','KC','AC',null],
];

export interface SequencePlayer {
  id: string;
  name: string;
  isBot: boolean;
  color: string;
  team: number;
  hand: SeqCard[];
}

export interface SequenceTeam {
  id: number;
  color: string;
  label: string;
  sequences: number;
}

export interface SequenceState {
  game: 'sequence';
  players: SequencePlayer[];
  teams: SequenceTeam[];
  board: (number | null)[][];  // null=empty, number=teamId
  currentPlayerIndex: number;
  deckCount: number;
  winner: number | null;  // winning teamId
  phase: 'playing' | 'finished';
  lastMessage: string;
  sequencesNeeded: number;
  myHand?: SeqCard[];
}

export type AnyGameState = SnakesLaddersState | LudoState | UnoState | SequenceState;

// ─── WebSocket Protocol ───────────────────────────────────────────────────────
export type WsClientMessage =
  | { type: 'CREATE_ROOM'; playerName: string; settings: RoomSettings }
  | { type: 'JOIN_ROOM'; playerName: string; code: string }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<RoomSettings> }
  | { type: 'ADD_BOT' }
  | { type: 'REMOVE_PLAYER'; playerId: string }
  | { type: 'START_GAME' }
  | { type: 'GAME_ACTION'; action: GameAction }
  | { type: 'LEAVE_ROOM' }
  | { type: 'CHAT'; text?: string; reaction?: string; throwItem?: { emoji: string; targetId: string; targetName: string } }
  | { type: 'ASSIGN_TEAM'; targetPlayerId: string; team: number }
  | { type: 'RANDOMIZE_TEAMS' };

export type WsServerMessage =
  | { type: 'CONNECTED'; playerId: string }
  | { type: 'ROOM_JOINED'; room: Room; playerId: string }
  | { type: 'ROOM_UPDATE'; room: Room }
  | { type: 'GAME_UPDATE'; state: AnyGameState }
  | { type: 'ERROR'; message: string }
  | { type: 'KICKED' }
  | { type: 'CHAT_MSG'; fromId: string; fromName: string; fromColor: string; text?: string; reaction?: string; throwItem?: { emoji: string; targetId: string; targetName: string } };

// ─── Game Actions ─────────────────────────────────────────────────────────────
export type GameAction =
  | { game: 'snakes-ladders'; type: 'ROLL_DICE' }
  | { game: 'ludo'; type: 'ROLL_DICE' }
  | { game: 'ludo'; type: 'MOVE_PIECE'; pieceId: number }
  | { game: 'uno'; type: 'PLAY_CARD'; cardId: string; chosenColor?: UnoColor }
  | { game: 'uno'; type: 'DRAW_CARD' }
  | { game: 'uno'; type: 'SAY_UNO' }
  | { game: 'sequence'; type: 'PLAY_CARD'; cardId: string; row: number; col: number }
  | { game: 'sequence'; type: 'DISCARD_DEAD'; cardId: string };

// ─── GAME CONSTANTS ───────────────────────────────────────────────────────────
export const GAME_INFO: Record<GameType, { name: string; description: string; minPlayers: number; maxPlayers: number; supportsTeams: boolean; emoji: string }> = {
  'snakes-ladders': { name: 'Snakes & Ladders', description: 'Classic race to 100! Roll the dice and avoid snakes.', minPlayers: 2, maxPlayers: 6, supportsTeams: false, emoji: '🐍' },
  'ludo': { name: 'Ludo', description: 'Get all 4 pieces home before your rivals!', minPlayers: 2, maxPlayers: 4, supportsTeams: false, emoji: '🎲' },
  'uno': { name: 'UNO', description: 'Match cards, play action cards, shout UNO!', minPlayers: 2, maxPlayers: 10, supportsTeams: false, emoji: '🃏' },
  'sequence': { name: 'Sequence', description: 'Play cards to place chips and form sequences of 5!', minPlayers: 2, maxPlayers: 12, supportsTeams: true, emoji: '♟️' },
};

export const PLAYER_COLORS = ['red','blue','green','yellow','purple','orange','pink','teal','indigo','lime','amber','cyan'];
