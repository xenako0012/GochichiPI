import type { EggId } from "../types/game.js";
import { PET_PIXEL_SPRITE_DATA } from "../assets/petPixelSpritesData.js";
import { MAX_PET_STAGE } from "./evolution.js";

/** Número de fotogramas horizontales en cada hoja `*-sheet.png`. */
export const PET_SPRITE_FRAME_COUNT = 4;

/**
 * Sprites estáticos en Pixel Art de 16 bits por especie (huevo) y etapa 1..3.
 *
 * Cada especie cuenta únicamente con sus 3 etapas pixel-art:
 * - Etapa 1 (inicial): `*-intermedia`
 * - Etapa 2 (evolución): `*-final`
 * - Etapa 3 (suprema): `*-suprema`
 *
 * Viajan embebidos como data URI en `src/assets/petPixelSpritesData.ts`
 * (generado por scripts/generar_imagenes_embebidas.py desde los PNG de
 * la rama de Belen): la subida a GitHub disponible solo admite texto y
 * no puede sustituir los PNG públicos de `public/evolutions/`, que en
 * main siguen siendo las ilustraciones HD y ya no se usan. Son ligeros
 * (4-14 KB por imagen), así que embeber las 18 cuesta ~185 KB de texto.
 */
export const PET_SPRITES: Record<EggId, readonly [string, string, string]> = {
  // Huevo verde: Escarabajo (Florabrote → Arboris → Arboris Supremo)
  huevo1: [
    PET_PIXEL_SPRITE_DATA["escarabajo-intermedia"],
    PET_PIXEL_SPRITE_DATA["escarabajo-final"],
    PET_PIXEL_SPRITE_DATA["escarabajo-suprema"],
  ],
  // Huevo rosa: Conejo-Flor (Lunareja → Celestina → Celestina Suprema)
  huevo2: [
    PET_PIXEL_SPRITE_DATA["conejo-flor-intermedia"],
    PET_PIXEL_SPRITE_DATA["conejo-flor-final"],
    PET_PIXEL_SPRITE_DATA["conejo-flor-suprema"],
  ],
  // Huevo azul: Medusa (Astrolín → Cosmorion → Cosmorion Supremo)
  huevo3: [
    PET_PIXEL_SPRITE_DATA["medusa-intermedia"],
    PET_PIXEL_SPRITE_DATA["medusa-final"],
    PET_PIXEL_SPRITE_DATA["medusa-suprema"],
  ],
};

/**
 * Hojas de animación pixel art de 4 fotogramas horizontales (`4 * frameW × frameH`)
 * para las 9 formas evolutivas (etapas 1..3 de las 3 especies), también
 * embebidas como data URI.
 */
export const PET_SPRITE_SHEETS: Record<EggId, readonly [string, string, string]> = {
  huevo1: [
    PET_PIXEL_SPRITE_DATA["escarabajo-intermedia-sheet"],
    PET_PIXEL_SPRITE_DATA["escarabajo-final-sheet"],
    PET_PIXEL_SPRITE_DATA["escarabajo-suprema-sheet"],
  ],
  huevo2: [
    PET_PIXEL_SPRITE_DATA["conejo-flor-intermedia-sheet"],
    PET_PIXEL_SPRITE_DATA["conejo-flor-final-sheet"],
    PET_PIXEL_SPRITE_DATA["conejo-flor-suprema-sheet"],
  ],
  huevo3: [
    PET_PIXEL_SPRITE_DATA["medusa-intermedia-sheet"],
    PET_PIXEL_SPRITE_DATA["medusa-final-sheet"],
    PET_PIXEL_SPRITE_DATA["medusa-suprema-sheet"],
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

/** Data URI del sprite estático pixel art de una especie en su etapa (1..3, con clamp defensivo). */
export function getPetSpriteSrc(eggId: EggId, stage = 1): string {
  const line = PET_SPRITES[eggId] ?? PET_SPRITES.huevo1;
  return line[clampStageIndex(stage)];
}

/** Data URI de la hoja de animación pixel art (4 frames) de una especie en su etapa (1..3). */
export function getPetSpriteSheetSrc(eggId: EggId, stage = 1): string {
  const line = PET_SPRITE_SHEETS[eggId] ?? PET_SPRITE_SHEETS.huevo1;
  return line[clampStageIndex(stage)];
}

/** Dimensiones de un fotograma individual de la hoja de animación de la especie y etapa (1..3). */
export function getPetSpriteDimensions(eggId: EggId, stage = 1): PetFrameDimensions {
  const line = PET_SPRITE_DIMENSIONS[eggId] ?? PET_SPRITE_DIMENSIONS.huevo1;
  return line[clampStageIndex(stage)];
}
