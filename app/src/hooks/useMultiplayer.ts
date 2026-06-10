import { useState, useEffect, useCallback, useRef } from 'react';
import { getSocket } from '@/lib/socket';
import type { Socket } from 'socket.io-client';

export interface Player {
  id: string;
  name: string;
  avatar?: string;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
  balance: number;
}

export interface Room {
  id: string;
  gameType: 'poker' | 'blackjack' | 'durak';
  status: 'waiting' | 'playing' | 'finished';
  players: Player[];
  maxPlayers: number;
  createdAt: number;
  hostId: string;
  isPrivate?: boolean;
}

interface UseMultiplayerOptions {
  gameType: 'poker' | 'blackjack' | 'durak';
  playerName: string;
  playerAvatar?: string;
  playerBalance?: number;
}

export function useMultiplayer({ gameType, playerName, playerAvatar, playerBalance = 1000 }: UseMultiplayerOptions) {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<Room | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [gameState, setGameState] = useState<any>(null);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onRoomUpdated = (data: { room: Room }) => {
      setRoom(data.room);
      if (data.room && playerId) {
        setIsHost(data.room.hostId === playerId);
      }
    };
    const onPlayerJoined = (data: { room: Room }) => {
      setRoom(data.room);
    };
    const onPlayerLeft = (data: { room: Room }) => {
      setRoom(data.room);
      if (data.room && playerId && !data.room.players.some(p => p.id === playerId)) {
        setRoom(null);
        setPlayerId(null);
        setIsHost(false);
      }
    };
    const onGameStarted = (data: { room: Room }) => {
      setRoom(data.room);
    };
    const onGameStateUpdate = (data: { gameState: any }) => {
      setGameState(data.gameState);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room-updated', onRoomUpdated);
    socket.on('player-joined', onPlayerJoined);
    socket.on('player-left', onPlayerLeft);
    socket.on('game-started', onGameStarted);
    socket.on('game-state-update', onGameStateUpdate);

    setConnected(socket.connected);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room-updated', onRoomUpdated);
      socket.off('player-joined', onPlayerJoined);
      socket.off('player-left', onPlayerLeft);
      socket.off('game-started', onGameStarted);
      socket.off('game-state-update', onGameStateUpdate);
    };
  }, [playerId]);

  const createRoom = useCallback((maxPlayers: number = 4) => {
    return new Promise<{ success: boolean; room?: Room; error?: string }>((resolve) => {
      const socket = socketRef.current;
      if (!socket) { resolve({ success: false, error: 'Socket not connected' }); return; }
      socket.emit('create-room', {
        gameType,
        maxPlayers,
        playerName,
        avatar: playerAvatar,
        balance: playerBalance,
      }, (res: any) => {
        if (res?.success) {
          setRoom(res.room);
          setPlayerId(res.playerId);
          setIsHost(true);
          setError(null);
          resolve({ success: true, room: res.room });
        } else {
          setError(res?.error || 'Failed to create room');
          resolve({ success: false, error: res?.error });
        }
      });
    });
  }, [gameType, playerName, playerAvatar, playerBalance]);

  const joinRoom = useCallback((roomId: string) => {
    return new Promise<{ success: boolean; room?: Room; error?: string }>((resolve) => {
      const socket = socketRef.current;
      if (!socket) { resolve({ success: false, error: 'Socket not connected' }); return; }
      socket.emit('join-room', {
        roomId,
        playerName,
        avatar: playerAvatar,
        balance: playerBalance,
      }, (res: any) => {
        if (res?.success) {
          setRoom(res.room);
          setPlayerId(res.playerId);
          setIsHost(res.room?.hostId === res.playerId);
          setError(null);
          resolve({ success: true, room: res.room });
        } else {
          setError(res?.error || 'Failed to join room');
          resolve({ success: false, error: res?.error });
        }
      });
    });
  }, [playerName, playerAvatar, playerBalance]);

  const leaveRoom = useCallback(() => {
    const socket = socketRef.current;
    if (!socket || !room) return;
    socket.emit('leave-room', { roomId: room.id });
    setRoom(null);
    setPlayerId(null);
    setIsHost(false);
  }, [room]);

  const toggleReady = useCallback(() => {
    const socket = socketRef.current;
    if (!socket || !room || !playerId) return;
    const me = room.players.find((p: Player) => p.id === playerId);
    socket.emit('ready', { roomId: room.id, ready: !me?.ready });
  }, [room, playerId]);

  const startGame = useCallback(() => {
    return new Promise<{ success: boolean; error?: string }>((resolve) => {
      const socket = socketRef.current;
      if (!socket || !room) { resolve({ success: false, error: 'No room' }); return; }
      socket.emit('start-game', { roomId: room.id }, (res: any) => {
        if (res?.success) {
          setRoom(res.room);
          resolve({ success: true });
        } else {
          resolve({ success: false, error: res?.error });
        }
      });
    });
  }, [room]);

  const addBot = useCallback((botName: string, difficulty: 'easy' | 'medium' | 'hard' = 'medium') => {
    return new Promise<{ success: boolean; room?: Room; error?: string }>((resolve) => {
      const socket = socketRef.current;
      if (!socket || !room) { resolve({ success: false, error: 'No room' }); return; }
      socket.emit('add-bot', { roomId: room.id, botName, difficulty }, (res: any) => {
        if (res?.success) {
          setRoom(res.room);
          resolve({ success: true, room: res.room });
        } else {
          resolve({ success: false, error: res?.error });
        }
      });
    });
  }, [room]);

  const removeBot = useCallback((botId: string) => {
    return new Promise<{ success: boolean; room?: Room; error?: string }>((resolve) => {
      const socket = socketRef.current;
      if (!socket || !room) { resolve({ success: false, error: 'No room' }); return; }
      socket.emit('remove-bot', { roomId: room.id, botId }, (res: any) => {
        if (res?.success) {
          setRoom(res.room);
          resolve({ success: true, room: res.room });
        } else {
          resolve({ success: false, error: res?.error });
        }
      });
    });
  }, [room]);

  const sendGameAction = useCallback((action: string, payload?: any) => {
    const socket = socketRef.current;
    if (!socket || !room || !playerId) return;
    socket.emit('game-action', { roomId: room.id, action, payload });
  }, [room, playerId]);

  const broadcastGameState = useCallback((gameState: any) => {
    const socket = socketRef.current;
    if (!socket || !room || !playerId) return;
    socket.emit('game-state-update', { roomId: room.id, gameState });
  }, [room, playerId]);

  const listPublicRooms = useCallback(() => {
    return new Promise<{ success: boolean; rooms?: Room[]; error?: string }>((resolve) => {
      const socket = socketRef.current;
      if (!socket) { resolve({ success: false, error: 'Socket not connected' }); return; }
      socket.emit('list-rooms', { gameType }, (res: any) => {
        resolve({ success: res?.success, rooms: res?.rooms, error: res?.error });
      });
    });
  }, [gameType]);

  return {
    connected,
    room,
    playerId,
    isHost,
    error,
    createRoom,
    joinRoom,
    leaveRoom,
    toggleReady,
    startGame,
    addBot,
    removeBot,
    sendGameAction,
    broadcastGameState,
    listPublicRooms,
    gameState,
    socket: socketRef.current,
  };
}
