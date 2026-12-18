import { ITEM_SPRITE_DATA } from "../assets/itemSpritesData.js";

/**
 * Imagen de un objeto/comida por su id.
 *
 * Casi todos los sprites viven en `public/items/<id>.png`, ya recortados
 * y transparentes. La excepción son la baya y el pastelito: sus PNG
 * públicos llegaron sin recortar (640x556) con restos de otra imagen
 * pegados alrededor del dibujo, y como la subida a GitHub disponible
 * solo admite texto no se pueden sustituir por un binario limpio. La
 * versión limpia viaja embebida como data URI en
 * `src/assets/itemSpritesData.ts` (generada por
 * scripts/generar_imagenes_embebidas.py, que limpia el PNG público al
 * generar). Si algún día se suben los PNG limpios a public/items/,
 * basta borrar esas dos entradas del módulo generado.
 */
export function getItemImageSrc(itemId: string): string {
  return ITEM_SPRITE_DATA[itemId] ?? `/items/${itemId}.png`;
}
