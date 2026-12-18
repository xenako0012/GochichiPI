import { useEffect, useRef } from "react";
import type { EggId } from "../types/game";
import {
  CORE_BUILDINGS,
  FRIEND_PLOTS,
  type RemoteVillageWalker,
  type VillageFriendPlot,
  type VillageRuntime,
  type VillageTargetId,
} from "../types/village";
import { ForestSoundFX } from "../utils/retroSound";
import {
  CLOSED_HOUSES,
  STATIC_COLLIDERS,
  closedHouseAtDoor,
  closedHouseAtPoint,
  friendColliders,
  moveWithCollisions,
  routeToDoor,
  type ClosedHouse,
} from "../utils/villageWorld";
import { getPetSpriteSheetSrc, PET_SPRITE_FRAME_COUNT } from "../utils/petSprites";

interface VillageCanvasProps {
  eggId: EggId;
  nightMode: boolean;
  soundEnabled: boolean;
  friends: VillageFriendPlot[];
  remoteWalkers: RemoteVillageWalker[];
  hoveredId: string | null;
  runtimeRef: React.MutableRefObject<VillageRuntime>;
  onHoverChange: (id: string | null) => void;
  onReachTarget: (targetId: VillageTargetId) => void;
  /** Tocar a la puerta de una casa aún cerrada (v8): la página avisa. */
  onClosedHouse?: (house: ClosedHouse) => void;
  onBroadcastMove?: (x: number, y: number) => void;
}

const PW = 480;
const PH = 270;

function fillRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Rectángulo en píxeles del sprite, relativo al centro (cx, cy). */
function pxRect(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  dx: number,
  dy: number,
  w: number,
  h: number,
  col: string,
) {
  fillRect(c, cx + dx * s, cy + dy * s, w * s, h * s, col);
}

/**
 * Tronco grueso y visible, dibujado por código: corteza con luz a la
 * izquierda y sombra a la derecha, vetas, un nudo y raíces que se abren
 * en la base sobre la hierba. `half` es el semiancho del tronco (4 en el
 * árbol de copa redonda, 3 en el pino). La copa se dibuja después y tapa
 * la parte alta, así el tronco parece entrar en ella.
 */
function drawTreeTrunk(c: CanvasRenderingContext2D, cx: number, cy: number, s: number, half: number) {
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    pxRect(c, cx, cy, s, dx, dy, w, h, col);
  const OUT = "#18181b";
  const BARK = "#7a4a32";
  // Sombra escalonada sobre la hierba; las raíces van encima.
  r(-half - 7, 4, (half + 7) * 2, 2, "rgba(26, 56, 30, 0.35)");
  r(-half - 5, 6, (half + 5) * 2, 1, "rgba(26, 56, 30, 0.22)");
  // Silueta: tronco que se ensancha hacia la base y raíces escalonadas.
  r(-half, -12, half * 2, 14, OUT);
  r(-half - 1, 0, (half + 1) * 2, 3, OUT);
  r(-half - 3, 1, 4, 2, OUT);
  r(-half - 5, 2, 4, 2, OUT);
  r(-half - 6, 3, 2, 1, OUT);
  r(half - 1, 1, 4, 2, OUT);
  r(half + 1, 2, 4, 2, OUT);
  r(half + 4, 3, 2, 1, OUT);
  // Corteza interior, con el borde superior de cada raíz en claro.
  r(-half + 1, -11, (half - 1) * 2, 13, BARK);
  r(-half, 1, half * 2, 2, BARK);
  r(-half - 4, 2, 3, 1, BARK);
  r(half + 2, 2, 3, 1, BARK);
  // Volumen: luz a la izquierda, sombra a la derecha.
  r(-half + 1, -11, 2, 13, "#a36849");
  r(-half + 1, -10, 1, 8, "#c2855e");
  r(half - 3, -11, 2, 13, "#593322");
  // Vetas verticales cortas y un nudo con su centro oscuro.
  r(-1, -9, 1, 4, "#4a2b20");
  r(0, -1, 1, 3, "#4a2b20");
  r(-2, -5, 1, 3, "#d4966a");
  r(0, -4, 2, 2, "#4a2b20");
  r(0, -4, 1, 1, "#2b1812");
  r(0, -2, 2, 1, "#a36849");
}

/**
 * Árbol del poblado: copa redonda y orgánica por filas de píxeles (luz
 * arriba a la izquierda, sombra abajo y a la derecha, contorno oscuro
 * como el resto del pueblo), ramas cortas que entran en la copa y el
 * tronco grueso con raíces de drawTreeTrunk. Misma escala y huella que
 * antes (copa de 22 de ancho), para no tapar caminos ni casas.
 */
function drawPixelTree(c: CanvasRenderingContext2D, cx: number, cy: number, s = 1) {
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    pxRect(c, cx, cy, s, dx, dy, w, h, col);
  drawTreeTrunk(c, cx, cy, s, 4);
  // Copa por filas: [y, semiancho]. Redonda arriba, recogida abajo.
  const rows: Array<[number, number]> = [
    [-25, 3], [-24, 6], [-23, 8], [-22, 10], [-21, 11], [-20, 11],
    [-19, 11], [-18, 11], [-17, 11], [-16, 10], [-15, 10], [-14, 9],
    [-13, 8], [-12, 6], [-11, 4],
  ];
  rows.forEach(([dy, hw]) => r(-hw, dy, hw * 2, 1, "#18181b"));
  rows.forEach(([dy, hw]) => {
    const col = dy >= -13 ? "#2b6638" : dy >= -16 ? "#357a40" : "#3d8c46";
    r(-hw + 1, dy, (hw - 1) * 2, 1, col);
  });
  // Luz arriba a la izquierda y sombra a la derecha y abajo.
  r(-6, -23, 8, 2, "#5bb558");
  r(-8, -21, 10, 2, "#5bb558");
  r(-7, -19, 7, 2, "#4c9a4e");
  r(-4, -23, 4, 2, "#7ad16b");
  r(-6, -21, 3, 2, "#7ad16b");
  r(6, -20, 3, 5, "#2b6638");
  r(5, -15, 2, 2, "#225434");
  r(-3, -11, 6, 1, "#225434");
  // Moteado de hojas: claros en la zona de luz, oscuros en la sombra.
  const speckles: Array<[number, number, number, string]> = [
    [-8, -19, 2, "#7ad16b"], [-3, -17, 2, "#5bb558"], [1, -22, 2, "#5bb558"],
    [4, -18, 1, "#2b6638"], [-9, -15, 2, "#357a40"], [2, -15, 2, "#2b6638"],
    [-5, -13, 2, "#225434"], [3, -12, 2, "#1e4d2c"], [-2, -20, 1, "#7ad16b"],
    [7, -22, 2, "#357a40"], [-8, -22, 1, "#3d8c46"], [0, -12, 2, "#1e4d2c"],
  ];
  speckles.forEach(([dx, dy, w, col]) => r(dx, dy, w, 1, col));
  // Ramas cortas escalonadas que suben del tronco y entran en la copa.
  r(-8, -12, 3, 2, "#18181b");
  r(-6, -10, 3, 2, "#18181b");
  r(5, -12, 3, 2, "#18181b");
  r(3, -10, 3, 2, "#18181b");
  r(-7, -12, 2, 1, "#7a4a32");
  r(-5, -10, 2, 1, "#7a4a32");
  r(6, -12, 2, 1, "#593322");
  r(4, -10, 2, 1, "#593322");
  // Racimos de hojas colgando a los lados, sobre la punta de las ramas.
  r(-9, -12, 4, 2, "#18181b");
  r(5, -12, 4, 2, "#18181b");
  r(-8, -12, 2, 1, "#2b6638");
  r(6, -12, 2, 1, "#225434");
}

