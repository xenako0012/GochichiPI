import { normalizeMinigameId, type MinigameId } from "../types/minigames.js";

export interface MinigameValidationRule {
  maxPlausibleScore: number;
  minDurationSec: number;
  /** Puntuación alcanzable casi al instante en juegos por turnos (clics rápidos legítimos). */
  baseScoreAllowance: number;
  /** Ritmo máximo plausible de puntos por segundo de juego activo (sin pausas). */
  maxScorePerSecond: number;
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
    baseScoreAllowance: 400,
    maxScorePerSecond: 260,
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
    baseScoreAllowance: 300,
    maxScorePerSecond: 220,
    minCoins: 8,
    maxCoins: 36,
    scorePerCoin: 55,
    baseXp: 20,
    maxXp: 34,
    happinessDelta: 16,
    energyDelta: -7,
  },
  lights: {
    // 5 rondas completas: 900 + 25 pasos * 35 = 1775 puntos como máximo real.
    maxPlausibleScore: 2000,
    minDurationSec: 2,
    baseScoreAllowance: 500,
    maxScorePerSecond: 160,
    minCoins: 10,
    maxCoins: 40,
    scorePerCoin: 32,
    baseXp: 22,
    maxXp: 36,
    happinessDelta: 16,
    energyDelta: -5,
  },
  spa_clean: {
    // 12 manchas: 400 + 15 s * 30 = 850 como máximo real al completar.
    maxPlausibleScore: 900,
    minDurationSec: 1,
    baseScoreAllowance: 200,
    maxScorePerSecond: 120,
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
    // Victoria: 650 + supervivientes * 100 (máx. 950 con CPU).
    maxPlausibleScore: 1000,
    minDurationSec: 1,
    baseScoreAllowance: 1000,
    maxScorePerSecond: 200,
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
    minDurationSec: 1,
    baseScoreAllowance: 900,
    maxScorePerSecond: 120,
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
    baseScoreAllowance: 240,
    maxScorePerSecond: 160,
    minCoins: 10,
    maxCoins: 38,
    scorePerCoin: 45,
    baseXp: 20,
    maxXp: 34,
    happinessDelta: 18,
    energyDelta: -8,
  },
  espora_golf: {
    // 10 tiros: 10 * 300 = 3000 como máximo real.
    maxPlausibleScore: 3200,
    minDurationSec: 2,
    baseScoreAllowance: 400,
    maxScorePerSecond: 700,
    minCoins: 8,
    maxCoins: 36,
    scorePerCoin: 65,
    baseXp: 18,
    maxXp: 30,
    happinessDelta: 16,
    energyDelta: -6,
  },
};

/** Coste en monedas de la pista de Secuencia de Luces, cobrado en servidor. */
export const LIGHTS_HINT_COST = 10;

/** Manchas totales del Spa y objetivos de la receta de Recolección. */
export const SPA_TOTAL_SPOTS = 12;
export const HARVEST_RECIPE = { berries: 8, drops: 5, acorns: 3 } as const;
/** Penalización por ingrediente recogido por encima de la receta. */
export const HARVEST_EXCESS_PENALTY = 40;

export interface MinigameDetails {
  /** Spa: manchas limpiadas de verdad (0..12). */
  cleanedSpots?: unknown;
  /** Recolección: ingredientes recogidos por tipo. */
  harvestCounts?: unknown;
}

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
      /** Suelo de higiene tras la partida (Spa parcial); null = sin cambio. */
      hygieneFloor: number | null;
    }
  | {
      valid: false;
      reason: string;
    };

function readCount(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 500) return null;
  return Math.floor(n);
}

/**
 * Valida una puntuación contra las reglas del juego y calcula la recompensa.
 * `durationSec` debe ser la duración activa medida en servidor (sin pausas)
 * cuando viene de una sesión con nonce; el cliente no puede inflarla.
 */
