import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BRIDGES,
  CLOSED_HOUSES,
  STATIC_COLLIDERS,
  closedHouseAtDoor,
  closedHouseAtPoint,
  friendColliders,
  isBlocked,
  moveWithCollisions,
  routeToDoor,
  routeToPoint,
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
  // Árboles con tronco estrecho, vetas, nudo y raíces discretas.
  // El pino tiene la misma forma de copa redonda que el resto,
  // solo con el verde oscuro de conífera: nada de pirámide rara.
  assert.match(canvas, /drawTreeTrunk/);
  assert.match(canvas, /cortas y discretas/);
  assert.match(canvas, /misma forma que el resto de árboles/);
  assert.match(canvas, /drawPixelTree\(c, cx, cy, 1\.05, 0, PINE_PALETTE\)/);
  // Copa redonda de racimos con tres tonos sobre tronco vertical;
  // nada de tronco caído que parezca una tabla saliendo de lado.
  assert.match(canvas, /copa redonda y orgánica/);
  assert.match(canvas, /TREE_PALETTES/);
  assert.match(canvas, /tronco vertical/);
  // Puentes de madera orientados según el camino, con tablones y
  // barandillas, dibujados desde la geometría compartida.
  assert.match(canvas, /tablones transversales/);
  assert.match(canvas, /BRIDGES\.forEach/);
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

test("Poblado v8: el río solo se cruza por los puentes", () => {
  assert.equal(BRIDGES.length, 3);
  const norm = (px: number, py: number) => [px / 480, py / 270] as const;
  for (const bridge of BRIDGES) {
    const rad = (bridge.angleDeg * Math.PI) / 180;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    // Centro y extremos del tablero se pisan; la barandilla, no.
    assert.equal(isBlocked(...norm(bridge.cx, bridge.cy), STATIC_COLLIDERS), false, bridge.id);
    for (const side of [-1, 1]) {
      const [ex, ey] = norm(
        bridge.cx + ux * side * (bridge.length / 2 - 1),
        bridge.cy + uy * side * (bridge.length / 2 - 1),
      );
      assert.equal(isBlocked(ex, ey, STATIC_COLLIDERS), false, `${bridge.id} extremo`);
    }
    const [rx, ry] = norm(bridge.cx - uy * 8, bridge.cy + ux * 8);
    assert.equal(isBlocked(rx, ry, STATIC_COLLIDERS), true, `${bridge.id} barandilla`);
    // Cruzando en pasos pequeños por el eje se llega a la otra orilla.
    let pos = {
      x: (bridge.cx - ux * 30) / 480,
      y: (bridge.cy - uy * 30) / 270,
    };
    for (let i = 0; i < 90; i += 1) {
      pos = moveWithCollisions(pos, (ux * 0.6) / 480, (uy * 0.6) / 270, STATIC_COLLIDERS);
    }
    assert.ok(
      Math.hypot(pos.x * 480 - (bridge.cx + ux * 24), pos.y * 270 - (bridge.cy + uy * 24)) < 6,
      `${bridge.id} cruce`,
    );
  }
  // El agua fuera de los puentes bloquea.
  for (const [px, py] of [[340, 90], [250, 155], [130, 225]] as const) {
    assert.equal(isBlocked(...norm(px, py), STATIC_COLLIDERS), true, `río ${px},${py}`);
  }
  // Al otro lado se va por un puente: la ruta casa -> plaza pasa
  // junto al centro de alguno y ningún tramo pisa el agua.
  const start = { x: 0.245, y: 0.45 };
  const route = routeToDoor(start, { x: 0.77, y: 0.57 });
  assert.ok(
    route.some((pt) =>
      BRIDGES.some((b) => Math.hypot(pt.x * 480 - b.cx, pt.y * 270 - b.cy) < 24),
    ),
  );
  let prev = start;
  for (const pt of route) {
    for (let k = 1; k <= 40; k += 1) {
      const x = prev.x + ((pt.x - prev.x) * k) / 40;
      const y = prev.y + ((pt.y - prev.y) * k) / 40;
      assert.equal(isBlocked(x, y, STATIC_COLLIDERS), false, `${x},${y}`);
    }
    prev = pt;
  }
  // Clic libre al otro lado: también por puente, no por el agua.
  const free = routeToPoint(start, { x: 0.9, y: 0.3 });
  assert.ok(free.length > 1);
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

test("Poblado 8.1: casas de la misma rama pixel art y capas por Y", () => {
  const canvas = readFileSync(
    new URL("../src/components/VillageCanvas.tsx", import.meta.url),
    "utf8",
  );
  // Un único dibujante de casas para Tu Casa, cerradas, amigas y Flores.
  assert.match(canvas, /function drawPixelHouse/);
  assert.match(canvas, /misma rama de pixel art/);
  assert.ok((canvas.match(/drawPixelHouse\(c,/g) ?? []).length >= 4);
  // El huerto queda entero al oeste de Tu Casa, sin solape.
  assert.match(canvas, /la casa nunca se vea encima del huerto/);
  assert.doesNotMatch(canvas, /fillRect\(c, 68, 96, 36, 22/);
  // Profundidad: suelo aparte y objetos ordenados por la base Y,
  // con la mascota y las remotas en la misma lista.
  assert.match(canvas, /function buildGroundWorld/);
  assert.match(canvas, /function villageObjects/);
  assert.match(canvas, /\.sort\(\(a, b\) => a\.baseY - b\.baseY\)/);
  assert.match(canvas, /nearRail/);
});

test("Hitbox 8.1: tocar el sprite da caricias, alrededor no", async () => {
  const { forestPetHitbox, villagePetHitbox, petHitboxContains } = await import(
    "../src/utils/petHitbox.js"
  );
  const pet = { x: 0.5, y: 0.62 };
  for (const stage of [1, 2, 3]) {
    const box = forestPetHitbox(pet, "huevo3", stage);
    // Centro, cabeza (arriba del todo) y pies: dentro.
    assert.equal(petHitboxContains(box, 0.5, 0.62), true, `etapa ${stage} centro`);
    assert.equal(petHitboxContains(box, 0.5, box.top + 0.01), true, `etapa ${stage} cabeza`);
    assert.equal(petHitboxContains(box, 0.5, box.bottom - 0.005), true, `etapa ${stage} pies`);
    // Lejos a los lados y por encima de la cabeza: fuera (no roba
    // toques a troncos, flores ni setas de alrededor).
    assert.equal(petHitboxContains(box, box.left - 0.03, 0.62), false);
    assert.equal(petHitboxContains(box, box.right + 0.03, 0.62), false);
    assert.equal(petHitboxContains(box, 0.5, box.top - 0.03), false);
  }
  // La etapa suprema es más alta: su hitbox crece con el sprite.
  assert.ok(forestPetHitbox(pet, "huevo3", 3).top < forestPetHitbox(pet, "huevo3", 1).top);
  // En el poblado, tocar la mascota también es su sprite visible.
  const vbox = villagePetHitbox({ x: 0.25, y: 0.45 }, "huevo3");
  assert.equal(petHitboxContains(vbox, 0.25, 0.42), true);
  assert.equal(petHitboxContains(vbox, 0.25, 0.34), false);
  assert.equal(petHitboxContains(vbox, 0.3, 0.44), false);
});
