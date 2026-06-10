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
export declare function createRoom(gameType: 'poker' | 'blackjack' | 'durak', host: Omit<Player, 'id' | 'isBot' | 'ready' | 'connected'> & {
    id?: string;
    socketId?: string;
}, maxPlayers: number): Room;
export declare function joinRoom(roomId: string, player: Omit<Player, 'id' | 'isBot' | 'ready' | 'connected'> & {
    id?: string;
    socketId?: string;
}): {
    room: Room;
    playerId: string;
} | null;
export declare function leaveRoom(roomId: string, playerId: string): Room | null;
export declare function getRoom(roomId: string): Room | undefined;
export declare function listPublicRooms(gameType?: string): Room[];
export declare function getRoomByPlayerId(playerId: string): Room | undefined;
export declare function addBot(roomId: string, botName: string, _difficulty?: 'easy' | 'medium' | 'hard'): {
    room: Room;
    botId: string;
} | null;
export declare function removeBot(roomId: string, botId: string): Room | null;
export declare function setPlayerReady(roomId: string, playerId: string, ready: boolean): Room | null;
export declare function setRoomGameState(roomId: string, gameState: any): Room | null;
export declare function clearEmptyRooms(): number;
