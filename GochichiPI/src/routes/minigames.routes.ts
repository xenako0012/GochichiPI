import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { applyValidatedMinigameReward } from "../database/minigameRewards.js";
import {
  activeDurationSec,
  chargeLightsHint,
  checkSessionUsable,
  createMinigameSession,
  loadSessionForUpdate,
  setSessionPaused,
} from "../database/minigameSessions.js";
import { normalizeMinigameId } from "../types/minigames.js";
import {
  LIGHTS_HINT_COST,
  validateAndComputeMinigameReward,
} from "../utils/minigameRules.js";

const router = Router();

interface BestRow extends RowDataPacket {
  game_id: string;
  best_score: number;
  times_played: number;
  total_coins: number;
}

interface RecentRow extends RowDataPacket {
  id: number;
  game_id: string;
  score: number;
  duration_sec: number;
  coins_earned: number;
  xp_earned: number;
  room_code: string | null;
  created_at: Date | string;
}

const completeLimiter = createRateLimiter({
  windowMs: 10_000,
  maxAttempts: 6,
  keyBuilder: (req) => (req as AuthenticatedRequest).auth?.userId ?? req.ip ?? "local",
  message: "Demasiados envíos seguidos de resultados de minijuego.",
});

// GET /api/minigames/stats — Devuelve récords personales, partidas jugadas e historial desde MySQL.
router.get("/stats", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  try {
    const [bests] = await pool.query<BestRow[]>(
      `SELECT game_id,
              MAX(score) AS best_score,
              COUNT(*) AS times_played,
              SUM(coins_earned) AS total_coins
       FROM minigame_scores
       WHERE user_id = ?
       GROUP BY game_id`,
      [userId],
    );

    const [recent] = await pool.query<RecentRow[]>(
      `SELECT id, game_id, score, duration_sec, coins_earned, xp_earned, room_code, created_at
       FROM minigame_scores
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 15`,
      [userId],
    );

    const byGame: Record<
      string,
      { bestScore: number; timesPlayed: number; totalCoins: number }
    > = {};
    for (const row of bests) {
      // Datos antiguos con alias heredados se leen bajo el identificador propio.
      const gameId = normalizeMinigameId(row.game_id) ?? row.game_id;
      const prev = byGame[gameId];
      byGame[gameId] = {
        bestScore: Math.max(prev?.bestScore ?? 0, Number(row.best_score ?? 0)),
        timesPlayed: (prev?.timesPlayed ?? 0) + Number(row.times_played ?? 0),
        totalCoins: (prev?.totalCoins ?? 0) + Number(row.total_coins ?? 0),
      };
    }

    // Ajedrez clásico y hexagonal: resumen real para el catálogo.
    const [chessRows] = await pool.query<BestRow[]>(
      `SELECT 'ajedrez' AS game_id,
              SUM(CASE WHEN winner = 'white' THEN 1 ELSE 0 END) AS best_score,
              COUNT(*) AS times_played,
              SUM(coins_awarded) AS total_coins
       FROM chess_matches
       WHERE white_user_id = ? AND status NOT IN ('active', 'paused')`,
      [userId],
    );
    const [hexRows] = await pool.query<BestRow[]>(
      `SELECT 'ajedrez-hexagonal' AS game_id,
              MAX(hp.score) AS best_score,
              COUNT(*) AS times_played,
              SUM(hp.coins_awarded) AS total_coins
       FROM hex_chess_players hp
       JOIN hex_chess_matches hm ON hm.id = hp.match_id
       WHERE hp.user_id = ? AND hm.status = 'finished'`,
      [userId],
    );
    for (const row of [...chessRows, ...hexRows]) {
      if (Number(row.times_played ?? 0) > 0) {
        byGame[row.game_id] = {
          bestScore: Number(row.best_score ?? 0),
          timesPlayed: Number(row.times_played ?? 0),
          totalCoins: Number(row.total_coins ?? 0),
        };
      }
    }

    res.json({
      byGame,
      recent: recent.map((r) => ({
        id: r.id,
        gameId: normalizeMinigameId(r.game_id) ?? r.game_id,
        score: r.score,
        durationSec: r.duration_sec,
        coinsEarned: r.coins_earned,
        xpEarned: r.xp_earned,
        roomCode: r.room_code,
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    console.error("Error en GET /api/minigames/stats:", error);
    res.status(500).json({ message: "No se pudieron cargar tus récords de minijuegos." });
  }
});

const startLimiter = createRateLimiter({
  windowMs: 10_000,
  maxAttempts: 10,
  keyBuilder: (req) => (req as AuthenticatedRequest).auth?.userId ?? req.ip ?? "local",
  message: "Demasiados inicios seguidos de minijuego.",
});

// POST /api/minigames/start — Registra la sesión de partida con nonce en MySQL.
// Sin esta sesión no se puede cobrar recompensa al terminar.
router.post(
  "/start",
  requireAuth,
  startLimiter.middleware,
  async (req: AuthenticatedRequest, res: Response) => {
    const gameId = normalizeMinigameId(
      typeof req.body?.gameId === "string" ? req.body.gameId : null,
    );
    if (!gameId) {
      res.status(400).json({ message: "Identificador de minijuego no reconocido." });
      return;
    }
    try {
      const session = await createMinigameSession({ userId: req.auth!.userId, gameId });
      res.status(201).json({ gameId, hintCost: LIGHTS_HINT_COST, ...session });
    } catch (error) {
      console.error("Error en POST /api/minigames/start:", error);
      res.status(500).json({ message: "No se pudo registrar el inicio de la partida." });
    }
  },
);

// POST /api/minigames/pause — Registra pausa/reanudación para que la duración
// activa medida en servidor no incluya el tiempo en pausa.
router.post("/pause", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId : "";
  try {
    const result = await setSessionPaused({
      userId: req.auth!.userId,
      sessionId,
      nonce: req.body?.nonce,
      paused: req.body?.paused === true,
    });
    if (!result.ok) {
      res.status(result.status).json({ message: result.reason });
      return;
    }
    res.json({ ok: true, pausedTotalMs: result.pausedTotalMs });
  } catch (error) {
    console.error("Error en POST /api/minigames/pause:", error);
    res.status(500).json({ message: "No se pudo registrar la pausa de la partida." });
  }
});

// POST /api/minigames/hint — Pista de Secuencia de Luces cobrada en servidor.
router.post("/hint", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId : "";
  try {
    const result = await chargeLightsHint({
      userId: req.auth!.userId,
      sessionId,
      nonce: req.body?.nonce,
    });
    if (!result.ok) {
      res.status(result.status).json({ message: result.reason });
      return;
    }
    res.json(result);
  } catch (error) {
    console.error("Error en POST /api/minigames/hint:", error);
    res.status(500).json({ message: "No se pudo cobrar la pista." });
  }
});

// POST /api/minigames/complete — Exige sesión con nonce válido y no reutilizado,
// mide la duración activa en servidor (sin pausas), valida la puntuación
// plausible para ese tiempo y aplica la recompensa una sola vez en MySQL.
router.post(
  "/complete",
  requireAuth,
  completeLimiter.middleware,
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    const gameId = normalizeMinigameId(
      typeof req.body?.gameId === "string" ? req.body.gameId : null,
    );
    if (!gameId) {
      res.status(400).json({ message: "Identificador de minijuego no reconocido." });
      return;
    }
    const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId : "";
    if (!sessionId || typeof req.body?.nonce !== "string") {
      res.status(400).json({
        message:
          "Falta la sesión de partida: la recompensa exige el nonce registrado al empezar a jugar.",
      });
      return;
    }

    const roomCode =
      typeof req.body?.roomCode === "string" && /^[A-Z0-9]{6}$/.test(req.body.roomCode.trim().toUpperCase())
        ? req.body.roomCode.trim().toUpperCase()
        : null;

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const session = await loadSessionForUpdate(connection, sessionId);
      const nowMs = Date.now();
      const check = checkSessionUsable({
        session,
        userId,
        nonce: req.body.nonce,
        gameId,
        nowMs,
      });
      if (!check.ok) {
        await connection.rollback();
        res.status(check.status).json({ message: check.reason });
        return;
      }

      const serverDurationSec = activeDurationSec(check.session, nowMs);
      const claimedDuration = Number(req.body?.durationSec);
      // La duración declarada por el cliente no puede inflar la real: si
      // difiere mucho de la medida en servidor, es un intento de trampa.
      if (
        Number.isFinite(claimedDuration) &&
        claimedDuration > serverDurationSec + Math.max(5, serverDurationSec * 0.5)
      ) {
        await connection.rollback();
        res.status(400).json({
          message: "La duración declarada no coincide con la registrada en el servidor.",
        });
        return;
      }

      const outcome = validateAndComputeMinigameReward({
        gameId,
        score: req.body?.score,
        durationSec: serverDurationSec,
        details: {
          cleanedSpots: req.body?.details?.cleanedSpots,
          harvestCounts: req.body?.details?.harvestCounts,
        },
      });
      if (!outcome.valid) {
        await connection.rollback();
        res.status(400).json({ message: outcome.reason });
        return;
      }

      const applied = await applyValidatedMinigameReward({
        userId,
        outcome,
        roomCode,
        connection,
      });
      await connection.query(
        `UPDATE minigame_sessions
         SET status = 'completed', completed_at = NOW(), final_score = ?,
             pause_started_at_ms = NULL
         WHERE id = ?`,
        [outcome.score, check.session.id],
      );
      await connection.commit();
      res.json({
        ...applied,
        serverDurationSec: Math.round(serverDurationSec),
        hintsUsed: Number(check.session.hints_used),
        hintCoinsCharged: Number(check.session.hint_coins_charged),
      });
    } catch (error) {
      await connection.rollback().catch(() => {});
      console.error("Error en POST /api/minigames/complete:", error);
      res.status(500).json({ message: "No se pudo registrar el resultado del minijuego." });
    } finally {
      connection.release();
    }
  },
);

export default router;
