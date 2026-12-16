import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { pool } from "../db.js";
import type { MinigameId } from "../types/minigames.js";
import { LIGHTS_HINT_COST } from "../utils/minigameRules.js";

/**
 * Sesiones de partida individual con nonce anti-trampas.
 *
 * Al empezar un minijuego que paga recompensa, el servidor registra la
 * sesión en MySQL y entrega un nonce de un solo uso (solo se guarda su
 * hash SHA-256). Al terminar, el cliente debe devolver sesión + nonce: la
 * duración activa se mide en servidor descontando las pausas registradas,
 * el nonce no puede reutilizarse y la recompensa se aplica una sola vez
 * en la misma transacción que consume la sesión.
 */

export const MINIGAME_SESSION_TTL_MS = 30 * 60 * 1000;

export interface MinigameSessionRow extends RowDataPacket {
  id: string;
  user_id: string;
  game_id: string;
  nonce_hash: string;
  status: "active" | "completed" | "abandoned" | "expired";
  started_at_ms: number;
  paused_total_ms: number;
  pause_started_at_ms: number | null;
  hints_used: number;
  hint_coins_charged: number;
  expires_at_ms: number;
}

export function hashNonce(nonce: string): string {
  return createHash("sha256").update(nonce).digest("hex");
}

export function nonceMatches(nonce: unknown, expectedHash: string): boolean {
  if (typeof nonce !== "string" || nonce.length < 16 || nonce.length > 128) return false;
  const actual = Buffer.from(hashNonce(nonce), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Duración activa en segundos: reloj del servidor menos pausas registradas. */
export function activeDurationSec(session: MinigameSessionRow, nowMs: number): number {
  const currentPauseMs =
    session.pause_started_at_ms !== null
      ? Math.max(0, nowMs - Number(session.pause_started_at_ms))
      : 0;
  const activeMs =
    nowMs - Number(session.started_at_ms) - Number(session.paused_total_ms) - currentPauseMs;
  return Math.max(0, activeMs / 1000);
}

export async function createMinigameSession(params: {
  userId: string;
  gameId: MinigameId;
}): Promise<{ sessionId: string; nonce: string; startedAt: string; expiresAt: string }> {
  const now = Date.now();
  const sessionId = randomUUID();
  const nonce = randomBytes(32).toString("hex");
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    // Una sesión activa por usuario y juego: empezar otra abandona la anterior,
    // así no se pueden acumular nonces para canjearlos en ráfaga.
    await connection.query(
      `UPDATE minigame_sessions SET status = 'abandoned'
       WHERE user_id = ? AND game_id = ? AND status = 'active'`,
      [params.userId, params.gameId],
    );
    await connection.query(
      `INSERT INTO minigame_sessions
         (id, user_id, game_id, nonce_hash, status, started_at_ms, paused_total_ms,
          pause_started_at_ms, hints_used, hint_coins_charged, expires_at_ms)
       VALUES (?, ?, ?, ?, 'active', ?, 0, NULL, 0, 0, ?)`,
      [sessionId, params.userId, params.gameId, hashNonce(nonce), now, now + MINIGAME_SESSION_TTL_MS],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return {
    sessionId,
    nonce,
    startedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + MINIGAME_SESSION_TTL_MS).toISOString(),
  };
}

export async function loadSessionForUpdate(
  connection: PoolConnection,
  sessionId: string,
): Promise<MinigameSessionRow | null> {
  const [rows] = await connection.query<MinigameSessionRow[]>(
    `SELECT id, user_id, game_id, nonce_hash, status, started_at_ms, paused_total_ms,
            pause_started_at_ms, hints_used, hint_coins_charged, expires_at_ms
     FROM minigame_sessions WHERE id = ? LIMIT 1 FOR UPDATE`,
    [sessionId],
  );
  return rows[0] ?? null;
}

export type SessionCheck =
  | { ok: true; session: MinigameSessionRow }
  | { ok: false; status: number; reason: string };

export function checkSessionUsable(params: {
  session: MinigameSessionRow | null;
  userId: string;
  nonce: unknown;
  gameId?: MinigameId;
  nowMs: number;
}): SessionCheck {
  const { session, userId, nonce, gameId, nowMs } = params;
  if (!session) {
    return { ok: false, status: 400, reason: "Sesión de partida no reconocida. Empieza la partida de nuevo." };
  }
  if (session.user_id !== userId || !nonceMatches(nonce, session.nonce_hash)) {
    return { ok: false, status: 403, reason: "El nonce de la partida no es válido para tu usuario." };
  }
  if (gameId && session.game_id !== gameId) {
    return { ok: false, status: 400, reason: "La sesión de partida no corresponde a este minijuego." };
  }
  if (session.status === "completed") {
    return { ok: false, status: 409, reason: "Esta partida ya cobró su recompensa; el nonce no puede reutilizarse." };
  }
  if (session.status !== "active") {
    return { ok: false, status: 409, reason: "Esta sesión de partida ya no está activa. Empieza una nueva." };
  }
  if (nowMs > Number(session.expires_at_ms)) {
    return { ok: false, status: 410, reason: "La sesión de partida ha caducado (30 min). Empieza una nueva." };
  }
  return { ok: true, session };
}

/** Registra pausa/reanudación en servidor para descontarla de la duración. */
export async function setSessionPaused(params: {
  userId: string;
  sessionId: string;
  nonce: unknown;
  paused: boolean;
}): Promise<{ ok: true; pausedTotalMs: number } | { ok: false; status: number; reason: string }> {
  const now = Date.now();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const session = await loadSessionForUpdate(connection, params.sessionId);
    const check = checkSessionUsable({ session, userId: params.userId, nonce: params.nonce, nowMs: now });
    if (!check.ok) {
      await connection.rollback();
      return check;
    }
    const row = check.session;
    let pausedTotalMs = Number(row.paused_total_ms);
    if (params.paused && row.pause_started_at_ms === null) {
      await connection.query(
        `UPDATE minigame_sessions SET pause_started_at_ms = ? WHERE id = ?`,
        [now, row.id],
      );
    } else if (!params.paused && row.pause_started_at_ms !== null) {
      pausedTotalMs += Math.max(0, now - Number(row.pause_started_at_ms));
      await connection.query(
        `UPDATE minigame_sessions SET paused_total_ms = ?, pause_started_at_ms = NULL WHERE id = ?`,
        [pausedTotalMs, row.id],
      );
    }
    await connection.commit();
    return { ok: true, pausedTotalMs };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Cobra la pista de Secuencia de Luces en servidor: saldo comprobado y
 * descuento atómico, el saldo nunca queda negativo.
 */
export async function chargeLightsHint(params: {
  userId: string;
  sessionId: string;
  nonce: unknown;
}): Promise<
  | { ok: true; totalCoins: number; hintsUsed: number; cost: number }
  | { ok: false; status: number; reason: string }
> {
  const now = Date.now();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const session = await loadSessionForUpdate(connection, params.sessionId);
    const check = checkSessionUsable({
      session,
      userId: params.userId,
      nonce: params.nonce,
      gameId: "lights",
      nowMs: now,
    });
    if (!check.ok) {
      await connection.rollback();
      return check;
    }
    const [charged] = await connection.query<ResultSetHeader>(
      `UPDATE users SET coins = coins - ? WHERE id = ? AND coins >= ?`,
      [LIGHTS_HINT_COST, params.userId, LIGHTS_HINT_COST],
    );
    if (charged.affectedRows === 0) {
      await connection.rollback();
      return {
        ok: false,
        status: 402,
        reason: `Necesitas ${LIGHTS_HINT_COST} monedas para iluminar una pista.`,
      };
    }
    await connection.query(
      `UPDATE minigame_sessions
       SET hints_used = hints_used + 1, hint_coins_charged = hint_coins_charged + ?
       WHERE id = ?`,
      [LIGHTS_HINT_COST, check.session.id],
    );
    const [userRows] = await connection.query<RowDataPacket[]>(
      `SELECT coins FROM users WHERE id = ? LIMIT 1`,
      [params.userId],
    );
    await connection.commit();
    return {
      ok: true,
      totalCoins: Number(userRows[0]?.coins ?? 0),
      hintsUsed: Number(check.session.hints_used) + 1,
      cost: LIGHTS_HINT_COST,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
