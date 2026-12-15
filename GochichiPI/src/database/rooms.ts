import { randomInt, randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";

/*
 * Acceso a datos de los salones multijugador.
 * Lo comparten las rutas REST (crear, unirse, salir) y el servidor Socket.IO
 * (validar que quien entra a una sala en tiempo real es realmente miembro).
 */

// Alfabeto sin caracteres ambiguos (sin 0/O ni 1/I/L) para dictar el código en voz alta.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;
export const ROOM_MAX_MEMBERS = 4;

export interface RoomRow extends RowDataPacket {
  id: string;
  code: string;
  name: string;
  host_user_id: string;
  max_members: number;
  is_active: number | boolean;
  created_at: Date | string;
}

interface MemberRow extends RowDataPacket {
  user_id: string;
  username: string;
  joined_at: Date | string;
  pet_name: string | null;
  egg_id: string | null;
  egg_type: string | null;
  level: number | null;
  stage: number | null;
  hunger: number | null;
  happiness: number | null;
  energy: number | null;
  hygiene: number | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

export interface RoomMember {
  userId: string;
  username: string;
  isHost: boolean;
  joinedAt: Date | string;
  pet: {
    name: string;
    eggId: string;
    eggType: string;
    level: number;
    stage: number;
    hunger: number;
    happiness: number;
    energy: number;
    hygiene: number;
  } | null;
}

export interface RoomDetail {
  id: string;
  code: string;
  name: string;
  hostUserId: string;
  maxMembers: number;
  createdAt: Date | string;
  members: RoomMember[];
}

/** Normaliza lo que escribe el jugador: mayúsculas, sin espacios ni guiones. */
export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, ROOM_CODE_LENGTH);
}

function randomCode(): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

export async function findRoomByCode(code: string): Promise<RoomRow | null> {
  const [rows] = await pool.query<RoomRow[]>(
    `SELECT id, code, name, host_user_id, max_members, is_active, created_at
     FROM party_rooms
     WHERE code = ? AND is_active = TRUE
     LIMIT 1`,
    [code],
  );
  return rows[0] ?? null;
}

export async function isRoomMember(roomId: string, userId: string): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM party_members WHERE room_id = ? AND user_id = ? LIMIT 1`,
    [roomId, userId],
  );
  return rows.length > 0;
}

/** Devuelve el salón con la lista de miembros y la mascota activa de cada uno. */
export async function getRoomDetail(room: RoomRow): Promise<RoomDetail> {
  const [rows] = await pool.query<MemberRow[]>(
    `SELECT pm.user_id, u.username, pm.joined_at,
            p.name AS pet_name, p.egg_id, p.egg_type, p.level, p.stage,
            p.hunger, p.happiness, p.energy, p.hygiene
     FROM party_members pm
     INNER JOIN users u ON u.id = pm.user_id
     LEFT JOIN pets p ON p.user_id = pm.user_id AND p.is_active = TRUE
     WHERE pm.room_id = ?
     ORDER BY pm.joined_at ASC`,
    [room.id],
  );

  return {
    id: room.id,
    code: room.code,
    name: room.name,
    hostUserId: room.host_user_id,
    maxMembers: room.max_members,
    createdAt: room.created_at,
    members: rows.map((row) => ({
      userId: row.user_id,
      username: row.username,
      isHost: row.user_id === room.host_user_id,
      joinedAt: row.joined_at,
      pet: row.pet_name
        ? {
            name: row.pet_name,
            eggId: row.egg_id ?? "huevo1",
            eggType: row.egg_type ?? "verde",
            level: row.level ?? 1,
            stage: row.stage ?? 1,
            hunger: row.hunger ?? 0,
            happiness: row.happiness ?? 0,
            energy: row.energy ?? 0,
            hygiene: row.hygiene ?? 0,
          }
        : null,
    })),
  };
}

/** Crea un salón con código único y añade al creador como anfitrión. */
export async function createRoom(hostUserId: string, name: string): Promise<RoomRow> {
  // Reintenta en el caso (muy raro) de colisión con un código existente.
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = randomCode();
    const id = randomUUID();
    try {
      await pool.query(
        `INSERT INTO party_rooms (id, code, name, host_user_id, max_members)
         VALUES (?, ?, ?, ?, ?)`,
        [id, code, name, hostUserId, ROOM_MAX_MEMBERS],
      );
      await pool.query(`INSERT INTO party_members (room_id, user_id) VALUES (?, ?)`, [id, hostUserId]);
      const room = await findRoomByCode(code);
      if (room) return room;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== "ER_DUP_ENTRY") throw error;
    }
  }
  throw new Error("No se pudo generar un código de salón único.");
}

export type JoinResult = "joined" | "already" | "full";

/** Añade al jugador al salón si queda hueco. */
export async function joinRoom(room: RoomRow, userId: string): Promise<JoinResult> {
  if (await isRoomMember(room.id, userId)) return "already";

  const [countRows] = await pool.query<CountRow[]>(
    `SELECT COUNT(*) AS total FROM party_members WHERE room_id = ?`,
    [room.id],
  );
  if ((countRows[0]?.total ?? 0) >= room.max_members) return "full";

  await pool.query(`INSERT IGNORE INTO party_members (room_id, user_id) VALUES (?, ?)`, [
    room.id,
    userId,
  ]);
  return "joined";
}

/**
 * Saca al jugador del salón. Si era el anfitrión, el rol pasa al miembro más antiguo;
 * si ya no queda nadie, el salón se desactiva y su código deja de funcionar.
 */
export async function leaveRoom(room: RoomRow, userId: string): Promise<void> {
  await pool.query(`DELETE FROM party_members WHERE room_id = ? AND user_id = ?`, [room.id, userId]);

  const [remaining] = await pool.query<RowDataPacket[]>(
    `SELECT user_id FROM party_members WHERE room_id = ? ORDER BY joined_at ASC LIMIT 1`,
    [room.id],
  );

  if (remaining.length === 0) {
    await pool.query(`UPDATE party_rooms SET is_active = FALSE WHERE id = ?`, [room.id]);
  } else if (room.host_user_id === userId) {
    await pool.query(`UPDATE party_rooms SET host_user_id = ? WHERE id = ?`, [
      remaining[0].user_id,
      room.id,
    ]);
  }
}

interface MyRoomRow extends RowDataPacket {
  code: string;
  name: string;
  host_user_id: string;
  member_count: number;
}

/** Lista los salones activos a los que pertenece el jugador. */
export async function listRoomsForUser(userId: string) {
  const [rows] = await pool.query<MyRoomRow[]>(
    `SELECT r.code, r.name, r.host_user_id,
            (SELECT COUNT(*) FROM party_members m2 WHERE m2.room_id = r.id) AS member_count
     FROM party_rooms r
     INNER JOIN party_members pm ON pm.room_id = r.id
     WHERE pm.user_id = ? AND r.is_active = TRUE
     ORDER BY r.created_at DESC`,
    [userId],
  );
  return rows.map((row) => ({
    code: row.code,
    name: row.name,
    isHost: row.host_user_id === userId,
    memberCount: Number(row.member_count),
  }));
}