export function validateAndComputeMinigameReward(input: {
  gameId: unknown;
  score: unknown;
  durationSec: unknown;
  details?: MinigameDetails;
  /** Solo uso interno del servidor party, cuyo estado ya es autoritativo. */
  trustedParty?: boolean;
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

  // Puntuación máxima plausible según el tiempo activo real: margen base
  // para juegos por turnos + ritmo por segundo, con 2 s de tolerancia de red.
  const scoreCapByDuration = Math.min(
    rule.maxPlausibleScore,
    rule.baseScoreAllowance + rule.maxScorePerSecond * (numDuration + 2),
  );
  if (roundedScore > scoreCapByDuration) {
    return {
      valid: false,
      reason: "Puntuación imposible para la duración real de la partida registrada en el servidor.",
    };
  }

  if (roundedScore > 250 && roundedDuration < rule.minDurationSec) {
    return {
      valid: false,
      reason: "Duración demasiado corta para la puntuación reportada.",
    };
  }

  let hygieneFloor: number | null = null;
  let setsFullHygiene = false;

  if (normalizedId === "spa_clean") {
    const cleaned = readCount(input.details?.cleanedSpots);
    if (cleaned === null || cleaned > SPA_TOTAL_SPOTS) {
      return {
        valid: false,
        reason: "El Spa exige reportar las manchas limpiadas (0 a 12) para validar la higiene.",
      };
    }
    // Sin limpiar de verdad no hay puntos ni higiene: la puntuación debe
    // caber en lo que dan las manchas reportadas.
    const maxScoreForCleaned = cleaned >= SPA_TOTAL_SPOTS ? 850 : cleaned * 40;
    if (!input.trustedParty && roundedScore > maxScoreForCleaned) {
      return {
        valid: false,
        reason: "Puntuación del Spa imposible para las manchas limpiadas reportadas.",
      };
    }
    if (cleaned >= SPA_TOTAL_SPOTS) {
      setsFullHygiene = true;
      hygieneFloor = 100;
    } else if (cleaned > 0) {
      hygieneFloor = Math.round((cleaned / SPA_TOTAL_SPOTS) * 100);
    }
  }

  if (normalizedId === "harvest" && input.details?.harvestCounts !== undefined) {
    const counts = input.details.harvestCounts as Record<string, unknown> | null;
    const berries = counts ? readCount(counts.berries) : null;
    const drops = counts ? readCount(counts.drops) : null;
    const acorns = counts ? readCount(counts.acorns) : null;
    if (berries === null || drops === null || acorns === null) {
      return { valid: false, reason: "Recuento de ingredientes de Recolección no válido." };
    }
    const totalCaught = berries + drops + acorns;
    // Caen ~2 ingredientes por segundo; nadie atrapa más que eso.
    if (totalCaught > (numDuration + 2) * 3 + 5) {
      return {
        valid: false,
        reason: "Ingredientes recogidos imposibles para la duración real de la partida.",
      };
    }
    const excess =
      Math.max(0, berries - HARVEST_RECIPE.berries) +
      Math.max(0, drops - HARVEST_RECIPE.drops) +
      Math.max(0, acorns - HARVEST_RECIPE.acorns);
    // Techo bruto por ingredientes menos la penalización por exceder la receta.
    const grossCap =
      (berries * 50 + drops * 100 + acorns * 200) * 4 - excess * HARVEST_EXCESS_PENALTY;
    if (roundedScore > Math.max(0, grossCap)) {
      return {
        valid: false,
        reason: "Puntuación de Recolección imposible para los ingredientes recogidos.",
      };
    }
  }

  // En party el estado es autoritativo en servidor: participar de verdad
  // hasta el final merece la recompensa mínima aunque la puntuación sea 0
  // (p. ej. caer en la primera ronda de ¡Mira Fuera!).
  if (roundedScore === 0 && input.trustedParty) {
    return {
      valid: true,
      gameId: normalizedId,
      score: 0,
      durationSec: roundedDuration,
      coinsEarned: rule.minCoins,
      baseXpEarned: rule.baseXp,
      happinessDelta: rule.happinessDelta,
      energyDelta: rule.energyDelta,
      setsFullHygiene,
      hygieneFloor,
    };
  }

  // Puntuación 0: se registra la partida, pero no paga monedas, XP ni
  // felicidad (antes regalaba monedas por no hacer nada).
  if (roundedScore === 0) {
    return {
      valid: true,
      gameId: normalizedId,
      score: 0,
      durationSec: roundedDuration,
      coinsEarned: 0,
      baseXpEarned: 0,
      happinessDelta: 0,
      energyDelta: 0,
      setsFullHygiene: false,
      hygieneFloor: null,
    };
  }

  const rawCoins = Math.round(roundedScore / rule.scorePerCoin);
  const coinsEarned = Math.min(
    rule.maxCoins,
    roundedScore >= 250 ? Math.max(rule.minCoins, rawCoins) : Math.max(1, rawCoins),
  );

  const scoreRatio = Math.min(1, roundedScore / Math.max(1, rule.maxPlausibleScore * 0.45));
  const baseXpEarned = Math.max(
    1,
    Math.round(rule.baseXp + (rule.maxXp - rule.baseXp) * scoreRatio),
  );

  return {
    valid: true,
    gameId: normalizedId,
    score: roundedScore,
    durationSec: roundedDuration,
    coinsEarned,
    baseXpEarned,
    happinessDelta: rule.happinessDelta,
    energyDelta: rule.energyDelta,
    setsFullHygiene,
    hygieneFloor,
  };
}
