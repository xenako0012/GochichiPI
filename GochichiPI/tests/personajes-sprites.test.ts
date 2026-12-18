import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  EVOLUTION_LINES,
  MAX_PET_STAGE,
  computePetStage,
  getNextEvolutionForm,
} from "../src/utils/evolution.js";
import {
  PET_SPRITE_DIMENSIONS,
  PET_SPRITE_FRAME_COUNT,
  PET_SPRITE_SHEETS,
  PET_SPRITES,
  getPetSpriteDimensions,
  getPetSpriteSheetSrc,
  getPetSpriteSrc,
} from "../src/utils/petSprites.js";
import { PET_SPECIES, type EggId } from "../src/types/game.js";

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function readPngHeader(relPublicPath: string) {
  const fileUrl = new URL(`../public${relPublicPath}`, import.meta.url);
  assert.ok(existsSync(fileUrl), `Debe existir ${relPublicPath}`);
  const buf = readFileSync(fileUrl);
  assert.deepEqual([...buf.subarray(0, 8)], PNG_SIG, `Firma PNG inválida en ${relPublicPath}`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25];
  return { sizeBytes: buf.length, width, height, colorType };
}

test("Personajes: 9 formas únicas (3 especies × 3 etapas, sin la antigua etapa 1)", () => {
  assert.equal(MAX_PET_STAGE, 3);
  const allStatic = Object.values(PET_SPRITES).flat();
  const allSheets = Object.values(PET_SPRITE_SHEETS).flat();
  assert.equal(allStatic.length, 9);
  assert.equal(new Set(allStatic).size, 9);
  assert.equal(allSheets.length, 9);
  assert.equal(new Set(allSheets).size, 9);

  assert.equal(getPetSpriteSrc("huevo1", 1), "/evolutions/escarabajo-intermedia.png");
  assert.equal(getPetSpriteSrc("huevo2", 2), "/evolutions/conejo-flor-final.png");
  assert.equal(getPetSpriteSrc("huevo3", 3), "/evolutions/medusa-suprema.png");

  // Clamp defensivo de etapas fuera de rango 1..3
  assert.equal(getPetSpriteSrc("huevo3", 99), PET_SPRITES.huevo3[2]);
  assert.equal(getPetSpriteSrc("huevo3", 0), PET_SPRITES.huevo3[0]);
  assert.equal(getPetSpriteSheetSrc("huevo1", 99), PET_SPRITE_SHEETS.huevo1[2]);

  // Ninguna especie conserva los nombres de la antigua primera etapa
  const speciesNames = Object.values(PET_SPECIES).map((s) => s.name);
  assert.deepEqual(speciesNames, ["Florabrote", "Lunareja", "Astrolín"]);
});

test("Personajes: pixel art indexado de 16 bits y hojas animadas de 4 fotogramas", () => {
  const eggIds: EggId[] = ["huevo1", "huevo2", "huevo3"];

  for (const eggId of eggIds) {
    for (const stage of [1, 2, 3] as const) {
      const staticSrc = getPetSpriteSrc(eggId, stage);
      const sheetSrc = getPetSpriteSheetSrc(eggId, stage);
      const dims = getPetSpriteDimensions(eggId, stage);

      assert.match(staticSrc, /^\/evolutions\/[a-z-]+\.png$/);
      assert.match(sheetSrc, /^\/evolutions\/[a-z-]+-sheet\.png$/);

      const staticInfo = readPngHeader(staticSrc);
      const sheetInfo = readPngHeader(sheetSrc);

      // Pixel art indexado (colorType=3) ligero (< 40 KB) y escalado en múltiplos de 4px
      assert.equal(staticInfo.colorType, 3, `${staticSrc} debe ser PNG indexado de paleta pixel art`);
      assert.equal(sheetInfo.colorType, 3, `${sheetSrc} debe ser PNG indexado de paleta pixel art`);
      assert.ok(staticInfo.sizeBytes < 40_000, `${staticSrc} debe ser compacto`);
      assert.ok(sheetInfo.sizeBytes < 60_000, `${sheetSrc} debe ser compacto`);
      assert.equal(staticInfo.width % 4, 0);
      assert.equal(staticInfo.height % 4, 0);

      // La hoja horizontal contiene exactamente 4 fotogramas del mismo tamaño que el sprite base
      assert.equal(sheetInfo.width, staticInfo.width * PET_SPRITE_FRAME_COUNT);
      assert.equal(sheetInfo.height, staticInfo.height);
      assert.equal(dims.w, staticInfo.width);
      assert.equal(dims.h, staticInfo.height);
    }
  }

  assert.equal(Object.values(PET_SPRITE_DIMENSIONS).flat().length, 9);
});

test("Personajes: progresión de 3 etapas (Nv.1 inicial, Nv.3 intermedia, Nv.6 suprema)", () => {
  assert.equal(computePetStage(1, []), 1);
  assert.equal(computePetStage(2, []), 1);
  assert.equal(computePetStage(3, []), 2);
  assert.equal(computePetStage(5, []), 2);
  assert.equal(computePetStage(6, []), 3);
  assert.equal(computePetStage(25, []), 3);

  // Reliquias de evolución temprana
  assert.equal(computePetStage(2, ["amuleto_rocio"]), 2);
  assert.equal(computePetStage(5, ["corona_reliquia"]), 3);

  assert.equal(getNextEvolutionForm("huevo1", 2)?.stage, 3);
  assert.equal(getNextEvolutionForm("huevo1", 3), null);

  for (const line of Object.values(EVOLUTION_LINES)) {
    assert.equal(line.length, 3);
    assert.equal(line[0].minLevel, 1);
    assert.equal(line[1].minLevel, 3);
    assert.equal(line[2].minLevel, 6);
    assert.match(line[2].title, /Suprema/);
  }
});

test("Personajes: los textos describen las 3 apariencias pixel art de cada línea", () => {
  const verde = EVOLUTION_LINES.huevo1.map((f) => `${f.title} ${f.summary} ${f.visualChange}`).join(" ");
  assert.match(verde, /escarabajo/i);
  assert.match(verde, /cuernos dorados/i);
  assert.doesNotMatch(verde, /Brotito/i);

  const rosa = EVOLUTION_LINES.huevo2.map((f) => `${f.title} ${f.summary} ${f.visualChange}`).join(" ");
  assert.match(rosa, /pétalos rojos/i);
  assert.match(rosa, /flores naranjas/i);
  assert.doesNotMatch(rosa, /Orejitas/i);

  const azul = EVOLUTION_LINES.huevo3.map((f) => `${f.title} ${f.summary} ${f.visualChange}`).join(" ");
  assert.match(azul, /medusa/i);
  assert.match(azul, /media luna dorada/i);
  assert.doesNotMatch(azul, /Cometín|pingüino/i);
});
