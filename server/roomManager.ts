import type { Room, Player, RoomSettings, AnyGameState, GameType } from '@shared/schema';
import { PLAYER_COLORS } from '@shared/schema';
import * as SL from '@shared/games/snakesLadders';
import * as Ludo from '@shared/games/ludo';
import * as Uno from '@shared/games/uno';
import * as Sequence from '@shared/games/sequence';

const rooms = new Map<string, RoomData>();
const playerRooms = new Map<string, string>(); // playerId -> roomCode

interface RoomData {
  room: Room;
  gameExtra?: Record<string, unknown>; // _drawPile for UNO, _deck for Sequence
}

function genId(): string {
  return Math.random().toString(36).substr(2, 9);
}

function genCode(): string {
  let code: string;
  do {
    code = Math.random().toString(36).substr(2, 6).toUpperCase();
  } while (rooms.has(code));
  return code;
}

export function createRoom(hostId: string, hostName: string, settings: RoomSettings): Room {
  const code = genCode();
  const host: Player = {
    id: hostId,
    name: hostName,
    isBot: false,
    isReady: false,
    color: PLAYER_COLORS[0],
    team: 0,
  };

  const room: Room = {
    id: genId(),
    code,
    hostId,
    status: 'lobby',
    players: [host],
    settings,
  };

  rooms.set(code, { room });
  playerRooms.set(hostId, code);
  return room;
}

export function joinRoom(code: string, playerId: string, playerName: string): Room | null {
  const data = rooms.get(code.toUpperCase());
  if (!data) return null;
  const { room } = data;
  if (room.status !== 'lobby') return null;
  if (room.players.length >= room.settings.maxPlayers) return null;

  // If player already in room (reconnect)
  const existing = room.players.find(p => p.id === playerId);
  if (existing) return room;

  const color = PLAYER_COLORS[room.players.length % PLAYER_COLORS.length];
  const player: Player = {
    id: playerId,
    name: playerName,
    isBot: false,
    isReady: false,
    color,
    team: room.players.length % (room.settings.numTeams || 2),
  };

  room.players.push(player);
  playerRooms.set(playerId, code.toUpperCase());
  return room;
}

export function getRoom(code: string): Room | null {
  return rooms.get(code.toUpperCase())?.room ?? null;
}

export function getRoomByPlayerId(playerId: string): Room | null {
  const code = playerRooms.get(playerId);
  if (!code) return null;
  return rooms.get(code)?.room ?? null;
}

export function updateSettings(code: string, hostId: string, settings: Partial<RoomSettings>): Room | null {
  const data = rooms.get(code);
  if (!data) return null;
  if (data.room.hostId !== hostId) return null;
  data.room.settings = { ...data.room.settings, ...settings };
  return data.room;
}

export function addBot(code: string, hostId: string): Room | null {
  const data = rooms.get(code);
  if (!data) return null;
  const { room } = data;
  if (room.hostId !== hostId) return null;
  if (room.players.length >= room.settings.maxPlayers) return null;

  const botId = `bot_${genId()}`;
  const botNames = ['Bot Alpha','Bot Beta','Bot Gamma','Bot Delta','Bot Epsilon','Bot Zeta','Bot Eta','Bot Theta'];
  const usedNames = new Set(room.players.map(p => p.name));
  const name = botNames.find(n => !usedNames.has(n)) || `Bot ${room.players.length + 1}`;

  const color = PLAYER_COLORS[room.players.length % PLAYER_COLORS.length];
  room.players.push({
    id: botId,
    name,
    isBot: true,
    isReady: true,
    color,
    team: room.players.length % (room.settings.numTeams || 2),
  });

  return room;
}

export function removePlayer(code: string, hostId: string, targetId: string): Room | null {
  const data = rooms.get(code);
  if (!data) return null;
  const { room } = data;
  if (room.hostId !== hostId) return null;

  room.players = room.players.filter(p => p.id !== targetId);
  playerRooms.delete(targetId);

  // reassign colors
  room.players.forEach((p, i) => { p.color = PLAYER_COLORS[i % PLAYER_COLORS.length]; });
  return room;
}

export function leaveRoom(playerId: string): { room: Room | null; wasHost: boolean } {
  const code = playerRooms.get(playerId);
  if (!code) return { room: null, wasHost: false };

  const data = rooms.get(code);
  if (!data) return { room: null, wasHost: false };

  const { room } = data;
  const wasHost = room.hostId === playerId;
  room.players = room.players.filter(p => p.id !== playerId);
  playerRooms.delete(playerId);

  if (room.players.length === 0) {
    rooms.delete(code);
    return { room: null, wasHost };
  }

  if (wasHost) {
    // transfer host to first non-bot player
    const newHost = room.players.find(p => !p.isBot) || room.players[0];
    room.hostId = newHost.id;
  }

  return { room, wasHost };
}

