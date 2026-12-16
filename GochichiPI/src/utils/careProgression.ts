/**
 * Progresión por cuidados (rediseño anti-spam, diciembre de 2026).
 *
 * Antes, cada acción de cuidado daba XP fija sin condiciones: mimar sin parar
 * (+18 XP por clic) permitía subir todos los niveles y evolucionar en minutos.
 * Ahora la XP de cuidados solo premia cubrir una necesidad real:
 *
 * - La estadística asociada debe estar por debajo del umbral (si ya está llena,
 *   la acción sigue animando a la mascota, pero da 0 XP).
 * - Hay un enfriamiento (cooldown) por acción entre recompensas.
 * - Rendimientos decrecientes: la misma acción recompensada varias veces el
 *   mismo día da cada vez menos, hasta 0.
 * - Tope diario de XP por cuidados; la fuente principal de XP son los
 *   minijuegos, eventos y visitas con recompensas validadas en servidor.
 * - Bonus por variedad: cuidar de formas distintas el mismo día suma extra,
 *   repetir el mismo cuidado no.
 *
 * Los eventos recompensados se persisten en MySQL (tabla pet_care_events),
 * así que cerrar el navegador o cambiar de dispositivo no reinicia los topes.
 */

export type CareActionId = "feed" | "play" | "clean" | "pet";

export interface CareRule {
  /** Estadística que la acción cubre. */
  stat: "hunger" | "happiness" | "hygiene";
  /** Solo da XP si la estadística está por debajo de este valor. */
  needThreshold: number;
  /** XP base de la primera recompensa del día. */
  baseXp: number;
  /** Mensaje cuando la necesidad ya está cubierta. */
  fullMessage: string;
}

export const CARE_RULES: Record<CareActionId, CareRule> = {
  feed: {
    stat: "hunger",
    needThreshold: 90,
    baseXp: 10,
    fullMessage: "Ya está saciada: el bocado le encanta, pero ahora no da XP.",
  },
  play: {
    stat: "happiness",
    needThreshold: 90,
    baseXp: 12,
    fullMessage: "Ya está muy contenta: jugar sigue siendo divertido, pero ahora no da XP.",
  },
  clean: {
    stat: "hygiene",
    needThreshold: 90,
    baseXp: 10,
    fullMessage: "Ya reluce de limpia: el baño le gusta, pero ahora no da XP.",
  },
  pet: {
    stat: "happiness",
    needThreshold: 90,
    baseXp: 8,
    fullMessage: "Ya está muy contenta: los mimos siguen, pero ahora no dan XP.",
  },
};

/** Minutos que deben pasar entre dos recompensas de la misma acción. */
export const CARE_COOLDOWN_MINUTES = 30;

/** Tope de XP efectiva que los cuidados pueden dar en un día. */
export const CARE_DAILY_XP_CAP = 50;

/** Factor según cuántas veces se ha recompensado hoy la misma acción. */
export const CARE_DIMINISHING_FACTORS: readonly number[] = [1, 0.5, 0.25];

/** XP extra cuando la acción es un cuidado distinto a los ya recompensados hoy. */
export const CARE_VARIETY_BONUS_XP = 4;

export type CareFeedbackReason =
  | "rewarded"
  | "stat_full"
  | "cooldown"
  | "diminishing_exhausted"
  | "daily_cap";

export interface CareXpDecision {
  /** XP base a pasar a applyXpGain (antes del multiplicador de mejoras). */
  baseXp: number;
  reason: CareFeedbackReason;
  message: string;
  /** Minutos hasta que esta acción pueda volver a dar XP, si aplica. */
  retryInMinutes: number | null;
}

export function computeCareXp(params: {
  action: CareActionId;
  /** Valor actual (antes de la acción) de la estadística asociada. */
  statValue: number;
  /** Veces que esta misma acción ya ha dado XP hoy. */
  rewardedCountTodaySameAction: number;
  /** Acciones distintas que ya han dado XP hoy. */
  distinctRewardedToday: readonly CareActionId[];
  /** XP efectiva de cuidados ya ganada hoy. */
  dailyCareXpToday: number;
  /** Minutos desde la última recompensa de esta acción; null si nunca. */
  minutesSinceLastRewardedSameAction: number | null;
  /** Multiplicador de XP por mejoras desbloqueadas (1 = sin bonus). */
  xpMultiplier: number;
}): CareXpDecision {
  const rule = CARE_RULES[params.action];

  if (params.statValue >= rule.needThreshold) {
    return { baseXp: 0, reason: "stat_full", message: rule.fullMessage, retryInMinutes: null };
  }

  if (params.dailyCareXpToday >= CARE_DAILY_XP_CAP) {
    return {
      baseXp: 0,
      reason: "daily_cap",
      message:
        "Hoy ya ha aprendido mucho con los cuidados. Los minijuegos y eventos siguen dando XP.",
      retryInMinutes: null,
    };
  }

  const factor = CARE_DIMINISHING_FACTORS[params.rewardedCountTodaySameAction];
  if (factor === undefined) {
    return {
      baseXp: 0,
      reason: "diminishing_exhausted",
      message:
        "Ese cuidado ya ha dado hoy todo su XP. Prueba otro cuidado distinto o un minijuego.",
      retryInMinutes: null,
    };
  }

  if (
    params.minutesSinceLastRewardedSameAction !== null &&
    params.minutesSinceLastRewardedSameAction < CARE_COOLDOWN_MINUTES
  ) {
    const retryInMinutes = Math.max(
      1,
      Math.ceil(CARE_COOLDOWN_MINUTES - params.minutesSinceLastRewardedSameAction),
    );
    return {
      baseXp: 0,
      reason: "cooldown",
      message: `Ese cuidado ya contó hace poco. Volverá a dar XP en unos ${retryInMinutes} min; mientras, un minijuego suma más.`,
      retryInMinutes,
    };
  }

  const isVariety =
    params.distinctRewardedToday.length > 0 &&
    !params.distinctRewardedToday.includes(params.action);
  const rawBaseXp = Math.floor(rule.baseXp * factor) + (isVariety ? CARE_VARIETY_BONUS_XP : 0);

  // El tope diario se aplica sobre la XP efectiva (tras multiplicador).
  const remainingCap = CARE_DAILY_XP_CAP - params.dailyCareXpToday;
  const maxBaseByCap = Math.floor(remainingCap / Math.max(1, params.xpMultiplier));
  const baseXp = Math.max(0, Math.min(rawBaseXp, maxBaseByCap));

  if (baseXp <= 0) {
    return {
      baseXp: 0,
      reason: "daily_cap",
      message:
        "Hoy ya ha aprendido mucho con los cuidados. Los minijuegos y eventos siguen dando XP.",
      retryInMinutes: null,
    };
  }

  return {
    baseXp,
    reason: "rewarded",
    message: isVariety
      ? "¡Cuidado variado! Aprende más cuando la atiendes de formas distintas."
      : "¡Buen cuidado! Ha cubierto una necesidad real.",
    retryInMinutes: null,
  };
}
