import type { EggId } from "../types/game.js";

export type PetStage = 1 | 2 | 3;

/** Etapa máxima: cada especie cuenta con 3 etapas (1 inicial, 2 evolucionada y 3 suprema). */
export const MAX_PET_STAGE = 3;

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
      "Reliquia ancestral: +40 XP inmediatos, +50% XP adicional y desbloquea la Forma Suprema (Etapa 3) desde el Nivel 5.",
    badge: "+40 XP · SUPREMA NV.5",
  },
];

/**
 * Líneas evolutivas de 3 etapas en Pixel Art de 16 bits animado:
 * se retira la antigua primera etapa y cada huevo recorre directamente
 * sus tres nuevas apariencias (Etapa 1 inicial → Etapa 2 → Etapa 3 Suprema):
 * - Huevo Verde (`huevo1`): Escarabajo (Florabrote → Arboris → Arboris Supremo)
 * - Huevo Rosa (`huevo2`): Conejo-Flor (Lunareja → Celestina → Celestina Suprema)
 * - Huevo Azul (`huevo3`): Medusa (Astrolín → Cosmorion → Cosmorion Supremo)
 */
export const EVOLUTION_LINES: Record<
  EggId,
  readonly [EvolutionFormInfo, EvolutionFormInfo, EvolutionFormInfo]
> = {
  huevo1: [
    {
      stage: 1,
      formName: "Florabrote",
      title: "Etapa 1 · Escarabajo del Claro",
      minLevel: 1,
      summary: "Joven escarabajo verde acorazado de cuernos dorados y alas blancas translúcidas.",
      visualChange: "Caparazón verde brillante, cuerno bifurcado con puntas doradas, visor oscuro y alas blancas.",
    },
    {
      stage: 2,
      formName: "Arboris",
      title: "Etapa 2 · Guardián Acorazado",
      minLevel: 3,
      summary: "Escarabajo guardián de élitros largos y cuernos dorados ramificados que protege el claro.",
      visualChange: "Élitros verde oscuro como capa, cuernos ramificados y coraza crema con franjas doradas.",
    },
    {
      stage: 3,
      formName: "Arboris Supremo",
      title: "Etapa 3 · Forma Suprema del Bosque",
      minLevel: 6,
      summary: "Forma suprema del Huevo Verde: escarabajo ancestral coronado de cuernos dorados y hojas.",
      visualChange: "Corona de cinco cuernos verdes y dorados, melena de hojas y gema ámbar luminosa en el pecho.",
    },
  ],
  huevo2: [
    {
      stage: 1,
      formName: "Lunareja",
      title: "Etapa 1 · Coneja Flor",
      minLevel: 1,
      summary: "Conejita crema envuelta en una corola viva de pétalos rojos y naranjas.",
      visualChange: "Orejas erguidas con puntas cálidas, melena de pétalos rojos y ojos celestes expresivos.",
    },
    {
      stage: 2,
      formName: "Celestina",
      title: "Etapa 2 · Emperatriz Floral",
      minLevel: 3,
      summary: "Coneja floral de pétalos ardientes con dos flores naranjas coronando sus largas orejas.",
      visualChange: "Pétalos rojos más largos, flores naranjas de cinco pétalos sobre las orejas y pétalos flotantes.",
    },
    {
      stage: 3,
      formName: "Celestina Suprema",
      title: "Etapa 3 · Forma Suprema Floral",
      minLevel: 6,
      summary: "Forma suprema del Huevo Rosa: guardiana floral con grandes alas y vestido de pétalos rojos y dorados.",
      visualChange: "Alas altas de pétalos en llamas, flores naranjas abiertas en las orejas y falda de pétalos flotantes.",
    },
  ],
  huevo3: [
    {
      stage: 1,
      formName: "Astrolín",
      title: "Etapa 1 · Medusa de la Marea",
      minLevel: 1,
      summary: "Joven medusa azul y violeta de campana translúcida y tentáculos que ondulan como olas.",
      visualChange: "Campana violeta brillante, cabello-tentáculo azul celeste y corazón rosa en la frente.",
    },
    {
      stage: 2,
      formName: "Cosmorion",
      title: "Etapa 2 · Medusa Celeste",
      minLevel: 3,
      summary: "Medusa esbelta con cristal de corazón celeste en el pecho y melena ondulada azul y lila.",
      visualChange: "Tentáculos largos azul e índigo, campana violeta luminosa y cristal de corazón celeste.",
    },
    {
      stage: 3,
      formName: "Cosmorion Supremo",
      title: "Etapa 3 · Forma Suprema Lunar",
      minLevel: 6,
      summary: "Forma suprema del Huevo Azul: medusa cósmica de campana estrellada, burbujas y destellos lunares.",
      visualChange: "Campana galáctica con estrellas y media luna dorada de destellos, ojos estrellados y tentáculos cósmicos.",
    },
  ],
};

/**
 * Curva de nivel creciente: XP para pasar del nivel N al N+1 = 100 + (N-1)*50.
 * - Etapa 1 (inicial): Nivel 1
 * - Etapa 2: Nivel 3 (Nivel 2 con Amuleto de Rocío)
 * - Etapa 3 Suprema: Nivel 6 (Nivel 5 con Corona Reliquia)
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

  const stage3Level = hasRelicCrown ? 5 : 6;
  const stage2Level = hasDewAmulet ? 2 : 3;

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

  const prevStage = Math.min(MAX_PET_STAGE, Math.max(1, params.currentStage || 1)) as PetStage;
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
