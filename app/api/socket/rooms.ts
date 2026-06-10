export interface Player {
  id: string;
  name: string;
  avatar?: string;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
  socketId?: string;
  balance: number;
}

export interface Room {
  id: string;
  gameType: 'poker' | 'blackjack' | 'durak';
  status: 'waiting' | 'playing' | 'finished';
  players: Player[];
  maxPlayers: number;
  createdAt: number;
  gameState?: any;
  hostId: string;
  isPrivate?: boolean;
}

const rooms = new Map<string, Room>();
const playerRoomMap = new Map<string, string>(); // playerId -> roomId

function generateRoomId(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export function createRoom(
  gameType: 'poker' | 'blackjack' | 'durak',
  host: Omit<Player, 'id' | 'isBot' | 'ready' | 'connected'> & { id?: string; socketId?: string },
  maxPlayers: number
): Room {
  const roomId = generateRoomId();
  const playerId = host.id || `user_${Math.random().toString(36).substring(2, 10)}`;
  const room: Room = {
    id: roomId,
    gameType,
    status: 'waiting',
    players: [
      {
        id: playerId,
        name: host.name,
        avatar: host.avatar,
        isBot: false,
        ready: false,
        connected: true,
        socketId: host.socketId,
        balance: host.balance || 1000,
      },
    ],
    maxPlayers: Math.min(Math.max(maxPlayers, 2), 6),
    createdAt: Date.now(),
    hostId: playerId,
    isPrivate: false,
  };
  rooms.set(roomId, room);
  playerRoomMap.set(playerId, roomId);
  return room;
}

export function joinRoom(
  roomId: string,
  player: Omit<Player, 'id' | 'isBot' | 'ready' | 'connected'> & { id?: string; socketId?: string }
): { room: Room; playerId: string } | null {
  const room = rooms.get(roomId);
  if (!room) return null;
  if (room.status !== 'waiting') return null;
  if (room.players.length >= room.maxPlayers) return null;

  const playerId = player.id || `user_${Math.random().toString(36).substring(2, 10)}`;
  if (room.players.some((p) => p.id === playerId)) {
    // Reconnect existing player
    const existing = room.players.find((p) => p.id === playerId)!;
    existing.connected = true;
    existing.socketId = player.socketId;
    playerRoomMap.set(playerId, roomId);
    return { room, playerId };
  }

  room.players.push({
    id: playerId,
    name: player.name,
    avatar: player.avatar,
    isBot: false,
    ready: false,
    connected: true,
    socketId: player.socketId,
    balance: player.balance || 1000,
  });
  playerRoomMap.set(playerId, roomId);
  return { room, playerId };
}

export function leaveRoom(roomId: string, playerId: string): Room | null {
  const room = rooms.get(roomId);
  if (!room) return null;

  room.players = room.players.filter((p) => p.id !== playerId);
  playerRoomMap.delete(playerId);

  if (room.players.length === 0) {
    rooms.delete(roomId);
    return null;
  }

  // Transfer host if host left
  if (room.hostId === playerId && room.players.length > 0) {
    const firstHuman = room.players.find((p) => !p.isBot);
    room.hostId = firstHuman ? firstHuman.id : room.players[0].id;
  }

  return room;
}

export function getRoom(roomId: string): Room | undefined {
  return rooms.get(roomId);
}

export function listPublicRooms(gameType?: string): Room[] {
  return Array.from(rooms.values()).filter(
    (r) =>
      !r.isPrivate &&
      r.status === 'waiting' &&
      r.players.length < r.maxPlayers &&
      (!gameType || r.gameType === gameType)
  );
}

export function getRoomByPlayerId(playerId: string): Room | undefined {
  const roomId = playerRoomMap.get(playerId);
  if (!roomId) return undefined;
  return rooms.get(roomId);
}

export function addBot(
  roomId: string,
  botName: string,
  _difficulty: 'easy' | 'medium' | 'hard' = 'medium'
): { room: Room; botId: string } | null {
  const room = rooms.get(roomId);
  if (!room) return null;
  if (room.status !== 'waiting') return null;
  if (room.players.length >= room.maxPlayers) return null;

  const botId = `bot_${Math.random().toString(36).substring(2, 10)}`;
  room.players.push({
    id: botId,
    name: botName,
    isBot: true,
    ready: true,
    connected: true,
    balance: 1000,
  });
  return { room, botId };
}

export function removeBot(roomId: string, botId: string): Room | null {
  const room = rooms.get(roomId);
  if (!room) return null;
  room.players = room.players.filter((p) => p.id !== botId);
  if (room.players.length === 0) {
    rooms.delete(roomId);
    return null;
  }
  return room;
}

export function setPlayerReady(roomId: string, playerId: string, ready: boolean): Room | null {
  const room = rooms.get(roomId);
  if (!room) return null;
  const player = room.players.find((p) => p.id === playerId);
  if (player) {
    player.ready = ready;
  }
  return room;
}

export function setRoomGameState(roomId: string, gameState: any): Room | null {
  const room = rooms.get(roomId);
  if (!room) return null;
  room.gameState = gameState;
  if (gameState?.status === 'finished') {
    room.status = 'finished';
  } else if (gameState?.status === 'playing') {
    room.status = 'playing';
  }
  return room;
}

export function clearEmptyRooms(): number {
  let cleared = 0;
  for (const [id, room] of rooms) {
    const connectedHumans = room.players.filter((p) => !p.isBot && p.connected).length;
    if (connectedHumans === 0) {
      rooms.delete(id);
      for (const p of room.players) {
        playerRoomMap.delete(p.id);
      }
      cleared++;
    }
  }
  return cleared;
}
