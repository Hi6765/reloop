import { useEffect, useRef, useState, useCallback } from 'react';
import type { WsClientMessage, WsServerMessage, Room, AnyGameState } from '@shared/schema';

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export function useGameSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [gameState, setGameState] = useState<AnyGameState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;
    setStatus('connecting');

    ws.onopen = () => setStatus('connected');

    ws.onmessage = (e) => {
      let msg: WsServerMessage;
      try { msg = JSON.parse(e.data); } catch { return; }

      if (msg.type === 'ROOM_JOINED') {
        setPlayerId(msg.playerId);
        setRoom(msg.room);
        setError(null);
      } else if (msg.type === 'ROOM_UPDATE') {
        setRoom(msg.room);
      } else if (msg.type === 'GAME_UPDATE') {
        setGameState(msg.state);
      } else if (msg.type === 'ERROR') {
        setError(msg.message);
      } else if (msg.type === 'KICKED') {
        setRoom(null);
        setGameState(null);
        setPlayerId(null);
      }
    };

    ws.onclose = () => {
      setStatus('disconnected');
      wsRef.current = null;
    };
    ws.onerror = () => {
      setStatus('disconnected');
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((msg: WsClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const createRoom = useCallback((playerName: string, settings: Parameters<WsClientMessage & { type: 'CREATE_ROOM' }>[0]['settings']) => {
    send({ type: 'CREATE_ROOM', playerName, settings });
  }, [send]);

  const joinRoom = useCallback((playerName: string, code: string) => {
    send({ type: 'JOIN_ROOM', playerName, code });
  }, [send]);

  const updateSettings = useCallback((settings: any) => {
    send({ type: 'UPDATE_SETTINGS', settings });
  }, [send]);

  const addBot = useCallback(() => send({ type: 'ADD_BOT' }), [send]);
  const removePlayer = useCallback((playerId: string) => send({ type: 'REMOVE_PLAYER', playerId }), [send]);
  const startGame = useCallback(() => send({ type: 'START_GAME' }), [send]);
  const gameAction = useCallback((action: any) => send({ type: 'GAME_ACTION', action }), [send]);
  const leaveRoom = useCallback(() => {
    send({ type: 'LEAVE_ROOM' });
    setRoom(null);
    setGameState(null);
    setPlayerId(null);
  }, [send]);

  return {
    status, playerId, room, gameState, error,
    connect, createRoom, joinRoom, updateSettings,
    addBot, removePlayer, startGame, gameAction, leaveRoom,
    clearError: () => setError(null),
  };
}
