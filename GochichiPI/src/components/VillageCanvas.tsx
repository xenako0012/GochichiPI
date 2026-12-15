import { useEffect, useRef } from "react";
import type { EggId } from "../types/game";
import { ForestSoundFX } from "../utils/retroSound";

export interface VillageFriendPlot {
  userId: string;
  username: string;
  petName: string;
  eggId: EggId;
  level: number;
  roomCode: string;
  roofMain: string;
  roofLight: string;
  petColor: string;
}

export interface RemoteVillageWalker {
  userId: string;
  username: string;
  petName: string;
  eggId: EggId;
  x: number;
  y: number;
}

export type CoreBuildingId = "home" | "market" | "flowers" | "plaza";
export type VillageTargetId = CoreBuildingId | "friend_0" | "friend_1" | "friend_2";

export const CORE_BUILDINGS: ReadonlyArray<{
  id: CoreBuildingId;
  x: number;
  y: number;
  doorX: number;
  doorY: number;
  labelOffsetPx: number;
}> = [
  { id: "home", x: 0.235, y: 0.34, doorX: 0.245, doorY: 0.45, labelOffsetPx: 30 },
  { id: "market", x: 0.49, y: 0.29, doorX: 0.49, doorY: 0.39, labelOffsetPx: 28 },
  { id: "flowers", x: 0.47, y: 0.71, doorX: 0.46, doorY: 0.79, labelOffsetPx: 33 },
  { id: "plaza", x: 0.835, y: 0.51, doorX: 0.77, doorY: 0.57, labelOffsetPx: 31 },
];

export const FRIEND_PLOTS: ReadonlyArray<{
  slot: 0 | 1 | 2;
  x: number;
  y: number;
  doorX: number;
  doorY: number;
}> = [
  { slot: 0, x: 0.19, y: 0.7, doorX: 0.22, doorY: 0.65 },
  { slot: 1, x: 0.7, y: 0.23, doorX: 0.67, doorY: 0.29 },
  { slot: 2, x: 0.67, y: 0.82, doorX: 0.64, doorY: 0.77 },
];

export interface VillageRuntime {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  waypoints: Array<{ x: number; y: number }>;
  pendingAction: VillageTargetId | null;
}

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

function drawPixelTree(c: CanvasRenderingContext2D, cx: number, cy: number, s = 1) {
  fillRect(c, cx - 10 * s, cy + 2 * s, 20 * s, 4 * s, "rgba(26, 56, 30, 0.35)");
  fillRect(c, cx - 3 * s, cy - 8 * s, 6 * s, 11 * s, "#18181b");
  fillRect(c, cx - 2 * s, cy - 8 * s, 4 * s, 10 * s, "#6e4230");
  fillRect(c, cx - 1 * s, cy - 8 * s, 2 * s, 10 * s, "#8f5840");
  fillRect(c, cx - 11 * s, cy - 22 * s, 22 * s, 15 * s, "#18181b");
  fillRect(c, cx - 9 * s, cy - 25 * s, 18 * s, 19 * s, "#18181b");
  fillRect(c, cx - 10 * s, cy - 21 * s, 20 * s, 13 * s, "#2b6638");
  fillRect(c, cx - 8 * s, cy - 24 * s, 16 * s, 15 * s, "#3d8c46");
  fillRect(c, cx - 6 * s, cy - 23 * s, 12 * s, 7 * s, "#5bb558");
  fillRect(c, cx - 4 * s, cy - 22 * s, 6 * s, 3 * s, "#7ad16b");
}

