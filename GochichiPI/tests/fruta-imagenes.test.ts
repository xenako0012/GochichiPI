import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ITEM_SPRITE_DATA } from "../src/assets/itemSpritesData.js";
import { getItemImageSrc } from "../src/utils/itemSprites.js";

function pngSize(dataUri: string): { width: number; height: number } {
  const buf = Buffer.from(dataUri.split(",")[1], "base64");
  assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test("Fruta: baya y pastelito limpios embebidos, recortados como el resto", () => {
  // Sus PNG públicos son 640x556 con restos de otra imagen pegados; la
  // versión limpia embebida debe ser pequeña (lado mayor 160, margen 4)
  // y conservar la proporción natural del dibujo.
  for (const id of ["baya_roja", "pastel_musgo"]) {
    const src = getItemImageSrc(id);
    assert.ok(src.startsWith("data:image/png;base64,"), id);
    const { width, height } = pngSize(src);
    assert.equal(Math.max(width, height), 160, id);
    assert.ok(Math.min(width, height) > 100, id);
  }
  assert.deepEqual(Object.keys(ITEM_SPRITE_DATA).sort(), ["baya_roja", "pastel_musgo"]);
});

test("Fruta: el resto de items sigue sirviéndose desde public/items", () => {
  assert.equal(getItemImageSrc("manzana_claro"), "/items/manzana_claro.png");
  assert.equal(getItemImageSrc("platano_dulce"), "/items/platano_dulce.png");
  assert.equal(getItemImageSrc("apple_basket"), "/items/apple_basket.png");
});

test("Fruta: los snacks por defecto usan la imagen limpia, no el PNG con restos", () => {
  // gameStorage es código de navegador (localStorage) y no se importa
  // desde el test de Node; se comprueba su fuente.
  const source = readFileSync(new URL("../src/utils/gameStorage.ts", import.meta.url), "utf8");
  assert.ok(source.includes('imageSrc: getItemImageSrc("baya_roja")'));
  assert.ok(source.includes('imageSrc: getItemImageSrc("pastel_musgo")'));
  assert.ok(!source.includes("/items/baya_roja.png"));
  assert.ok(!source.includes("/items/pastel_musgo.png"));
});

test("Fruta: ningún componente apunta al PNG público con restos", () => {
  for (const file of [
    "../src/components/MinigameOverlay.tsx",
    "../src/components/PartyMinigames.tsx",
    "../src/pages/BookPage.tsx",
    "../src/pages/PetPage.tsx",
    "../src/pages/VillageMapPage.tsx",
  ]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.ok(!source.includes("/items/baya_roja.png"), file);
    assert.ok(!source.includes("/items/pastel_musgo.png"), file);
  }
});
