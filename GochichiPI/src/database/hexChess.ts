import { randomInt, randomUUID } from "node:crypto";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { pool } from "../db.js";
import { normalizeRoomCode } from "./rooms.js";
import { broadcastHexUpdated } from "../realtime/realtimeHub.js";
import { applyXpGain } from "../utils/evolution.js";
import {
  HEX_SEAT_COLORS,
  applyHexMove,
  chooseHexBotMove,
  findLegalMove,
  hexMoveNotation,
  hexRanking,
  initialHexState,
  legalMoves,
  resignHexSeat,
  seatsInCheck,
  type HexCoord,
  type HexState,
} from "../utils/hexChess.js";

/**
 * Ajedrez Hexagonal para 6 jugadores: servidor autoritativo.
 *
 * Salón propio (código de 6 caracteres, 6 asientos) separado de los
 * salones party de máximo 4, que no se tocan. Todo el estado vive en
 * MySQL (hex_chess_matches + hex_chess_players) y cada jugada se valida
 * con el motor compartido. Los asientos vacíos al empezar los ocupan
 * bots si el anfitrión lo eligió; si se agota el temporizador de un
 * humano, un bot juega por él (nadie queda eliminado por desconexión:
 * el asiento se conserva y al volver sigue jugando).
 */

export class HexChessError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface HexMatchRow extends RowDataPacket {
  id: string;
  code: string;
  host_user_id: string;
  status: "lobby" | "active" | "finished";
  fill_bots: number | boolean;
  turn_seconds: number;
  state_json: string;
  moves_json: string;
  turn_seat: number;
  turn_deadline: Date | string | null;
  winner_seat: number | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface HexPlayerRow extends RowDataPacket {
  match_id: string;
  seat: number;
  user_id: string | null;
  display_name: string;
  is_bot: number | boolean;
  alive: number | boolean;
  score: number;
  coins_awarded: number;
  xp_awarded: number;
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const HEX_TURN_SECONDS_OPTIONS = [15, 30, 60, 90, 120];

const BOT_DELAY_MS = (() => {
  const raw = Number(process.env.HEX_BOT_DELAY_MS);
  return Number.isFinite(raw) ? Math.max(0, Math.min(5000, raw)) : 450;
})();

const timers = new Map<string, NodeJS.Timeout>();

function randomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

async function loadMatch(
  connection: PoolConnection,
  code: string,
  forUpdate = false,
): Promise<HexMatchRow | null> {
  const [rows] = await connection.query<HexMatchRow[]>(
    `SELECT id, code, host_user_id, status, fill_bots, turn_seconds, state_json,
            moves_json, turn_seat, turn_deadline, winner_seat, created_at, updated_at
     FROM hex_chess_matches WHERE code = ?${forUpdate ? " FOR UPDATE" : ""}`,
    [code],
  );
  return rows[0] ?? null;
}

async function loadPlayers(
  connection: PoolConnection,
  matchId: string,
): Promise<HexPlayerRow[]> {
  const [rows] = await connection.query<HexPlayerRow[]>(
    `SELECT match_id, seat, user_id, display_name, is_bot, alive, score,
            coins_awarded, xp_awarded
     FROM hex_chess_players WHERE match_id = ? ORDER BY seat ASC`,
    [matchId],
  );
  return rows;
}

function serializeMatch(
  match: HexMatchRow,
  players: HexPlayerRow[],
  state: HexState,
  moves: string[],
  forUserId: string | null,
) {
  const mine = forUserId
    ? players.find((player) => player.user_id === forUserId)
    : undefined;
  const mySeat = mine ? Number(mine.seat) : null;
  return {
    id: match.id,
    code: match.code,
    status: match.status,
    hostUserId: match.host_user_id,
    isHost: forUserId !== null && match.host_user_id === forUserId,
    mySeat,
    fillBots: Boolean(match.fill_bots),
    turnSeconds: Number(match.turn_seconds),
    turnSeat: state.turnSeat,
    turnDeadline: match.turn_deadline
      ? new Date(match.turn_deadline).toISOString()
      : null,
    winnerSeat: state.winnerSeat,
    pieces: state.pieces,
    alive: state.alive,
    scores: state.scores,
    eliminationOrder: state.eliminationOrder,
    lastMove: state.lastMove,
    lastEliminations: state.lastEliminations,
    inCheckSeats: match.status === "active" ? seatsInCheck(state) : [],
    moves,
    legalMoves:
      match.status === "active" && mySeat !== null && mySeat === state.turnSeat
        ? legalMoves(state, mySeat).map((move) => ({
            from: move.from,
            to: move.to,
            capture: Boolean(move.capturePieceId),
            promotion: move.promotion,
          }))
        : [],
    players: Array.from({ length: 6 }, (_, seat) => {
      const player = players.find((candidate) => Number(candidate.seat) === seat);
      return {
        seat,
        empty: !player,
        displayName: player?.display_name ?? null,
        userId: player?.user_id ?? null,
        isBot: player ? Boolean(player.is_bot) : false,
        isHost: player ? player.user_id === match.host_user_id : false,
        alive: state.alive[seat],
        score: state.scores[seat],
        coinsAwarded: player ? Number(player.coins_awarded) : 0,
        xpAwarded: player ? Number(player.xp_awarded) : 0,
        colorName: HEX_SEAT_COLORS[seat].name,
        color: HEX_SEAT_COLORS[seat].color,
      };
    }),
    ranking: match.status === "finished" ? hexRanking(state) : null,
    createdAt: match.created_at,
    updatedAt: match.updated_at,
  };
}

export type HexMatchView = ReturnType<typeof serializeMatch>;

async function readView(
  connection: PoolConnection,
  code: string,
  forUserId: string | null,
): Promise<HexMatchView | null> {
  const match = await loadMatch(connection, code);
  if (!match) return null;
  const players = await loadPlayers(connection, match.id);
  const state = JSON.parse(match.state_json) as HexState;
  const moves = JSON.parse(match.moves_json) as string[];
  return serializeMatch(match, players, state, moves, forUserId);
}

async function persistState(
  connection: PoolConnection,
  match: HexMatchRow,
  state: HexState,
  moves: string[],
  status: HexMatchRow["status"],
): Promise<void> {
  const deadline =
    status === "active"
      ? new Date(Date.now() + Number(match.turn_seconds) * 1000)
      : null;
  await connection.query(
    `UPDATE hex_chess_matches
     SET state_json = ?, moves_json = ?, status = ?, turn_seat = ?,
         winner_seat = ?, turn_deadline = ?
     WHERE id = ?`,
    [
      JSON.stringify(state),
      JSON.stringify(moves),
      status,
      state.turnSeat,
      state.winnerSeat,
      deadline,
      match.id,
    ],
  );
  match.status = status;
  match.state_json = JSON.stringify(state);
  match.moves_json = JSON.stringify(moves);
  match.turn_seat = state.turnSeat;
  match.winner_seat = state.winnerSeat;
  match.turn_deadline = deadline;
  for (let seat = 0; seat < 6; seat += 1) {
    await connection.query(
      `UPDATE hex_chess_players SET alive = ?, score = ? WHERE match_id = ? AND seat = ?`,
      [state.alive[seat] ? 1 : 0, state.scores[seat], match.id, seat],
    );
  }
}

/**
 * Recompensas equilibradas y una sola vez por jugador: quien queda
 * eliminado cobra al caer según sus puntos (su marcador ya no cambia) y
 * el ganador cobra el premio completo al terminar. coins_awarded /
 * xp_awarded por jugador impiden cualquier doble entrega.
 */
async function awardEligibleRewards(
  connection: PoolConnection,
  match: HexMatchRow,
  players: HexPlayerRow[],
  state: HexState,
): Promise<void> {
  for (const player of players) {
    if (!player.user_id || player.is_bot) continue;
    if (Number(player.coins_awarded) > 0) continue;
    const seat = Number(player.seat);
    const isWinner = state.winnerSeat === seat;
    if (!isWinner && state.alive[seat]) continue;
    const score = state.scores[seat];
    const coins = isWinner ? 60 : Math.min(30, 8 + score);
    const xp = isWinner ? 70 : Math.min(40, 12 + score);

    await connection.query(`UPDATE users SET coins = coins + ? WHERE id = ?`, [
      coins,
      player.user_id,
    ]);
    const [petRows] = await connection.query<RowDataPacket[]>(
      `SELECT id, stage, level, xp FROM pets WHERE user_id = ? ORDER BY is_active DESC LIMIT 1 FOR UPDATE`,
      [player.user_id],
    );
    const [upgradeRows] = await connection.query<RowDataPacket[]>(
      `SELECT upgrade_id FROM pet_upgrades WHERE user_id = ?`,
      [player.user_id],
    );
    if (petRows[0]) {
      const progression = applyXpGain({
        currentLevel: Number(petRows[0].level ?? 1),
        currentXp: Number(petRows[0].xp ?? 0),
        currentStage: Number(petRows[0].stage ?? 1),
        baseXpGain: xp,
        unlockedUpgrades: upgradeRows.map((row) => String(row.upgrade_id)),
      });
      await connection.query(
        `UPDATE pets SET level = ?, xp = ?, stage = ?,
                happiness = LEAST(100, happiness + 10), last_updated_at = NOW()
         WHERE id = ?`,
        [progression.level, progression.xp, progression.stage, petRows[0].id],
      );
    }
    await connection.query(
      `UPDATE hex_chess_players SET coins_awarded = ?, xp_awarded = ?
       WHERE match_id = ? AND seat = ?`,
      [coins, xp, match.id, seat],
    );
    player.coins_awarded = coins;
    player.xp_awarded = xp;
  }
}

function eliminationLines(
  state: HexState,
  players: HexPlayerRow[],
): string[] {
  const nameOf = (seat: number) =>
    players.find((player) => Number(player.seat) === seat)?.display_name ??
    HEX_SEAT_COLORS[seat].name;
  return state.lastEliminations.map((elimination) => {
    const who = `${nameOf(elimination.seat)} (${HEX_SEAT_COLORS[elimination.seat].name})`;
    if (elimination.reason === "rendicion") return `🏳️ ${who} se rinde y queda eliminado.`;
    if (elimination.reason === "ahogado") {
      return `💀 ${who} queda ahogado sin jugadas y eliminado (sin bonus).`;
    }
    const bonus =
      elimination.bonusSeat !== null
        ? ` Bonus +10 para ${nameOf(elimination.bonusSeat)}.`
        : "";
    return `💀 ${who} recibe jaque mate y queda eliminado.${bonus}`;
  });
}

function broadcast(match: HexMatchRow, players: HexPlayerRow[], state: HexState, moves: string[]): void {
  broadcastHexUpdated(match.code, {
    match: serializeMatch(match, players, state, moves, null),
  });
}

function clearTimer(code: string): void {
  const existing = timers.get(code);
  if (existing) {
    clearTimeout(existing);
    timers.delete(code);
  }
}

/**
 * Programa el siguiente paso automático: si toca a un bot, juega tras una
 * pequeña pausa; si toca a un humano, al agotarse su temporizador un bot
 * juega por él. Los temporizadores se reprograman tras cada jugada y al
 * arrancar el servidor (resumeHexChessTimers).
 */
export async function scheduleHexTurn(code: string): Promise<void> {
  clearTimer(code);
  const connection = await pool.getConnection();
  try {
    const match = await loadMatch(connection, code);
    if (!match || match.status !== "active") return;
    const players = await loadPlayers(connection, match.id);
    const current = players.find(
      (player) => Number(player.seat) === Number(match.turn_seat),
    );
    if (!current) return;
    let delay: number;
    let mode: "bot" | "timeout";
    if (current.is_bot) {
      delay = BOT_DELAY_MS;
      mode = "bot";
    } else {
      const deadline = match.turn_deadline
        ? new Date(match.turn_deadline).getTime()
        : Date.now() + Number(match.turn_seconds) * 1000;
      delay = Math.max(0, deadline - Date.now());
      mode = "timeout";
    }
    const timer = setTimeout(() => {
      timers.delete(code);
      void automaticTurn(code, mode).catch((error) => {
        console.error(`Error en turno automático hexagonal (${code}):`, error);
      });
    }, delay);
    timer.unref?.();
    timers.set(code, timer);
  } finally {
    connection.release();
  }
}

/** Jugada automática: bot en su asiento o bot sustituyendo por tiempo. */
async function automaticTurn(code: string, mode: "bot" | "timeout"): Promise<void> {
  const connection = await pool.getConnection();
  let shouldSchedule = false;
  try {
    await connection.beginTransaction();
    const match = await loadMatch(connection, code, true);
    if (!match || match.status !== "active") {
      await connection.rollback();
      return;
    }
    const players = await loadPlayers(connection, match.id);
    const state = JSON.parse(match.state_json) as HexState;
    const moves = JSON.parse(match.moves_json) as string[];
    const current = players.find((player) => Number(player.seat) === state.turnSeat);
    if (!current) {
      await connection.rollback();
      return;
    }
    if (mode === "bot" && !current.is_bot) {
      await connection.rollback();
      shouldSchedule = true;
      return;
    }
    if (mode === "timeout") {
      if (current.is_bot) {
        await connection.rollback();
        shouldSchedule = true;
        return;
      }
      const deadline = match.turn_deadline
        ? new Date(match.turn_deadline).getTime()
        : 0;
      if (deadline > Date.now()) {
        await connection.rollback();
        shouldSchedule = true;
        return;
      }
    }

    const botMove = chooseHexBotMove(state, state.turnSeat);
    let nextState: HexState;
    if (botMove) {
      const notation = hexMoveNotation(state, botMove);
      nextState = applyHexMove(state, botMove, { byBotTimeout: mode === "timeout" });
      moves.push(
        mode === "timeout"
          ? `${notation} (bot por tiempo: se agotó el turno de ${current.display_name})`
          : `${notation} (bot)`,
      );
    } else {
      // No debería pasar (el motor elimina a quien no puede mover), pero
      // si pasa, el asiento se retira para no bloquear la partida.
      nextState = resignHexSeat(state, state.turnSeat);
      moves.push(`🏳️ ${current.display_name} no tiene jugadas y queda eliminado.`);
    }
    moves.push(...eliminationLines(nextState, players));
    if (nextState.winnerSeat !== null) {
      const winner = players.find(
        (player) => Number(player.seat) === nextState.winnerSeat,
      );
      moves.push(
        `🏆 ${winner?.display_name ?? "—"} (${HEX_SEAT_COLORS[nextState.winnerSeat].name}) gana la partida.`,
      );
    }
    await awardEligibleRewards(connection, match, players, nextState);
    await persistState(
      connection,
      match,
      nextState,
      moves,
      nextState.winnerSeat !== null ? "finished" : "active",
    );
    await connection.commit();
    broadcast(match, players, nextState, moves);
    shouldSchedule = true;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
    if (shouldSchedule) await scheduleHexTurn(code);
  }
}

/**
 * Si al consultar el estado el temporizador ya venció (p. ej. tras un
 * reinicio del servidor), resuelve ese turno en el acto.
 */
async function resolveExpiredTurn(code: string): Promise<void> {
  const connection = await pool.getConnection();
  try {
    const match = await loadMatch(connection, code);
    if (!match || match.status !== "active" || !match.turn_deadline) return;
    if (new Date(match.turn_deadline).getTime() > Date.now()) return;
    const players = await loadPlayers(connection, match.id);
    const current = players.find(
      (player) => Number(player.seat) === Number(match.turn_seat),
    );
    if (!current) return;
    await automaticTurn(code, current.is_bot ? "bot" : "timeout");
  } finally {
    connection.release();
  }
}

/** Al arrancar: reprograma bots y temporizadores de partidas en curso. */
export async function resumeHexChessTimers(): Promise<void> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT code FROM hex_chess_matches WHERE status = 'active'`,
  );
  for (const row of rows) {
    await scheduleHexTurn(String(row.code));
  }
}

export async function isHexMember(code: string, userId: string): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT p.seat FROM hex_chess_players p
     JOIN hex_chess_matches m ON m.id = p.match_id
     WHERE m.code = ? AND p.user_id = ? LIMIT 1`,
    [normalizeRoomCode(code), userId],
  );
  return rows.length > 0;
}

