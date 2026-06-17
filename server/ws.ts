import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import type { WsClientMessage, WsServerMessage, AnyGameState } from '@shared/schema';
import * as RM from './roomManager';

const clients = new Map<string, WebSocket>(); // playerId -> ws

function send(ws: WebSocket, msg: WsServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(room: { players: Array<{ id: string }> }, msg: WsServerMessage) {
  for (const p of room.players) {
    const ws = clients.get(p.id);
    if (ws) send(ws, msg);
  }
}

function broadcastRoomUpdate(room: Parameters<typeof broadcast>[0]) {
  // Send ROOM_UPDATE to all players in the room
  for (const p of room.players) {
    const ws = clients.get(p.id);
    if (ws) send(ws, { type: 'ROOM_UPDATE', room: room as any });
  }
}

function broadcastGameUpdate(room: { players: Array<{ id: string }> }, state: AnyGameState) {
  for (const p of room.players) {
    const ws = clients.get(p.id);
    if (!ws) continue;
    // For UNO/Sequence, send player-specific state (only their hand)
    const personalState = buildPersonalState(state, p.id);
    send(ws, { type: 'GAME_UPDATE', state: personalState });
  }
}

function buildPersonalState(state: AnyGameState, playerId: string): AnyGameState {
  // Strip internal fields (_drawPile, _deck) before sending to clients
  const { _drawPile: _dp, _deck: _d, ...cleanState } = state as any;

  if (state.game === 'uno') {
    const player = state.players.find(p => p.id === playerId);
    return { ...cleanState, myHand: player?.hand, players: state.players.map(p => ({ ...p, hand: [] })) };
  }
  if (state.game === 'sequence') {
    const player = state.players.find(p => p.id === playerId);
    return { ...cleanState, myHand: player?.hand, players: state.players.map(p => ({ ...p, hand: [] })) };
  }
  return cleanState;
}

export function setupWebSocket(server: Server) {
  const wss = new WebSocketServer({ noServer: true });

  // Only handle upgrades for our /ws path — let Vite's /vite-hmr pass through
  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    if (url.pathname === '/ws') {
      wss.handleUpgrade(req, socket as any, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    let playerId: string | null = null;
    let roomCode: string | null = null;

    ws.on('message', (raw: Buffer) => {
      let msg: WsClientMessage;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'CREATE_ROOM') {
        playerId = `p_${Math.random().toString(36).substr(2, 9)}`;
        clients.set(playerId, ws);
        const room = RM.createRoom(playerId, msg.playerName, msg.settings);
        roomCode = room.code;
        send(ws, { type: 'ROOM_JOINED', room, playerId });
        return;
      }

      if (msg.type === 'JOIN_ROOM') {
        playerId = `p_${Math.random().toString(36).substr(2, 9)}`;
        clients.set(playerId, ws);
        const room = RM.joinRoom(msg.code, playerId, msg.playerName);
        if (!room) {
          send(ws, { type: 'ERROR', message: 'Room not found or full.' });
          return;
        }
        roomCode = room.code;
        send(ws, { type: 'ROOM_JOINED', room, playerId });
        broadcastRoomUpdate(room);
        return;
      }

      if (!playerId || !roomCode) {
        send(ws, { type: 'ERROR', message: 'Not in a room.' });
        return;
      }

      if (msg.type === 'UPDATE_SETTINGS') {
        const room = RM.updateSettings(roomCode, playerId, msg.settings);
        if (room) broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'ADD_BOT') {
        const room = RM.addBot(roomCode, playerId);
        if (room) broadcastRoomUpdate(room);
        else send(ws, { type: 'ERROR', message: 'Cannot add bot.' });
        return;
      }

      if (msg.type === 'REMOVE_PLAYER') {
        const room = RM.removePlayer(roomCode, playerId, msg.playerId);
        if (room) broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'START_GAME') {
        const room = RM.startGame(roomCode, playerId);
        if (!room) {
          send(ws, { type: 'ERROR', message: 'Cannot start game (need 2+ players, must be host).' });
          return;
        }
        broadcastRoomUpdate(room);
        if (room.gameState) broadcastGameUpdate(room, room.gameState);

        // kick off bot turns if first player is bot
        RM.runBotTurns(roomCode, (updatedRoom) => {
          broadcastRoomUpdate(updatedRoom);
          if (updatedRoom.gameState) broadcastGameUpdate(updatedRoom, updatedRoom.gameState);
        });
        return;
      }

      if (msg.type === 'GAME_ACTION') {
        const result = RM.applyAction(roomCode, playerId, msg.action);
        if (result.error || !result.room) {
          send(ws, { type: 'ERROR', message: result.error || 'Action failed.' });
          return;
        }
        const room = result.room;
        if (room.gameState) broadcastGameUpdate(room, room.gameState);
        broadcastRoomUpdate(room);

        // trigger bot turns
        RM.runBotTurns(roomCode, (updatedRoom) => {
          broadcastRoomUpdate(updatedRoom);
          if (updatedRoom.gameState) broadcastGameUpdate(updatedRoom, updatedRoom.gameState);
        });
        return;
      }

      if (msg.type === 'CHAT') {
        const room = RM.getRoom(roomCode);
        if (!room) return;
        const sender = room.players.find(p => p.id === playerId);
        if (!sender) return;
        broadcast(room, { type: 'CHAT_MSG', fromId: playerId, fromName: sender.name, fromColor: sender.color, text: msg.text, reaction: msg.reaction, throwItem: msg.throwItem });
        return;
      }

      if (msg.type === 'ASSIGN_TEAM') {
        const room = RM.assignTeam(roomCode, playerId, msg.targetPlayerId, msg.team);
        if (room) broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'RANDOMIZE_TEAMS') {
        const room = RM.randomizeTeams(roomCode, playerId);
        if (room) broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'LEAVE_ROOM') {
        const { room } = RM.leaveRoom(playerId);
        if (room) broadcastRoomUpdate(room);
        playerId = null;
        roomCode = null;
        return;
      }
    });

    ws.on('close', () => {
      if (!playerId) return;
      clients.delete(playerId);
      const { room } = RM.leaveRoom(playerId);
      if (room) broadcastRoomUpdate(room);
    });
  });

  return wss;
}