export function startGame(code: string, hostId: string): Room | null {
  const data = rooms.get(code);
  if (!data) return null;
  const { room } = data;
  if (room.hostId !== hostId) return null;
  if (room.players.length < 2) return null;
  if (room.status !== 'lobby') return null;

  const { gameType } = room.settings;
  let state: AnyGameState;
  const extra: Record<string, unknown> = {};

  if (gameType === 'snakes-ladders') {
    state = SL.createInitialState(room.players.map(p => ({
      id: p.id, name: p.name, isBot: p.isBot, color: p.color, position: 0, finished: false,
    })));
  } else if (gameType === 'ludo') {
    state = Ludo.createInitialState(room.players.map(p => ({
      id: p.id, name: p.name, isBot: p.isBot, color: p.color as any,
      pieces: [], finished: false,
    })));
  } else if (gameType === 'uno') {
    const players = room.players.map(p => ({
      id: p.id, name: p.name, isBot: p.isBot, color: p.color, hand: [], saidUno: false,
    }));
    const freshState = Uno.createInitialState(players) as any;
    extra._drawPile = freshState._drawPile || [];
    state = freshState;
  } else { // sequence
    const numTeams = room.settings.numTeams || 2;
    const teamColors = ['blue', 'red', 'green'];
    const teamLabels = ['Blue', 'Red', 'Green'];
    const teams = Array.from({ length: numTeams }, (_, i) => ({
      id: i, color: teamColors[i], label: teamLabels[i], sequences: 0,
    }));
    const seqPlayers = room.players.map((p, i) => ({
      id: p.id, name: p.name, isBot: p.isBot, color: p.color,
      team: i % numTeams, hand: [],
    }));
    const seqsNeeded = room.settings.sequencesNeeded || (numTeams === 3 ? 1 : 2);
    const seqState = Sequence.createInitialState(seqPlayers, teams, seqsNeeded) as any;
    extra._deck = seqState._deck;
    state = seqState;
  }

  room.status = 'playing';
  room.gameState = state;
  data.gameExtra = extra;

  return room;
}

export interface ActionResult {
  room: Room;
  botDelay?: number;
}

export function applyAction(
  code: string,
  playerId: string,
  action: any
): { room: Room | null; error?: string } {
  const data = rooms.get(code);
  if (!data) return { room: null, error: 'Room not found' };
  const { room } = data;
  if (room.status !== 'playing' || !room.gameState) return { room: null, error: 'Game not started' };

  const gameType = room.settings.gameType;
  let newState = room.gameState;

  try {
    if (gameType === 'snakes-ladders') {
      if (action.type === 'ROLL_DICE') {
        newState = SL.applyRoll(room.gameState as any);
      }
    } else if (gameType === 'ludo') {
      if (action.type === 'ROLL_DICE') {
        newState = Ludo.applyRoll(room.gameState as any);
      } else if (action.type === 'MOVE_PIECE') {
        newState = Ludo.movePiece(room.gameState as any, playerId, action.pieceId);
      }
    } else if (gameType === 'uno') {
      const stateWithDeck = { ...room.gameState, _drawPile: data.gameExtra?._drawPile || [] } as any;
      let result: any;
      if (action.type === 'PLAY_CARD') {
        result = Uno.playCard(stateWithDeck, playerId, action.cardId, action.chosenColor);
      } else if (action.type === 'DRAW_CARD') {
        result = Uno.drawCard(stateWithDeck, playerId);
      } else {
        return { room: null, error: 'Unknown action' };
      }
      data.gameExtra = { ...data.gameExtra, _drawPile: result._drawPile };
      newState = result;
    } else if (gameType === 'sequence') {
      const stateWithDeck = { ...room.gameState, _deck: data.gameExtra?._deck || [] } as any;
      if (action.type === 'PLAY_CARD') {
        const result = Sequence.playCard(stateWithDeck, playerId, action.cardId, action.row, action.col) as any;
        data.gameExtra = { ...data.gameExtra, _deck: result._deck };
        newState = result;
      }
    }
  } catch (e) {
    return { room: null, error: 'Action failed' };
  }

  if ((newState as any).phase === 'finished') {
    room.status = 'finished';
  }

  room.gameState = newState;
  return { room };
}

export function runBotTurns(
  code: string,
  onUpdate: (room: Room) => void,
  depth = 0
): void {
  if (depth > 20) return;
  const data = rooms.get(code);
  if (!data) return;
  const { room } = data;
  if (!room.gameState || room.gameState.phase === 'finished') return;

  const state = room.gameState as any;
  const currentPlayer = state.players[state.currentPlayerIndex];
  if (!currentPlayer?.isBot) return;

  setTimeout(() => {
    const d2 = rooms.get(code);
    if (!d2) return;
    const r2 = d2.room;
    if (!r2.gameState) return;

    const gameType = r2.settings.gameType;
    let newState: any;

    if (gameType === 'snakes-ladders') {
      newState = SL.botMove(r2.gameState as any);
    } else if (gameType === 'ludo') {
      newState = Ludo.botTurn(r2.gameState as any);
    } else if (gameType === 'uno') {
      const stateWithDeck = { ...r2.gameState, _drawPile: d2.gameExtra?._drawPile || [] };
      const result = Uno.botTurn(stateWithDeck as any) as any;
      d2.gameExtra = { ...d2.gameExtra, _drawPile: result._drawPile };
      newState = result;
    } else if (gameType === 'sequence') {
      const stateWithDeck = { ...r2.gameState, _deck: d2.gameExtra?._deck || [] };
      const result = Sequence.botTurn(stateWithDeck as any) as any;
      d2.gameExtra = { ...d2.gameExtra, _deck: result._deck };
      newState = result;
    }

    if (newState) {
      r2.gameState = newState;
      if (newState.phase === 'finished') r2.status = 'finished';
      onUpdate(r2);
      runBotTurns(code, onUpdate, depth + 1);
    }
  }, 1000);
}

export function assignTeam(code: string, hostId: string, targetId: string, team: number): Room | null {
  const data = rooms.get(code);
  if (!data) return null;
  const { room } = data;
  if (room.hostId !== hostId) return null;
  const player = room.players.find(p => p.id === targetId);
  if (!player) return null;
  player.team = team;
  return room;
}

export function randomizeTeams(code: string, hostId: string): Room | null {
  const data = rooms.get(code);
  if (!data) return null;
  const { room } = data;
  if (room.hostId !== hostId) return null;
  const numTeams = room.settings.numTeams || 2;
  const order = [...Array(room.players.length).keys()];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  order.forEach((pi, slot) => { room.players[pi].team = slot % numTeams; });
  return room;
}
