import type { EggId } from "../types/game.js";

export type PetStage = 1 | 2 | 3 | 4;

/** Etapa máxima: la forma suprema (etapa 4). */
export const MAX_PET_STAGE = 4;

export interface EvolutionFormInfo {
  stage: PetStage;
  formName: string;
  title: string;
  minLevel: number;
  summary: string;
  visualChange: string;
}

export interface PetUpgradeDefinition {
  id: "amuleto_rocio" | "capa_solar" | "corona_reliquia";
  name: string;
  price: number;
  xpBonusPercent: number;
  instantXp: number;
  description: string;
  badge: string;
}

export const PET_UPGRADES: readonly PetUpgradeDefinition[] = [
  {
    id: "amuleto_rocio",
    name: "Amuleto de Rocío",
    price: 60,
    xpBonusPercent: 25,
    instantXp: 15,
    description:
      "Aumenta un +25% la experiencia de cuidados y permite despertar la Etapa 2 desde el Nivel 2.",
    badge: "+25% XP · ETAPA 2 TEMPRANA",
  },
  {
    id: "capa_solar",
    name: "Insignia del Claro",
    price: 95,
    xpBonusPercent: 25,
    instantXp: 25,
    description:
      "Otorga +25 XP al instante, suma otro +25% de XP y reduce el cansancio al entrenar o jugar.",
    badge: "+25 XP · MENOS FATIGA",
  },
  {
    id: "corona_reliquia",
    name: "Corona Reliquia",
    price: 140,
    xpBonusPercent: 50,
    instantXp: 40,
    description:
      "Reliquia ancestral: +40 XP inmediatos, +50% XP adicional, desbloquea la Etapa 3 desde el Nivel 5 y la forma suprema (Etapa 4) desde el Nivel 9.",
    badge: "+40 XP · ETAPA 3 NV.5 · SUPREMA NV.9",
  },
];

/**
 * Líneas evolutivas (nuevas apariencias de diciembre de 2026): las formas
 * intermedia, final y suprema de cada especie son las ilustraciones que
 * Belen subió a `GochichiPI/public/evolutions/` y SUSTITUYEN a las
 * anteriores. Mapeo: escarabajo verde → línea de Brotito (huevo verde),
 * conejo-flor rojo → línea de Orejitas (huevo rosa) y medusa azul/violeta
 * → línea de Cometín (huevo azul). La forma base (etapa 1) se conserva,
 * porque la carpeta no trae base nueva, y la suprema es la nueva etapa 4.
 * Los nombres de especie/etapa se mantienen; solo la etapa 4 estrena nombre.
 */
export const EVOLUTION_LINES: Record<
  EggId,
  readonly [EvolutionFormInfo, EvolutionFormInfo, EvolutionFormInfo, EvolutionFormInfo]
