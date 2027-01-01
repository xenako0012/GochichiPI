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
  BRIDGES,
  CLOSED_HOUSES,
  RIVER_POINTS,
  STATIC_COLLIDERS,
  closedHouseAtDoor,
  closedHouseAtPoint,
  friendColliders,
  moveWithCollisions,
  routeToDoor,
  routeToPoint,
  type Bridge,
  type ClosedHouse,
} from "../utils/villageWorld";
import { getPetSpriteSheetSrc, PET_SPRITE_FRAME_COUNT } from "../utils/petSprites";
import { petHitboxContains, villagePetHitbox } from "../utils/petHitbox";
import { KENNEY_TILES_SRC } from "../assets/kenneyTilesData";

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
  /** Tocar a tu mascota en el poblado (8.1): caricias, sin caminar. */
  onPetTap?: () => void;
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
 * Tronco vertical y estrecho bajo la copa, dibujado por código:
 * casi recto, con una ligera abertura en la base, corteza con luz a
 * la izquierda y sombra a la derecha, vetas, un nudo y dos raíces
 * cortas y discretas sobre la hierba (nada de falda ancha). `half`
 * es el semiancho en la base (4 en todos los árboles del poblado).
 * La copa se dibuja después y tapa la parte alta, así el tronco
 * parece entrar en ella.
 */
function drawTreeTrunk(c: CanvasRenderingContext2D, cx: number, cy: number, s: number, half: number) {
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    pxRect(c, cx, cy, s, dx, dy, w, h, col);
  const OUT = "#18181b";
  const BARK = "#7a4a32";
  // Sombra suave y pequeña sobre la hierba; las raíces van encima.
  c.fillStyle = "rgba(26, 56, 30, 0.32)";
  c.beginPath();
  c.ellipse(cx, cy + 4 * s, (half + 5) * s, 2.5 * s, 0, 0, Math.PI * 2);
  c.fill();
  // Silueta casi recta: un píxel más ancha en la base que arriba,
  // con dos raíces cortas a los lados y una puntita central.
  r(-half + 1, -16, (half - 1) * 2, 13, OUT);
  r(-half, -4, half * 2, 7, OUT);
  r(-half - 2, 1, 4, 2, OUT);
  r(half - 2, 1, 4, 2, OUT);
  r(-1, 2, 2, 1, OUT);
  // Corteza interior siguiendo la misma silueta.
  r(-half + 2, -15, (half - 2) * 2, 12, BARK);
  r(-half + 1, -3, (half - 1) * 2, 5, BARK);
  r(-half - 1, 2, 2, 1, BARK);
  r(half - 1, 2, 2, 1, BARK);
  // Volumen: luz a la izquierda, sombra a la derecha.
  r(-half + 2, -13, 1, 14, "#a36849");
  r(-half + 2, -12, 1, 6, "#c2855e");
  r(half - 3, -13, 1, 14, "#593322");
  // Vetas verticales cortas y un nudo con su centro oscuro.
  r(0, -9, 1, 4, "#4a2b20");
  r(-1, -3, 1, 3, "#d4966a");
  r(0, -6, 2, 2, "#4a2b20");
  r(0, -6, 1, 1, "#2b1812");
}

/** Círculo de píxeles del sprite, relativo al centro (cx, cy). */
function pxCircle(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  dx: number,
  dy: number,
  rad: number,
  col: string,
) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(cx + dx * s, cy + dy * s, rad * s, 0, Math.PI * 2);
  c.fill();
}

/** Tonos de una copa: base, luz, brillo, cima, sombra y fondo. */
interface TreePalette {
  base: string;
  light: string;
  hi: string;
  top: string;
  shadow: string;
  deep: string;
}

/** Tonos de copa del bosque: verde de siempre, amarillento y oscuro. */
const TREE_PALETTES: TreePalette[] = [
  { base: "#357a40", light: "#479c4d", hi: "#5bb558", top: "#7ad16b", shadow: "#2b6638", deep: "#225434" },
  { base: "#3d8c46", light: "#54ab5e", hi: "#7ad16b", top: "#a4e07a", shadow: "#2e7040", deep: "#256b36" },
  { base: "#2e7040", light: "#3d8c4d", hi: "#54ab5e", top: "#7ad16b", shadow: "#225434", deep: "#1e4d2c" },
];

/** Verde más oscuro y azulado de conífera, para los pinos. */
const PINE_PALETTE: TreePalette = {
  base: "#1f5c3a", light: "#2e7040", hi: "#3d8c4d", top: "#54ab5e", shadow: "#17452c", deep: "#123620",
};

/**
 * Árbol del poblado: copa redonda y orgánica hecha de racimos
 * circulares con volumen (luz arriba a la izquierda, sombra abajo
 * y a la derecha, contorno oscuro como el resto del pueblo), sobre
 * el tronco vertical estrecho de drawTreeTrunk. Cada árbol usa una
 * de las tres paletas para que el bosque no parezca clonado, sin
 * crecer sobre caminos, casas ni etiquetas.
 */
function drawPixelTree(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s = 1,
  variant = 0,
  palette?: TreePalette,
) {
  const pal = palette ?? TREE_PALETTES[variant % TREE_PALETTES.length];
  drawTreeTrunk(c, cx, cy, s, 4);
  // Ramas cortas que suben del tronco y entran en la copa.
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    pxRect(c, cx, cy, s, dx, dy, w, h, col);
  r(-5, -15, 3, 3, "#18181b");
  r(2, -15, 3, 3, "#18181b");
  r(-4, -15, 2, 2, "#593322");
  r(3, -15, 2, 2, "#593322");
  // Racimos de la copa: [dx, dy, radio]. Contorno primero, relleno
  // después, para que la silueta sea una sola masa redonda.
  const clusters: Array<[number, number, number]> = [
    [-8, -21, 6], [0, -26, 8], [8, -21, 6],
    [-6, -15, 5], [6, -15, 5], [0, -18, 7],
  ];
  clusters.forEach(([dx, dy, rad]) => pxCircle(c, cx, cy, s, dx, dy, rad + 1, "#18181b"));
  clusters.forEach(([dx, dy, rad]) => pxCircle(c, cx, cy, s, dx, dy, rad, pal.base));
  // Sombra abajo y a la derecha, luz arriba a la izquierda.
  pxCircle(c, cx, cy, s, 6, -15, 4.5, pal.shadow);
  pxCircle(c, cx, cy, s, 0, -12, 4.5, pal.shadow);
  pxCircle(c, cx, cy, s, -4, -24, 5.5, pal.light);
  pxCircle(c, cx, cy, s, -7, -19, 3.5, pal.light);
  pxCircle(c, cx, cy, s, -5, -26, 3, pal.hi);
  pxCircle(c, cx, cy, s, -2, -29, 2, pal.top);
  // Moteado de hojas: claros en la luz, oscuros en la sombra.
  const speckles: Array<[number, number, string]> = [
    [-10, -23, pal.top], [-3, -20, pal.hi], [3, -25, pal.hi],
    [9, -19, pal.shadow], [-11, -17, pal.light], [4, -13, pal.deep],
    [-5, -13, pal.shadow], [11, -24, pal.base], [0, -15, pal.deep],
    [-8, -27, pal.hi], [7, -28, pal.light],
  ];
  speckles.forEach(([dx, dy, col]) => r(dx, dy, 2, 1, col));
}

