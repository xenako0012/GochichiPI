import type { EggId } from "../types/game.js";
import { MAX_PET_STAGE } from "./evolution.js";

/** Número de fotogramas horizontales en cada hoja `*-sheet.png`. */
export const PET_SPRITE_FRAME_COUNT = 4;

/**
 * Sprites estáticos en Pixel Art de 16 bits por especie (huevo) y etapa 1..3.
 *
 * Cada especie cuenta únicamente con sus 3 etapas pixel-art en `public/evolutions/`:
 * - Etapa 1 (inicial): `*-intermedia.png`
 * - Etapa 2 (evolución): `*-final.png`
 * - Etapa 3 (suprema): `*-suprema.png`
 */
export const PET_SPRITES: Record<EggId, readonly [string, string, string]> = {
  // Huevo verde: Escarabajo (Florabrote → Arboris → Arboris Supremo)
  huevo1: [
    "/evolutions/escarabajo-intermedia.png",
    "/evolutions/escarabajo-final.png",
    "/evolutions/escarabajo-suprema.png",
  ],
  // Huevo rosa: Conejo-Flor (Lunareja → Celestina → Celestina Suprema)
  huevo2: [
    "/evolutions/conejo-flor-intermedia.png",
    "/evolutions/conejo-flor-final.png",
    "/evolutions/conejo-flor-suprema.png",
  ],
  // Huevo azul: Medusa (Astrolín → Cosmorion → Cosmorion Supremo)
  huevo3: [
    "/evolutions/medusa-intermedia.png",
    "/evolutions/medusa-final.png",
    "/evolutions/medusa-suprema.png",
  ],
};

/**
 * Hojas de animación pixel art de 4 fotogramas horizontales (`4 * frameW × frameH`)
 * para las 9 formas evolutivas (etapas 1..3 de las 3 especies).
 */
export const PET_SPRITE_SHEETS: Record<EggId, readonly [string, string, string]> = {
  huevo1: [
    "/evolutions/escarabajo-intermedia-sheet.png",
    "/evolutions/escarabajo-final-sheet.png",
    "/evolutions/escarabajo-suprema-sheet.png",
  ],
  huevo2: [
    "/evolutions/conejo-flor-intermedia-sheet.png",
    "/evolutions/conejo-flor-final-sheet.png",
    "/evolutions/conejo-flor-suprema-sheet.png",
  ],
  huevo3: [
    "/evolutions/medusa-intermedia-sheet.png",
    "/evolutions/medusa-final-sheet.png",
    "/evolutions/medusa-suprema-sheet.png",
  ],
};

export interface PetFrameDimensions {
  readonly w: number;
  readonly h: number;
}

/** Dimensiones exactas en píxeles de 1 fotograma individual de cada hoja `*-sheet.png`. */
export const PET_SPRITE_DIMENSIONS: Record<
  EggId,
  readonly [PetFrameDimensions, PetFrameDimensions, PetFrameDimensions]
> = {
  huevo1: [
    { w: 328, h: 384 },
    { w: 336, h: 432 },
    { w: 380, h: 488 },
  ],
  huevo2: [
    { w: 332, h: 384 },
    { w: 364, h: 432 },
    { w: 420, h: 488 },
  ],
  huevo3: [
    { w: 332, h: 392 },
    { w: 304, h: 448 },
    { w: 344, h: 504 },
  ],
};

function clampStageIndex(stage = 1): 0 | 1 | 2 {
  const clamped = Math.min(MAX_PET_STAGE, Math.max(1, Math.round(stage || 1)));
  return (clamped - 1) as 0 | 1 | 2;
}

/** Ruta pública del sprite estático pixel art de una especie en su etapa (1..3, con clamp defensivo). */
export function getPetSpriteSrc(eggId: EggId, stage = 1): string {
  const line = PET_SPRITES[eggId] ?? PET_SPRITES.huevo1;
  return line[clampStageIndex(stage)];
}

/** Ruta pública de la hoja de animación pixel art (4 frames) de una especie en su etapa (1..3). */
export function getPetSpriteSheetSrc(eggId: EggId, stage = 1): string {
  const line = PET_SPRITE_SHEETS[eggId] ?? PET_SPRITE_SHEETS.huevo1;
  return line[clampStageIndex(stage)];
}

/** Dimensiones de un fotograma individual de la hoja de animación de la especie y etapa (1..3). */
export function getPetSpriteDimensions(eggId: EggId, stage = 1): PetFrameDimensions {
  const line = PET_SPRITE_DIMENSIONS[eggId] ?? PET_SPRITE_DIMENSIONS.huevo1;
  return line[clampStageIndex(stage)];
}