export async function createHexMatch(
  userId: string,
  username: string,
  fillBots: boolean,
  turnSeconds: number,
): Promise<HexMatchView> {
  const seconds = HEX_TURN_SECONDS_OPTIONS.includes(turnSeconds) ? turnSeconds : 60;
  const state = initialHexState();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = randomCode();
    const matchId = randomUUID();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query(
        `INSERT INTO hex_chess_matches
         (id, code, host_user_id, status, fill_bots, turn_seconds, state_json,
          moves_json, turn_seat, turn_deadline, winner_seat)
         VALUES (?, ?, ?, 'lobby', ?, ?, ?, '[]', 0, NULL, NULL)`,
        [matchId, code, userId, fillBots ? 1 : 0, seconds, JSON.stringify(state)],
      );
      await connection.query(
        `INSERT INTO hex_chess_players
         (match_id, seat, user_id, display_name, is_bot, alive, score, coins_awarded, xp_awarded)
         VALUES (?, 0, ?, ?, 0, 1, 0, 0, 0)`,
        [matchId, userId, username],
      );
      const view = await readView(connection, code, userId);
      await connection.commit();
      if (!view) throw new HexChessError(500, "No se pudo crear el salón hexagonal.");
      return view;
    } catch (error) {
      await connection.rollback().catch(() => {});
      const codeTaken =
        typeof error === "object" &&
        error !== null &&
        (error as { code?: string }).code === "ER_DUP_ENTRY";
      if (!codeTaken || attempt === 7) throw error;
    } finally {
      connection.release();
    }
  }
  throw new HexChessError(500, "No se pudo crear el salón hexagonal.");
}

