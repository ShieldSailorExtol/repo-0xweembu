import { io, Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    const meta = import.meta as any;
    const url = meta.env?.VITE_SOCKET_URL || (meta.env?.DEV ? window.location.origin : undefined);
    socketInstance = io(url, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketInstance.on('connect', () => {
      console.log('[Socket] Connected:', socketInstance?.id);
    });

    socketInstance.on('disconnect', (reason: string) => {
      console.log('[Socket] Disconnected:', reason);
    });

    socketInstance.on('connect_error', (err: Error) => {
      console.warn('[Socket] Connection error:', err.message);
    });
  }
  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
