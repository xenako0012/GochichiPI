import type { Server } from "socket.io";

/**
 * Puente mínimo para difundir estados sin importaciones circulares:
 * socketServer registra la instancia de Socket.IO y los servicios de
 * juego (p. ej. el ajedrez hexagonal) emiten a través de aquí.
 */

let ioInstance: Server | null = null;

export function setRealtimeIo(io: Server): void {
  ioInstance = io;
}

/** Difunde el estado completo de un salón de ajedrez hexagonal. */
export function broadcastHexUpdated(code: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`hex:${code}`).emit("hex:updated", payload);
}
