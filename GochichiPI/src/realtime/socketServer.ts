import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import {
  findRoomByCode,
  getRoomDetail,
  isRoomMember,
  normalizeRoomCode,
  type RoomDetail,
} from "../database/rooms.js";
import { verifyAuthToken, type AuthTokenPayload } from "../middleware/auth.js";
import { getHexMatchView, isHexMember } from "../database/hexChess.js";
import { setRealtimeIo } from "./realtimeHub.js";

interface AuthenticatedSocket extends Socket {
  data: {
    auth?: AuthTokenPayload;
  };
}

let ioInstance: Server | null = null;
const onlineSocketCounts = new Map<string, number>();

export function isUserOnline(userId: string): boolean {
  return (onlineSocketCounts.get(userId) ?? 0) > 0;
}

export function broadcastRoomUpdated(code: string, room: RoomDetail): void {
  if (!ioInstance) return;
  ioInstance.to(`room:${code}`).emit("room:updated", { room });
}

export function initSocketServer(httpServer: HttpServer, corsOrigin: string): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ["GET", "POST"],
    },
  });

  io.use((socket: AuthenticatedSocket, next) => {
    const token = typeof socket.handshake.auth?.token === "string"
      ? socket.handshake.auth.token
      : "";
    const payload = verifyAuthToken(token);
    if (!payload) {
      next(new Error("Token de sesión inválido para tiempo real."));
      return;
    }
    socket.data.auth = payload;
    next();
  });

  io.on("connection", (socket: AuthenticatedSocket) => {
    const auth = socket.data.auth;
    if (!auth) {
      socket.disconnect();
      return;
    }

    onlineSocketCounts.set(auth.userId, (onlineSocketCounts.get(auth.userId) ?? 0) + 1);
    io.emit("players:presence", { userId: auth.userId, isOnline: true });

    socket.on("room:subscribe", async (payload: { code?: string }) => {
      const code = normalizeRoomCode(payload?.code);
      if (!code) return;
      try {
        const room = await findRoomByCode(code);
        if (!room) return;
        const member = await isRoomMember(room.id, auth.userId);
        if (!member) return;

        await socket.join(`room:${code}`);
        const detail = await getRoomDetail(room);
        socket.emit("room:updated", { room: detail });
      } catch (error) {
        console.error("Error en socket room:subscribe:", error);
      }
    });

    // Ajedrez hexagonal: suscripción al salón de 6 verificando membresía en BD.
    socket.on("hex:subscribe", async (payload: { code?: string }) => {
      const code = normalizeRoomCode(payload?.code);
      if (!code) return;
      try {
        if (!(await isHexMember(code, auth.userId))) return;
        await socket.join(`hex:${code}`);
        const match = await getHexMatchView(code, auth.userId);
        socket.emit("hex:updated", { match });
      } catch (error) {
        console.error("Error en socket hex:subscribe:", error);
      }
    });

    socket.on("hex:unsubscribe", (payload: { code?: string }) => {
      const code = normalizeRoomCode(payload?.code);
      if (code) {
        void socket.leave(`hex:${code}`);
      }
    });

    socket.on("room:unsubscribe", (payload: { code?: string }) => {
      const code = normalizeRoomCode(payload?.code);
      if (code) {
        void socket.leave(`room:${code}`);
      }
    });

    socket.on("room:chat", async (payload: { code?: string; text?: string }) => {
      const code = normalizeRoomCode(payload?.code);
      const text = typeof payload?.text === "string" ? payload.text.trim().slice(0, 180) : "";
      if (!code || !text) return;

      const room = await findRoomByCode(code);
      if (!room) return;
      const member = await isRoomMember(room.id, auth.userId);
      if (!member) return;

      io.to(`room:${code}`).emit("room:chat", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: auth.userId,
        username: auth.username,
        text,
        sentAt: new Date().toISOString(),
      });
    });

    socket.on("room:launch-minigame", async (payload: { code?: string; gameId?: string }) => {
      const code = normalizeRoomCode(payload?.code);
      const gameId = typeof payload?.gameId === "string" ? payload.gameId : "";
      if (!code || !gameId) return;

      const room = await findRoomByCode(code);
      if (!room || room.host_user_id !== auth.userId) return;
      const detail = await getRoomDetail(room);

      io.to(`room:${code}`).emit("room:launch-minigame", {
        code,
        gameId,
        seed: Math.floor(Math.random() * 1_000_000),
        byUsername: auth.username,
        members: detail.members.map((m) => ({
          userId: m.userId,
          username: m.username,
          isHost: m.isHost,
          eggId: m.pet?.eggId ?? "huevo1",
          petName: m.pet?.name ?? m.username,
        })),
      });
    });

    // Sincronización en vivo de puntuaciones y combos dentro de cualquier minijuego en sala.
    socket.on(
      "room:game-score",
      async (payload: {
        code?: string;
        gameId?: string;
        score?: number;
        combo?: number;
        status?: string;
      }) => {
        const code = normalizeRoomCode(payload?.code);
        if (!code || typeof payload?.gameId !== "string") return;

        const room = await findRoomByCode(code);
        if (!room) return;
        const member = await isRoomMember(room.id, auth.userId);
        if (!member) return;

        io.to(`room:${code}`).emit("room:game-score", {
          code,
          gameId: payload.gameId,
          userId: auth.userId,
          username: auth.username,
          score: Number(payload.score ?? 0),
          combo: Number(payload.combo ?? 0),
          status: typeof payload.status === "string" ? payload.status.slice(0, 60) : "",
        });
      },
    );

    // Sincronización de acciones por turnos o simultáneas (¡Mira Fuera!, Caldero Humeante, Simon, Spa, Ajedrez).
    socket.on(
      "room:game-action",
      async (payload: {
        code?: string;
        gameId?: string;
        action?: string;
        data?: Record<string, unknown>;
      }) => {
        const code = normalizeRoomCode(payload?.code);
        if (!code || typeof payload?.gameId !== "string" || typeof payload?.action !== "string") {
          return;
        }

        const room = await findRoomByCode(code);
        if (!room) return;
        const member = await isRoomMember(room.id, auth.userId);
        if (!member) return;

        io.to(`room:${code}`).emit("room:game-action", {
          code,
          gameId: payload.gameId,
          action: payload.action,
          data: payload.data ?? {},
          userId: auth.userId,
          username: auth.username,
        });
      },
    );

    // Posición en tiempo real dentro del Mapa del Poblado (/mapa) entre miembros del salón.
    socket.on(
      "room:village-move",
      async (payload: {
        code?: string;
        stage?: string;
        houseId?: string;
        x?: number;
        y?: number;
        eggId?: string;
        petName?: string;
      }) => {
        const code = normalizeRoomCode(payload?.code);
        if (!code) return;
        // Solo los miembros del salón pueden mover su mascota en él.
        const room = await findRoomByCode(code).catch(() => null);
        if (!room || !(await isRoomMember(room.id, auth.userId).catch(() => false))) return;
        const clampCoord = (value: unknown, min: number, max: number, fallback: number) => {
          const num = Number(value);
          return Number.isFinite(num) ? Math.max(min, Math.min(max, num)) : fallback;
        };
        const cleanText = (value: unknown, fallback: string) =>
          typeof value === "string" && value.trim() ? value.trim().slice(0, 40) : fallback;
        socket.to(`room:${code}`).emit("room:village-move", {
          userId: auth.userId,
          username: auth.username,
          stage: cleanText(payload.stage, "overworld"),
          houseId: cleanText(payload.houseId, "overworld"),
          x: clampCoord(payload.x, 0.05, 0.95, 0.5),
          y: clampCoord(payload.y, 0.1, 0.92, 0.5),
          eggId: ["huevo1", "huevo2", "huevo3"].includes(String(payload.eggId))
            ? String(payload.eggId)
            : "huevo1",
          petName: cleanText(payload.petName, auth.username),
        });
      },
    );

    socket.on("disconnecting", () => {
      for (const roomName of socket.rooms) {
        if (roomName.startsWith("room:")) {
          socket.to(roomName).emit("room:member-disconnected", {
            userId: auth.userId,
            username: auth.username,
            at: new Date().toISOString(),
          });
        }
      }
    });

    socket.on("disconnect", () => {
      const nextCount = Math.max(0, (onlineSocketCounts.get(auth.userId) ?? 1) - 1);
      if (nextCount === 0) {
        onlineSocketCounts.delete(auth.userId);
        io.emit("players:presence", { userId: auth.userId, isOnline: false });
      } else {
        onlineSocketCounts.set(auth.userId, nextCount);
      }
    });
  });

  ioInstance = io;
  setRealtimeIo(io);
  return io;
}
