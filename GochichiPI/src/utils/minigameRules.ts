import { normalizeMinigameId, type MinigameId } from "../types/minigames.js";

export interface MinigameValidationRule {
  maxPlausibleScore: number;
  minDurationSec: number;
  minCoins: number;
  maxCoins: number;
  scorePerCoin: number;
  baseXp: number;
  maxXp: number;
  happinessDelta: number;
  energyDelta: number;
  setsFullHygiene?: boolean;
}

export const MINIGAME_RULES: Record<MinigameId, MinigameValidationRule> = {
  rhythm: {
    maxPlausibleScore: 12000,
    minDurationSec: 3,
    minCoins: 8,
    maxCoins: 38,
    scorePerCoin: 85,
    baseXp: 20,
    maxXp: 34,
    happinessDelta: 18,
    energyDelta: -8,
  },
  harvest: {
    maxPlausibleScore: 8500,
    minDurationSec: 3,
    minCoins: 8,
    maxCoins: 36,
    scorePerCoin: 55,
    baseXp: 20,
    maxXp: 34,
    happinessDelta: 16,
    energyDelta: -7,
  },
  lights: {
    maxPlausibleScore: 5000,
    minDurationSec: 2,
    minCoins: 10,
    maxCoins: 40,
    scorePerCoin: 32,
    baseXp: 22,
    maxXp: 36,
    happinessDelta: 16,
    energyDelta: -5,
  },
  spa_clean: {
    maxPlausibleScore: 2200,
    minDurationSec: 1,
    minCoins: 10,
    maxCoins: 32,
    scorePerCoin: 28,
    baseXp: 18,
    maxXp: 28,
    happinessDelta: 20,
    energyDelta: 4,
    setsFullHygiene: true,
  },
  look_away: {
    maxPlausibleScore: 2000,
    minDurationSec: 2,
    minCoins: 8,
    maxCoins: 36,
    scorePerCoin: 26,
    baseXp: 18,
    maxXp: 30,
    happinessDelta: 16,
    energyDelta: -6,
  },
  caldero_boom: {
    maxPlausibleScore: 2000,
    minDurationSec: 2,
    minCoins: 8,
    maxCoins: 38,
    scorePerCoin: 24,
    baseXp: 18,
    maxXp: 30,
    happinessDelta: 16,
    energyDelta: -6,
  },
  buffet_frenzy: {
    maxPlausibleScore: 6000,
    minDurationSec: 4,
    minCoins: 10,
    maxCoins: 38,
    scorePerCoin: 45,
    baseXp: 20,
    maxXp: 34,
    happinessDelta: 18,
    energyDelta: -8,
  },
  espora_golf: {
    maxPlausibleScore: 4200,
    minDurationSec: 2,
    minCoins: 8,
    maxCoins: 36,
    scorePerCoin: 65,
    baseXp: 18,
    maxXp: 30,
    happinessDelta: 16,
    energyDelta: -6,
  },
};

export type ValidatedMinigameOutcome =
  | {
      valid: true;
      gameId: MinigameId;
      score: number;
      durationSec: number;
      coinsEarned: number;
      baseXpEarned: number;
      happinessDelta: number;
      energyDelta: number;
      setsFullHygiene: boolean;
    }
  | {
      valid: false;
      reason: string;
    };

export function validateAndComputeMinigameReward(input: {
  gameId: unknown;
  score: unknown;
  durationSec: unknown;
}): ValidatedMinigameOutcome {
  const normalizedId =
    typeof input.gameId === "string" ? normalizeMinigameId(input.gameId) : null;
  if (!normalizedId) {
    return { valid: false, reason: "Identificador de minijuego no reconocido." };
  }

  const rule = MINIGAME_RULES[normalizedId];
  const numScore = Number(input.score);
  const numDuration = Number(input.durationSec ?? rule.minDurationSec);

  if (!Number.isFinite(numScore) || numScore < 0) {
    return { valid: false, reason: "La puntuación enviada no es un número válido." };
  }
  if (!Number.isFinite(numDuration) || numDuration < 0 || numDuration > 3600) {
    return { valid: false, reason: "La duración de la partida no es válida." };
  }

  const roundedScore = Math.round(numScore);
  const roundedDuration = Math.round(numDuration);

  if (roundedScore > rule.maxPlausibleScore) {
    return {
      valid: false,
      reason: `Puntuación rechazada por validación anti-trampas (máximo plausible: ${rule.maxPlausibleScore}).`,
    };
  }

  if (roundedScore > 250 && roundedDuration < rule.minDurationSec) {
    return {
      valid: false,
      reason: "Duración demasiado corta para la puntuación reportada.",
    };
  }

  const rawCoins =
    roundedScore === 0
      ? Math.max(4, Math.floor(rule.minCoins / 2))
      : Math.max(rule.minCoins, Math.round(roundedScore / rule.scorePerCoin));
  const coinsEarned = Math.min(rule.maxCoins, rawCoins);

  const scoreRatio = Math.min(1, roundedScore / Math.max(1, rule.maxPlausibleScore * 0.45));
  const baseXpEarned = Math.round(rule.baseXp + (rule.maxXp - rule.baseXp) * scoreRatio);

  return {
    valid: true,
    gameId: normalizedId,
    score: roundedScore,
    durationSec: roundedDuration,
    coinsEarned,
    baseXpEarned,
    happinessDelta: rule.happinessDelta,
    energyDelta: rule.energyDelta,
    setsFullHygiene: Boolean(rule.setsFullHygiene),
  };
}
