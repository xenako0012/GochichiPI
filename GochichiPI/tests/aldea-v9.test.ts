import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const canvas = readFileSync(new URL("../src/components/VillageCanvas.tsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/pages/VillageMapPage.tsx", import.meta.url), "utf8");
const tiles = readFileSync(new URL("../src/assets/kenneyTilesData.ts", import.meta.url), "utf8");

test("Aldea v9: pixel art Kenney CC0 con crédito y dónde se usa", () => {
  assert.match(tiles, /Tiny Town y Tiny Farm/);
  assert.match(tiles, /CC0 1\.0/);
  assert.match(tiles, /data:image\/png;base64,/);
  assert.match(canvas, /drawKenneyTile/);
  assert.match(page, /CRÉDITOS/);
  assert.match(page, /KENNEY_CREDIT\.usage/);
});

test("Aldea v9: día y noche en la misma escena", () => {
  assert.match(page, /DÍA \/ NOCHE/);
  assert.match(canvas, /nightMode/);
  assert.match(canvas, /luciérnagas|fireflies/);
});
