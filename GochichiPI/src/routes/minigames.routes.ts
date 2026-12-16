import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { applyValidatedMinigameReward } from "../database/minigameRewards.js";
import { validateAndComputeMinigameReward } from "../utils/minigameRules.js";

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
      byGame[row.game_id] = {
        bestScore: Number(row.best_score ?? 0),
        timesPlayed: Number(row.times_played ?? 0),
        totalCoins: Number(row.total_coins ?? 0),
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
        gameId: r.game_id,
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

// POST /api/minigames/complete — Valida puntuación en servidor y persiste monedas, récord y evolución.
router.post(
  "/complete",
  requireAuth,
  completeLimiter.middleware,
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    const outcome = validateAndComputeMinigameReward({
      gameId: req.body?.gameId,
      score: req.body?.score,
      durationSec: req.body?.durationSec,
    });

    if (!outcome.valid) {
      res.status(400).json({ message: outcome.reason });
      return;
    }

    const roomCode =
      typeof req.body?.roomCode === "string" && /^[A-Z0-9]{6}$/.test(req.body.roomCode.trim().toUpperCase())
        ? req.body.roomCode.trim().toUpperCase()
        : null;

    try {
      const applied = await applyValidatedMinigameReward({ userId, outcome, roomCode });
      res.json(applied);
    } catch (error) {
      console.error("Error en POST /api/minigames/complete:", error);
      res.status(500).json({ message: "No se pudo registrar el resultado del minijuego." });
    }
  },
);

export default router;