function drawPineTree(c: CanvasRenderingContext2D, cx: number, cy: number) {
  // Mismo tronco con raíces que el árbol de copa, algo más fino; las
  // copas escalonadas lo tapan por arriba y conserva su silueta.
  drawTreeTrunk(c, cx, cy, 1, 3);
  const tiers = [
    { y: -11, w: 18, h: 7, col: "#225434" },
    { y: -17, w: 14, h: 7, col: "#2e6e42" },
    { y: -23, w: 10, h: 7, col: "#3d8c4d" },
    { y: -28, w: 6, h: 6, col: "#54ab5e" },
  ];
  tiers.forEach((t) => {
    fillRect(c, cx - t.w / 2 - 1, cy + t.y, t.w + 2, t.h, "#18181b");
    fillRect(c, cx - t.w / 2, cy + t.y + 1, t.w, t.h - 2, t.col);
    // Fila inferior recogida: la copa escalona en vez de acabar en recto.
    fillRect(c, cx - t.w / 2 + 1, cy + t.y + t.h - 1, t.w - 2, 1, t.col);
    // Sombra a la derecha y un toque de luz a la izquierda, como la copa.
    fillRect(c, cx + t.w / 2 - 3, cy + t.y + 1, 3, t.h - 2, "rgba(20, 46, 28, 0.45)");
    fillRect(c, cx - t.w / 2 + 1, cy + t.y + 2, 2, 1, "#7ad16b");
    fillRect(c, cx - 1, cy + t.y + 3, 2, 1, "rgba(20, 46, 28, 0.45)");
  });
}

function drawBush(c: CanvasRenderingContext2D, cx: number, cy: number, hasFlowers = false) {
  fillRect(c, cx - 8, cy - 5, 16, 7, "#18181b");
  fillRect(c, cx - 7, cy - 4, 14, 5, "#2b6638");
  fillRect(c, cx - 5, cy - 5, 10, 4, "#479c4d");
  if (hasFlowers) {
    fillRect(c, cx - 4, cy - 4, 2, 2, "#ff758f");
    fillRect(c, cx + 2, cy - 3, 2, 2, "#ffd166");
    fillRect(c, cx, cy - 5, 2, 2, "#ff758f");
  }
}

function drawFenceH(c: CanvasRenderingContext2D, x1: number, x2: number, y: number) {
  fillRect(c, x1, y - 4, x2 - x1, 1, "#593322");
  fillRect(c, x1, y - 2, x2 - x1, 1, "#8c563b");
  for (let x = x1; x <= x2; x += 6) {
    fillRect(c, x, y - 6, 2, 7, "#18181b");
    fillRect(c, x, y - 5, 2, 5, "#a36849");
  }
}

function drawBridge(c: CanvasRenderingContext2D, cx: number, cy: number) {
  fillRect(c, cx - 17, cy - 9, 34, 18, "#18181b");
  fillRect(c, cx - 16, cy - 8, 32, 16, "#8c563b");
  for (let px = cx - 14; px <= cx + 13; px += 4) {
    fillRect(c, px, cy - 6, 3, 12, "#b87a56");
    fillRect(c, px + 3, cy - 6, 1, 12, "#5c3624");
  }
  fillRect(c, cx - 16, cy - 9, 32, 2, "#5c3624");
  fillRect(c, cx - 16, cy + 7, 32, 2, "#5c3624");
  [-15, -5, 5, 14].forEach((ox) => {
    fillRect(c, cx + ox, cy - 11, 2, 4, "#d4966a");
    fillRect(c, cx + ox, cy + 6, 2, 4, "#d4966a");
  });
}

function drawTuCasaBuilding(c: CanvasRenderingContext2D, cx: number, cy: number) {
  fillRect(c, cx - 22, cy + 12, 44, 6, "rgba(24, 24, 27, 0.35)");
  fillRect(c, cx - 14, cy - 24, 6, 12, "#18181b");
  fillRect(c, cx - 13, cy - 23, 4, 10, "#8d99ae");
  fillRect(c, cx - 21, cy - 12, 42, 14, "#18181b");
  fillRect(c, cx - 17, cy - 17, 34, 6, "#18181b");
  fillRect(c, cx - 13, cy - 20, 26, 4, "#18181b");
  fillRect(c, cx - 12, cy - 19, 24, 3, "#68b858");
  fillRect(c, cx - 16, cy - 16, 32, 5, "#4c9143");
  fillRect(c, cx - 20, cy - 11, 40, 11, "#367034");
  fillRect(c, cx + 4, cy - 13, 8, 8, "#18181b");
  fillRect(c, cx + 5, cy - 12, 6, 6, "#f5f3eb");
  fillRect(c, cx + 7, cy - 10, 2, 3, "#ffd166");
  fillRect(c, cx - 18, cy, 36, 15, "#18181b");
  fillRect(c, cx - 17, cy, 34, 14, "#f5f3eb");
  fillRect(c, cx - 17, cy, 2, 14, "#6e4230");
  fillRect(c, cx + 15, cy, 2, 14, "#6e4230");
  fillRect(c, cx - 2, cy, 2, 14, "#6e4230");
  fillRect(c, cx - 17, cy + 6, 34, 2, "#6e4230");
  fillRect(c, cx - 11, cy + 4, 6, 10, "#593322");
  fillRect(c, cx - 10, cy + 5, 4, 9, "#8c563b");
  fillRect(c, cx - 7, cy + 9, 1, 1, "#f2c94c");
  fillRect(c, cx + 4, cy + 3, 7, 5, "#18181b");
  fillRect(c, cx + 5, cy + 4, 5, 3, "#ffd166");
}

function drawMercadoBuilding(c: CanvasRenderingContext2D, cx: number, cy: number) {
  fillRect(c, cx - 23, cy + 11, 46, 5, "rgba(24, 24, 27, 0.35)");
  fillRect(c, cx - 20, cy - 12, 40, 24, "#18181b");
  fillRect(c, cx - 19, cy - 11, 38, 22, "#7c4d34");
  fillRect(c, cx - 22, cy - 14, 44, 11, "#18181b");
  for (let i = 0; i < 7; i += 1) {
    fillRect(c, cx - 21 + i * 6, cy - 13, 6, 9, i % 2 === 0 ? "#f77f00" : "#fcf6bd");
  }
  fillRect(c, cx - 18, cy + 1, 36, 10, "#a36849");
  fillRect(c, cx - 16, cy - 1, 10, 5, "#d62828");
  fillRect(c, cx - 15, cy - 2, 3, 2, "#ff595e");
  fillRect(c, cx - 4, cy - 1, 10, 5, "#f77f00");
  fillRect(c, cx - 3, cy - 2, 3, 2, "#fcbf49");
  fillRect(c, cx + 8, cy - 1, 9, 5, "#479c4d");
  fillRect(c, cx + 9, cy - 2, 3, 2, "#9b5de5");
  fillRect(c, cx + 21, cy + 3, 6, 8, "#18181b");
  fillRect(c, cx + 22, cy + 4, 4, 6, "#8c563b");
}