/**
 * Pino del poblado: misma forma que el resto de árboles —copa
 * redonda de racimos y el mismo tronco—, solo con el verde oscuro
 * de conífera. Antes era una pirámide escalonada con puntas que
 * desentonaba con el bosque; ahora todos se leen igual de forma.
 */
function drawPineTree(c: CanvasRenderingContext2D, cx: number, cy: number) {
  drawPixelTree(c, cx, cy, 1.05, 0, PINE_PALETTE);
}
function drawBush(c: CanvasRenderingContext2D, cx: number, cy: number, hasFlowers = false) {
  // Arbusto redondo de racimos, sin esquinas cuadradas.
  const clusters: Array<[number, number, number]> = [[-5, -2, 4], [0, -4, 5], [5, -2, 4]];
  clusters.forEach(([dx, dy, rad]) => pxCircle(c, cx, cy, 1, dx, dy, rad + 1, "#18181b"));
  clusters.forEach(([dx, dy, rad]) => pxCircle(c, cx, cy, 1, dx, dy, rad, "#2b6638"));
  pxCircle(c, cx, cy, 1, -2, -5, 3, "#479c4d");
  pxCircle(c, cx, cy, 1, 4, -1, 2.5, "#225434");
  if (hasFlowers) {
    fillRect(c, cx - 4, cy - 4, 2, 2, "#ff758f");
    fillRect(c, cx + 2, cy - 3, 2, 2, "#ffd166");
    fillRect(c, cx, cy - 6, 2, 2, "#ff758f");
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

/**
 * Puente de madera pixel art sobre el río, orientado según el camino
 * que lo cruza (la geometría vive en villageWorld y es la misma que
 * usan las colisiones): tablero de tablones transversales con veta y
 * luz, barandillas con postes a los dos lados, vigas y pilotes en el
 * agua, sombra sobre la corriente y rampas de tierra en las entradas
 * para enlazar con el camino de cada orilla.
 */
function drawBridge(c: CanvasRenderingContext2D, bridge: Bridge, part: "base" | "nearRail" = "base") {
  const { cx, cy, length: len, width: wid } = bridge;
  c.save();
  c.translate(cx, cy);
  c.rotate((bridge.angleDeg * Math.PI) / 180);
  const lr = (u: number, v: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(Math.round(u), Math.round(v), Math.round(w), Math.round(h));
  };
  if (part === "nearRail") {
    const vRail = wid / 2 - 1;
    lr(-len / 2, vRail, len, 2, "#6e4230");
    lr(-len / 2, vRail, len, 1, "#a36849");
    for (let u = -len / 2 + 1; u <= len / 2 - 3; u += 10) {
      lr(u, vRail - 1, 3, 4, "#18181b");
      lr(u, vRail - 1, 3, 1, "#d4966a");
      lr(u, vRail, 3, 2, "#8c563b");
    }
    c.restore();
    return;
  }
  // Sombra del tablero sobre el agua, desplazada hacia el sureste.
  lr(-len / 2 + 3, -wid / 2 + 5, len, wid, "rgba(13, 42, 67, 0.35)");
  // Pilotes en el agua y vigas bajo el tablero.
  for (const pu of [-len / 4, len / 4]) {
    lr(pu - 2, -wid / 2 - 3, 4, 4, "#18181b");
    lr(pu - 1, -wid / 2 - 2, 2, 2, "#4a2b20");
    lr(pu - 2, wid / 2 - 1, 4, 4, "#18181b");
    lr(pu - 1, wid / 2, 2, 2, "#4a2b20");
  }
  lr(-len / 2, -wid / 2 - 2, len, 2, "#4a2b20");
  lr(-len / 2, wid / 2, len, 2, "#4a2b20");
  // Rampas de tierra y piedra en las dos entradas, sobre el camino.
  for (const side of [-1, 1]) {
    const u0 = side < 0 ? -len / 2 - 8 : len / 2;
    lr(u0, -wid / 2 - 1, 8, wid + 2, "#7c5d41");
    lr(u0 + (side < 0 ? 1 : 0), -wid / 2, 7, wid, "#d9b98b");
    lr(u0 + 2, -4, 3, 2, "#c9a876");
    lr(u0 + 3, 3, 3, 2, "#efdcba");
  }
  // Tablero: contorno y tablones transversales con junta oscura,
  // veta y un borde de luz; los del centro, más claros (comba).
  lr(-len / 2 - 1, -wid / 2 - 1, len + 2, wid + 2, "#18181b");
  const plankCols = ["#c98d5f", "#b87a56", "#d4966a", "#c08254"];
  let plank = 0;
  for (let u = -len / 2 + 1; u < len / 2 - 2; u += 5, plank += 1) {
    const centre = Math.abs(u) < len / 5;
    lr(u, -wid / 2 + 1, 4, wid - 2, centre ? "#dca26e" : plankCols[plank % plankCols.length]);
    lr(u, -wid / 2 + 1, 4, 1, "#eec08a");
    lr(u, wid / 2 - 2, 4, 1, "#8c563b");
    lr(u + 1 + (plank % 3), -3 + (plank % 4), 1, 3, "rgba(92, 54, 36, 0.55)");
    lr(u + 4, -wid / 2 + 1, 1, wid - 2, "#5c3624");
  }
  // Barandillas: larguero a cada lado con luz arriba y postes con
  // caperuza clara; el centro del tablero queda libre para pasar.
  // La cercana se dibuja como objeto ordenado por Y (8.1), para que
  // tape los pies de la mascota al cruzar, como en consola portátil.
  for (const side of [-1]) {
    const vRail = side < 0 ? -wid / 2 - 1 : wid / 2 - 1;
    lr(-len / 2, vRail, len, 2, "#6e4230");
    lr(-len / 2, vRail, len, 1, "#a36849");
    for (let u = -len / 2 + 1; u <= len / 2 - 3; u += 10) {
      lr(u, vRail - 1, 3, 4, "#18181b");
      lr(u, vRail - 1, 3, 1, "#d4966a");
      lr(u, vRail, 3, 2, "#8c563b");
    }
  }
  c.restore();
}

/**
 * Casa pixel art del poblado (8.1): un único dibujante para todas las
 * casas —Tu Casa, las cerradas, las de amigas y Flores— para que todo
 * el pueblo se vea de la misma rama de pixel art y nada desentone:
 * tejado a dos aguas escalonado con tejas y cumbrera, chimenea de
 * ladrillo, paredes crema con vigas de madera, zócalo de piedra,
 * puerta de tablones con escalón y ventanas con cruceta, brillo y
 * jardinera. Solo cambian el color del tejado y los detalles.
 * `cy` es la línea del alero; la base queda en cy+18.
 */
interface PixelHouseStyle {
  roofMain: string;
  roofLight: string;
  roofDark: string;
  wall?: string;
  /** Desplazamiento horizontal de la puerta. */
  doorDx?: number;
  chimneySide?: -1 | 1;
  dormer?: boolean;
  wreath?: boolean;
  shopWindow?: boolean;
}

function drawPixelHouse(c: CanvasRenderingContext2D, cx: number, cy: number, style: PixelHouseStyle) {
  const OUT = "#18181b";
  const WOOD = "#6e4230";
  const wall = style.wall ?? "#fdf6e3";
  const doorDx = style.doorDx ?? 0;
  // Sombra en el suelo, contenida bajo la casa (no invade el huerto).
  c.fillStyle = "rgba(26, 56, 30, 0.30)";
  c.beginPath();
  c.ellipse(cx + 2, cy + 19, 23, 3.5, 0, 0, Math.PI * 2);
  c.fill();
  // Chimenea de ladrillo con caperuza; el tejado tapa su base.
  const chx = cx + (style.chimneySide ?? 1) * 12;
  fillRect(c, chx - 3, cy - 27, 7, 13, OUT);
  fillRect(c, chx - 2, cy - 26, 5, 11, "#b5654d");
  fillRect(c, chx - 2, cy - 22, 5, 1, "#8c4634");
  fillRect(c, chx - 2, cy - 18, 5, 1, "#8c4634");
  fillRect(c, chx, cy - 26, 1, 11, "rgba(24,24,27,0.25)");
  fillRect(c, chx - 4, cy - 29, 9, 3, OUT);
  fillRect(c, chx - 3, cy - 28, 7, 1, "#8d99ae");
  // Paredes crema con sombra a la derecha y vigas de madera.
  fillRect(c, cx - 18, cy - 1, 36, 19, OUT);
  fillRect(c, cx - 17, cy, 34, 17, wall);
  fillRect(c, cx + 12, cy, 5, 17, "rgba(120, 84, 50, 0.16)");
  fillRect(c, cx - 17, cy, 34, 2, WOOD);
  fillRect(c, cx - 17, cy, 2, 17, WOOD);
  fillRect(c, cx + 15, cy, 2, 17, WOOD);
  // Zócalo de piedra con juntas.
  fillRect(c, cx - 17, cy + 14, 34, 3, "#8d99ae");
  for (let sx = cx - 13; sx < cx + 16; sx += 7) fillRect(c, sx, cy + 14, 1, 3, "#6b7a8d");
  fillRect(c, cx - 17, cy + 14, 34, 1, "#aeb9c6");
  // Tejado escalonado: filas que se ensanchan de la cumbrera al
  // alero, con bandas de teja, juntas alternas y luz a la izquierda.
  const roofRows: Array<[number, number]> = [
    [-23, 18], [-20, 24], [-17, 30], [-14, 36], [-11, 41], [-8, 45], [-5, 47],
  ];
  roofRows.forEach(([dy, w], row) => {
    fillRect(c, cx - w / 2 - 1, cy + dy, w + 2, 4, OUT);
    fillRect(c, cx - w / 2, cy + dy, w, 3, row % 2 === 0 ? style.roofMain : style.roofDark);
    fillRect(c, cx - w / 2, cy + dy, Math.round(w * 0.38), 1, style.roofLight);
    fillRect(c, cx + Math.round(w * 0.28), cy + dy, Math.round(w * 0.22), 3, "rgba(24,24,27,0.14)");
    for (let tx = cx - w / 2 + 4 + (row % 2) * 3; tx < cx + w / 2 - 2; tx += 6) {
      fillRect(c, tx, cy + dy + 1, 1, 2, "rgba(24,24,27,0.28)");
    }
  });
  // Cumbrera y alero con fascia de madera y sombra sobre la pared.
  fillRect(c, cx - 10, cy - 25, 20, 3, OUT);
  fillRect(c, cx - 9, cy - 24, 18, 2, style.roofLight);
  fillRect(c, cx - 24, cy - 2, 48, 2, OUT);
  fillRect(c, cx - 23, cy - 2, 46, 1, WOOD);
  fillRect(c, cx - 17, cy + 2, 34, 1, "rgba(24,24,27,0.18)");
  // Buhardilla opcional centrada en el tejado.
  if (style.dormer) {
    fillRect(c, cx - 6, cy - 15, 12, 10, OUT);
    fillRect(c, cx - 5, cy - 14, 10, 8, wall);
    fillRect(c, cx - 7, cy - 17, 14, 3, OUT);
    fillRect(c, cx - 6, cy - 16, 12, 2, style.roofDark);
    fillRect(c, cx - 3, cy - 12, 6, 6, OUT);
    fillRect(c, cx - 2, cy - 11, 4, 4, "#bfe8f5");
    fillRect(c, cx - 2, cy - 11, 1, 2, "#ffffff");
    fillRect(c, cx - 1, cy - 11, 1, 4, WOOD);
  }
  // Ventana con cruceta, brillo y jardinera de flores.
  const drawWindow = (wx: number, wy: number, w = 8, h = 7) => {
    // Toldito a rayas sobre la ventana, como en las casas de
    // referencia que pasó Belen (inspiración, dibujo propio).
    fillRect(c, wx - 2, wy - 3, w + 4, 2, OUT);
    for (let ax = wx - 1; ax < wx + w + 1; ax += 2) {
      fillRect(c, ax, wy - 2, 1, 1, style.roofMain);
      fillRect(c, ax + 1, wy - 2, 1, 1, "#fff6e5");
    }
    fillRect(c, wx - 1, wy - 1, w + 2, h + 2, OUT);
    fillRect(c, wx, wy, w, h, "#bfe8f5");
    fillRect(c, wx + 1, wy + 1, 2, 3, "#ffffff");
    fillRect(c, wx + Math.floor(w / 2), wy, 1, h, WOOD);
    fillRect(c, wx, wy + Math.floor(h / 2), w, 1, WOOD);
    fillRect(c, wx - 1, wy + h + 1, w + 2, 2, "#c26d38");
    fillRect(c, wx, wy + h, 2, 1, "#ff8fab");
    fillRect(c, wx + w - 2, wy + h, 2, 1, "#ffd166");
    fillRect(c, wx + Math.floor(w / 2) - 1, wy + h, 2, 1, "#479c4d");
  };
  if (style.shopWindow) {
    // Escaparate ancho de la tienda de flores, con macetas dentro.
    fillRect(c, cx - 15, cy + 3, 17, 10, OUT);
    fillRect(c, cx - 14, cy + 4, 15, 8, "#ffe9a8");
    fillRect(c, cx - 13, cy + 5, 3, 3, "#ffffff");
    for (let px = cx - 13; px <= cx - 3; px += 5) {
      fillRect(c, px, cy + 9, 3, 3, "#c26d38");
      fillRect(c, px, cy + 7, 3, 2, px % 10 === 0 ? "#ffd166" : "#ff758f");
    }
    drawWindow(cx + 10, cy + 4, 6, 6);
  } else {
    if (doorDx <= 0) drawWindow(cx + 7, cy + 4);
    if (doorDx >= 0) drawWindow(cx - 15, cy + 4);
    if (doorDx === 0) drawWindow(cx - 15, cy + 4);
  }
  // Puerta de tablones con arco escalonado, pomo y escalón de piedra.
  const dx = cx + doorDx;
  fillRect(c, dx - 5, cy + 3, 10, 15, OUT);
  fillRect(c, dx - 3, cy + 2, 6, 2, OUT);
  fillRect(c, dx - 4, cy + 4, 8, 13, "#8c563b");
  fillRect(c, dx - 3, cy + 3, 6, 2, "#8c563b");
  fillRect(c, dx - 1, cy + 4, 1, 13, "#6e4230");
  fillRect(c, dx - 4, cy + 8, 8, 1, "#6e4230");
  fillRect(c, dx + 2, cy + 10, 2, 2, "#f2c94c");
  // Farolillo colgante junto a la puerta: de noche se suma al
  // resplandor de las farolas del poblado.
  fillRect(c, dx + 6, cy + 2, 1, 3, OUT);
  fillRect(c, dx + 5, cy + 5, 3, 4, OUT);
  fillRect(c, dx + 6, cy + 6, 1, 2, "#ffe66d");
  fillRect(c, dx - 6, cy + 17, 12, 2, "#8d99ae");
  fillRect(c, dx - 6, cy + 17, 12, 1, "#aeb9c6");
  if (style.wreath) {
    fillRect(c, dx - 3, cy + 4, 6, 2, "#3d8c46");
    fillRect(c, dx - 3, cy + 6, 2, 2, "#3d8c46");
    fillRect(c, dx + 1, cy + 6, 2, 2, "#3d8c46");
    fillRect(c, dx - 2, cy + 4, 1, 1, "#ff758f");
    fillRect(c, dx + 1, cy + 5, 1, 1, "#ffd166");
  }
}

function drawTuCasaBuilding(c: CanvasRenderingContext2D, cx: number, cy: number) {
  drawPixelHouse(c, cx, cy, {
    roofMain: "#4c9143", roofLight: "#79cc66", roofDark: "#367034",
    doorDx: -8, chimneySide: -1, dormer: true,
  });
}

/** Puesto del mercado: mismo contorno y madera que las casas. */
function drawMercadoBuilding(c: CanvasRenderingContext2D, cx: number, cy: number) {
  const OUT = "#18181b";
  c.fillStyle = "rgba(26, 56, 30, 0.30)";
  c.beginPath();
  c.ellipse(cx + 2, cy + 16, 24, 3.5, 0, 0, Math.PI * 2);
  c.fill();
  // Fondo del puesto y postes.
  fillRect(c, cx - 19, cy - 6, 38, 20, OUT);
  fillRect(c, cx - 18, cy - 5, 36, 18, "#7c4d34");
  fillRect(c, cx - 18, cy - 5, 36, 3, "rgba(24,24,27,0.35)");
  // Toldo a rayas con festón, como las tejas de las casas.
  fillRect(c, cx - 23, cy - 16, 46, 11, OUT);
  for (let i = 0; i < 8; i += 1) {
    fillRect(c, cx - 22 + i * 6, cy - 15, 6, 8, i % 2 === 0 ? "#f77f00" : "#fcf6bd");
    fillRect(c, cx - 22 + i * 6, cy - 15, 6, 2, i % 2 === 0 ? "#ffa94d" : "#ffffff");
    fillRect(c, cx - 21 + i * 6, cy - 7, 4, 2, i % 2 === 0 ? "#e06f00" : "#efe3a1");
  }
  fillRect(c, cx - 23, cy - 17, 46, 2, OUT);
  fillRect(c, cx - 20, cy - 6, 3, 20, "#593322");
  fillRect(c, cx + 17, cy - 6, 3, 20, "#593322");
  // Mostrador de tablones con género en cajas.
  fillRect(c, cx - 19, cy + 5, 38, 9, OUT);
  fillRect(c, cx - 18, cy + 6, 36, 7, "#a36849");
  for (let px = cx - 12; px < cx + 18; px += 9) fillRect(c, px, cy + 6, 1, 7, "#8c563b");
  const crates: Array<[number, string, string]> = [
    [-16, "#d62828", "#ff595e"], [-5, "#f77f00", "#fcbf49"], [6, "#479c4d", "#9b5de5"],
  ];
  crates.forEach(([ox, main, hi]) => {
    fillRect(c, cx + ox, cy, 10, 6, OUT);
    fillRect(c, cx + ox + 1, cy + 1, 8, 4, main);
    fillRect(c, cx + ox + 2, cy - 1, 3, 2, hi);
    fillRect(c, cx + ox + 6, cy - 1, 2, 2, hi);
  });
  // Caja de madera junto al puesto.
  fillRect(c, cx + 21, cy + 7, 7, 7, OUT);
  fillRect(c, cx + 22, cy + 8, 5, 5, "#c2855e");
  fillRect(c, cx + 22, cy + 10, 5, 1, "#8c563b");
}

function drawFloresBuilding(c: CanvasRenderingContext2D, cx: number, cy: number) {
  drawPixelHouse(c, cx, cy, {
    roofMain: "#cf4836", roofLight: "#f07a5f", roofDark: "#b53828",
    doorDx: 8, chimneySide: 1, shopWindow: true,
  });
  // Macetas de flores junto a la puerta, sin invadir la casa vecina.
  for (const ox of [-16, 14]) {
    fillRect(c, cx + ox, cy + 14, 6, 5, "#18181b");
    fillRect(c, cx + ox + 1, cy + 15, 4, 3, "#c26d38");
    fillRect(c, cx + ox, cy + 12, 6, 3, "#479c4d");
    fillRect(c, cx + ox + 1, cy + 11, 2, 2, "#ff758f");
    fillRect(c, cx + ox + 4, cy + 12, 2, 2, "#ffd166");
  }
}

/** Molino de la plaza: torre cónica, tejado y anexo como las casas. */
function drawPlazaWindmill(c: CanvasRenderingContext2D, cx: number, cy: number) {
  const OUT = "#18181b";
  c.fillStyle = "rgba(26, 56, 30, 0.30)";
  c.beginPath();
  c.ellipse(cx + 2, cy + 19, 22, 3.5, 0, 0, Math.PI * 2);
  c.fill();
  // Anexo lateral con tejado de teja.
  fillRect(c, cx + 9, cy + 3, 13, 15, OUT);
  fillRect(c, cx + 10, cy + 4, 11, 13, "#fdf6e3");
  fillRect(c, cx + 8, cy, 15, 4, OUT);
  fillRect(c, cx + 9, cy + 1, 13, 2, "#cf4836");
  fillRect(c, cx + 13, cy + 8, 5, 5, OUT);
  fillRect(c, cx + 14, cy + 9, 3, 3, "#bfe8f5");
  // Torre que se estrecha hacia arriba, con sombra lateral.
  const towerRows: Array<[number, number]> = [
    [-16, 20], [-8, 22], [0, 24], [8, 26],
  ];
  towerRows.forEach(([dy, w]) => {
    fillRect(c, cx - w / 2 - 1, cy + dy, w + 2, 9, OUT);
    fillRect(c, cx - w / 2, cy + dy, w, 8, "#f5f3eb");
    fillRect(c, cx + w / 2 - 6, cy + dy, 6, 8, "rgba(120, 84, 50, 0.18)");
  });
  fillRect(c, cx - 13, cy + 15, 26, 3, "#8d99ae");
  for (let sx = cx - 9; sx < cx + 12; sx += 7) fillRect(c, sx, cy + 15, 1, 3, "#6b7a8d");
  // Tejado cónico escalonado con cumbrera.
  const capRows: Array<[number, number]> = [[-27, 10], [-24, 16], [-21, 22], [-18, 26]];
  capRows.forEach(([dy, w], row) => {
    fillRect(c, cx - w / 2 - 1, cy + dy, w + 2, 4, OUT);
    fillRect(c, cx - w / 2, cy + dy, w, 3, row % 2 === 0 ? "#cf4836" : "#b53828");
    fillRect(c, cx - w / 2, cy + dy, Math.round(w * 0.38), 1, "#f07a5f");
  });
  fillRect(c, cx - 2, cy - 30, 4, 3, OUT);
  fillRect(c, cx - 1, cy - 29, 2, 2, "#f2c94c");
  // Ventanita y puerta de tablones como las de las casas.
  fillRect(c, cx - 3, cy - 8, 7, 7, OUT);
  fillRect(c, cx - 2, cy - 7, 5, 5, "#ffd166");
  fillRect(c, cx, cy - 7, 1, 5, "#6e4230");
  fillRect(c, cx - 5, cy + 5, 10, 13, OUT);
  fillRect(c, cx - 4, cy + 6, 8, 11, "#8c563b");
  fillRect(c, cx - 1, cy + 6, 1, 11, "#6e4230");
  fillRect(c, cx + 2, cy + 11, 2, 2, "#f2c94c");
  fillRect(c, cx - 6, cy + 17, 12, 2, "#8d99ae");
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

/** Casa aún cerrada (v8): la misma casa pixel art, con valla y cartel. */
function drawClosedCottage(c: CanvasRenderingContext2D, house: ClosedHouse) {
  const cx = Math.round(house.x * PW);
  const cy = Math.round(house.y * PH);
  const darkById: Record<ClosedHouse["id"], string> = {
    "casa-azul": "#245a8f", "casa-rosa": "#b23a52", "casa-ambar": "#a35f14",
  };
  drawPixelHouse(c, cx, cy, {
    roofMain: house.roofMain, roofLight: house.roofLight,
    roofDark: darkById[house.id], wall: house.wall,
    doorDx: 0, chimneySide: house.id === "casa-azul" ? -1 : 1, wreath: true,
  });
  // Valla baja y flores delante, sin salirse de su parcela.
  drawFenceH(c, cx - 22, cx - 8, cy + 23);
  drawFenceH(c, cx + 8, cx + 20, cy + 23);
  for (let fx = cx - 19; fx <= cx + 18; fx += 5) {
    if (Math.abs(fx - cx) < 7) continue;
    fillRect(c, fx, cy + 20, 2, 2, fx % 10 === 0 ? "#ffd166" : "#ff8fab");
    fillRect(c, fx, cy + 22, 1, 2, "#3d8c46");
  }
  // Cartelito junto a la puerta.
  fillRect(c, cx + 9, cy + 14, 2, 7, "#4a2b20");
  fillRect(c, cx + 6, cy + 10, 9, 5, "#18181b");
  fillRect(c, cx + 7, cy + 11, 7, 3, "#e6cba1");
  fillRect(c, cx + 9, cy + 12, 3, 1, "#593322");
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

/**
 * Suelo del poblado (8.1): hierba, caminos, río, tableros de puente,
 * glorieta, plaza, huerto y parcelas. Todo lo que tiene altura
 * —casas, árboles, farolas, mascotas— se dibuja cada fotograma
 * ordenado por su base Y (profundidad), para que nada se vea encima
 * de lo que tiene delante ni la mascota atraviese tejados.
 */
function buildGroundWorld(c: CanvasRenderingContext2D) {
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
    [[65, 118], [85, 165], [112, 186], [128, 194], [164, 213], [220, 215], [305, 205], [345, 162], [395, 152]],
    [[235, 112], [262, 118], [307, 147], [345, 162]],
    // Al puente norte y, ya en la orilla este, sendero hasta la plaza.
    [[295, 96], [338, 60], [362, 46]],
    [[395, 78], [410, 92], [416, 118], [405, 145], [395, 152]],
    // Del puente sur a la puerta de la Casa Ámbar bordeando la orilla.
    [[164, 213], [160, 240], [192, 250]],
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

  const riverPts = RIVER_POINTS;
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

  BRIDGES.forEach((bridge) => drawBridge(c, bridge));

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

  // Huerto vallado junto a Tu Casa, entero al oeste de la casa:
  // su borde este (x=88) queda libre de la pared (x=95) y del
  // alero (x=90), para que la casa nunca se vea encima del huerto.
  fillRect(c, 57, 97, 32, 22, "#5c3a26");
  fillRect(c, 58, 98, 30, 20, "#69432d");
  for (let row = 0; row < 3; row += 1) {
    fillRect(c, 59, 100 + row * 6, 28, 2, "#7c4d34");
    for (let col = 0; col < 4; col += 1) {
      fillRect(c, 61 + col * 7, 99 + row * 6, 4, 3, "#479c4d");
      fillRect(c, 62 + col * 7, 98 + row * 6, 2, 2, row === 1 ? "#ff9f1c" : "#7ad16b");
    }
  }
  drawFenceH(c, 56, 89, 97);
  drawFenceH(c, 56, 68, 119);
  drawFenceH(c, 76, 89, 119);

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

// Arriate de flores del sur (suelo bajo, sin altura).
  for (let fx = 232; fx <= 268; fx += 6) {
    fillRect(c, fx, 222, 3, 3, fx % 12 === 0 ? "#ff758f" : "#ffd166");
    fillRect(c, fx + 1, 225, 1, 3, "#3d8c46");
  }
  fillRect(c, 228, 228, 46, 3, "#69432d");
}


/**
 * Tiles externos CC0 de Kenney (Tiny Town filas 0-10, Tiny Farm
 * filas 11-21; ver assets/kenneyTilesData.ts y el apartado Créditos
 * del poblado). Se dibujan a 16 px por tile, sin suavizado, y si la
 * hoja aún no cargó simplemente no aparecen ese fotograma: el resto
 * del poblado es dibujo propio y nunca depende de ella.
 */
let kenneySheet: HTMLImageElement | null = null;
function getKenneySheet(): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  if (!kenneySheet) {
    kenneySheet = new Image();
    kenneySheet.src = KENNEY_TILES_SRC;
  }
  return kenneySheet.complete && kenneySheet.naturalWidth > 0 ? kenneySheet : null;
}

/** Tile suelto de Kenney centrado en (cx, baseY): su base pisa ahí. */
function drawKenneyTile(
  c: CanvasRenderingContext2D,
  band: "town" | "farm",
  index: number,
  cx: number,
  baseY: number,
  scale = 1.4,
) {
  const img = getKenneySheet();
  if (!img) return;
  const sx = (index % 12) * 16;
  const sy = (band === "farm" ? 176 : 0) + Math.floor(index / 12) * 16;
  const size = Math.round(16 * scale);
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(img, sx, sy, 16, 16, Math.round(cx - size / 2), Math.round(baseY - size), size, size);
  c.restore();
}

/** Objeto del poblado con altura: se ordena por la Y de su base. */
interface VillageObject {
  baseY: number;
  draw: (c: CanvasRenderingContext2D, t: number, reducedMotion: boolean) => void;
}

const FOREST_TREES: Array<[number, number, number]> = [
  [24, 40, 1.1], [62, 38, 1.15], [105, 37, 1.1], [142, 38, 1.05],
  [215, 37, 1.1], [262, 38, 1.15], [305, 37, 1.05], [395, 37, 1.1], [448, 40, 1.15],
  [18, 82, 1.1], [20, 145, 1.15], [26, 215, 1.2], [58, 248, 1.15],
  [458, 95, 1.15], [462, 165, 1.15], [452, 232, 1.2], [278, 176, 0.95],
];
const PINES: Array<[number, number]> = [
  [42, 68], [80, 52], [358, 34], [426, 72], [435, 124], [304, 238], [44, 181], [425, 218],
];

/** Casa del árbol: copa grande con casita, plataforma y escalera. */
function drawTreeHouse(c: CanvasRenderingContext2D) {
  drawPixelTree(c, 174, 78, 1.45);
  fillRect(c, 164, 40, 21, 4, "#18181b");
  fillRect(c, 166, 37, 17, 4, "#18181b");
  fillRect(c, 167, 38, 15, 3, "#6e4230");
  fillRect(c, 165, 41, 19, 3, "#593322");
  fillRect(c, 166, 44, 17, 13, "#18181b");
  fillRect(c, 167, 45, 15, 11, "#a36849");
  fillRect(c, 167, 48, 15, 1, "#8c563b");
  fillRect(c, 167, 52, 15, 1, "#8c563b");
  fillRect(c, 172, 47, 5, 6, "#18181b");
  fillRect(c, 173, 48, 3, 4, "#ffd166");
  fillRect(c, 162, 57, 25, 3, "#18181b");
  fillRect(c, 163, 57, 23, 2, "#8c563b");
  for (let px = 166; px <= 182; px += 4) fillRect(c, px, 57, 1, 2, "#5c3624");
  fillRect(c, 171, 57, 1, 14, "#593322");
  fillRect(c, 176, 57, 1, 14, "#593322");
  for (let ry = 59; ry <= 69; ry += 3) fillRect(c, 171, ry, 6, 1, "#c2855e");
}

/** Aspas del molino, con la base del molino para ordenar por Y. */
function drawWindmillBlades(c: CanvasRenderingContext2D, t: number, reducedMotion: boolean) {
  const wx = Math.round(0.835 * PW);
  const wy = Math.round(0.51 * PH) - 14;
  c.save();
  c.translate(wx, wy);
  c.rotate(reducedMotion ? 0.4 : t * 0.65);
  for (let a = 0; a < 4; a += 1) {
    c.rotate(Math.PI / 2);
    fillRect(c, -1, -22, 2, 22, "#4a2b20");
    fillRect(c, 1, -20, 5, 14, "#f5f3eb");
    fillRect(c, 1, -20, 5, 1, "#18181b");
    fillRect(c, 5, -20, 1, 14, "#18181b");
  }
  c.restore();
  fillRect(c, wx - 2, wy - 2, 4, 4, "#18181b");
  fillRect(c, wx - 1, wy - 1, 2, 2, "#f2c94c");
}

/** Chorros de la fuente (quietos con reduced-motion). */
function drawFountainJets(c: CanvasRenderingContext2D, t: number, reducedMotion: boolean) {
  for (let j = -1; j <= 1; j += 1) {
    const arc = reducedMotion ? 6 : 6 + Math.round(Math.sin(t * 6 + j * 2) * 2);
    fillRect(c, 341 + j * 5 - 1, 184 - 14 - arc, 2, arc, "#8ad8f8");
    fillRect(c, 341 + j * 7 - 1, 184 - 8, 2, 2, "#ffffff");
  }
}

/**
 * Todo lo que tiene altura en el poblado, con la Y de su base:
 * casas, árboles, pinos, arbustos, farolas, fuente, vallas,
 * barandillas cercanas de los puentes y el tocón. La mascota y las
 * jugadoras remotas se insertan en esta misma lista al dibujar.
 */
function villageObjects(): VillageObject[] {
  const core = (id: string) => CORE_BUILDINGS.find((b) => b.id === id)!;
  const at = (b: { x: number; y: number }) => [Math.round(b.x * PW), Math.round(b.y * PH)] as const;
  const [homeX, homeY] = at(core("home"));
  const [marketX, marketY] = at(core("market"));
  const [flowersX, flowersY] = at(core("flowers"));
  const [plazaX, plazaY] = at(core("plaza"));
  return [
    { baseY: homeY + 19, draw: (c) => drawTuCasaBuilding(c, homeX, homeY) },
    { baseY: marketY + 16, draw: (c) => drawMercadoBuilding(c, marketX, marketY) },
    { baseY: flowersY + 19, draw: (c) => drawFloresBuilding(c, flowersX, flowersY) },
    {
      baseY: plazaY + 19,
      draw: (c, t, rm) => { drawPlazaWindmill(c, plazaX, plazaY); drawWindmillBlades(c, t, rm); },
    },
    ...CLOSED_HOUSES.map((house) => ({
      baseY: Math.round(house.y * PH) + 24,
      draw: (c: CanvasRenderingContext2D) => drawClosedCottage(c, house),
    })),
    { baseY: 82, draw: (c) => drawTreeHouse(c) },
    ...FOREST_TREES.map(([tx, ty, sc], i) => ({
      baseY: ty + 4,
      draw: (c: CanvasRenderingContext2D) => drawPixelTree(c, tx, ty, sc, i),
    })),
    ...PINES.map(([pxX, pxY]) => ({
      baseY: pxY + 4,
      draw: (c: CanvasRenderingContext2D) => drawPineTree(c, pxX, pxY),
    })),
    { baseY: 168, draw: (c) => drawBush(c, 154, 155, true) },
    { baseY: 151, draw: (c) => drawBush(c, 224, 148, true) },
    { baseY: 201, draw: (c) => drawBush(c, 365, 198, true) },
    { baseY: 109, draw: (c) => drawBush(c, 326, 106, false) },
    ...LAMPS.map(([lx, ly]) => ({
      baseY: ly + 5,
      draw: (c: CanvasRenderingContext2D) => drawLamp(c, lx, ly),
    })),
    {
      baseY: 193,
      draw: (c, t, rm) => { drawFountainBasin(c, 341, 184); drawFountainJets(c, t, rm); },
    },
    { baseY: 217, draw: (c) => drawFenceH(c, 352, 404, 216) },
    { baseY: 139, draw: (c) => drawFenceH(c, 36, 92, 138) },
    // Cultivos Kenney CC0 sobre los surcos del huerto (Tiny Farm):
    // tomate, zanahoria, col, brotes y trigo. Van como objetos y no en
    // el suelo estático para que aparezcan en cuanto cargue la hoja.
    ...[42, 66, 44, 67, 54, 43, 65, 56].map((tile, i) => ({
      baseY: 106 + Math.floor(i / 4) * 9,
      draw: (c: CanvasRenderingContext2D) =>
        drawKenneyTile(c, "farm" as const, tile, 64 + (i % 4) * 7, 106 + Math.floor(i / 4) * 9, 0.5),
    })),
    // Decoración granja Kenney CC0 (Tiny Town / Tiny Farm), ordenada
    // por su base como el resto y a la escala del poblado: la puerta
    // de una casa mide 15 px, así que ningún tile de 16 px se dibuja
    // por encima de su tamaño natural. Sin personas ni gallinas.
    { baseY: 168, draw: (c: CanvasRenderingContext2D) => drawKenneyTile(c, "farm", 120, 438, 168, 0.95) },
    { baseY: 202, draw: (c: CanvasRenderingContext2D) => drawKenneyTile(c, "town", 94, 258, 202, 0.8) },
    { baseY: 232, draw: (c: CanvasRenderingContext2D) => drawKenneyTile(c, "farm", 83, 288, 232, 0.85) },
    { baseY: 240, draw: (c: CanvasRenderingContext2D) => drawKenneyTile(c, "farm", 83, 304, 240, 0.75) },
    { baseY: 128, draw: (c: CanvasRenderingContext2D) => drawKenneyTile(c, "town", 83, 258, 128, 0.8) },
    { baseY: 100, draw: (c: CanvasRenderingContext2D) => drawKenneyTile(c, "farm", 8, 266, 100, 0.8) },
    { baseY: 100, draw: (c: CanvasRenderingContext2D) => drawKenneyTile(c, "farm", 9, 282, 100, 0.8) },
    { baseY: 94, draw: (c: CanvasRenderingContext2D) => drawKenneyTile(c, "farm", 72, 204, 94, 0.8) },
    ...BRIDGES.map((bridge) => ({
      baseY: bridge.cy + 11,
      draw: (c: CanvasRenderingContext2D) => drawBridge(c, bridge, "nearRail"),
    })),
    {
      baseY: 245,
      draw: (c) => {
        fillRect(c, 96, 238, 12, 7, "#18181b");
        fillRect(c, 97, 239, 10, 5, "#7c4d34");
        fillRect(c, 97, 237, 10, 3, "#18181b");
        fillRect(c, 98, 238, 8, 2, "#d4966a");
        fillRect(c, 100, 238, 4, 1, "#a36849");
      },
    },
  ];
}

function drawFriendCottage(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  friend: VillageFriendPlot,
  t: number,
) {
  // La misma casa pixel art que el resto, un pelín más pequeña.
  c.save();
  c.translate(cx, cy + 18);
  c.scale(0.85, 0.85);
  drawPixelHouse(c, 0, -18, {
    roofMain: friend.roofMain, roofLight: friend.roofLight,
    roofDark: friend.roofMain, doorDx: 0, chimneySide: 1,
  });
  c.restore();

  const pxX = cx + 20;
  const bounce = Math.abs(Math.sin(t * 4 + cx)) * 2;
  const pxY = Math.round(cy + 12 - bounce);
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
  onPetTap,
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
    buildGroundWorld(sctx);
    const staticObjects = villageObjects();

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

      const reducedMotion = Boolean(reducedMotionQuery?.matches);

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
      }
      for (const id of remoteSmooth.keys()) {
        if (!seenRemote.has(id)) remoteSmooth.delete(id);
      }

      // Dibujo por profundidad (8.1): suelo, y encima todo lo que
      // tiene altura ordenado por la Y de su base —casas, árboles,
      // farolas, casas de amigas, jugadoras remotas y tu mascota—,
      // para que quien está detrás quede tapado y quien está delante
      // tape, sin solapes imposibles.
      fctx.clearRect(0, 0, PW, PH);
      fctx.drawImage(staticCanvas, 0, 0);

      // Destellos del río
      const riverGlints: Array<[number, number]> = [
        [402, 48], [352, 82], [312, 114], [268, 150], [210, 174], [135, 218],
      ];
      riverGlints.forEach(([gx, gy], idx) => {
        if (Math.sin(t * 4.5 + idx * 1.3) > 0.1) {
          fillRect(fctx, gx + Math.sin(t * 2 + idx) * 2, gy, 4, 1, "#ffffff");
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

      const bx = Math.round(rt.x * PW);
      const hop = reducedMotion ? 0 : moving ? Math.abs(Math.sin(walkPhase * 2)) * 2 : 0;
      const entities: VillageObject[] = [
        ...staticObjects,
        ...FRIEND_PLOTS.flatMap((plot, idx) => {
          const friend = p.friends[idx];
          if (!friend) return [];
          const fx = Math.round(plot.x * PW);
          const fy = Math.round(plot.y * PH);
          return [{
            baseY: fy + 16,
            draw: (c: CanvasRenderingContext2D, tt: number) => drawFriendCottage(c, fx, fy, friend, tt),
          }];
        }),
        ...[...remoteSmooth.entries()].flatMap(([userId, sm]) => {
          const rw = p.remoteWalkers.find((w) => w.userId === userId);
          if (!rw) return [];
          return [{
            baseY: Math.round(sm.y * PH),
            draw: (c: CanvasRenderingContext2D, tt: number, rm: boolean) =>
              drawVillagePet(
                c,
                Math.round(sm.x * PW),
                Math.round(sm.y * PH),
                rw.eggId,
                rm ? 0 : sm.moving ? Math.floor(sm.phase) : Math.floor(tt * 2),
                sm.facing,
                23,
              ),
          }];
        }),
        {
          baseY: Math.round(rt.y * PH),
          draw: (c: CanvasRenderingContext2D, tt: number, rm: boolean) =>
            drawVillagePet(
              c,
              bx,
              Math.round(rt.y * PH - hop),
              p.eggId,
              rm ? 0 : moving ? Math.floor(walkPhase) : Math.floor(tt * 2.2),
              facing,
              24,
            ),
        },
      ];
      entities
        .sort((a, b) => a.baseY - b.baseY)
        .forEach((entity) => entity.draw(fctx, t, reducedMotion));

      // Carteles con nombre de otras jugadoras, siempre legibles.
      for (const rw of p.remoteWalkers) {
        const sm = remoteSmooth.get(rw.userId);
        if (!sm) continue;
        const rwx = Math.round(sm.x * PW);
        const rwy = Math.round(sm.y * PH);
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

      // Atmósfera Día vs Noche
      if (p.nightMode) {
        fillRect(fctx, 0, 0, PW, PH, "rgba(13, 22, 42, 0.44)");
        const lights: Array<[number, number, number]> = [
          [0.235 * PW, 0.34 * PH + 5, 16],
          [0.47 * PW, 0.685 * PH + 5, 16],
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
        const rt = runtimeRef.current;
        // Tu mascota primero (8.1): tocar su sprite da caricias y
        // ningún edificio de detrás le roba el toque.
        if (onPetTap && petHitboxContains(villagePetHitbox(rt, eggId), nx, ny)) {
          onPetTap();
          return;
        }
        const hit = hitTest(nx, ny);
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
          const target = {
            x: Math.max(0.08, Math.min(0.92, nx)),
            y: Math.max(0.18, Math.min(0.9, ny)),
          };
          const route = routeToPoint(rt, target);
          rt.waypoints = route.slice(1);
          rt.targetX = route[0]?.x ?? target.x;
          rt.targetY = route[0]?.y ?? target.y;
          rt.pendingAction = null;
          rt.pendingClosedHouseId = null;
        }
      }}
    />
  );
}
