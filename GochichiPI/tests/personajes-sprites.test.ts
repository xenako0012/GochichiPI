import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { EVOLUTION_LINES, computePetStage, getNextEvolutionForm } from "../src/utils/evolution.js";
import { PET_SPRITES, getPetSpriteSrc } from "../src/utils/petSprites.js";

test("Personajes: 12 sprites únicos, uno por especie y etapa (1-4)", () => {
  const all = Object.values(PET_SPRITES).flat();
  assert.equal(all.length, 12);
  assert.equal(new Set(all).size, 12);
  assert.equal(getPetSpriteSrc("huevo1", 1), PET_SPRITES.huevo1[0]);
  assert.equal(getPetSpriteSrc("huevo2", 4), PET_SPRITES.huevo2[3]);
  assert.equal(getPetSpriteSrc("huevo3", 2), PET_SPRITES.huevo3[1]);
  // Clamp defensivo de etapa fuera de rango.
  assert.equal(getPetSpriteSrc("huevo3", 99), PET_SPRITES.huevo3[3]);
  assert.equal(getPetSpriteSrc("huevo3", 0), PET_SPRITES.huevo3[0]);
});

test("Personajes: base embebida y etapas 2-4 desde public/evolutions", () => {
  // La base sigue embebida (la subida a GitHub solo admite texto); las
  // nuevas apariencias las subió Belen a public/evolutions y se sirven
  // como archivos públicos, sin inflar el bundle.
  for (const line of Object.values(PET_SPRITES)) {
    assert.ok(line[0].startsWith("data:image/png;base64,"));
    const head = Buffer.from(line[0].split(",")[1], "base64").subarray(0, 8);
    assert.deepEqual([...head], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const src of line.slice(1)) {
      assert.match(src, /^\/evolutions\/[a-z-]+\.png$/);
      assert.ok(existsSync(new URL(`../public${src}`, import.meta.url)), src);
    }
  }
  // Mapeo acordado: escarabajo→Brotito, conejo-flor→Orejitas, medusa→Cometín.
  assert.match(PET_SPRITES.huevo1[3], /escarabajo-suprema/);
  assert.match(PET_SPRITES.huevo2[3], /conejo-flor-suprema/);
  assert.match(PET_SPRITES.huevo3[3], /medusa-suprema/);
});

test("Personajes: etapa 4 suprema al nivel 10 (9 con Corona Reliquia)", () => {
  assert.equal(computePetStage(9, []), 3);
  assert.equal(computePetStage(10, []), 4);
  assert.equal(computePetStage(25, []), 4);
  assert.equal(computePetStage(9, ["corona_reliquia"]), 4);
  assert.equal(getNextEvolutionForm("huevo1", 3)?.stage, 4);
  assert.equal(getNextEvolutionForm("huevo1", 4), null);
  for (const line of Object.values(EVOLUTION_LINES)) {
    assert.equal(line.length, 4);
    assert.equal(line[3].minLevel, 10);
    assert.match(line[3].title, /Suprema/);
  }
});

test("Personajes: los textos describen las nuevas apariencias", () => {
  const verde = EVOLUTION_LINES.huevo1.map((f) => `${f.title} ${f.summary} ${f.visualChange}`).join(" ");
  assert.match(verde, /escarabajo/i);
  assert.match(verde, /cuernos dorados/i);
  const rosa = EVOLUTION_LINES.huevo2.map((f) => `${f.title} ${f.summary} ${f.visualChange}`).join(" ");
  assert.match(rosa, /pétalos rojos/i);
  assert.match(rosa, /flores naranjas/i);
  const azul = EVOLUTION_LINES.huevo3.map((f) => `${f.title} ${f.summary} ${f.visualChange}`).join(" ");
  assert.match(azul, /medusa/i);
  assert.match(azul, /media luna dorada/i);
  assert.doesNotMatch(azul, /mochila|bufanda naranja y estrella en la cresta/i);
});