export async function joinHexMatch(
  rawCode: string,
  userId: string,
  username: string,
): Promise<HexMatchView> {
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 6) throw new HexChessError(400, "El código debe tener 6 caracteres.");
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const match = await loadMatch(connection, code, true);
    if (!match) {
      await connection.rollback();
      throw new HexChessError(404, "No existe ningún salón hexagonal con ese código.");
    }
    const players = await loadPlayers(connection, match.id);
    if (players.some((player) => player.user_id === userId)) {
      const view = await readView(connection, code, userId);
      await connection.commit();
      if (!view) throw new HexChessError(500, "No se pudo cargar el salón.");
      return view;
    }
    if (match.status !== "lobby") {
      await connection.rollback();
      throw new HexChessError(409, "Esa partida ya ha empezado.");
    }
    const taken = new Set(players.map((player) => Number(player.seat)));
    const freeSeat = [0, 1, 2, 3, 4, 5].find((seat) => !taken.has(seat));
    if (freeSeat === undefined) {
      await connection.rollback();
      throw new HexChessError(409, "El salón hexagonal ya está completo (6 jugadores).");
    }
    await connection.query(
      `INSERT INTO hex_chess_players
       (match_id, seat, user_id, display_name, is_bot, alive, score, coins_awarded, xp_awarded)
       VALUES (?, ?, ?, ?, 0, 1, 0, 0, 0)`,
      [match.id, freeSeat, userId, username],
    );
    const view = await readView(connection, code, userId);
    const updatedPlayers = await loadPlayers(connection, match.id);
    await connection.commit();
    const state = JSON.parse(match.state_json) as HexState;
    broadcast(match, updatedPlayers, state, JSON.parse(match.moves_json) as string[]);
    if (!view) throw new HexChessError(500, "No se pudo cargar el salón.");
    return view;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

