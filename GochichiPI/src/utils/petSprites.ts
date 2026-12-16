import type { EggId } from "../types/game.js";

/**
 * Sprites de personaje (rediseño de diciembre de 2026): hoja 3x3 aprobada
 * por Belen, recortada a PNG con transparencia en `public/pets/`.
 * Fila = especie (huevo), columna = etapa evolutiva 1..3.
 * Estilo sprite de consola de los 2000, diseños originales de RelicPocket.
 */
export const PET_SPRITES: Record<EggId, readonly [string, string, string]> = {
  // Planta verde: Brotito → Florabrote → Arboris
  huevo1: ["/pets/brotito.png", "/pets/florabrote.png", "/pets/arboris.png"],
  // Conejita rosa: Orejitas → Lunareja → Celestina
  huevo2: ["/pets/orejitas.png", "/pets/lunareja.png", "/pets/celestina.png"],
  // Pingüino azul: Cometín → Astrolín → Cosmorion
  huevo3: ["/pets/cometin.png", "/pets/astrolin.png", "/pets/cosmorion.png"],
};

/** Ruta del sprite de una especie en su etapa (1..3, con clamp defensivo). */
export function getPetSpriteSrc(eggId: EggId, stage = 1): string {
  const line = PET_SPRITES[eggId] ?? PET_SPRITES.huevo1;
  const clamped = Math.min(3, Math.max(1, Math.round(stage || 1)));
  return line[clamped - 1];
}
