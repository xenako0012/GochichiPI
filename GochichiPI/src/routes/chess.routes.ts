import { randomUUID } from "node:crypto";
import { Router, type Response } from "express";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import {
  applyMove,
  chessStatus,
  chooseAiMove,
  findLegalMove,
  initialChessState,
  legalMoves,
  moveNotation,
  squareName,
  type ChessDifficulty,
  type ChessPieceType,
  type ChessState,
} from "../utils/chess.js";
import { applyXpGain } from "../utils/evolution.js";

const router = Router();

/**
 * Ajedrez Relic contra la máquina, con el servidor como autoridad:
 * valida cada jugada con el motor compartido, mueve a la máquina, persiste
 * la partida en MySQL (chess_matches) y entrega la recompensa una sola vez
 * al terminar. El multijugador de ajedrez llegará en una fase posterior
 * reutilizando esta misma tabla (mode = 'multiplayer').
 */

interface ChessMatchRow extends RowDataPacket {
  id: string;
  white_user_id: string | null;
  black_user_id: string | null;
  mode: "ai_easy" | "ai_hard" | "multiplayer";
  status: string;
  winner: "white" | "black" | "draw" | null;
  turn_color: "w" | "b";
  board_state_json: string;
  moves_json: string;
  coins_awarded: number;
  created_at: Date | string;
  updated_at: Date | string;
}

const REWARDS: Record<
  ChessDifficulty,
  { win: { coins: number; xp: number }; draw: { coins: number; xp: number }; loss: { coins: number; xp: number } }
> = {
  easy: {
    win: { coins: 25, xp: 30 },
    draw: { coins: 12, xp: 18 },
    loss: { coins: 6, xp: 12 },
  },
  hard: {
    win: { coins: 45, xp: 50 },
    draw: { coins: 18, xp: 26 },
    loss: { coins: 8, xp: 16 },
  },
};

function parseSquare(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const match = /^([a-h])([1-8])$/.exec(raw.trim().toLowerCase());
  if (!match) return null;
  const file = match[1].charCodeAt(0) - "a".charCodeAt(0);
  const rank = 8 - Number(match[2]);
  return rank * 8 + file;
}

