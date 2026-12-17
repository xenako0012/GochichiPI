import type { EggId } from "../types/game.js";
import { PET_SPRITE_DATA } from "../assets/petSpritesData.js";
import { MAX_PET_STAGE } from "./evolution.js";

/**
 * Sprites de personaje por especie (huevo) y etapa evolutiva 1..4.
 *
 * Etapa 1 (base): sprite anterior, embebido como data URI en
 * `src/assets/petSpritesData.ts` (la subida a GitHub disponible solo
 * admite texto; ver scripts/generar_imagenes_embebidas.py). Se conserva
 * porque las nuevas apariencias no traen forma base.
 *
 * Etapas 2..4 (intermedia, final y suprema): ilustraciones nuevas que
 * Belen subió directamente a `public/evolutions/` en main, así que se
 * sirven como archivos públicos (`/evolutions/<nombre>.png`) sin
 * embeber: pesan 0,5-1,9 MB cada una y embeberlas inflaría el bundle
 * en ~12 MB de base64; como archivo público el navegador las cachea y
 * solo descarga la forma que se ve. Mapeo: escarabajo verde → Brotito,
 * conejo-flor rojo → Orejitas, medusa azul/violeta → Cometín.
 */
export const PET_SPRITES: Record<EggId, readonly [string, string, string, string]> = {
  // Huevo verde: Brotito → escarabajo (Florabrote → Arboris → Arboris Supremo)
  huevo1: [
    PET_SPRITE_DATA["brotito"],
    "/evolutions/escarabajo-intermedia.png",
    "/evolutions/escarabajo-final.png",
    "/evolutions/escarabajo-suprema.png",
  ],
  // Huevo rosa: Orejitas → conejo-flor rojo (Lunareja → Celestina → Celestina Suprema)
  huevo2: [
    PET_SPRITE_DATA["orejitas"],
    "/evolutions/conejo-flor-intermedia.png",
    "/evolutions/conejo-flor-final.png",
    "/evolutions/conejo-flor-suprema.png",
  ],
  // Huevo azul: Cometín → medusa (Astrolín → Cosmorion → Cosmorion Supremo)
  huevo3: [
    PET_SPRITE_DATA["cometin"],
    "/evolutions/medusa-intermedia.png",
    "/evolutions/medusa-final.png",
    "/evolutions/medusa-suprema.png",
  ],
};

/** Ruta/data URI del sprite de una especie en su etapa (1..4, con clamp defensivo). */
export function getPetSpriteSrc(eggId: EggId, stage = 1): string {
  const line = PET_SPRITES[eggId] ?? PET_SPRITES.huevo1;
  const clamped = Math.min(MAX_PET_STAGE, Math.max(1, Math.round(stage || 1)));
  return line[clamped - 1];
}
