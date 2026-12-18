import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CLOSED_HOUSES,
  STATIC_COLLIDERS,
  closedHouseAtDoor,
  closedHouseAtPoint,
  friendColliders,
  isBlocked,
  moveWithCollisions,
  routeToDoor,
} from "../src/utils/villageWorld.js";
import { CORE_BUILDINGS } from "../src/types/village.js";

test("Poblado v8: tres casas bonitas aún cerradas, con aviso amable", () => {
  assert.equal(CLOSED_HOUSES.length, 3);
  assert.equal(new Set(CLOSED_HOUSES.map((h) => h.id)).size, 3);
  for (const house of CLOSED_HOUSES) {
    assert.match(house.message, /aún|todavía/i);
    assert.equal(closedHouseAtPoint(house.x, house.y)?.id, house.id);
    assert.equal(closedHouseAtDoor(house.doorX, house.doorY)?.id, house.id);
    // La puerta se puede pisar (llegar a tocar), la pared no.
    assert.equal(isBlocked(house.doorX, house.doorY, STATIC_COLLIDERS), false);
    assert.equal(isBlocked(house.x, house.y, STATIC_COLLIDERS), true);
  }
});

test("Poblado v8: colisiones en edificios sin cerrar las puertas de siempre", () => {
  for (const building of CORE_BUILDINGS) {
    assert.equal(isBlocked(building.x, building.y, STATIC_COLLIDERS), true, building.id);
    assert.equal(
      isBlocked(building.doorX, building.doorY, STATIC_COLLIDERS),
      false,
      `puerta ${building.id}`,
    );
  }
  // Fuente y glorieta bloquean; el centro de caminos (hub) queda libre.
  assert.equal(isBlocked(0.71, 0.68, STATIC_COLLIDERS), true);
  assert.equal(isBlocked(0.41, 0.415, STATIC_COLLIDERS), false);
  // Las parcelas solo colisionan si hay amiga ocupándolas.
  assert.equal(friendColliders(0).length, 0);
  assert.equal(friendColliders(2).length, 2);
});

test("Poblado v8: movimiento suave que se desliza pegado a la pared", () => {
  const wall = [{ x: 0.5, y: 0.5, halfW: 0.05, halfH: 0.05 }];
  // Diagonal contra la pared: avanza en el eje libre en vez de clavarse.
  const slide = moveWithCollisions({ x: 0.43, y: 0.5 }, 0.02, 0.02, wall);
  assert.equal(slide.moved, true);
  assert.equal(slide.x, 0.43);
  assert.ok(slide.y > 0.5);
  // De frente y sin salida: no atraviesa.
  const stuck = moveWithCollisions({ x: 0.43, y: 0.5 }, 0.02, 0, wall);
  assert.deepEqual(stuck, { x: 0.43, y: 0.5, moved: false });
  // En campo abierto se mueve entero y respeta los bordes del mundo.
  const free = moveWithCollisions({ x: 0.2, y: 0.5 }, 0.03, -0.02, wall);
  assert.deepEqual(free, { x: 0.23, y: 0.48, moved: true });
  const edge = moveWithCollisions({ x: 0.95, y: 0.5 }, 0.05, 0, wall);
  assert.ok(edge.x <= 0.955);
});

test("Poblado v8: canvas con tiles, fuente, farolas y reduced-motion", () => {
  const canvas = readFileSync(
    new URL("../src/components/VillageCanvas.tsx", import.meta.url),
    "utf8",
  );
  assert.match(canvas, /tiles de hierba/);
  assert.match(canvas, /drawClosedCottage/);
  assert.match(canvas, /drawFountainBasin/);
  assert.match(canvas, /drawLamp/);
  // Árboles con tronco grueso, vetas, nudo y raíces; pino con el mismo tronco.
  assert.match(canvas, /drawTreeTrunk/);
  assert.match(canvas, /raíces que se abren/);
  assert.match(canvas, /drawTreeTrunk\(c, cx, cy, 1, 4\)/);
  // Copa grande y redonda de racimos sobre tronco vertical centrado;
  // nada de tronco caído que parezca una tabla saliendo de lado.
  assert.match(canvas, /copa grande, redonda/);
  assert.match(canvas, /tronco vertical/);
  assert.doesNotMatch(canvas, /fillRect\(c, 64, 226, 24, 9/);
  assert.match(canvas, /prefers-reduced-motion/);
  assert.match(canvas, /moveWithCollisions/);
  // Otros jugadores: interpolación y cartel con nombre.
  assert.match(canvas, /remoteSmooth/);
  assert.match(canvas, /fillText\(tag/);

  const page = readFileSync(
    new URL("../src/pages/VillageMapPage.tsx", import.meta.url),
    "utf8",
  );
  // El aviso de casa cerrada usa los avisos de colores existentes.
  assert.match(page, /avisos\.info\(house\.message/);
  assert.match(page, /onClosedHouse=\{handleClosedHouse\}/);
});

test("Animaciones v8: PetSprite idle/caminar/alegría y reduced-motion", () => {
  const sprite = readFileSync(
    new URL("../src/components/PetSprite.tsx", import.meta.url),
    "utf8",
  );
  assert.match(sprite, /animation\?: "idle" \| "walk" \| "cheer"/);
  assert.match(sprite, /pet-pixel-strip--walk/);
  const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  assert.match(css, /\.pet-pixel-motion--walk/);
  const reduced = css.slice(css.indexOf("prefers-reduced-motion"));
  assert.match(reduced, /pet-pixel-motion--walk/);
});

test("Poblado v8: la ruta a una puerta rodea los edificios por el sur", () => {
  const route = routeToDoor({ x: 0.25, y: 0.45 }, { x: 0.105, y: 0.345 });
  assert.ok(route.length >= 2);
  assert.deepEqual(route[route.length - 1], { x: 0.105, y: 0.345 });
  // Ningún tramo de la ruta atraviesa un colisionador (muestreo fino).
  let prev = { x: 0.25, y: 0.45 };
  for (const pt of route) {
    for (let k = 1; k <= 40; k += 1) {
      const x = prev.x + ((pt.x - prev.x) * k) / 40;
      const y = prev.y + ((pt.y - prev.y) * k) / 40;
      assert.equal(isBlocked(x, y, STATIC_COLLIDERS), false, `${x},${y}`);
    }
    prev = pt;
  }
});
