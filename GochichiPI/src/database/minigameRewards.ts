import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { pool } from "../db.js";
import type { PartyRewardView } from "../types/partySession.js";
import { applyXpGain, getEvolutionForm } from "../utils/evolution.js";
import type { ValidatedMinigameOutcome } from "../utils/minigameRules.js";
import { contributeToCoopEvents } from "./coopEvents.js";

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

export interface AppliedMinigameReward extends PartyRewardView {
  gameId: string;
  score: number;
}

const clampStat = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

/**
 * Aplica una recompensa ya validada en una única transacción: récord en
 * minigame_scores, monedas del usuario y progreso/estadísticas de la mascota.
 * Lo comparten el endpoint individual y la finalización de sesiones party.
 */
export async function applyValidatedMinigameReward(params: {
  userId: string;
  outcome: Extract<ValidatedMinigameOutcome, { valid: true }>;
  roomCode: string | null;
  /** Conexión externa ya en transacción (consumo de nonce atómico). */
  connection?: PoolConnection;
}): Promise<AppliedMinigameReward> {
  const { userId, outcome, roomCode } = params;
  const ownConnection = !params.connection;
  const connection = params.connection ?? (await pool.getConnection());
  try {
    if (ownConnection) await connection.beginTransaction();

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
    let updatedPet: PartyRewardView["pet"] = null;

    if (petRows[0]) {
      const pet = petRows[0];
      const hasLessFatigue = upgrades.includes("capa_solar");
      const adjustedEnergyDelta =
        outcome.energyDelta < 0 && hasLessFatigue
          ? Math.ceil(outcome.energyDelta / 2)
          : outcome.energyDelta;
      const nextEnergy = Math.max(10, clampStat(pet.energy + adjustedEnergyDelta));
      const nextHappiness = clampStat(pet.happiness + outcome.happinessDelta);
      const nextHygiene = outcome.setsFullHygiene
        ? 100
        : outcome.hygieneFloor !== null
          ? Math.max(pet.hygiene, outcome.hygieneFloor)
          : pet.hygiene;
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
        formName: getEvolutionForm(pet.egg_id, progression.stage).formName,
      };
    }

    await connection.query(
      `INSERT INTO minigame_scores (user_id, game_id, score, duration_sec, coins_earned, xp_earned, room_code)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, outcome.gameId, outcome.score, outcome.durationSec, outcome.coinsEarned, xpGained, roomCode],
    );
    await connection.query(`UPDATE users SET coins = coins + ? WHERE id = ?`, [
      outcome.coinsEarned,
      userId,
    ]);
    // Evento cooperativo «jugar»: un minijuego completado con puntos y
    // recompensa ya validada en servidor aporta al objetivo común.
    if (outcome.score > 0) {
      await contributeToCoopEvents(connection, userId, "jugar");
    }

    const [userRows] = await connection.query<RowDataPacket[]>(
      `SELECT coins FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );

    if (ownConnection) await connection.commit();
    return {
      gameId: outcome.gameId,
      score: outcome.score,
      bestScore,
      isNewBest,
      coinsEarned: outcome.coinsEarned,
      xpGained,
      totalCoins: Number(userRows[0]?.coins ?? 0),
      pet: updatedPet,
      evolvedFromStage,
    };
  } catch (error) {
    if (ownConnection) await connection.rollback();
    throw error;
  } finally {
    if (ownConnection) connection.release();
  }
}
