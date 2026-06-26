import { io, Socket } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || "http://localhost:3000";

// Singleton Socket.IO client — created once, reused everywhere.
// autoConnect: false so we connect only after the user is authenticated.
const socket: Socket = io(SOCKET_URL, {
  autoConnect: false,
  transports: ["websocket", "polling"],
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 2000,
});

/** Connect the socket. Call after successful login. */
export function connectSocket(): void {
  if (!socket.connected) {
    socket.connect();
  }
}

/** Disconnect the socket. Call on logout. */
export function disconnectSocket(): void {
  if (socket.connected) {
    socket.disconnect();
  }
}

export default socket;