function drawPineTree(c: CanvasRenderingContext2D, cx: number, cy: number) {
  fillRect(c, cx - 8, cy + 2, 16, 3, "rgba(26, 56, 30, 0.35)");
  fillRect(c, cx - 2, cy - 5, 4, 8, "#4a2b20");
  const tiers = [
    { y: -11, w: 18, h: 7, col: "#225434" },
    { y: -17, w: 14, h: 7, col: "#2e6e42" },
    { y: -23, w: 10, h: 7, col: "#3d8c4d" },
    { y: -28, w: 6, h: 6, col: "#54ab5e" },
  ];
  tiers.forEach((t) => {
    fillRect(c, cx - t.w / 2 - 1, cy + t.y, t.w + 2, t.h, "#18181b");
    fillRect(c, cx - t.w / 2, cy + t.y + 1, t.w, t.h - 1, t.col);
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

function buildStaticWorld(c: CanvasRenderingContext2D) {
  fillRect(c, 0, 0, PW, PH, "#59a64e");

  const meadowPatches: Array<[number, number, number, number, string]> = [
    [115, 95, 95, 55, "#68b858"],
    [235, 80, 90, 50, "#68b858"],
    [220, 190, 105, 50, "#68b858"],
    [390, 145, 75, 55, "#68b858"],
    [60, 195, 75, 45, "#4c9143"],
    [330, 55, 70, 40, "#4c9143"],
  ];
  meadowPatches.forEach(([x, y, rx, ry, col]) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  });

  for (let i = 0; i < 160; i += 1) {
    const gx = (i * 73) % PW;
    const gy = (i * 41) % PH;
    fillRect(c, gx, gy, 2, 1, "#44853c");
    fillRect(c, gx + 1, gy - 1, 1, 1, "#79cc66");
    if (i % 7 === 0) fillRect(c, gx + 3, gy, 2, 2, i % 14 === 0 ? "#ff8fab" : "#ffe066");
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

  const mainCol =
    species === "huevo2" ? "#e884a4" : species === "huevo3" ? "#2f64c2" : "#0f6675";
  const hiCol =
    species === "huevo2" ? "#f4a8c0" : species === "huevo3" ? "#5c8ce6" : "#1c8899";

  fillRect(c, bx - 4, by - 3, 8, 7, "#101d21");
  fillRect(c, bx - 3, by - 2, 6, 5, mainCol);
  fillRect(c, bx - 2, by - 2, 4, 2, hiCol);

  if (species === "huevo1") {
    fillRect(c, bx - 3, by - 6, 3, 2, "#299c7a");
    fillRect(c, bx + 1, by - 6, 3, 2, "#299c7a");
  } else if (species === "huevo2") {
    fillRect(c, bx - 3, by - 7, 2, 4, "#e884a4");
    fillRect(c, bx + 1, by - 7, 2, 4, "#e884a4");
  } else {
    fillRect(c, bx, by - 7, 1, 4, "#facc15");
    fillRect(c, bx - 1, by - 8, 3, 2, "#facc15");
  }

  fillRect(c, bx - 2, by, 1, 1, "#101d21");
  fillRect(c, bx + 2, by, 1, 1, "#101d21");
  fillRect(c, bx - 3, by + 1, 1, 1, "#ff758f");
  fillRect(c, bx + 3, by + 1, 1, 1, "#ff758f");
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
      onBroadcastMove,
    };
  }, [eggId, friends, hoveredId, nightMode, onBroadcastMove, onReachTarget, remoteWalkers, soundEnabled]);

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
      canvasEl.width = Math.max(320, Math.round(rect.width));
      canvasEl.height = Math.max(220, Math.round(rect.height));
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
      } else if (k === "enter" || e.code === "Space") {
        // Si está junto a la puerta de un edificio o casa de amigo, entra.
        const rt = runtimeRef.current;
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
      fctx.save();
      fctx.translate(wx, wy);
      fctx.rotate(t * 0.65);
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
      if (Math.random() < dt * 2.4) {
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

      // Casas de amigos reales de tu salón
      FRIEND_PLOTS.forEach((plot, idx) => {
        const friend = p.friends[idx];
        if (friend) {
          drawFriendCottage(fctx, Math.round(plot.x * PW), Math.round(plot.y * PH), friend, t);
        }
      });

      // Anillo resaltado al pasar el ratón
      if (p.hoveredId) {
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

      let moving = false;
      if (kdx !== 0 || kdy !== 0) {
        const len = Math.hypot(kdx, kdy);
        rt.x = Math.max(0.06, Math.min(0.94, rt.x + (kdx / len) * 0.24 * dt));
        rt.y = Math.max(0.16, Math.min(0.9, rt.y + (kdy / len) * 0.24 * dt));
        rt.targetX = rt.x;
        rt.targetY = rt.y;
        moving = true;
      } else {
        const dx = rt.targetX - rt.x;
        const dy = rt.targetY - rt.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.005) {
          rt.x += (dx / dist) * Math.min(dist, 0.25 * dt);
          rt.y += (dy / dist) * Math.min(dist, 0.25 * dt);
          moving = true;
        } else if (rt.waypoints.length > 0) {
          const next = rt.waypoints.shift()!;
          rt.targetX = next.x;
          rt.targetY = next.y;
        } else if (rt.pendingAction) {
          const act = rt.pendingAction;
          rt.pendingAction = null;
          p.onReachTarget(act);
        }
      }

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

      // Otros amigos caminando en tiempo real por el poblado
      for (const rw of p.remoteWalkers) {
        const rwx = Math.round(rw.x * PW);
        const rwy = Math.round(rw.y * PH - Math.abs(Math.sin(t * 6)) * 2);
        drawTinyPet(fctx, rwx, rwy, Math.round(rw.y * PH), rw.eggId);
      }

      // Tu mascota caminando
      const bx = Math.round(rt.x * PW);
      const hop = moving ? Math.abs(Math.sin(t * 18)) * 3 : Math.sin(t * 4) * 1;
      const by = Math.round(rt.y * PH - hop);
      drawTinyPet(fctx, bx, by, Math.round(rt.y * PH), p.eggId);

      // Atmósfera Día vs Noche
      if (p.nightMode) {
        fillRect(fctx, 0, 0, PW, PH, "rgba(13, 22, 42, 0.44)");
        const lights: Array<[number, number, number]> = [
          [0.235 * PW, 0.34 * PH + 5, 16],
          [0.47 * PW, 0.71 * PH + 5, 16],
          [0.835 * PW, 0.51 * PH + 5, 18],
        ];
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
          bf.x += Math.sin(t * 0.8 + i) * dt * 0.025;
          bf.y += Math.cos(t * 1.2 + i) * dt * 0.02;
          const bfx = Math.round(bf.x * PW);
          const bfy = Math.round(bf.y * PH);
          const w = Math.sin(t * 16 + i) > 0 ? 2 : 1;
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

  const hitTest = (nx: number, ny: number): VillageTargetId | null => {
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

        if (hit) {
          const hub = { x: 0.41, y: 0.46 };
          const core = CORE_BUILDINGS.find((b) => b.id === hit);
          const door = core
            ? { x: core.doorX, y: core.doorY }
            : FRIEND_PLOTS[Number(hit.split("_")[1])] ?? hub;
          rt.waypoints = [{ x: door.x, y: door.y }];
          rt.targetX = hub.x;
          rt.targetY = hub.y;
          rt.pendingAction = hit;
        } else {
          rt.waypoints = [];
          rt.targetX = Math.max(0.08, Math.min(0.92, nx));
          rt.targetY = Math.max(0.18, Math.min(0.88, ny));
          rt.pendingAction = null;
        }
      }}
    />
  );
}
