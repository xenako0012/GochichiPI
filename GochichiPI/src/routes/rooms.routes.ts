import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import {
  createRoom,
  findRoomByCode,
  getRoomDetail,
  isRoomMember,
  joinRoom,
  leaveRoom,
  listRoomsForUser,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
} from "../database/rooms.js";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { broadcastRoomUpdated, isUserOnline } from "../realtime/socketServer.js";

const router = Router();

interface PlayerDirectoryRow extends RowDataPacket {
  id: string;
  username: string;
  pet_name: string | null;
  egg_id: string | null;
  egg_type: string | null;
  level: number | null;
  stage: number | null;
}

// GET /api/rooms/mine — Lista los salones multijugador activos del usuario.
router.get("/mine", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rooms = await listRoomsForUser(req.auth!.userId);
    res.json({ rooms });
  } catch (error) {
    console.error("Error en GET /api/rooms/mine:", error);
    res.status(500).json({ message: "No se pudieron cargar tus salones." });
  }
});

// GET /api/rooms/players — Lista otras cuentas registradas y su mascota para ver jugadores conectados.
router.get("/players", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const [rows] = await pool.query<PlayerDirectoryRow[]>(
      `SELECT u.id, u.username,
              p.name AS pet_name, p.egg_id, p.egg_type, p.level, p.stage
       FROM users u
       LEFT JOIN pets p ON p.user_id = u.id AND p.is_active = TRUE
       ORDER BY u.created_at DESC
       LIMIT 24`,
    );

    res.json({
      players: rows.map((row) => ({
        userId: row.id,
        username: row.username,
        isSelf: row.id === req.auth!.userId,
        isOnline: isUserOnline(row.id) || row.id === req.auth!.userId,
        pet: row.pet_name
          ? {
              name: row.pet_name,
              eggId: row.egg_id ?? "huevo1",
              eggType: row.egg_type ?? "verde",
              level: row.level ?? 1,
              stage: row.stage ?? 1,
            }
          : null,
      })),
    });
  } catch (error) {
    console.error("Error en GET /api/rooms/players:", error);
    res.status(500).json({ message: "No se pudo cargar la lista de jugadores." });
  }
});

// POST /api/rooms — Crea un nuevo grupo/salón con código único de 6 caracteres.
router.post("/", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const name = rawName || `Salón de ${req.auth!.username}`;

  if (name.length > 40) {
    res.status(400).json({ message: "El nombre del salón no puede superar 40 caracteres." });
    return;
  }

  try {
    const room = await createRoom(req.auth!.userId, name);
    const detail = await getRoomDetail(room);
    res.status(201).json({ room: detail });
  } catch (error) {
    console.error("Error en POST /api/rooms:", error);
    res.status(500).json({ message: "No se pudo crear el salón multijugador." });
  }
});

// POST /api/rooms/join — Permite unirse a un salón existente usando su código.
router.post("/join", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const code = normalizeRoomCode(req.body?.code);
  if (code.length !== ROOM_CODE_LENGTH) {
    res.status(400).json({ message: "El código del salón debe tener 6 caracteres." });
    return;
  }

  try {
    const room = await findRoomByCode(code);
    if (!room) {
      res.status(404).json({ message: "No existe ningún salón activo con ese código." });
      return;
    }

    const result = await joinRoom(room, req.auth!.userId);
    if (result === "full") {
      res.status(409).json({ message: "Este salón ya está completo (máximo 4 jugadores)." });
      return;
    }

    const detail = await getRoomDetail(room);
    broadcastRoomUpdated(detail.code, detail);
    res.json({ room: detail, joined: result === "joined" });
  } catch (error) {
    console.error("Error en POST /api/rooms/join:", error);
    res.status(500).json({ message: "No se pudo unir al salón." });
  }
});

// GET /api/rooms/:code — Obtiene el detalle en vivo de un salón del que eres miembro.
router.get("/:code", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const code = normalizeRoomCode(req.params.code);
  if (code.length !== ROOM_CODE_LENGTH) {
    res.status(400).json({ message: "Código de salón inválido." });
    return;
  }

  try {
    const room = await findRoomByCode(code);
    if (!room) {
      res.status(404).json({ message: "Salón no encontrado o cerrado." });
      return;
    }

    const member = await isRoomMember(room.id, req.auth!.userId);
    if (!member) {
      res.status(403).json({ message: "Únete con el código para ver este salón." });
      return;
    }

    const detail = await getRoomDetail(room);
    res.json({ room: detail });
  } catch (error) {
    console.error("Error en GET /api/rooms/:code:", error);
    res.status(500).json({ message: "No se pudo cargar el salón." });
  }
});

// POST /api/rooms/:code/leave — Abandona el salón y notifica al resto en tiempo real.
router.post("/:code/leave", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const code = normalizeRoomCode(req.params.code);
  if (code.length !== ROOM_CODE_LENGTH) {
    res.status(400).json({ message: "Código de salón inválido." });
    return;
  }

  try {
    const room = await findRoomByCode(code);
    if (!room) {
      res.status(404).json({ message: "Salón no encontrado." });
      return;
    }

    await leaveRoom(room, req.auth!.userId);
    const updatedRoom = await findRoomByCode(code);
    if (updatedRoom) {
      const detail = await getRoomDetail(updatedRoom);
      broadcastRoomUpdated(code, detail);
    }

    res.json({ left: true });
  } catch (error) {
    console.error("Error en POST /api/rooms/:code/leave:", error);
    res.status(500).json({ message: "No se pudo salir del salón." });
  }
});

export default router;
