import type { EggId } from "../types/game.js";

export type PetStage = 1 | 2 | 3;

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
      "Reliquia ancestral: +40 XP inmediatos, +50% XP adicional y desbloquea la Etapa 3 desde el Nivel 5.",
    badge: "+40 XP · ETAPA 3 NV.5",
  },
];

export const EVOLUTION_LINES: Record<EggId, readonly [EvolutionFormInfo, EvolutionFormInfo, EvolutionFormInfo]> = {
  huevo1: [
    {
      stage: 1,
      formName: "Brotito",
      title: "Etapa 1 · Brote Tierno",
      minLevel: 1,
      summary: "Pequeña criatura silvestre cuyas dos hojitas vibran con la brisa del claro.",
      visualChange: "Cuerpo redondo compacto con dos hojas jóvenes sobre la cabeza.",
    },
    {
      stage: 2,
      formName: "Florabrote",
      title: "Etapa 2 · Brote Florido",
      minLevel: 3,
      summary: "Sus hojas crecen y germina un capullo dorado-coral en la coronilla.",
      visualChange: "Silueta esbelta, hojas dobles extendidas y capullo floral luminoso.",
    },
    {
      stage: 3,
      formName: "Arboris",
      title: "Etapa 3 · Guardián del Bosque",
      minLevel: 6,
      summary: "Forma suprema del Huevo Verde: florece su corona arbórea y despliega manto de musgo real.",
      visualChange: "Corona floral dorada abierta, manto esmeralda y destellos de polen en el claro.",
    },
  ],
  huevo2: [
    {
      stage: 1,
      formName: "Orejitas",
      title: "Etapa 1 · Conejita del Claro",
      minLevel: 1,
      summary: "Criatura sociable de orejas largas y pequeño lazo de la suerte.",
      visualChange: "Orejas rectas suaves con lazo lateral sencillo.",
    },
    {
      stage: 2,
      formName: "Lunareja",
      title: "Etapa 2 · Liebre Lunar",
      minLevel: 3,
      summary: "Desarrolla orejas aladas con puntas estelares y un cascabel que armoniza el bosque.",
      visualChange: "Orejas más largas con puntas doradas, doble lazo y collar lunar.",
    },
    {
      stage: 3,
      formName: "Celestina",
      title: "Etapa 3 · Emperatriz Lunar",
      minLevel: 6,
      summary: "Forma suprema del Huevo Rosa: porta la diadema de media luna y manto de luz estelar.",
      visualChange: "Diadema lunar flotante, orejas reales desplegadas y estela brillante.",
    },
  ],
  huevo3: [
    {
      stage: 1,
      formName: "Cometín",
      title: "Etapa 1 · Explorador Estelar",
      minLevel: 1,
      summary: "Curioso viajero equipado con antena estelar y bufanda corta de expedición.",
      visualChange: "Antena simple con estrella superior y bufanda corta.",
    },
    {
      stage: 2,
      formName: "Astrolín",
      title: "Etapa 2 · Cadete Astral",
      minLevel: 3,
      summary: "Amplía su radar con doble antena luminosa, visor táctico y capa de explorador.",
      visualChange: "Doble antena en V, banda de visor retro y capa ondeante.",
    },
    {
      stage: 3,
      formName: "Cosmorion",
      title: "Etapa 3 · Capitán Reliquia",
      minLevel: 6,
      summary: "Forma suprema del Huevo Azul: domina un anillo orbital dorado y manto cósmico.",
      visualChange: "Aureola orbital dorada, estrella maestra, hombreras y capa larga.",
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
 * Acumulado: Etapa 2 (Nv.3) = 250 XP · Etapa 3 (Nv.6) = 1000 XP.
 *
 * Ritmo estimado de juego normal (4 minijuegos ≈ 100 XP + cuidados ≈ 30 XP
 * al día): Etapa 2 en unos 2 días y Etapa 3 en unos 7-8 días, alcanzable
 * de sobra antes de febrero sin poder forzarlo repitiendo una sola acción.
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

  const prevStage = (Math.min(3, Math.max(1, params.currentStage || 1)) as PetStage);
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
  const clamped = Math.min(3, Math.max(1, Math.round(stage || 1))) as PetStage;
  return line[clamped - 1];
}

export function getNextEvolutionForm(eggId: EggId, stage: number): EvolutionFormInfo | null {
  const line = EVOLUTION_LINES[eggId] ?? EVOLUTION_LINES.huevo1;
  const clamped = Math.min(3, Math.max(1, Math.round(stage || 1)));
  return clamped < 3 ? line[clamped] : null;
}
