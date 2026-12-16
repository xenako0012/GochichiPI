import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Regresión responsive sin estirar (V11): las comprobaciones visuales reales
// se hacen con navegador a 390/820/1440px; estos tests fijan las invariantes
// de código que las sostienen para que no vuelvan los estiramientos.
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

test("Canvas de minijuegos: aspecto 920/420 con letterbox por container queries", () => {
  const css = read("src/index.css");
  assert.match(css, /\.minigame-canvas\s*\{[^}]*aspect-ratio:\s*920 \/ 420/);
  assert.match(css, /width:\s*min\(100cqw, calc\(100cqh \* 920 \/ 420\)\)/);
  assert.match(css, /\.minigame-canvas-frame\s*\{[^}]*container-type:\s*size/);
  const overlay = read("src/components/MinigameOverlay.tsx");
  assert.equal(overlay.match(/minigame-canvas-frame/g)?.length, 2);
});

test("Consola: altura dvh sin scroll de página y HUD táctil de 44px", () => {
  const css = read("src/index.css");
  assert.match(css, /\.console-root\s*\{[^}]*height:\s*100dvh/);
  assert.match(css, /\.console-header \.retro-btn[^}]*min-height:\s*44px/);
  assert.match(css, /overflow-x:\s*clip/);
  const page = read("src/pages/MinigameConsolePage.tsx");
  assert.match(page, /console-lcd--\$\{phase\}/);
});

test("Claro: el buffer adopta el aspecto de la ventana, sin recorte a 260px", () => {
  const forest = read("src/components/ForestCanvas.tsx");
  assert.doesNotMatch(forest, /Math\.max\(260/);
  assert.match(forest, /pixelH = 320/);
  assert.match(forest, /drawImage\(bufCanvas, view\.x, view\.y, view\.w, view\.h\)/);
});

test("Mapa del poblado: letterbox 16:9 y canvas sin mínimos que deformen", () => {
  const css = read("src/index.css");
  assert.match(css, /\.village-letterbox\s*\{[^}]*aspect-ratio:\s*16 \/ 9/);
  const village = read("src/components/VillageCanvas.tsx");
  assert.doesNotMatch(village, /Math\.max\(320, Math\.round\(rect\.width\)\)/);
  assert.doesNotMatch(village, /Math\.max\(220, Math\.round\(rect\.height\)\)/);
});

test("Estadísticas de la mascota visibles en móvil (panel md:hidden)", () => {
  const pet = read("src/pages/PetPage.tsx");
  assert.match(pet, /aria-label="Estadísticas de la mascota"/);
  assert.match(pet, /grid grid-cols-4 gap-2 md:hidden/);
  for (const label of ["Hambre", "Felicidad", "Energía", "Higiene"]) {
    assert.ok(pet.includes(`"${label}"`), label);
  }
});

test("Ajedrez y hexagonal: tablero limitado también por alto de ventana", () => {
  const css = read("src/index.css");
  assert.match(css, /\.chess-board-wrap\s*\{[^}]*62dvh/);
  assert.match(css, /\.hex-board-wrap\s*\{[^}]*68dvh/);
});
