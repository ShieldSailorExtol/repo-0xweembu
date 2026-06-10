import { createRoom, joinRoom, leaveRoom, getRoom, listPublicRooms, getRoomByPlayerId, addBot, removeBot, setPlayerReady, setRoomGameState, clearEmptyRooms, } from './rooms';
export function setupSocketHandlers(io) {
    // Clean up empty rooms periodically
    setInterval(() => {
        const cleared = clearEmptyRooms();
        if (cleared > 0) {
            console.log(`[Socket] Cleared ${cleared} empty rooms`);
        }
    }, 60000);
    io.on('connection', (socket) => {
        console.log(`[Socket] Client connected: ${socket.id}`);
        socket.on('create-room', ({ gameType, maxPlayers, playerName, avatar, balance }, callback) => {
            try {
                const room = createRoom(gameType, { name: playerName || 'Игрок', avatar, balance, socketId: socket.id }, maxPlayers || 4);
                socket.join(room.id);
                socket.data.playerId = room.players[0].id;
                socket.data.roomId = room.id;
                callback?.({ success: true, room, playerId: room.players[0].id });
                socket.emit('room-updated', room);
            }
            catch (err) {
                callback?.({ success: false, error: err.message });
            }
        });
        socket.on('join-room', ({ roomId, playerName, avatar, balance }, callback) => {
            try {
                const result = joinRoom(roomId, {
                    name: playerName || 'Игрок',
                    avatar,
                    balance,
                    socketId: socket.id,
                });
                if (!result) {
                    callback?.({ success: false, error: 'Комната не найдена или заполнена' });
                    return;
                }
                socket.join(roomId);
                socket.data.playerId = result.playerId;
                socket.data.roomId = roomId;
                callback?.({ success: true, room: result.room, playerId: result.playerId });
                socket.to(roomId).emit('player-joined', {
                    player: result.room.players.find((p) => p.id === result.playerId),
                    room: result.room,
                });
                io.to(roomId).emit('room-updated', result.room);
            }
            catch (err) {
                callback?.({ success: false, error: err.message });
            }
        });
        socket.on('leave-room', ({ roomId }) => {
            const room = getRoom(roomId);
            if (!room || !socket.data.playerId)
                return;
            const updatedRoom = leaveRoom(roomId, socket.data.playerId);
            socket.leave(roomId);
            socket.data.roomId = undefined;
            socket.data.playerId = undefined;
            if (updatedRoom) {
                io.to(roomId).emit('player-left', { room: updatedRoom });
                io.to(roomId).emit('room-updated', updatedRoom);
            }
        });
        socket.on('ready', ({ roomId, ready }, callback) => {
            const room = getRoom(roomId);
            if (!room || !socket.data.playerId) {
                callback?.({ success: false, error: 'Комната не найдена' });
                return;
            }
            const updated = setPlayerReady(roomId, socket.data.playerId, ready ?? true);
            if (updated) {
                io.to(roomId).emit('room-updated', updated);
                callback?.({ success: true });
            }
        });
        socket.on('start-game', ({ roomId }, callback) => {
            const room = getRoom(roomId);
            if (!room || !socket.data.playerId) {
                callback?.({ success: false, error: 'Комната не найдена' });
                return;
            }
            if (room.hostId !== socket.data.playerId) {
                callback?.({ success: false, error: 'Только хост может начать игру' });
                return;
            }
            if (room.players.filter((p) => p.ready || p.isBot).length < 2) {
                callback?.({ success: false, error: 'Нужно минимум 2 готовых игрока' });
                return;
            }
            room.status = 'playing';
            io.to(roomId).emit('game-started', { room });
            callback?.({ success: true, room });
        });
        socket.on('add-bot', ({ roomId, botName, difficulty }, callback) => {
            const room = getRoom(roomId);
            if (!room || !socket.data.playerId) {
                callback?.({ success: false, error: 'Комната не найдена' });
                return;
            }
            if (room.hostId !== socket.data.playerId) {
                callback?.({ success: false, error: 'Только хост может добавлять ботов' });
                return;
            }
            const result = addBot(roomId, botName || 'Бот', difficulty || 'medium');
            if (result) {
                io.to(roomId).emit('player-joined', {
                    player: result.room.players.find((p) => p.id === result.botId),
                    room: result.room,
                });
                io.to(roomId).emit('room-updated', result.room);
                callback?.({ success: true, room: result.room, botId: result.botId });
            }
            else {
                callback?.({ success: false, error: 'Не удалось добавить бота' });
            }
        });
        socket.on('remove-bot', ({ roomId, botId }, callback) => {
            const room = getRoom(roomId);
            if (!room || !socket.data.playerId) {
                callback?.({ success: false, error: 'Комната не найдена' });
                return;
            }
            if (room.hostId !== socket.data.playerId) {
                callback?.({ success: false, error: 'Только хост может удалять ботов' });
                return;
            }
            const updated = removeBot(roomId, botId);
            if (updated) {
                io.to(roomId).emit('player-left', { room: updated });
                io.to(roomId).emit('room-updated', updated);
                callback?.({ success: true, room: updated });
            }
        });
        socket.on('game-action', ({ roomId, action, payload }, callback) => {
            const room = getRoom(roomId);
            if (!room || !socket.data.playerId) {
                callback?.({ success: false, error: 'Комната не найдена' });
                return;
            }
            // Forward action to room (game-specific handlers will listen)
            socket.to(roomId).emit('game-action', {
                playerId: socket.data.playerId,
                action,
                payload,
            });
            callback?.({ success: true });
        });
        socket.on('game-state-update', ({ roomId, gameState }) => {
            const room = getRoom(roomId);
            if (!room || !socket.data.playerId)
                return;
            // Only host can broadcast full state updates
            if (room.hostId !== socket.data.playerId)
                return;
            const updated = setRoomGameState(roomId, gameState);
            if (updated) {
                io.to(roomId).emit('game-state', { gameState: updated.gameState, room: updated });
            }
        });
        socket.on('list-rooms', ({ gameType }, callback) => {
            const rooms = listPublicRooms(gameType);
            callback?.({ success: true, rooms });
        });
        socket.on('get-room', ({ roomId }, callback) => {
            const room = getRoom(roomId);
            callback?.({ success: !!room, room });
        });
        socket.on('disconnect', () => {
            console.log(`[Socket] Client disconnected: ${socket.id}`);
            const roomId = socket.data.roomId;
            const playerId = socket.data.playerId;
            if (roomId && playerId) {
                const room = getRoom(roomId);
                if (room) {
                    const player = room.players.find((p) => p.id === playerId);
                    if (player) {
                        player.connected = false;
                        io.to(roomId).emit('player-disconnected', { playerId, room });
                        io.to(roomId).emit('room-updated', room);
                    }
                }
            }
        });
    });
}
