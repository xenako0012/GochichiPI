import { io, type Socket } from "socket.io-client";
import { getAuthToken } from "./api";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3001";

let sharedSocket: Socket | null = null;
let sharedToken: string | null = null;

/** Devuelve una conexión Socket.IO autenticada con el JWT actual. */
export function getRealtimeSocket(): Socket | null {
  const token = getAuthToken();
  if (!token) return null;

  if (sharedSocket && sharedToken === token) {
    return sharedSocket;
  }

  if (sharedSocket) {
    sharedSocket.disconnect();
  }

  sharedToken = token;
  sharedSocket = io(SOCKET_URL, {
    auth: { token },
    autoConnect: true,
  });
  return sharedSocket;
}

export function disconnectRealtimeSocket(): void {
  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
    sharedToken = null;
  }
}
