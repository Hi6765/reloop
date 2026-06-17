import { createContext, useContext, useRef, useState, useEffect, useCallback, type ReactNode } from "react";
import type { WsClientMessage, WsServerMessage, Room, AnyGameState } from "@shared/schema";

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

interface GameSocketContextValue {
  status: ConnectionStatus;
  playerId: string | null;
  room: Room | null;
  gameState: AnyGameState | null;
  error: string | null;
  clearError: () => void;
  createRoom: (playerName: string, settings: any) => void;
  joinRoom: (playerName: string, code: string) => void;
  updateSettings: (settings: any) => void;
  addBot: () => void;
  removePlayer: (id: string) => void;
  startGame: () => void;
  gameAction: (action: any) => void;
  leaveRoom: () => void;
}

const GameSocketContext = createContext<GameSocketContextValue | null>(null);

export function GameSocketProvider({ children }: { children: ReactNode }) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [gameState, setGameState] = useState<AnyGameState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;
    setStatus("connecting");

    ws.onopen = () => setStatus("connected");

    ws.onmessage = (e) => {
      let msg: WsServerMessage;
      try { msg = JSON.parse(e.data); } catch { return; }

      if (msg.type === "ROOM_JOINED") {
        setPlayerId(msg.playerId);
        setRoom(msg.room);
        setError(null);
      } else if (msg.type === "ROOM_UPDATE") {
        setRoom({ ...msg.room });
      } else if (msg.type === "GAME_UPDATE") {
        setGameState({ ...msg.state });
      } else if (msg.type === "ERROR") {
        setError(msg.message);
      } else if (msg.type === "KICKED") {
        setRoom(null);
        setGameState(null);
        setPlayerId(null);
      }
    };

    ws.onclose = () => {
      setStatus("disconnected");
      wsRef.current = null;
      // Auto-reconnect after 2s
      reconnectRef.current = setTimeout(connect, 2000);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((msg: WsClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    } else {
      setError("Not connected. Please wait…");
    }
  }, []);

  const value: GameSocketContextValue = {
    status,
    playerId,
    room,
    gameState,
    error,
    clearError: () => setError(null),
    createRoom: (playerName, settings) => send({ type: "CREATE_ROOM", playerName, settings }),
    joinRoom: (playerName, code) => send({ type: "JOIN_ROOM", playerName, code }),
    updateSettings: (settings) => send({ type: "UPDATE_SETTINGS", settings }),
    addBot: () => send({ type: "ADD_BOT" }),
    removePlayer: (id) => send({ type: "REMOVE_PLAYER", playerId: id }),
    startGame: () => send({ type: "START_GAME" }),
    gameAction: (action) => send({ type: "GAME_ACTION", action }),
    leaveRoom: () => {
      send({ type: "LEAVE_ROOM" });
      setRoom(null);
      setGameState(null);
      setPlayerId(null);
    },
  };

  return (
    <GameSocketContext.Provider value={value}>
      {children}
    </GameSocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(GameSocketContext);
  if (!ctx) throw new Error("useSocket must be used within GameSocketProvider");
  return ctx;
}
