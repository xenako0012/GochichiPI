import type { EggId } from "../types/game.js";
import { getPetSpriteDimensions } from "./petSprites.js";

/**
 * Hitbox de toque de la mascota (8.1): la zona que da caricias es el
 * rectángulo del sprite visible, no un círculo fijo alrededor de su
 * posición. Antes, en el claro, un radio de 0,11 dejaba fuera la
 * cabeza y las alas de las etapas grandes —tocar ahí movía a la
 * mascota o activaba el objeto de detrás en vez de acariciarla— y
 * sobraba por los lados en las etapas pequeñas.
 *
 * Todo en coordenadas normalizadas 0..1 del canvas que dibuja.
 */
export interface PetHitbox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function petHitboxContains(box: PetHitbox, nx: number, ny: number): boolean {
  return nx >= box.left && nx <= box.right && ny >= box.top && ny <= box.bottom;
}

/**
 * Claro del bosque: buffer 384×216, sprite de 56/66/76 px de alto
 * según la etapa, con los pies 15 px por debajo de pet.y. Se añade
 * un margen de 4 px de buffer para que el dedo no tenga que ser
 * quirúrgico, sin robar toques a los objetos de alrededor.
 */
export function forestPetHitbox(
  pet: { x: number; y: number },
  eggId: EggId,
  stage = 1,
): PetHitbox {
  const clamped = Math.min(3, Math.max(1, Math.round(stage || 1)));
  const spriteH = clamped === 3 ? 76 : clamped === 2 ? 66 : 56;
  const dim = getPetSpriteDimensions(eggId, clamped);
  const spriteW = spriteH * (dim.w / dim.h);
  const padX = 4 / 384;
  const padY = 4 / 216;
  const halfW = spriteW / 2 / 384;
  const groundY = pet.y + 15 / 216;
  return {
    left: pet.x - halfW - padX,
    right: pet.x + halfW + padX,
    top: groundY - spriteH / 216 - padY,
    bottom: groundY + padY,
  };
}

/**
 * Poblado: mundo 480×270, mascota de 24 px de alto con los pies en
 * su posición. Mismo criterio: sprite visible más 3 px de margen.
 */
export function villagePetHitbox(
  pet: { x: number; y: number },
  eggId: EggId,
): PetHitbox {
  const dim = getPetSpriteDimensions(eggId, 1);
  const spriteH = 24;
  const spriteW = spriteH * (dim.w / dim.h);
  const padX = 3 / 480;
  const padY = 3 / 270;
  const halfW = spriteW / 2 / 480;
  return {
    left: pet.x - halfW - padX,
    right: pet.x + halfW + padX,
    top: pet.y - spriteH / 270 - padY,
    bottom: pet.y + padY,
  };
}
