import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { applyXpGain, getEvolutionForm } from "../utils/evolution.js";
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

interface PetRow extends RowDataPacket {
  id: string;
  name: string;
  egg_id: "huevo1" | "huevo2" | "huevo3";
  egg_type: "verde" | "rosa" | "azul";
  stage: number;
  level: number;
  xp: number;
  hunger: number;
  happiness: number;
  energy: number;
  hygiene: number;
}

const completeLimiter = createRateLimiter({
  windowMs: 10_000,
  maxAttempts: 6,
  keyBuilder: (req) => (req as AuthenticatedRequest).auth?.userId ?? req.ip ?? "local",
  message: "Demasiados envíos seguidos de resultados de minijuego.",
});

const clampStat = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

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

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [prevBestRows] = await connection.query<RowDataPacket[]>(
        `SELECT MAX(score) AS prev_best FROM minigame_scores WHERE user_id = ? AND game_id = ?`,
        [userId, outcome.gameId],
      );
      const prevBest = Number(prevBestRows[0]?.prev_best ?? 0);
      const isNewBest = outcome.score > prevBest;
      const bestScore = Math.max(prevBest, outcome.score);

      const [upgRows] = await connection.query<RowDataPacket[]>(
        `SELECT upgrade_id FROM pet_upgrades WHERE user_id = ?`,
        [userId],
      );
      const upgrades = upgRows.map((u) => String(u.upgrade_id));

      const [petRows] = await connection.query<PetRow[]>(
        `SELECT id, name, egg_id, egg_type, stage, level, xp, hunger, happiness, energy, hygiene
         FROM pets
         WHERE user_id = ?
         ORDER BY is_active DESC
         LIMIT 1
         FOR UPDATE`,
        [userId],
      );

      let xpGained = outcome.baseXpEarned;
      let evolvedFromStage: number | null = null;
      let updatedPet: {
        id: string;
        name: string;
        eggId: "huevo1" | "huevo2" | "huevo3";
        stage: number;
        level: number;
        xp: number;
        hunger: number;
        happiness: number;
        energy: number;
        hygiene: number;
        formName: string;
      } | null = null;

      if (petRows[0]) {
        const pet = petRows[0];
        const hasLessFatigue = upgrades.includes("capa_solar");
        const adjustedEnergyDelta =
          outcome.energyDelta < 0 && hasLessFatigue
            ? Math.ceil(outcome.energyDelta / 2)
            : outcome.energyDelta;

        // Regla cozy: ningún minijuego vacía la energía por debajo del 10 %.
        const nextEnergy = Math.max(10, clampStat(pet.energy + adjustedEnergyDelta));
        const nextHappiness = clampStat(pet.happiness + outcome.happinessDelta);
        const nextHygiene = outcome.setsFullHygiene ? 100 : pet.hygiene;

        const progression = applyXpGain({
          currentLevel: pet.level,
          currentXp: pet.xp,
          currentStage: pet.stage,
          baseXpGain: outcome.baseXpEarned,
          unlockedUpgrades: upgrades,
        });

        xpGained = progression.effectiveXpGain;
        evolvedFromStage = progression.evolvedFromStage;

        await connection.query(
          `UPDATE pets
           SET happiness = ?, energy = ?, hygiene = ?,
               level = ?, xp = ?, stage = ?, last_updated_at = NOW()
           WHERE id = ?`,
          [
            nextHappiness,
            nextEnergy,
            nextHygiene,
            progression.level,
            progression.xp,
            progression.stage,
            pet.id,
          ],
        );

        const form = getEvolutionForm(pet.egg_id, progression.stage);
        updatedPet = {
          id: pet.id,
          name: pet.name,
          eggId: pet.egg_id,
          stage: progression.stage,
          level: progression.level,
          xp: progression.xp,
          hunger: pet.hunger,
          happiness: nextHappiness,
          energy: nextEnergy,
          hygiene: nextHygiene,
          formName: form.formName,
        };
      }

      await connection.query(
        `INSERT INTO minigame_scores (user_id, game_id, score, duration_sec, coins_earned, xp_earned, room_code)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          outcome.gameId,
          outcome.score,
          outcome.durationSec,
          outcome.coinsEarned,
          xpGained,
          roomCode,
        ],
      );

      await connection.query(`UPDATE users SET coins = coins + ? WHERE id = ?`, [
        outcome.coinsEarned,
        userId,
      ]);

      const [userRows] = await connection.query<RowDataPacket[]>(
        `SELECT coins FROM users WHERE id = ? LIMIT 1`,
        [userId],
      );
      const totalCoins = Number(userRows[0]?.coins ?? 0);

      await connection.commit();

      res.json({
        gameId: outcome.gameId,
        score: outcome.score,
        bestScore,
        isNewBest,
        coinsEarned: outcome.coinsEarned,
        xpGained,
        totalCoins,
        pet: updatedPet,
        evolvedFromStage,
      });
    } catch (error) {
      await connection.rollback();
      console.error("Error en POST /api/minigames/complete:", error);
      res.status(500).json({ message: "No se pudo registrar el resultado del minijuego." });
    } finally {
      connection.release();
    }
  },
);

export default router;