function drawFloresBuilding(c: CanvasRenderingContext2D, cx: number, cy: number) {
  fillRect(c, cx - 22, cy + 13, 46, 5, "rgba(24, 24, 27, 0.35)");
  fillRect(c, cx - 20, cy - 14, 40, 14, "#18181b");
  fillRect(c, cx - 16, cy - 18, 32, 5, "#18181b");
  fillRect(c, cx - 15, cy - 17, 30, 4, "#e05a47");
  fillRect(c, cx - 19, cy - 13, 38, 11, "#bd3e2e");
  fillRect(c, cx - 15, cy - 14, 8, 9, "#479c4d");
  fillRect(c, cx - 13, cy - 12, 2, 2, "#ff758f");
  fillRect(c, cx - 10, cy - 9, 2, 2, "#ffd166");
  fillRect(c, cx - 18, cy - 1, 36, 15, "#18181b");
  fillRect(c, cx - 17, cy - 1, 34, 14, "#faf3dd");
  fillRect(c, cx + 2, cy + 3, 7, 10, "#6e4230");
  fillRect(c, cx - 13, cy + 2, 11, 7, "#18181b");
  fillRect(c, cx - 12, cy + 3, 9, 5, "#ffd166");
  fillRect(c, cx - 15, cy + 10, 14, 4, "#c26d38");
  fillRect(c, cx - 14, cy + 8, 12, 2, "#ff758f");
  fillRect(c, cx + 11, cy + 10, 6, 4, "#c26d38");
  fillRect(c, cx + 12, cy + 8, 4, 2, "#ffd166");
  fillRect(c, cx - 31, cy + 5, 11, 6, "#18181b");
  fillRect(c, cx - 30, cy + 6, 9, 4, "#a36849");
  fillRect(c, cx - 30, cy + 3, 9, 3, "#ff758f");
  fillRect(c, cx - 28, cy + 2, 3, 2, "#ffd166");
  fillRect(c, cx - 29, cy + 11, 3, 3, "#4a2b20");
  fillRect(c, cx - 23, cy + 11, 3, 3, "#4a2b20");
}

function drawPlazaWindmill(c: CanvasRenderingContext2D, cx: number, cy: number) {
  fillRect(c, cx - 18, cy + 14, 38, 6, "rgba(24, 24, 27, 0.35)");
  fillRect(c, cx - 11, cy - 23, 22, 9, "#18181b");
  fillRect(c, cx - 8, cy - 27, 16, 5, "#18181b");
  fillRect(c, cx - 4, cy - 30, 8, 4, "#18181b");
  fillRect(c, cx - 3, cy - 29, 6, 3, "#e05a47");
  fillRect(c, cx - 7, cy - 26, 14, 4, "#cf4836");
  fillRect(c, cx - 10, cy - 22, 20, 7, "#b53828");
  fillRect(c, cx - 12, cy - 14, 24, 29, "#18181b");
  fillRect(c, cx - 11, cy - 14, 22, 28, "#e8e2d5");
  fillRect(c, cx + 4, cy - 14, 7, 28, "#cfc7b6");
  fillRect(c, cx + 10, cy + 1, 12, 14, "#18181b");
  fillRect(c, cx + 11, cy + 2, 10, 12, "#f5f3eb");
  fillRect(c, cx + 10, cy - 3, 13, 5, "#bd3e2e");
  fillRect(c, cx - 4, cy + 5, 8, 10, "#593322");
  fillRect(c, cx - 3, cy + 6, 6, 9, "#8c563b");
  fillRect(c, cx - 2, cy - 6, 4, 5, "#ffd166");
}

/** Farolas del poblado (v8): poste de día, halo cálido de noche. */
const LAMPS: Array<[number, number]> = [
  [150, 108], [262, 96], [338, 140], [196, 196], [322, 196], [92, 158], [428, 128],
];

function drawLamp(c: CanvasRenderingContext2D, cx: number, cy: number) {
  fillRect(c, cx - 4, cy + 3, 8, 2, "rgba(26, 56, 30, 0.35)");
  fillRect(c, cx - 1, cy - 13, 2, 16, "#263238");
  fillRect(c, cx - 3, cy - 18, 6, 6, "#18181b");
  fillRect(c, cx - 2, cy - 17, 4, 4, "#ffd166");
  fillRect(c, cx - 4, cy - 20, 8, 2, "#37474f");
  fillRect(c, cx - 1, cy - 22, 2, 2, "#37474f");
}

/** Casa bonita aún cerrada (v8): tejado de colores, valla, flores y cartel. */
function drawClosedCottage(c: CanvasRenderingContext2D, house: ClosedHouse) {
  const cx = Math.round(house.x * PW);
  const cy = Math.round(house.y * PH);
  fillRect(c, cx - 24, cy + 16, 48, 5, "rgba(24, 24, 27, 0.32)");
  // Chimenea y tejado a dos aguas escalonado, como consola portátil.
  fillRect(c, cx + 11, cy - 25, 6, 11, "#18181b");
  fillRect(c, cx + 12, cy - 24, 4, 9, "#a1887f");
  fillRect(c, cx - 22, cy - 12, 44, 13, "#18181b");
  fillRect(c, cx - 18, cy - 17, 36, 6, "#18181b");
  fillRect(c, cx - 13, cy - 21, 26, 5, "#18181b");
  fillRect(c, cx - 12, cy - 20, 24, 3, house.roofLight);
  fillRect(c, cx - 17, cy - 16, 34, 4, house.roofLight);
  fillRect(c, cx - 21, cy - 11, 42, 10, house.roofMain);
  for (let tx = cx - 19; tx <= cx + 16; tx += 6) {
    fillRect(c, tx, cy - 6, 4, 1, "rgba(24, 24, 27, 0.28)");
  }
  // Paredes, vigas y puerta cerrada con guirnalda.
  fillRect(c, cx - 18, cy, 36, 17, "#18181b");
  fillRect(c, cx - 17, cy, 34, 16, house.wall);
  fillRect(c, cx - 17, cy, 2, 16, "#6e4230");
  fillRect(c, cx + 15, cy, 2, 16, "#6e4230");
  fillRect(c, cx - 4, cy + 3, 8, 13, "#593322");
  fillRect(c, cx - 3, cy + 4, 6, 12, "#8c563b");
  fillRect(c, cx + 1, cy + 9, 1, 1, "#f2c94c");
  fillRect(c, cx - 3, cy + 3, 6, 2, "#3d8c46");
  fillRect(c, cx - 2, cy + 3, 1, 1, "#ff758f");
  fillRect(c, cx + 1, cy + 4, 1, 1, "#ffd166");
  // Ventanas con macetas.
  for (const ox of [-13, 7]) {
    fillRect(c, cx + ox, cy + 3, 7, 6, "#18181b");
    fillRect(c, cx + ox + 1, cy + 4, 5, 4, "#bfe8f5");
    fillRect(c, cx + ox, cy + 9, 7, 2, "#c26d38");
    fillRect(c, cx + ox + 1, cy + 8, 2, 1, "#ff758f");
    fillRect(c, cx + ox + 4, cy + 8, 2, 1, "#ffd166");
  }
  // Valla baja y flores delante; cartelito junto a la puerta.
  drawFenceH(c, cx - 23, cx - 7, cy + 20);
  drawFenceH(c, cx + 7, cx + 23, cy + 20);
  for (let fx = cx - 20; fx <= cx + 19; fx += 5) {
    if (Math.abs(fx - cx) < 6) continue;
    fillRect(c, fx, cy + 17, 2, 2, fx % 10 === 0 ? "#ffd166" : "#ff8fab");
  }
  fillRect(c, cx + 8, cy + 12, 2, 7, "#4a2b20");
  fillRect(c, cx + 5, cy + 8, 9, 5, "#18181b");
  fillRect(c, cx + 6, cy + 9, 7, 3, "#e6cba1");
  fillRect(c, cx + 8, cy + 10, 3, 1, "#593322");
}