function serializeMatch(row: ChessMatchRow) {
  const state = JSON.parse(row.board_state_json) as ChessState;
  const moves = JSON.parse(row.moves_json) as string[];
  const status = chessStatus(state);
  return {
    id: row.id,
    mode: row.mode,
    difficulty: row.mode === "ai_hard" ? "hard" : "easy",
    status: row.status,
    winner: row.winner,
    turn: state.turn,
    board: state.board,
    moves,
    inCheck: status.inCheck,
    statusReason: status.reason,
    legalMoves:
      row.status === "active" && state.turn === "w"
        ? legalMoves(state).map((move) => ({
            from: squareName(move.from),
            to: squareName(move.to),
            promotion: move.promotion ?? null,
            capture: Boolean(move.capture),
          }))
        : [],
    coinsAwarded: row.coins_awarded,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function loadMatch(
  connection: PoolConnection,
  matchId: string,
  userId: string,
  forUpdate = false,
): Promise<ChessMatchRow | null> {
  const [rows] = await connection.query<ChessMatchRow[]>(
    `SELECT id, white_user_id, black_user_id, mode, status, winner, turn_color,
            board_state_json, moves_json, coins_awarded, created_at, updated_at
     FROM chess_matches
     WHERE id = ? AND white_user_id = ?${forUpdate ? " FOR UPDATE" : ""}`,
    [matchId, userId],
  );
  return rows[0] ?? null;
}

/** Entrega monedas y XP una sola vez, dentro de la transacción de cierre. */
async function awardReward(
  connection: PoolConnection,
  userId: string,
  difficulty: ChessDifficulty,
  outcome: "win" | "draw" | "loss",
): Promise<{ coins: number; xp: number; totalCoins: number | null }> {
  const reward = REWARDS[difficulty][outcome];
  await connection.query(`UPDATE users SET coins = coins + ? WHERE id = ?`, [
    reward.coins,
    userId,
  ]);

  const [petRows] = await connection.query<RowDataPacket[]>(
    `SELECT id, stage, level, xp FROM pets WHERE user_id = ? ORDER BY is_active DESC LIMIT 1 FOR UPDATE`,
    [userId],
  );
  const [upgradeRows] = await connection.query<RowDataPacket[]>(
    `SELECT upgrade_id FROM pet_upgrades WHERE user_id = ?`,
    [userId],
  );
  if (petRows[0]) {
    const progression = applyXpGain({
      currentLevel: Number(petRows[0].level ?? 1),
      currentXp: Number(petRows[0].xp ?? 0),
      currentStage: Number(petRows[0].stage ?? 1),
      baseXpGain: reward.xp,
      unlockedUpgrades: upgradeRows.map((row) => String(row.upgrade_id)),
    });
    await connection.query(
      `UPDATE pets SET level = ?, xp = ?, stage = ?,
              happiness = LEAST(100, happiness + 10), last_updated_at = NOW()
       WHERE id = ?`,
      [progression.level, progression.xp, progression.stage, petRows[0].id],
    );
  }

  const [coinRows] = await connection.query<RowDataPacket[]>(
    `SELECT coins FROM users WHERE id = ? LIMIT 1`,
    [userId],
  );
  return {
    coins: reward.coins,
    xp: reward.xp,
    totalCoins: coinRows[0] ? Number(coinRows[0].coins) : null,
  };
}

async function persistMatch(
  connection: PoolConnection,
  matchId: string,
  state: ChessState,
  moves: string[],
  status: string,
  winner: "white" | "black" | "draw" | null,
  coinsAwarded: number,
): Promise<void> {
  await connection.query(
    `UPDATE chess_matches
     SET board_state_json = ?, moves_json = ?, status = ?, winner = ?,
         turn_color = ?, coins_awarded = ?
     WHERE id = ?`,
    [JSON.stringify(state), JSON.stringify(moves), status, winner, state.turn, coinsAwarded, matchId],
  );
}

// POST /api/chess/start — Nueva partida contra la máquina (fácil o difícil).
router.post("/start", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const difficulty: ChessDifficulty = req.body?.difficulty === "hard" ? "hard" : "easy";
  const state = initialChessState();
  const matchId = randomUUID();

  try {
    await pool.query(
      `INSERT INTO chess_matches
       (id, white_user_id, black_user_id, mode, status, winner, turn_color,
        board_state_json, moves_json, coins_awarded)
       VALUES (?, ?, NULL, ?, 'active', NULL, 'w', ?, '[]', 0)`,
      [matchId, userId, difficulty === "hard" ? "ai_hard" : "ai_easy", JSON.stringify(state)],
    );
    const connection = await pool.getConnection();
    try {
      const row = await loadMatch(connection, matchId, userId);
      res.status(201).json({ match: row ? serializeMatch(row) : null });
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Error en POST /api/chess/start:", error);
    res.status(500).json({ message: "No se pudo crear la partida de ajedrez." });
  }
});

// GET /api/chess/active — Partida en curso para retomarla al volver.
router.get("/active", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  try {
    const [rows] = await pool.query<ChessMatchRow[]>(
      `SELECT id, white_user_id, black_user_id, mode, status, winner, turn_color,
              board_state_json, moves_json, coins_awarded, created_at, updated_at
       FROM chess_matches
       WHERE white_user_id = ? AND status = 'active'
       ORDER BY updated_at DESC
       LIMIT 1`,
      [userId],
    );
    res.json({ match: rows[0] ? serializeMatch(rows[0]) : null });
  } catch (error) {
    console.error("Error en GET /api/chess/active:", error);
    res.status(500).json({ message: "No se pudo cargar tu partida de ajedrez." });
  }
});

// GET /api/chess/history — Últimas partidas terminadas.
router.get("/history", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  try {
    const [rows] = await pool.query<ChessMatchRow[]>(
      `SELECT id, white_user_id, black_user_id, mode, status, winner, turn_color,
              board_state_json, moves_json, coins_awarded, created_at, updated_at
       FROM chess_matches
       WHERE white_user_id = ? AND status <> 'active'
       ORDER BY updated_at DESC
       LIMIT 10`,
      [userId],
    );
    res.json({
      matches: rows.map((row) => ({
        id: row.id,
        mode: row.mode,
        status: row.status,
        winner: row.winner,
        moves: (JSON.parse(row.moves_json) as string[]).length,
        coinsAwarded: row.coins_awarded,
        updatedAt: row.updated_at,
      })),
    });
  } catch (error) {
    console.error("Error en GET /api/chess/history:", error);
    res.status(500).json({ message: "No se pudo cargar el historial de ajedrez." });
  }
});