> = {
  huevo1: [
    {
      stage: 1,
      formName: "Brotito",
      title: "Etapa 1 · Brote Tierno",
      minLevel: 1,
      summary: "Pequeña criatura planta verde cuyas dos hojitas vibran con la brisa del claro.",
      visualChange: "Cuerpo redondo compacto, barriga crema y dos hojas jóvenes sobre la cabeza.",
    },
    {
      stage: 2,
      formName: "Florabrote",
      title: "Etapa 2 · Escarabajo del Claro",
      minLevel: 3,
      summary: "El brote madura en un escarabajo verde acorazado de cuernos dorados y alas translúcidas.",
      visualChange: "Caparazón verde brillante, cuerno bifurcado con puntas doradas, pecho crema y alas blancas.",
    },
    {
      stage: 3,
      formName: "Arboris",
      title: "Etapa 3 · Guardián Acorazado",
      minLevel: 6,
      summary: "Escarabajo guardián de élitros largos y cuernos ramificados que protege el claro.",
      visualChange: "Élitros verde oscuro hasta el suelo, cuernos como ramas y coraza crema con franjas doradas.",
    },
    {
      stage: 4,
      formName: "Arboris Supremo",
      title: "Etapa 4 · Forma Suprema del Bosque",
      minLevel: 10,
      summary: "Forma suprema del Huevo Verde: escarabajo ancestral coronado de cuernos y hojas.",
      visualChange: "Corona de cuernos verdes y dorados, melena de hojas y coraza con gema ámbar en el pecho.",
    },
  ],
  huevo2: [
    {
      stage: 1,
      formName: "Orejitas",
      title: "Etapa 1 · Conejita del Claro",
      minLevel: 1,
      summary: "Conejita rosa sociable de orejas caídas y lazo amarillo de la suerte.",
      visualChange: "Orejas caídas rosas, lazo amarillo y hocico blanco.",
    },
    {
      stage: 2,
      formName: "Lunareja",
      title: "Etapa 2 · Coneja Flor",
      minLevel: 3,
      summary: "Florece como coneja crema envuelta en pétalos rojos y naranjas de flor gigante.",
      visualChange: "Orejas erguidas crema, melena de pétalos rojos y ojos grandes de mirada tímida.",
    },
    {
      stage: 3,
      formName: "Celestina",
      title: "Etapa 3 · Emperatriz Floral",
      minLevel: 6,
      summary: "Coneja floral de pétalos en llamas con flores naranjas coronando sus orejas.",
      visualChange: "Pétalos rojos más largos, dos flores naranjas sobre las orejas y patitas crema.",
    },
    {
      stage: 4,
      formName: "Celestina Suprema",
      title: "Etapa 4 · Forma Suprema Floral",
      minLevel: 10,
      summary: "Forma suprema del Huevo Rosa: bailarina coneja con vestido de pétalos y corona de flores.",
      visualChange: "Orejas larguísimas caídas, vestido de pétalos rojos y naranjas y flores en las manos.",
    },
  ],
  huevo3: [
    {
      stage: 1,
      formName: "Cometín",
      title: "Etapa 1 · Pingüino Estelar",
      minLevel: 1,
      summary: "Pequeño pingüino azul con cresta de estrella dorada y bufanda naranja.",
      visualChange: "Pingüino redondo azul y blanco, estrella en la cresta y bufanda naranja.",
    },
    {
      stage: 2,
      formName: "Astrolín",
      title: "Etapa 2 · Medusa de la Marea",
      minLevel: 3,
      summary: "Se transforma en medusa azul y violeta de campana translúcida y tentáculos como olas.",
      visualChange: "Campana violeta brillante, cabello-tentáculo azul celeste y corazón rosa en la frente.",
    },
    {
      stage: 3,
      formName: "Cosmorion",
      title: "Etapa 3 · Medusa Celeste",
      minLevel: 6,
      summary: "Medusa elegante de melena ondulada azul y violeta que flota como una marea tranquila.",
      visualChange: "Tentáculos largos azul y lila, campana violeta y lazo celeste en el pecho.",
    },
    {
      stage: 4,
      formName: "Cosmorion Supremo",
      title: "Etapa 4 · Forma Suprema Lunar",
      minLevel: 10,
      summary: "Forma suprema del Huevo Azul: medusa lunar rodeada por una media luna dorada y medusitas.",
      visualChange: "Media luna dorada con estrellas, campana estrellada y tentáculos azul, lila y rosa.",
    },
  ],
};