/** Fuente de la plaza: pila de piedra; los chorros se animan por frame. */
function drawFountainBasin(c: CanvasRenderingContext2D, cx: number, cy: number) {
  fillRect(c, cx - 16, cy + 8, 32, 4, "rgba(24, 24, 27, 0.3)");
  fillRect(c, cx - 15, cy - 2, 30, 11, "#18181b");
  fillRect(c, cx - 14, cy - 1, 28, 9, "#8d99ae");
  fillRect(c, cx - 12, cy, 24, 6, "#58b4e3");
  fillRect(c, cx - 10, cy + 1, 8, 2, "#8ad8f8");
  fillRect(c, cx + 3, cy + 3, 7, 2, "#8ad8f8");
  fillRect(c, cx - 2, cy - 10, 4, 10, "#6b7a8d");
  fillRect(c, cx - 5, cy - 12, 10, 3, "#8d99ae");
  fillRect(c, cx - 1, cy - 15, 2, 3, "#ffd166");
}

function buildStaticWorld(c: CanvasRenderingContext2D) {
  // Suelo por tiles de hierba 15×15 (32×18) en damero suave, estilo
  // pueblo de consola portátil: dos verdes y detalle determinista por
  // tile (matitas y florecillas), sin assets ni marcas.
  const TILE = 15;
  for (let ty = 0; ty < PH / TILE; ty += 1) {
    for (let tx = 0; tx < PW / TILE; tx += 1) {
      const hash = (tx * 73856093) ^ (ty * 19349663);
      const base = (tx + ty) % 2 === 0 ? "#5cab52" : "#55a34c";
      fillRect(c, tx * TILE, ty * TILE, TILE, TILE, hash % 11 === 0 ? "#4c9143" : base);
      if (hash % 3 === 0) {
        const gx = tx * TILE + 3 + (Math.abs(hash) % 8);
        const gy = ty * TILE + 4 + (Math.abs(hash >> 3) % 7);
        fillRect(c, gx, gy, 2, 1, "#44853c");
        fillRect(c, gx + 1, gy - 1, 1, 1, "#79cc66");
      }
      if (hash % 13 === 0) {
        const fx = tx * TILE + 4 + (Math.abs(hash >> 5) % 7);
        const fy = ty * TILE + 4 + (Math.abs(hash >> 7) % 7);
        fillRect(c, fx, fy, 2, 2, hash % 26 === 0 ? "#ff8fab" : "#ffe066");
        fillRect(c, fx, fy + 2, 1, 2, "#3d8c46");
      }
    }
  }

  const pathSegments: Array<Array<[number, number]>> = [
    [[0, 105], [65, 118], [118, 122], [175, 130], [235, 112], [295, 96], [335, 62], [355, 0]],
    [[118, 122], [118, 105]],
    [[235, 112], [235, 96]],
    [[65, 118], [85, 165], [140, 200], [220, 215], [305, 205], [345, 162], [395, 152]],
    [[235, 112], [285, 130], [345, 162]],
    [[295, 96], [335, 76]],
  ];

  const strokePath = (width: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    pathSegments.forEach((pts) => {
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) c.lineTo(pts[i][0], pts[i][1]);
      c.stroke();
    });
  };

  strokePath(22, "#7c5d41");
  strokePath(19, "#d9b98b");
  strokePath(11, "#e6cba1");
  // Losas y guijarros sobre la tierra del camino, en píxeles enteros.
  pathSegments.forEach((pts, seg) => {
    for (let i = 0; i < pts.length - 1; i += 1) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const steps = Math.max(2, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 13));
      for (let k = 0; k <= steps; k += 1) {
        const pxX = Math.round(x1 + ((x2 - x1) * k) / steps) + ((k + seg) % 3) - 1;
        const pxY = Math.round(y1 + ((y2 - y1) * k) / steps) + ((k * 2 + seg) % 3) - 1;
        fillRect(c, pxX, pxY, 4, 2, (k + seg) % 2 === 0 ? "#c9a876" : "#efdcba");
      }
    }
  });

  const riverPts: Array<[number, number]> = [
    [435, 0], [410, 45], [360, 75], [315, 112], [275, 145], [225, 168], [160, 195], [115, 240], [95, 270],
  ];
  const strokeRiver = (width: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(riverPts[0][0], riverPts[0][1]);
    for (let i = 1; i < riverPts.length; i += 1) c.lineTo(riverPts[i][0], riverPts[i][1]);
    c.stroke();
  };
  strokeRiver(26, "#2b5e42");
  strokeRiver(22, "#3a86b8");
  strokeRiver(15, "#58b4e3");
  strokeRiver(7, "#8ad8f8");

  drawBridge(c, 378, 63);
  drawBridge(c, 296, 128);
  drawBridge(c, 155, 197);

  // Glorieta central de flores
  fillRect(c, 178, 122, 36, 20, "#18181b");
  fillRect(c, 179, 123, 34, 18, "#9c6244");
  fillRect(c, 181, 125, 30, 14, "#3d8c46");
  const flowerCols = ["#ff758f", "#ffd166", "#ffffff", "#ff9f1c", "#a187db"];
  for (let fx = 183; fx <= 208; fx += 4) {
    for (let fy = 127; fy <= 136; fy += 3) {
      fillRect(c, fx, fy, 2, 2, flowerCols[(fx + fy) % flowerCols.length]);
    }
  }
  fillRect(c, 186, 116, 20, 4, "#8c563b");
  fillRect(c, 186, 144, 20, 4, "#8c563b");

  // Plaza empedrada junto al molino
  c.fillStyle = "#8d99ae";
  c.beginPath();
  c.ellipse(382, 158, 28, 16, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#4a5568";
  c.lineWidth = 1.5;
  c.stroke();
  for (let sx = 362; sx <= 400; sx += 7) {
    for (let sy = 148; sy <= 166; sy += 5) {
      fillRect(c, sx, sy, 5, 3, "#b8c0cc");
    }
  }
  fillRect(c, 326, 156, 16, 8, "#8c563b");
  fillRect(c, 328, 157, 12, 5, "#d4966a");
  fillRect(c, 405, 174, 18, 9, "#8c563b");
  fillRect(c, 407, 175, 14, 6, "#e63946");

  // Huerto vallado junto a Tu Casa
  fillRect(c, 68, 96, 36, 22, "#69432d");
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      fillRect(c, 72 + col * 6, 99 + row * 6, 4, 3, "#479c4d");
      fillRect(c, 73 + col * 6, 98 + row * 6, 2, 2, row === 1 ? "#ff9f1c" : "#7ad16b");
    }
  }
  drawFenceH(c, 67, 105, 96);
  drawFenceH(c, 67, 105, 118);

  // Carteles de parcelas de amigos
  FRIEND_PLOTS.forEach((p) => {
    const pxX = Math.round(p.x * PW);
    const pxY = Math.round(p.y * PH);
    c.fillStyle = "rgba(230, 203, 161, 0.35)";
    c.beginPath();
    c.ellipse(pxX, pxY + 2, 22, 11, 0, 0, Math.PI * 2);
    c.fill();
    fillRect(c, pxX - 1, pxY - 6, 2, 9, "#4a2b20");
    fillRect(c, pxX - 6, pxY - 9, 12, 6, "#18181b");
    fillRect(c, pxX - 5, pxY - 8, 10, 4, "#c2855e");
    fillRect(c, pxX - 3, pxY - 7, 6, 1, "#5c3624");
  });

  drawTuCasaBuilding(c, Math.round(0.235 * PW), Math.round(0.34 * PH));
  drawMercadoBuilding(c, Math.round(0.49 * PW), Math.round(0.29 * PH));
  drawFloresBuilding(c, Math.round(0.47 * PW), Math.round(0.71 * PH));
  drawPlazaWindmill(c, Math.round(0.835 * PW), Math.round(0.51 * PH));

  // Casa del árbol y bosque perimetral
  drawPixelTree(c, 174, 72, 1.35);
  fillRect(c, 168, 52, 13, 11, "#18181b");
  fillRect(c, 169, 53, 11, 9, "#a36849");
  fillRect(c, 167, 50, 15, 3, "#6e4230");
  fillRect(c, 173, 55, 3, 4, "#2b1812");

  const forestTrees: Array<[number, number, number]> = [
    [24, 34, 1.1], [62, 28, 1.15], [105, 25, 1.1], [142, 30, 1.05],
    [215, 24, 1.1], [262, 26, 1.15], [305, 28, 1.05], [395, 26, 1.1], [448, 34, 1.15],
    [18, 82, 1.1], [20, 145, 1.15], [26, 215, 1.2], [58, 248, 1.15],
    [458, 95, 1.15], [462, 165, 1.15], [452, 232, 1.2], [295, 162, 0.95],
  ];
  forestTrees.forEach(([tx, ty, sc]) => drawPixelTree(c, tx, ty, sc));

  const pines: Array<[number, number]> = [
    [42, 62], [80, 44], [375, 34], [426, 66], [435, 118], [304, 232], [44, 175], [425, 212],
  ];
  pines.forEach(([pxX, pxY]) => drawPineTree(c, pxX, pxY));

  drawBush(c, 154, 155, true);
  drawBush(c, 224, 148, true);
  drawBush(c, 365, 198, true);
  drawBush(c, 326, 106, false);

  // Vallas de los jardines y arriates de flores (v8).
  drawFenceH(c, 352, 404, 216);
  drawFenceH(c, 36, 92, 138);
  for (let fx = 232; fx <= 268; fx += 6) {
    fillRect(c, fx, 222, 3, 3, fx % 12 === 0 ? "#ff758f" : "#ffd166");
    fillRect(c, fx + 1, 225, 1, 3, "#3d8c46");
  }
  fillRect(c, 228, 228, 46, 3, "#69432d");

  // Casas nuevas aún cerradas, farolas y fuente de la plaza (v8). Van
  // después del bosque para que ningún árbol las tape.
  CLOSED_HOUSES.forEach((house) => drawClosedCottage(c, house));
  LAMPS.forEach(([lx, ly]) => drawLamp(c, lx, ly));
  drawFountainBasin(c, 341, 184);

  fillRect(c, 64, 226, 24, 9, "#18181b");
  fillRect(c, 65, 227, 22, 7, "#7c4d34");
  fillRect(c, 65, 228, 5, 5, "#2b1812");
  fillRect(c, 72, 226, 8, 2, "#479c4d");
}

