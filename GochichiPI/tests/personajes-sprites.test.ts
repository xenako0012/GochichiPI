import assert from "node:assert/strict";
import test from "node:test";
import { EVOLUTION_LINES } from "../src/utils/evolution.js";
import { PET_SPRITES, getPetSpriteSrc } from "../src/utils/petSprites.js";

test("Personajes: 9 sprites únicos, uno por especie y etapa", () => {
  const all = Object.values(PET_SPRITES).flat();
  assert.equal(all.length, 9);
  assert.equal(new Set(all).size, 9);
  assert.equal(getPetSpriteSrc("huevo1", 1), PET_SPRITES.huevo1[0]);
  assert.equal(getPetSpriteSrc("huevo2", 3), PET_SPRITES.huevo2[2]);
  assert.equal(getPetSpriteSrc("huevo3", 2), PET_SPRITES.huevo3[1]);
  // Clamp defensivo de etapa fuera de rango.
  assert.equal(getPetSpriteSrc("huevo3", 99), PET_SPRITES.huevo3[2]);
  assert.equal(getPetSpriteSrc("huevo3", 0), PET_SPRITES.huevo3[0]);
});

test("Personajes: sprites embebidos como data URI PNG válidas", () => {
  // Embebidos porque la subida a GitHub disponible solo admite texto.
  for (const src of Object.values(PET_SPRITES).flat()) {
    assert.ok(src.startsWith("data:image/png;base64,"), src.slice(0, 30));
    const head = Buffer.from(src.split(",")[1], "base64").subarray(0, 8);
    assert.deepEqual([...head], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
});

test("Personajes: los textos de evolución describen el nuevo diseño", () => {
  const azul = EVOLUTION_LINES.huevo3.map((f) => `${f.title} ${f.summary} ${f.visualChange}`).join(" ");
  assert.match(azul, /pingüino/i);
  assert.match(azul, /bufanda naranja/i);
  assert.match(azul, /mochila/i);
  assert.match(azul, /capitán/i);
  assert.doesNotMatch(azul, /antena|visor táctico/i);
  const verde = EVOLUTION_LINES.huevo1.map((f) => `${f.summary} ${f.visualChange}`).join(" ");
  assert.match(verde, /flor blanca/i);
  const rosa = EVOLUTION_LINES.huevo2.map((f) => `${f.summary} ${f.visualChange}`).join(" ");
  assert.match(rosa, /cascabel/i);
  assert.match(rosa, /capa/i);
});
