import type { EggId } from "../types/game.js";
import { PET_SPRITE_DATA } from "../assets/petSpritesData.js";

/**
 * Sprites de personaje (rediseño de diciembre de 2026): hoja 3x3 aprobada
 * por Belen, recortada a PNG con transparencia y embebida como data URI en
 * `src/assets/petSpritesData.ts` (la subida a GitHub disponible solo
 * admite texto; ver scripts/generar_imagenes_embebidas.py).
 * Fila = especie (huevo), columna = etapa evolutiva 1..3.
 * Estilo sprite de consola de los 2000, diseños originales de RelicPocket.
 */
export const PET_SPRITES: Record<EggId, readonly [string, string, string]> = {
  // Planta verde: Brotito → Florabrote → Arboris
  huevo1: [PET_SPRITE_DATA["brotito"], PET_SPRITE_DATA["florabrote"], PET_SPRITE_DATA["arboris"]],
  // Conejita rosa: Orejitas → Lunareja → Celestina
  huevo2: [PET_SPRITE_DATA["orejitas"], PET_SPRITE_DATA["lunareja"], PET_SPRITE_DATA["celestina"]],
  // Pingüino azul: Cometín → Astrolín → Cosmorion
  huevo3: [PET_SPRITE_DATA["cometin"], PET_SPRITE_DATA["astrolin"], PET_SPRITE_DATA["cosmorion"]],
};

/** Data URI del sprite de una especie en su etapa (1..3, con clamp defensivo). */
export function getPetSpriteSrc(eggId: EggId, stage = 1): string {
  const line = PET_SPRITES[eggId] ?? PET_SPRITES.huevo1;
  const clamped = Math.min(3, Math.max(1, Math.round(stage || 1)));
  return line[clamped - 1];
}