/**
 * Curva de nivel creciente (rediseño de diciembre de 2026): subir de nivel
 * cuesta cada vez más XP. Antes eran 100 XP planos por nivel y mimar sin
 * parar permitía evolucionar en minutos.
 *
 * XP para pasar del nivel N al N+1: 100 + (N-1)*50
 *   Nv.1→2: 100 · Nv.2→3: 150 · Nv.3→4: 200 · Nv.4→5: 250 · Nv.5→6: 300
 * Acumulado: Etapa 2 (Nv.3) = 250 XP · Etapa 3 (Nv.6) = 1000 XP ·
 * Etapa 4 suprema (Nv.10) = 2200 XP (Nv.9 = 1750 XP con Corona Reliquia).
 *
 * Ritmo estimado de juego normal (4 minijuegos ≈ 100 XP + cuidados ≈ 30 XP
 * al día): Etapa 2 en unos 2 días, Etapa 3 en unos 7-8 días y la forma
 * suprema (Nv.10) en unas dos semanas y media, alcanzable de sobra antes
 * de febrero sin poder forzarlo repitiendo una sola acción.
 */
export function xpRequiredForLevel(level: number): number {
  return 100 + (Math.max(1, Math.floor(level)) - 1) * 50;
}

/** XP acumulada necesaria para alcanzar un nivel desde el nivel 1. */
export function cumulativeXpForLevel(level: number): number {
  let total = 0;
  for (let current = 1; current < level; current += 1) {
    total += xpRequiredForLevel(current);
  }
  return total;
}

export function computePetStage(level: number, unlockedUpgrades: readonly string[] = []): PetStage {
  const hasRelicCrown = unlockedUpgrades.includes("corona_reliquia");
  const hasDewAmulet = unlockedUpgrades.includes("amuleto_rocio");

  const stage4Level = hasRelicCrown ? 9 : 10;
  const stage3Level = hasRelicCrown ? 5 : 6;
  const stage2Level = hasDewAmulet ? 2 : 3;

  if (level >= stage4Level) return 4;
  if (level >= stage3Level) return 3;
  if (level >= stage2Level) return 2;
  return 1;
}

export function computeXpMultiplier(unlockedUpgrades: readonly string[] = []): number {
  let bonusPercent = 0;
  for (const upg of PET_UPGRADES) {
    if (unlockedUpgrades.includes(upg.id)) {
      bonusPercent += upg.xpBonusPercent;
    }
  }
  return 1 + bonusPercent / 100;
}

export function applyXpGain(params: {
  currentLevel: number;
  currentXp: number;
  currentStage: number;
  baseXpGain: number;
  unlockedUpgrades?: readonly string[];
}): {
  level: number;
  xp: number;
  stage: PetStage;
  effectiveXpGain: number;
  evolvedFromStage: PetStage | null;
} {
  const upgrades = params.unlockedUpgrades ?? [];
  const mult = computeXpMultiplier(upgrades);
  const effectiveXpGain = Math.max(0, Math.round(params.baseXpGain * mult));

  let level = Math.max(1, params.currentLevel);
  let xp = Math.max(0, params.currentXp) + effectiveXpGain;

  while (xp >= xpRequiredForLevel(level)) {
    xp -= xpRequiredForLevel(level);
    level += 1;
  }

  const prevStage = (Math.min(MAX_PET_STAGE, Math.max(1, params.currentStage || 1)) as PetStage);
  const nextStage = Math.max(prevStage, computePetStage(level, upgrades)) as PetStage;

  return {
    level,
    xp,
    stage: nextStage,
    effectiveXpGain,
    evolvedFromStage: nextStage > prevStage ? prevStage : null,
  };
}

export function getEvolutionForm(eggId: EggId, stage: number): EvolutionFormInfo {
  const line = EVOLUTION_LINES[eggId] ?? EVOLUTION_LINES.huevo1;
  const clamped = Math.min(MAX_PET_STAGE, Math.max(1, Math.round(stage || 1))) as PetStage;
  return line[clamped - 1];
}

export function getNextEvolutionForm(eggId: EggId, stage: number): EvolutionFormInfo | null {
  const line = EVOLUTION_LINES[eggId] ?? EVOLUTION_LINES.huevo1;
  const clamped = Math.min(MAX_PET_STAGE, Math.max(1, Math.round(stage || 1)));
  return clamped < MAX_PET_STAGE ? line[clamped] : null;
}