function drawFriendCottage(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  friend: VillageFriendPlot,
  t: number,
) {
  fillRect(c, cx - 18, cy + 10, 36, 5, "rgba(24, 24, 27, 0.35)");
  fillRect(c, cx - 17, cy - 10, 34, 11, "#18181b");
  fillRect(c, cx - 13, cy - 14, 26, 5, "#18181b");
  fillRect(c, cx - 12, cy - 13, 24, 4, friend.roofLight);
  fillRect(c, cx - 16, cy - 9, 32, 9, friend.roofMain);
  fillRect(c, cx - 15, cy, 30, 12, "#18181b");
  fillRect(c, cx - 14, cy, 28, 11, "#f5f3eb");
  fillRect(c, cx - 3, cy + 3, 6, 8, "#7c4d34");
  fillRect(c, cx - 11, cy + 3, 5, 4, "#ffd166");
  fillRect(c, cx + 6, cy + 3, 5, 4, "#ffd166");

  const pxX = cx + 18;
  const bounce = Math.abs(Math.sin(t * 4 + cx)) * 2;
  const pxY = Math.round(cy + 7 - bounce);
  fillRect(c, pxX - 3, pxY - 2, 6, 5, "#18181b");
  fillRect(c, pxX - 2, pxY - 1, 4, 3, friend.petColor);
  fillRect(c, pxX - 2, pxY - 4, 1, 2, friend.petColor);
  fillRect(c, pxX + 1, pxY - 4, 1, 2, friend.petColor);
}

function drawTinyPet(
  c: CanvasRenderingContext2D,
  bx: number,
  by: number,
  groundY: number,
  species: EggId,
) {
  c.fillStyle = "rgba(24, 24, 27, 0.42)";
  c.beginPath();
  c.ellipse(bx, groundY + 5, 6, 2.5, 0, 0, Math.PI * 2);
  c.fill();

  // Colores de las nuevas apariencias: escarabajo verde, conejo-flor rojo, medusa violeta.
  const mainCol =
    species === "huevo2" ? "#e2483d" : species === "huevo3" ? "#6d5bd0" : "#2e9e5b";
  const hiCol =
    species === "huevo2" ? "#f59e42" : species === "huevo3" ? "#a99bf0" : "#57c785";

  fillRect(c, bx - 4, by - 3, 8, 7, "#101d21");
  fillRect(c, bx - 3, by - 2, 6, 5, mainCol);
  fillRect(c, bx - 2, by - 2, 4, 2, hiCol);

  if (species === "huevo1") {
    // Cuernos de escarabajo con puntas doradas.
    fillRect(c, bx - 3, by - 6, 2, 3, "#1c6b3c");
    fillRect(c, bx + 1, by - 6, 2, 3, "#1c6b3c");
    fillRect(c, bx - 3, by - 7, 2, 1, "#f0a832");
    fillRect(c, bx + 1, by - 7, 2, 1, "#f0a832");
  } else if (species === "huevo2") {
    // Orejas crema entre pétalos rojos.
    fillRect(c, bx - 3, by - 7, 2, 4, "#f7e3c3");
    fillRect(c, bx + 1, by - 7, 2, 4, "#f7e3c3");
    fillRect(c, bx - 4, by - 4, 1, 3, "#e2483d");
    fillRect(c, bx + 3, by - 4, 1, 3, "#e2483d");
  } else {
    // Campana de medusa violeta con tentáculos celestes.
    fillRect(c, bx - 3, by - 6, 6, 3, "#8b7ae0");
    fillRect(c, bx - 3, by + 3, 1, 3, "#7fd4f2");
    fillRect(c, bx, by + 3, 1, 3, "#7fd4f2");
    fillRect(c, bx + 2, by + 3, 1, 3, "#7fd4f2");
  }

  fillRect(c, bx - 2, by, 1, 1, "#101d21");
  fillRect(c, bx + 2, by, 1, 1, "#101d21");
  fillRect(c, bx - 3, by + 1, 1, 1, "#ff758f");
  fillRect(c, bx + 3, by + 1, 1, 1, "#ff758f");
}

