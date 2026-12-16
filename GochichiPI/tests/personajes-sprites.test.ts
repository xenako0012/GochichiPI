import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { EVOLUTION_LINES } from "../src/utils/evolution.js";
import { PET_SPRITES, getPetSpriteSrc } from "../src/utils/petSprites.js";

const publicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

test("Personajes: 9 sprites únicos, uno por especie y etapa", () => {
  const all = Object.values(PET_SPRITES).flat();
  assert.equal(all.length, 9);
  assert.equal(new Set(all).size, 9);
  assert.equal(getPetSpriteSrc("huevo1", 1), "/pets/brotito.png");
  assert.equal(getPetSpriteSrc("huevo2", 3), "/pets/celestina.png");
  assert.equal(getPetSpriteSrc("huevo3", 2), "/pets/astrolin.png");
  // Clamp defensivo de etapa fuera de rango.
  assert.equal(getPetSpriteSrc("huevo3", 99), "/pets/cosmorion.png");
  assert.equal(getPetSpriteSrc("huevo3", 0), "/pets/cometin.png");
});

test("Personajes: los PNG existen en public/pets y son PNG válidos", () => {
  for (const src of Object.values(PET_SPRITES).flat()) {
    const file = join(publicDir, src);
    assert.ok(existsSync(file), `Falta el sprite ${src} (subirlo antes de fusionar)`);
    const head = readFileSync(file).subarray(0, 8);
    assert.deepEqual([...head], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], src);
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