// POST /api/chess/:id/move — Jugada del jugador; la máquina responde en servidor.
router.post("/:id/move", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const matchId = String(req.params.id || "");
  const from = parseSquare(req.body?.from);
  const to = parseSquare(req.body?.to);
  const promotion = ["q", "r", "b", "n"].includes(String(req.body?.promotion))
    ? (String(req.body.promotion) as ChessPieceType)
    : undefined;

  if (from === null || to === null) {
    res.status(400).json({ message: "Casillas no válidas: usa formato como e2 y e4." });
    return;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const row = await loadMatch(connection, matchId, userId, true);
    if (!row) {
      await connection.rollback();
      res.status(404).json({ message: "Partida no encontrada." });
      return;
    }
    if (row.status !== "active") {
      await connection.rollback();
      res.status(409).json({ message: "Esa partida ya ha terminado." });
      return;
    }

    let state = JSON.parse(row.board_state_json) as ChessState;
    const moves = JSON.parse(row.moves_json) as string[];
    if (state.turn !== "w") {
      await connection.rollback();
      res.status(409).json({ message: "No es tu turno." });
      return;
    }

    const playerMove = findLegalMove(state, from, to, promotion);
    if (!playerMove) {
      await connection.rollback();
      res.status(400).json({ message: "Jugada ilegal: esa pieza no puede ir ahí." });
      return;
    }

    moves.push(moveNotation(state, playerMove));
    state = applyMove(state, playerMove);
    let status = chessStatus(state);

    // Respuesta de la máquina si la partida sigue.
    if (!status.over) {
      const difficulty: ChessDifficulty = row.mode === "ai_hard" ? "hard" : "easy";
      const aiMove = chooseAiMove(state, difficulty);
      if (aiMove) {
        moves.push(moveNotation(state, aiMove));
        state = applyMove(state, aiMove);
        status = chessStatus(state);
      }
    }

    let reward: { coins: number; xp: number; totalCoins: number | null } | null = null;
    let dbStatus = "active";
    let winner: "white" | "black" | "draw" | null = null;
    let coinsAwarded = row.coins_awarded;

    if (status.over) {
      dbStatus = status.result ?? "draw";
      winner = status.winner === "w" ? "white" : status.winner === "b" ? "black" : "draw";
      if (coinsAwarded === 0) {
        const difficulty: ChessDifficulty = row.mode === "ai_hard" ? "hard" : "easy";
        const outcome = winner === "white" ? "win" : winner === "draw" ? "draw" : "loss";
        reward = await awardReward(connection, userId, difficulty, outcome);
        coinsAwarded = reward.coins;
      }
    }

    await persistMatch(connection, matchId, state, moves, dbStatus, winner, coinsAwarded);
    const updated = await loadMatch(connection, matchId, userId);
    await connection.commit();
    res.json({ match: updated ? serializeMatch(updated) : null, reward });
  } catch (error) {
    await connection.rollback();
    console.error("Error en POST /api/chess/:id/move:", error);
    res.status(500).json({ message: "No se pudo registrar la jugada." });
  } finally {
    connection.release();
  }
});

// POST /api/chess/:id/resign — Rendición con recompensa de consolación única.
router.post("/:id/resign", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const matchId = String(req.params.id || "");

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const row = await loadMatch(connection, matchId, userId, true);
    if (!row) {
      await connection.rollback();
      res.status(404).json({ message: "Partida no encontrada." });
      return;
    }
    if (row.status !== "active") {
      await connection.rollback();
      res.status(409).json({ message: "Esa partida ya ha terminado." });
      return;
    }

    const state = JSON.parse(row.board_state_json) as ChessState;
    const moves = JSON.parse(row.moves_json) as string[];
    const difficulty: ChessDifficulty = row.mode === "ai_hard" ? "hard" : "easy";
    const reward =
      row.coins_awarded === 0 ? await awardReward(connection, userId, difficulty, "loss") : null;

    await persistMatch(
      connection,
      matchId,
      state,
      moves,
      "resigned",
      "black",
      reward?.coins ?? row.coins_awarded,
    );
    const updated = await loadMatch(connection, matchId, userId);
    await connection.commit();
    res.json({ match: updated ? serializeMatch(updated) : null, reward });
  } catch (error) {
    await connection.rollback();
    console.error("Error en POST /api/chess/:id/resign:", error);
    res.status(500).json({ message: "No se pudo cerrar la partida." });
  } finally {
    connection.release();
  }
});

export default router;