const villageSheetCache = new Map<string, HTMLImageElement>();

function getVillageSheet(eggId: EggId): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  const src = getPetSpriteSheetSrc(eggId, 1);
  let img = villageSheetCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    villageSheetCache.set(src, img);
  }
  return img;
}

/**
 * Mascota del poblado con su hoja pixel art de 4 fotogramas: camina con
 * pasos escalonados y se gira según la dirección; en reposo respira con
 * el idle. Si la hoja aún no cargó, cae al mini sprite dibujado.
 */
function drawVillagePet(
  c: CanvasRenderingContext2D,
  bx: number,
  groundY: number,
  species: EggId,
  frame: number,
  facing: 1 | -1,
  heightPx: number,
) {
  const img = getVillageSheet(species);
  const ready =
    img && img.complete && img.naturalWidth > 0 &&
    img.naturalWidth % PET_SPRITE_FRAME_COUNT === 0;
  if (!ready) {
    drawTinyPet(c, bx, groundY, groundY, species);
    return;
  }
  const frameW = img.naturalWidth / PET_SPRITE_FRAME_COUNT;
  const w = Math.round(heightPx * (frameW / img.naturalHeight));
  c.fillStyle = "rgba(24, 24, 27, 0.35)";
  c.beginPath();
  c.ellipse(bx, groundY + 3, Math.max(6, w * 0.36), 2.5, 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(bx, groundY + 2);
  c.scale(facing, 1);
  c.imageSmoothingEnabled = false;
  c.drawImage(
    img,
    (frame % PET_SPRITE_FRAME_COUNT) * frameW,
    0,
    frameW,
    img.naturalHeight,
    -Math.round(w / 2),
    -heightPx,
    w,
    heightPx,
  );
  c.restore();
}

export function VillageCanvas({
  eggId,
  nightMode,
  soundEnabled,
  friends,
  remoteWalkers,
  hoveredId,
  runtimeRef,
  onHoverChange,
  onReachTarget,
  onClosedHouse,
  onBroadcastMove,
}: VillageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const propsRef = useRef({
    eggId,
    nightMode,
    soundEnabled,
    friends,
    remoteWalkers,
    hoveredId,
    onReachTarget,
    onClosedHouse,
    onBroadcastMove,
  });

  useEffect(() => {
    propsRef.current = {
      eggId,
      nightMode,
      soundEnabled,
      friends,
      remoteWalkers,
      hoveredId,
      onReachTarget,
      onClosedHouse,
      onBroadcastMove,
    };
  }, [eggId, friends, hoveredId, nightMode, onBroadcastMove, onClosedHouse, onReachTarget, remoteWalkers, soundEnabled]);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    const parentEl = canvasEl?.parentElement;
    if (!canvasEl || !parentEl) return;

    const ctx = canvasEl.getContext("2d");
    const staticCanvas = document.createElement("canvas");
    staticCanvas.width = PW;
    staticCanvas.height = PH;
    const sctx = staticCanvas.getContext("2d");

    const frameCanvas = document.createElement("canvas");
    frameCanvas.width = PW;
    frameCanvas.height = PH;
    const fctx = frameCanvas.getContext("2d");
    if (!ctx || !sctx || !fctx) return;

    sctx.imageSmoothingEnabled = false;
    fctx.imageSmoothingEnabled = false;
    buildStaticWorld(sctx);

    const resize = () => {
      const rect = parentEl.getBoundingClientRect();
      // Sin mínimos que deformen: el contenedor ya trae el aspecto 16:9
      // del mundo (letterbox) y el canvas debe coincidir con él.
      canvasEl.width = Math.max(1, Math.round(rect.width));
      canvasEl.height = Math.max(1, Math.round(rect.height));
      ctx.imageSmoothingEnabled = false;
    };
    resize();
    window.addEventListener("resize", resize);

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
        runtimeRef.current.waypoints = [];
        runtimeRef.current.pendingAction = null;
        runtimeRef.current.pendingClosedHouseId = null;
      } else if (k === "enter" || e.code === "Space") {
        // Si está junto a la puerta de un edificio o casa de amigo, entra.
        const rt = runtimeRef.current;
        const closed = closedHouseAtDoor(rt.x, rt.y);
        if (closed && propsRef.current.onClosedHouse) {
          e.preventDefault();
          propsRef.current.onClosedHouse(closed);
          return;
        }
        for (const b of CORE_BUILDINGS) {
          if (Math.hypot(rt.x - b.doorX, rt.y - b.doorY) < 0.085) {
            e.preventDefault();
            propsRef.current.onReachTarget(b.id);
            return;
          }
        }
        propsRef.current.friends.forEach((_, idx) => {
          const p = FRIEND_PLOTS[idx];
          if (p && Math.hypot(rt.x - p.doorX, rt.y - p.doorY) < 0.085) {
            e.preventDefault();
            propsRef.current.onReachTarget(`friend_${idx}` as VillageTargetId);
          }
        });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const smokePuffs: Array<{ x: number; y: number; life: number; max: number }> = [];
    const butterflies = Array.from({ length: 6 }, (_, i) => ({
      x: 0.2 + ((i * 17) % 60) / 100,
      y: 0.24 + ((i * 23) % 50) / 100,
      color: i % 2 === 0 ? "#ffd166" : "#ff8fab",
    }));
    const fireflies = Array.from({ length: 32 }, (_, i) => ({
      x: 0.06 + ((i * 29) % 88) / 100,
      y: 0.14 + ((i * 19) % 74) / 100,
      phase: i * 0.6,
      vx: (i % 2 === 0 ? 1 : -1) * 0.008,
      vy: (i % 3 === 0 ? 1 : -1) * 0.007,
    }));

    let stepTimer = 0;
    let broadcastTimer = 0;
    let facing: 1 | -1 = 1;
    let walkPhase = 0;
    let stuckTimer = 0;
    // Posiciones suavizadas de otros jugadores: el socket avisa cada
    // ~0,18 s y sin interpolar se teletransportaban a saltos.
    const remoteSmooth = new Map<
      string,
      { x: number; y: number; phase: number; facing: 1 | -1; moving: boolean }
    >();
    const reducedMotionQuery =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    let rafId = 0;
    let lastTs = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = now / 1000;
      const p = propsRef.current;
      const rt = runtimeRef.current;

      fctx.clearRect(0, 0, PW, PH);
      fctx.drawImage(staticCanvas, 0, 0);

      // Aspas giratorias del molino en Plaza Salones
      const wx = Math.round(0.835 * PW);
      const wy = Math.round(0.51 * PH) - 14;
      const reducedMotion = Boolean(reducedMotionQuery?.matches);
      fctx.save();
      fctx.translate(wx, wy);
      fctx.rotate(reducedMotion ? 0.4 : t * 0.65);
      for (let a = 0; a < 4; a += 1) {
        fctx.rotate(Math.PI / 2);
        fillRect(fctx, -1, -22, 2, 22, "#4a2b20");
        fillRect(fctx, 1, -20, 5, 14, "#f5f3eb");
        fillRect(fctx, 1, -20, 5, 1, "#18181b");
        fillRect(fctx, 5, -20, 1, 14, "#18181b");
      }
      fctx.restore();
      fillRect(fctx, wx - 2, wy - 2, 4, 4, "#18181b");
      fillRect(fctx, wx - 1, wy - 1, 2, 2, "#f2c94c");

      // Humo de la chimenea de Tu Casa
      if (!reducedMotion && Math.random() < dt * 2.4) {
        smokePuffs.push({
          x: Math.round(0.235 * PW) - 11,
          y: Math.round(0.34 * PH) - 25,
          life: 2.2,
          max: 2.2,
        });
      }
      for (let i = smokePuffs.length - 1; i >= 0; i -= 1) {
        const s = smokePuffs[i];
        s.life -= dt;
        s.y -= dt * 9;
        s.x += Math.sin(t * 3 + i) * dt * 4;
        if (s.life <= 0) {
          smokePuffs.splice(i, 1);
          continue;
        }
        const alpha = (s.life / s.max) * 0.7;
        fctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        fctx.fillRect(Math.round(s.x), Math.round(s.y), s.life < 1 ? 3 : 2, s.life < 1 ? 3 : 2);
      }

      // Destellos del río
      const riverGlints: Array<[number, number]> = [
        [402, 48], [352, 82], [312, 114], [268, 150], [210, 174], [135, 218],
      ];
      riverGlints.forEach(([gx, gy], idx) => {
        if (Math.sin(t * 4.5 + idx * 1.3) > 0.1) {
          fillRect(fctx, gx + Math.sin(t * 2 + idx) * 2, gy, 4, 1, "#ffffff");
        }
      });

      // Chorros de la fuente de la plaza (quietos con reduced-motion).
      for (let j = -1; j <= 1; j += 1) {
        const arc = reducedMotion ? 6 : 6 + Math.round(Math.sin(t * 6 + j * 2) * 2);
        fillRect(fctx, 341 + j * 5 - 1, 184 - 14 - arc, 2, arc, "#8ad8f8");
        fillRect(fctx, 341 + j * 7 - 1, 184 - 8, 2, 2, "#ffffff");
      }

      // Casas de amigos reales de tu salón
      FRIEND_PLOTS.forEach((plot, idx) => {
        const friend = p.friends[idx];
        if (friend) {
          drawFriendCottage(fctx, Math.round(plot.x * PW), Math.round(plot.y * PH), friend, t);
        }
      });

      // Anillo resaltado al pasar el ratón
      if (p.hoveredId) {
        const closed = CLOSED_HOUSES.find((h) => h.id === p.hoveredId);
        if (closed) {
          fctx.strokeStyle = "#ffd166";
          fctx.lineWidth = 2;
          fctx.beginPath();
          fctx.ellipse(closed.x * PW, (closed.y + 0.05) * PH, 26, 12, 0, 0, Math.PI * 2);
          fctx.stroke();
        }
        const b = CORE_BUILDINGS.find((item) => item.id === p.hoveredId);
        if (b) {
          fctx.strokeStyle = "#ffd166";
          fctx.lineWidth = 2;
          fctx.beginPath();
          fctx.ellipse(b.x * PW, (b.y + 0.04) * PH, 25, 12, 0, 0, Math.PI * 2);
          fctx.stroke();
        }
      }

      // Movimiento por teclado WASD / Flechas o por clic con waypoints
      let kdx = 0;
      let kdy = 0;
      if (keysRef.current.has("a") || keysRef.current.has("arrowleft")) kdx -= 1;
      if (keysRef.current.has("d") || keysRef.current.has("arrowright")) kdx += 1;
      if (keysRef.current.has("w") || keysRef.current.has("arrowup")) kdy -= 1;
      if (keysRef.current.has("s") || keysRef.current.has("arrowdown")) kdy += 1;

      const colliders = [...STATIC_COLLIDERS, ...friendColliders(p.friends.length)];
      let moving = false;
      if (kdx !== 0 || kdy !== 0) {
        const len = Math.hypot(kdx, kdy);
        const step = moveWithCollisions(
          rt,
          (kdx / len) * 0.24 * dt,
          (kdy / len) * 0.24 * dt,
          colliders,
        );
        if (kdx !== 0) facing = kdx > 0 ? 1 : -1;
        rt.x = step.x;
        rt.y = step.y;
        rt.targetX = rt.x;
        rt.targetY = rt.y;
        moving = step.moved;
      } else {
        const dx = rt.targetX - rt.x;
        const dy = rt.targetY - rt.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.005) {
          const advance = Math.min(dist, 0.25 * dt);
          const step = moveWithCollisions(
            rt,
            (dx / dist) * advance,
            (dy / dist) * advance,
            colliders,
          );
          if (Math.abs(dx) > 0.002) facing = dx > 0 ? 1 : -1;
          rt.x = step.x;
          rt.y = step.y;
          moving = step.moved;
          // Destino tras una pared: si no avanza, se da por llegado al
          // borde y se sigue con la acción en vez de quedarse clavada.
          stuckTimer = step.moved ? 0 : stuckTimer + dt;
          if (stuckTimer > 0.5) {
            stuckTimer = 0;
            rt.targetX = rt.x;
            rt.targetY = rt.y;
          }
        } else if (rt.waypoints.length > 0) {
          const next = rt.waypoints.shift()!;
          rt.targetX = next.x;
          rt.targetY = next.y;
        } else if (rt.pendingClosedHouseId) {
          const house = CLOSED_HOUSES.find((h) => h.id === rt.pendingClosedHouseId);
          rt.pendingClosedHouseId = null;
          if (house && p.onClosedHouse) p.onClosedHouse(house);
        } else if (rt.pendingAction) {
          const act = rt.pendingAction;
          rt.pendingAction = null;
          p.onReachTarget(act);
        }
      }
      if (moving) walkPhase += dt * 9;

      if (moving) {
        stepTimer += dt;
        if (stepTimer > 0.24) {
          stepTimer = 0;
          ForestSoundFX.blip(p.soundEnabled);
        }
        broadcastTimer += dt;
        if (broadcastTimer > 0.18 && p.onBroadcastMove) {
          broadcastTimer = 0;
          p.onBroadcastMove(rt.x, rt.y);
        }
      }

      // Otros jugadores en tiempo real: interpolados entre avisos del
      // socket, con su animación de caminar y cartel con su nombre.
      const seenRemote = new Set<string>();
      for (const rw of p.remoteWalkers) {
        seenRemote.add(rw.userId);
        let sm = remoteSmooth.get(rw.userId);
        if (!sm) {
          sm = { x: rw.x, y: rw.y, phase: 0, facing: 1, moving: false };
          remoteSmooth.set(rw.userId, sm);
        }
        const blend = reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
        const prevX = sm.x;
        sm.x += (rw.x - sm.x) * blend;
        sm.y += (rw.y - sm.y) * blend;
        sm.moving = Math.hypot(rw.x - sm.x, rw.y - sm.y) > 0.004;
        if (Math.abs(sm.x - prevX) > 0.0004) sm.facing = sm.x > prevX ? 1 : -1;
        if (sm.moving && !reducedMotion) sm.phase += dt * 9;
        const rwx = Math.round(sm.x * PW);
        const rwy = Math.round(sm.y * PH);
        drawVillagePet(
          fctx,
          rwx,
          rwy,
          rw.eggId,
          reducedMotion ? 0 : sm.moving ? Math.floor(sm.phase) : Math.floor(t * 2),
          sm.facing,
          23,
        );
        const tag = (rw.username || rw.petName || "").slice(0, 14);
        if (tag) {
          fctx.font = "bold 6px monospace";
          const tagW = Math.ceil(fctx.measureText(tag).width) + 6;
          fillRect(fctx, rwx - tagW / 2, rwy - 34, tagW, 9, "rgba(24, 24, 27, 0.72)");
          fctx.fillStyle = "#fff8e6";
          fctx.textAlign = "center";
          fctx.fillText(tag, rwx, rwy - 27);
        }
      }
      for (const id of remoteSmooth.keys()) {
        if (!seenRemote.has(id)) remoteSmooth.delete(id);
      }

      // Tu mascota: hoja pixel art caminando o en idle, girada al andar.
      const bx = Math.round(rt.x * PW);
      const hop = reducedMotion ? 0 : moving ? Math.abs(Math.sin(walkPhase * 2)) * 2 : 0;
      drawVillagePet(
        fctx,
        bx,
        Math.round(rt.y * PH - hop),
        p.eggId,
        reducedMotion ? 0 : moving ? Math.floor(walkPhase) : Math.floor(t * 2.2),
        facing,
        24,
      );

      // Atmósfera Día vs Noche
      if (p.nightMode) {
        fillRect(fctx, 0, 0, PW, PH, "rgba(13, 22, 42, 0.44)");
        const lights: Array<[number, number, number]> = [
          [0.235 * PW, 0.34 * PH + 5, 16],
          [0.47 * PW, 0.71 * PH + 5, 16],
          [0.835 * PW, 0.51 * PH + 5, 18],
        ];
        LAMPS.forEach(([lx, ly]) => lights.push([lx, ly - 15, 15]));
        lights.forEach(([lx, ly, rad]) => {
          const g = fctx.createRadialGradient(lx, ly, 1, lx, ly, rad);
          g.addColorStop(0, "rgba(255, 214, 102, 0.48)");
          g.addColorStop(1, "rgba(255, 214, 102, 0)");
          fctx.fillStyle = g;
          fctx.beginPath();
          fctx.arc(lx, ly, rad, 0, Math.PI * 2);
          fctx.fill();
        });

        fireflies.forEach((f) => {
          if (reducedMotion) {
            fctx.fillStyle = "rgba(217, 255, 112, 0.8)";
            fctx.fillRect(Math.round(f.x * PW), Math.round(f.y * PH), 2, 2);
            return;
          }
          f.phase += dt * 3;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.x < 0.04) f.x = 0.96;
          if (f.x > 0.96) f.x = 0.04;
          if (f.y < 0.12) f.y = 0.88;
          if (f.y > 0.88) f.y = 0.12;
          const a = (Math.sin(f.phase) + 1) * 0.5;
          fctx.fillStyle = `rgba(217, 255, 112, ${0.35 + a * 0.65})`;
          fctx.fillRect(Math.round(f.x * PW), Math.round(f.y * PH), 2, 2);
        });
      } else {
        butterflies.forEach((bf, i) => {
          if (!reducedMotion) bf.x += Math.sin(t * 0.8 + i) * dt * 0.025;
          if (!reducedMotion) bf.y += Math.cos(t * 1.2 + i) * dt * 0.02;
          const bfx = Math.round(bf.x * PW);
          const bfy = Math.round(bf.y * PH);
          const w = reducedMotion || Math.sin(t * 16 + i) > 0 ? 2 : 1;
          fillRect(fctx, bfx - w, bfy, w, 2, bf.color);
          fillRect(fctx, bfx + 1, bfy, w, 2, bf.color);
        });
      }

      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
      ctx.drawImage(frameCanvas, 0, 0, canvasEl.width, canvasEl.height);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [runtimeRef]);

  const hitTest = (nx: number, ny: number): VillageTargetId | ClosedHouse["id"] | null => {
    const closed = closedHouseAtPoint(nx, ny);
    if (closed) return closed.id;
    for (const b of CORE_BUILDINGS) {
      if (Math.abs(nx - b.x) < 0.065 && Math.abs(ny - b.y) < 0.075) return b.id;
    }
    for (let i = 0; i < friends.length; i += 1) {
      const p = FRIEND_PLOTS[i];
      if (p && Math.abs(nx - p.x) < 0.055 && Math.abs(ny - p.y) < 0.065) {
        return `friend_${i}` as VillageTargetId;
      }
    }
    return null;
  };

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full block cursor-pointer"
      style={{ imageRendering: "pixelated" }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
        const hit = hitTest(nx, ny);
        if (hit !== hoveredId) onHoverChange(hit);
      }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
        const hit = hitTest(nx, ny);
        const rt = runtimeRef.current;
        ForestSoundFX.blip(soundEnabled);

        const closedHit = CLOSED_HOUSES.find((h) => h.id === hit);
        if (closedHit) {
          // Camina hasta la puerta y toca: la página muestra el aviso.
          const route = routeToDoor(rt, { x: closedHit.doorX, y: closedHit.doorY });
          rt.waypoints = route.slice(1);
          rt.targetX = route[0]?.x ?? closedHit.doorX;
          rt.targetY = route[0]?.y ?? closedHit.doorY;
          rt.pendingAction = null;
          rt.pendingClosedHouseId = closedHit.id;
        } else if (hit) {
          const hub = { x: 0.41, y: 0.55 };
          const core = CORE_BUILDINGS.find((b) => b.id === hit);
          const door = core
            ? { x: core.doorX, y: core.doorY }
            : FRIEND_PLOTS[Number(hit.split("_")[1])] ?? hub;
          const route = routeToDoor(rt, door);
          rt.waypoints = route.slice(1);
          rt.targetX = route[0]?.x ?? hub.x;
          rt.targetY = route[0]?.y ?? hub.y;
          rt.pendingAction = hit as VillageTargetId;
          rt.pendingClosedHouseId = null;
        } else {
          rt.waypoints = [];
          rt.targetX = Math.max(0.08, Math.min(0.92, nx));
          rt.targetY = Math.max(0.18, Math.min(0.9, ny));
          rt.pendingAction = null;
          rt.pendingClosedHouseId = null;
        }
      }}
    />
  );
}