export async function getHexMatchView(
  rawCode: string,
  userId: string,
): Promise<HexMatchView> {
  const code = normalizeRoomCode(rawCode);
  await resolveExpiredTurn(code);
  const connection = await pool.getConnection();
  try {
    const view = await readView(connection, code, userId);
    if (!view) throw new HexChessError(404, "Salón hexagonal no encontrado.");
    if (view.mySeat === null) {
      throw new HexChessError(403, "No formas parte de este salón hexagonal.");
    }
    return view;
  } finally {
    connection.release();
  }
}

export async function getActiveHexMatchView(
  userId: string,
): Promise<HexMatchView | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT m.code FROM hex_chess_matches m
     JOIN hex_chess_players p ON p.match_id = m.id
     WHERE p.user_id = ? AND m.status IN ('lobby', 'active')
     ORDER BY m.updated_at DESC LIMIT 1`,
    [userId],
  );
  if (!rows[0]) return null;
  return getHexMatchView(String(rows[0].code), userId);
}

export async function startHexMatch(
  rawCode: string,
  userId: string,
): Promise<HexMatchView> {
  const code = normalizeRoomCode(rawCode);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const match = await loadMatch(connection, code, true);
    if (!match) {
      await connection.rollback();
      throw new HexChessError(404, "Salón hexagonal no encontrado.");
    }
    if (match.host_user_id !== userId) {
      await connection.rollback();
      throw new HexChessError(403, "Solo el anfitrión puede empezar la partida.");
    }
    if (match.status !== "lobby") {
      await connection.rollback();
      throw new HexChessError(409, "Esa partida ya ha empezado.");
    }
    let players = await loadPlayers(connection, match.id);
    const taken = new Set(players.map((player) => Number(player.seat)));
    const emptySeats = [0, 1, 2, 3, 4, 5].filter((seat) => !taken.has(seat));
    if (emptySeats.length > 0 && !match.fill_bots) {
      await connection.rollback();
      throw new HexChessError(
        409,
        "Faltan jugadores y este salón no rellena con bots: espera a que se unan 6 personas.",
      );
    }
    for (const seat of emptySeats) {
      await connection.query(
        `INSERT INTO hex_chess_players
         (match_id, seat, user_id, display_name, is_bot, alive, score, coins_awarded, xp_awarded)
         VALUES (?, ?, NULL, ?, 1, 1, 0, 0, 0)`,
        [match.id, seat, `Bot ${HEX_SEAT_COLORS[seat].name}`],
      );
    }
    players = await loadPlayers(connection, match.id);
    const state = initialHexState();
    const moves = [
      `♞ Empieza la partida hexagonal: ${players
        .map((player) => `${player.display_name} (${HEX_SEAT_COLORS[Number(player.seat)].name})`)
        .join(", ")}.`,
    ];
    await persistState(connection, match, state, moves, "active");
    const view = serializeMatch(match, players, state, moves, userId);
    await connection.commit();
    broadcast(match, players, state, moves);
    await scheduleHexTurn(code);
    return view;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

export async function moveHexMatch(
  rawCode: string,
  userId: string,
  from: HexCoord,
  to: HexCoord,
): Promise<HexMatchView> {
  const code = normalizeRoomCode(rawCode);
  await resolveExpiredTurn(code);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const match = await loadMatch(connection, code, true);
    if (!match) {
      await connection.rollback();
      throw new HexChessError(404, "Salón hexagonal no encontrado.");
    }
    const players = await loadPlayers(connection, match.id);
    const mine = players.find((player) => player.user_id === userId);
    if (!mine) {
      await connection.rollback();
      throw new HexChessError(403, "No formas parte de este salón hexagonal.");
    }
    if (match.status !== "active") {
      await connection.rollback();
      throw new HexChessError(409, "La partida no está en curso.");
    }
    const state = JSON.parse(match.state_json) as HexState;
    const moves = JSON.parse(match.moves_json) as string[];
    const mySeat = Number(mine.seat);
    if (!state.alive[mySeat]) {
      await connection.rollback();
      throw new HexChessError(409, "Ya estás eliminado en esta partida.");
    }
    if (state.turnSeat !== mySeat) {
      await connection.rollback();
      throw new HexChessError(409, "No es tu turno.");
    }
    const move = findLegalMove(state, mySeat, from, to);
    if (!move) {
      await connection.rollback();
      throw new HexChessError(400, "Jugada ilegal: esa pieza no puede ir ahí.");
    }
    const notation = hexMoveNotation(state, move);
    const nextState = applyHexMove(state, move);
    moves.push(notation, ...eliminationLines(nextState, players));
    if (nextState.winnerSeat !== null) {
      const winner = players.find(
        (player) => Number(player.seat) === nextState.winnerSeat,
      );
      moves.push(
        `🏆 ${winner?.display_name ?? "—"} (${HEX_SEAT_COLORS[nextState.winnerSeat].name}) gana la partida.`,
      );
    }
    await awardEligibleRewards(connection, match, players, nextState);
    await persistState(
      connection,
      match,
      nextState,
      moves,
      nextState.winnerSeat !== null ? "finished" : "active",
    );
    const view = serializeMatch(match, players, nextState, moves, userId);
    await connection.commit();
    broadcast(match, players, nextState, moves);
    await scheduleHexTurn(code);
    return view;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

export async function resignHexMatch(
  rawCode: string,
  userId: string,
): Promise<HexMatchView> {
  const code = normalizeRoomCode(rawCode);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const match = await loadMatch(connection, code, true);
    if (!match) {
      await connection.rollback();
      throw new HexChessError(404, "Salón hexagonal no encontrado.");
    }
    const players = await loadPlayers(connection, match.id);
    const mine = players.find((player) => player.user_id === userId);
    if (!mine) {
      await connection.rollback();
      throw new HexChessError(403, "No formas parte de este salón hexagonal.");
    }
    if (match.status !== "active") {
      await connection.rollback();
      throw new HexChessError(409, "La partida no está en curso.");
    }
    const state = JSON.parse(match.state_json) as HexState;
    const moves = JSON.parse(match.moves_json) as string[];
    const mySeat = Number(mine.seat);
    if (!state.alive[mySeat]) {
      await connection.rollback();
      throw new HexChessError(409, "Ya estás eliminado en esta partida.");
    }
    const nextState = resignHexSeat(state, mySeat);
    moves.push(...eliminationLines(nextState, players));
    if (nextState.winnerSeat !== null) {
      const winner = players.find(
        (player) => Number(player.seat) === nextState.winnerSeat,
      );
      moves.push(
        `🏆 ${winner?.display_name ?? "—"} (${HEX_SEAT_COLORS[nextState.winnerSeat].name}) gana la partida.`,
      );
    }
    await awardEligibleRewards(connection, match, players, nextState);
    await persistState(
      connection,
      match,
      nextState,
      moves,
      nextState.winnerSeat !== null ? "finished" : "active",
    );
    const view = serializeMatch(match, players, nextState, moves, userId);
    await connection.commit();
    broadcast(match, players, nextState, moves);
    await scheduleHexTurn(code);
    return view;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}
