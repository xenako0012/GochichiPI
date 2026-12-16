import { useEffect, useRef } from "react";
import type { EggId } from "../types/game";

export type CanvasPetState = "idle" | "happy" | "eating" | "sleeping";
export type CanvasParticleType = "heart" | "star" | "water";

export type { ForestDecorations } from "../types/game";
import type { ForestDecorations } from "../types/game";

export interface CanvasParticle {
  type: CanvasParticleType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export interface ForestRuntimeState {
  pet: {
    x: number;
    y: number;
    vy: number;
    state: CanvasPetState;
    stateTimer: number;
    blinkTimer: number;
    isBlinking: boolean;
    activeSnack: string | null;
  };
  particles: CanvasParticle[];
}

interface ForestCanvasProps {
  eggId: EggId;
  stage?: number;
  isNight: boolean;
  decorations: ForestDecorations;
  hidePet?: boolean;
  runtimeRef: React.MutableRefObject<ForestRuntimeState>;
  onEnergyTick: () => void;
  onCanvasClick: (nx: number, ny: number) => void;
}

interface Firefly {
  x: number;
  y: number;
  phase: number;
  speedX: number;
  speedY: number;
}

interface Butterfly {
  x: number;
  y: number;
  phase: number;
  color: string;
}

/**
 * Motor Canvas pixel-art a pantalla completa del claro del bosque.
 * Renderiza en un buffer de baja resolución y lo escala con nearest-neighbor
 * para lograr una estética auténtica de consola retro de los 90.
 */
export function ForestCanvas({
  eggId,
  stage = 1,
  isNight,
  decorations,
  hidePet = false,
  runtimeRef,
  onEnergyTick,
  onCanvasClick,
}: ForestCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ eggId, stage, isNight, decorations, hidePet, onEnergyTick });

  useEffect(() => {
    propsRef.current = { eggId, stage, isNight, decorations, hidePet, onEnergyTick };
  }, [eggId, stage, isNight, decorations, hidePet, onEnergyTick]);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const ctx = canvasEl.getContext("2d");
    const bufCanvas = document.createElement("canvas");
    const bctx = bufCanvas.getContext("2d");
    if (!ctx || !bctx) return;

    let pixelW = 384;
    let pixelH = 216;

    const fireflies: Firefly[] = Array.from({ length: 26 }, () => ({
      x: Math.random(),
      y: 0.25 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      speedX: (Math.random() - 0.5) * 0.015,
      speedY: (Math.random() - 0.5) * 0.01,
    }));

    const butterflies: Butterfly[] = [0, 1, 2].map((i) => ({
      x: 0.3 + Math.random() * 0.4,
      y: 0.48 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
      color: i === 0 ? "#ffd166" : i === 1 ? "#ff8fab" : "#a8dadc",
    }));

    const resizeCanvas = () => {
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      pixelH = 216;
      pixelW = Math.max(260, Math.min(480, Math.round(pixelH * aspect)));
      bufCanvas.width = pixelW;
      bufCanvas.height = pixelH;
      canvasEl.width = window.innerWidth;
      canvasEl.height = window.innerHeight;
      ctx.imageSmoothingEnabled = false;
      bctx.imageSmoothingEnabled = false;
    };

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    const px = (x: number, y: number, w: number, h: number, color: string) => {
      bctx.fillStyle = color;
      bctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const drawPixelBush = (
      cx: number,
      cy: number,
      r: number,
      darkCol: string,
      midCol: string,
      lightCol: string,
    ) => {
      px(cx - r, cy - r * 0.4, r * 2, r * 0.9, darkCol);
      px(cx - r * 0.8, cy - r * 0.7, r * 1.6, r * 0.8, midCol);
      px(cx - r * 0.5, cy - r * 0.85, r, r * 0.45, lightCol);
    };

    const drawPinkFlowerCluster = (cx: number, cy: number, large: boolean) => {
      if (large) {
        px(cx - 5, cy - 2, 10, 5, "#c94a7c");
        px(cx - 4, cy - 4, 8, 7, "#f279a6");
        px(cx - 6, cy - 1, 12, 3, "#f279a6");
        px(cx - 1, cy - 1, 3, 2, "#ffd166");
        px(cx - 11, cy + 2, 5, 3, "#f279a6");
        px(cx - 9, cy + 3, 1, 1, "#ffd166");
      } else {
        const offsets = [
          [-8, 0],
          [-2, -2],
          [4, 1],
          [10, -1],
        ];
        offsets.forEach(([ox, oy]) => {
          px(cx + ox, cy + oy, 3, 2, "#f279a6");
          px(cx + ox + 1, cy + oy, 1, 1, "#ffe066");
        });
      }
    };

    const drawMushroom = (mx: number, my: number) => {
      px(mx, my + 2, 3, 4, "#e6ccb2");
      px(mx - 2, my - 1, 7, 3, "#b06c49");
      px(mx - 1, my - 2, 5, 1, "#c9825b");
      px(mx, my - 1, 1, 1, "#f5ebe0");
    };

    const drawRockCluster = (rx: number, ry: number, w: number, h: number) => {
      px(rx - w * 0.4, ry - h * 0.3, w * 0.9, h * 0.8, "#5c3c34");
      px(rx - w * 0.35, ry - h * 0.45, w * 0.75, h * 0.65, "#8c5a4c");
      px(rx - w * 0.25, ry - h * 0.5, w * 0.5, h * 0.3, "#ad7363");
    };

    const drawFallenHollowLog = (lx: number, ly: number) => {
      drawPixelBush(lx + 24, ly - 5, 16, "#24523a", "#357a4c", "#4ca658");
      for (let i = 0; i < 38; i += 1) {
        const ox = lx + i;
        const oy = ly + 8 - Math.round(i * 0.25);
        px(ox, oy, 3, 12, "#693f31");
        px(ox, oy + 1, 3, 7, "#875442");
        if (i % 6 === 0) px(ox, oy + 4, 4, 1, "#4f2e24");
      }
      px(lx + 1, ly + 8, 8, 9, "#3d221b");
      px(lx + 2, ly + 10, 5, 5, "#24130f");
    };

    const drawFramingTreeLeft = (tx: number, baseY: number) => {
      px(tx, 10, 14, baseY - 10, "#693f31");
      px(tx + 3, 10, 7, baseY - 10, "#875442");
      px(tx - 4, baseY - 6, 22, 6, "#693f31");

      const t2x = Math.round(pixelW * 0.23);
      px(t2x, 10, 13, baseY - 18, "#693f31");
      px(t2x + 3, 10, 6, baseY - 18, "#875442");
      px(t2x + 5, 48, 3, 4, "#2b1812");
    };

    const drawFramingTreeRight = (tx: number, baseY: number) => {
      px(tx, 0, 18, baseY, "#593529");
      px(tx + 4, 0, 9, baseY, "#7a4b3b");
      px(tx - 6, baseY - 8, 28, 8, "#593529");
      for (let i = 0; i < 28; i += 1) {
        px(tx - i, 24 - Math.round(i * 0.45), 4, 4, "#693f31");
      }
    };

    const drawTopCanopy = (W: number, t: number) => {
      const sway = Math.round(Math.sin(t * 1.5) * 1.2);
      for (let cx = -12; cx < W + 16; cx += 22) {
        const yOff = (cx * 5) % 9;
        px(cx + sway, -4, 28, 20 + yOff, "#1e4632");
        px(cx + 2 + sway, -2, 24, 15 + yOff, "#2f6e44");
        px(cx + 5 + sway, 0, 16, 9 + yOff * 0.6, "#4ca658");
      }
      drawPixelBush(Math.round(W * 0.18) + sway, 34, 20, "#1e4632", "#2f6e44", "#4ca658");
      drawPixelBush(Math.round(W * 0.41) - sway, 30, 16, "#1e4632", "#2f6e44", "#4ca658");
      drawPixelBush(Math.round(W * 0.59) + sway, 31, 15, "#1e4632", "#2f6e44", "#4ca658");
    };

    const drawForestBackground = (t: number, night: boolean) => {
      const W = pixelW;
      const H = pixelH;

      px(0, 0, W, H, night ? "#191d2b" : "#36394c");

      const mistColor = night ? "#21293a" : "#434a5e";
      for (let i = 0; i < W; i += 14) {
        const trunkW = 5 + ((i * 7) % 5);
        px(i, 12, trunkW, H * 0.52, mistColor);
      }

      const backTrees = [0.06, 0.16, 0.27, 0.36, 0.48, 0.56, 0.68, 0.78, 0.86, 0.94];
      backTrees.forEach((rx, idx) => {
        const tx = Math.round(rx * W);
        const tw = idx % 2 === 0 ? 7 : 5;
        const th = Math.round(H * 0.44);
        px(tx, 14, tw, th, "#59372c");
        px(tx + 1, 14, Math.max(1, tw - 3), th, "#734838");
        px(tx - 2, 14 + th - 4, tw + 4, 4, "#59372c");
      });

      const bushY = Math.round(H * 0.34);
      for (let bx = -10; bx < W + 10; bx += 16) {
        const wave = Math.sin(bx * 0.08) * 5;
        const r = 13 + ((bx * 3) % 6);
        drawPixelBush(bx, bushY + wave, r, "#24523a", "#357a4c", "#4ca658");
      }

      const grassTop = Math.round(H * 0.37);
      px(0, grassTop, W, H - grassTop, "#388e52");

      bctx.fillStyle = "#52b85c";
      bctx.beginPath();
      bctx.ellipse(W * 0.52, H * 0.64, W * 0.44, H * 0.28, -0.05, 0, Math.PI * 2);
      bctx.fill();

      bctx.fillStyle = "#68ce68";
      bctx.beginPath();
      bctx.ellipse(W * 0.53, H * 0.63, W * 0.29, H * 0.18, 0, 0, Math.PI * 2);
      bctx.fill();

      const sway = Math.round(Math.sin(t * 2.2) * 1);
      const tufts: ReadonlyArray<[number, number]> = [
        [0.24, 0.56],
        [0.32, 0.53],
        [0.41, 0.5],
        [0.61, 0.52],
        [0.71, 0.57],
        [0.28, 0.72],
        [0.43, 0.71],
        [0.57, 0.74],
        [0.68, 0.68],
        [0.36, 0.84],
        [0.5, 0.86],
        [0.62, 0.85],
        [0.21, 0.64],
        [0.75, 0.62],
      ];
      tufts.forEach(([gx, gy], idx) => {
        const x = Math.round(gx * W);
        const y = Math.round(gy * H);
        const s = idx % 2 === 0 ? sway : -sway;
        px(x - 3, y, 7, 2, "#86e374");
        px(x - 2 + s, y - 2, 2, 2, "#86e374");
        px(x + 1 + s, y - 3, 2, 3, "#9ef086");
        px(x - 4, y + 1, 8, 1, "#388e52");
      });

      drawPinkFlowerCluster(Math.round(W * 0.34), Math.round(H * 0.55), false);
      drawPinkFlowerCluster(Math.round(W * 0.59), Math.round(H * 0.83), true);

      drawRockCluster(Math.round(W * 0.81), Math.round(H * 0.42), 18, 10);
      drawMushroom(Math.round(W * 0.73), Math.round(H * 0.37));
      drawMushroom(Math.round(W * 0.75), Math.round(H * 0.38));

      drawFramingTreeLeft(Math.round(W * 0.04), Math.round(H * 0.48));
      drawFallenHollowLog(Math.round(W * 0.03), Math.round(H * 0.57));
      drawMushroom(Math.round(W * 0.18), Math.round(H * 0.47));
      drawMushroom(Math.round(W * 0.2), Math.round(H * 0.48));

      drawFramingTreeRight(Math.round(W * 0.91), Math.round(H * 0.68));
      drawTopCanopy(W, t);

      drawRockCluster(Math.round(W * 0.06), Math.round(H * 0.88), 54, 28);
      drawPixelBush(Math.round(W * 0.84), Math.round(H * 0.86), 24, "#1e4632", "#2f6e44", "#469c53");
      drawPixelBush(Math.round(W * 0.72), Math.round(H * 0.94), 20, "#1e4632", "#2f6e44", "#469c53");
      drawPixelBush(Math.round(W * 0.94), Math.round(H * 0.78), 22, "#1e4632", "#2f6e44", "#469c53");
    };

    const drawDecorations = (t: number, night: boolean, dec: ForestDecorations) => {
      const W = pixelW;
      const H = pixelH;

      if (dec.lantern) {
        const lx = Math.round(W * 0.3);
        const ly = Math.round(H * 0.62);
        px(lx, ly - 14, 2, 16, "#5c382b");
        px(lx, ly - 14, 7, 2, "#5c382b");
        px(lx + 4, ly - 12, 5, 6, "#2b2d42");
        const flicker = Math.sin(t * 10) > 0 ? "#ffd166" : "#fca311";
        px(lx + 5, ly - 11, 3, 4, flicker);
        bctx.fillStyle = night ? "rgba(255, 209, 102, 0.24)" : "rgba(255, 209, 102, 0.10)";
        bctx.beginPath();
        bctx.arc(lx + 6, ly - 9, 14, 0, Math.PI * 2);
        bctx.fill();
      }

      if (dec.picnic) {
        const bx = Math.round(W * 0.65);
        const by = Math.round(H * 0.65);
        for (let r = 0; r < 4; r += 1) {
          for (let c = 0; c < 6; c += 1) {
            const col = (r + c) % 2 === 0 ? "#e63946" : "#f1faee";
            px(bx + c * 4 - r, by + r * 3, 4, 3, col);
          }
        }
        px(bx + 10, by + 2, 4, 3, "#ffd166");
      }

      if (dec.signpost) {
        const sx = Math.round(W * 0.66);
        const sy = Math.round(H * 0.49);
        px(sx + 4, sy - 6, 2, 12, "#693f31");
        px(sx, sy - 8, 11, 5, "#a47148");
        px(sx + 2, sy - 6, 7, 1, "#4f2e24");
      }

      if (dec.apple_basket) {
        const ax = Math.round(W * 0.36);
        const ay = Math.round(H * 0.71);
        // Cesta tejida
        px(ax, ay, 12, 6, "#8c583a");
        px(ax + 1, ay + 1, 10, 4, "#b87a4b");
        px(ax + 3, ay - 3, 6, 1, "#8c583a");
        px(ax + 2, ay - 2, 1, 2, "#8c583a");
        px(ax + 9, ay - 2, 1, 2, "#8c583a");
        // Manzanas rojas y verdes
        px(ax + 2, ay - 2, 3, 3, "#e63946");
        px(ax + 5, ay - 3, 3, 3, "#52b788");
        px(ax + 7, ay - 2, 3, 3, "#e63946");
        // Abejita animada orbitando la cesta
        const bx = ax + 6 + Math.round(Math.cos(t * 3.6) * 5);
        const by = ay - 7 + Math.round(Math.sin(t * 6.2) * 2);
        px(bx, by, 3, 2, "#ffd166");
        px(bx + 1, by, 1, 2, "#2a1810");
        px(bx + 1, by - 1, 2, 1, "#f1faee");
      }

      if (dec.cheese_table) {
        const qx = Math.round(W * 0.59);
        const qy = Math.round(H * 0.71);
        // Tabla de madera
        px(qx, qy + 2, 13, 3, "#a47148");
        px(qx + 1, qy + 4, 11, 1, "#693f31");
        // Rueda de queso dorado + cuña
        px(qx + 2, qy - 2, 7, 5, "#f4a261");
        px(qx + 2, qy - 3, 7, 2, "#ffd166");
        px(qx + 4, qy - 1, 1, 1, "#d97706");
        px(qx + 7, qy, 1, 1, "#d97706");
        px(qx + 10, qy, 3, 3, "#ffd166");
      }

      if (dec.honey_jar) {
        const hx = Math.round(W * 0.72);
        const hy = Math.round(H * 0.67);
        // Tarro de miel con tapa de tela
        px(hx + 1, hy - 5, 5, 2, "#fff6e6");
        px(hx + 1, hy - 3, 5, 1, "#e63946");
        px(hx, hy - 2, 7, 6, "#f4a261");
        px(hx + 1, hy - 1, 5, 4, "#ffd166");
        if (Math.sin(t * 5) > 0.2) {
          px(hx + 2, hy - 1, 1, 1, "#ffffff");
        }
      }
    };

    const drawCreature = (t: number, speciesId: EggId, petStage = 1) => {
      const normalizedStage = Math.min(3, Math.max(1, Math.round(petStage || 1)));
      const pet = runtimeRef.current.pet;
      const cx = Math.round(pixelW * pet.x);
      const baseCy = Math.round(pixelH * pet.y);

      const idleBounce =
        pet.state === "sleeping"
          ? Math.round(Math.sin(t * 2) * 0.6)
          : Math.round(Math.sin(t * 4.5) * 1.4);
      const cy = baseCy + idleBounce + Math.round(pet.vy);

      bctx.fillStyle = "rgba(20, 48, 30, 0.38)";
      bctx.beginPath();
      bctx.ellipse(cx, baseCy + 14, 14, 4, 0, 0, Math.PI * 2);
      bctx.fill();

      const palette =
        speciesId === "huevo2"
          ? {
              outline: "#1f1221",
              dark: "#8f2550",
              main: "#c93e73",
              light: "#eb6e9c",
              accent: "#ffd166",
            }
          : speciesId === "huevo3"
            ? {
                outline: "#101a2e",
                dark: "#194378",
                main: "#2865ad",
                light: "#4e92db",
                accent: "#ffd166",
              }
            : {
                outline: "#101d21",
                dark: "#0b4752",
                main: "#0f6675",
                light: "#1c8899",
                accent: "#299c7a",
              };

      const wiggle =
        pet.state === "happy" || pet.state === "eating"
          ? Math.round(Math.sin(t * 18) * 2)
          : Math.round(Math.sin(t * 3) * 1);

      // Aura flotante de Guardián Reliquia en Etapa 3
      if (normalizedStage === 3) {
        for (let k = 0; k < 4; k += 1) {
          const ang = t * 2.4 + (k * Math.PI) / 2;
          const ox = Math.round(cx + Math.cos(ang) * 16);
          const oy = Math.round(cy - 4 + Math.sin(ang * 1.3) * 8);
          px(ox, oy, 2, 2, k % 2 === 0 ? "#ffd166" : "#fff6cc");
        }
      }

      // Rasgos propios de cada especie y su etapa evolutiva (1, 2 o 3)
      if (speciesId === "huevo1") {
        const leafSpan = normalizedStage >= 2 ? 7 : 5;
        px(cx - 5 - leafSpan + wiggle, cy - 18, leafSpan, 3, palette.outline);
        px(cx - 4 - leafSpan + wiggle, cy - 17, leafSpan - 1, 2, palette.accent);
        px(cx - 3 + wiggle, cy - 15, 2, 2, "#17614c");
        px(cx + 2 - wiggle, cy - 18, leafSpan, 3, palette.outline);
        px(cx + 2 - wiggle, cy - 17, leafSpan - 1, 2, palette.accent);
        px(cx + 1 - wiggle, cy - 15, 2, 2, "#17614c");
        px(cx - 1, cy - 14, 2, 3, palette.outline);

        if (normalizedStage === 2) {
          // Capullo floral de Florabrote
          px(cx - 3, cy - 21, 6, 4, "#ff7b89");
          px(cx - 1, cy - 20, 2, 2, "#ffd166");
        } else if (normalizedStage === 3) {
          // Corona floral dorada de Arboris
          px(cx - 5, cy - 22, 10, 4, "#f4b942");
          px(cx - 3, cy - 24, 6, 3, "#ff7b89");
          px(cx - 1, cy - 23, 2, 2, "#fff6cc");
        }
      } else if (speciesId === "huevo2") {
        const earH = normalizedStage >= 2 ? 14 : 11;
        px(cx - 8, cy - 11 - earH + wiggle, 5, earH, palette.outline);
        px(cx - 7, cy - 10 - earH + wiggle, 3, earH - 2, palette.main);
        px(cx - 6, cy - 8 - earH + wiggle, 2, earH - 5, "#ffc2d8");
        px(cx + 3, cy - 11 - earH - wiggle, 5, earH, palette.outline);
        px(cx + 4, cy - 10 - earH - wiggle, 3, earH - 2, palette.main);
        px(cx + 4, cy - 8 - earH - wiggle, 2, earH - 5, "#ffc2d8");
        if (normalizedStage >= 2) {
          // Puntas estelares doradas de Lunareja / Celestina
          px(cx - 8, cy - 12 - earH + wiggle, 4, 2, "#ffd166");
          px(cx + 4, cy - 12 - earH - wiggle, 4, 2, "#ffd166");
        }
        if (normalizedStage === 3) {
          // Diadema de media luna de Celestina
          px(cx - 3, cy - 23, 6, 2, "#ffd166");
          px(cx - 4, cy - 21, 2, 2, "#ffd166");
          px(cx + 2, cy - 21, 2, 2, "#ffd166");
        }
        px(cx + 5, cy - 13, 4, 3, palette.accent);
      } else {
        if (normalizedStage === 1) {
          // Antena estelar de Cometín
          px(cx - 1, cy - 18, 2, 7, palette.outline);
          px(cx - 3 + wiggle, cy - 21, 6, 3, palette.accent);
          px(cx - 1 + wiggle, cy - 22, 2, 5, palette.accent);
        } else if (normalizedStage === 2) {
          // Doble antena en V de Astrolín
          px(cx - 5, cy - 18, 2, 7, palette.outline);
          px(cx + 3, cy - 18, 2, 7, palette.outline);
          px(cx - 7 + wiggle, cy - 21, 4, 3, "#ffd166");
          px(cx + 3 - wiggle, cy - 21, 4, 3, "#ffd166");
        } else {
          // Anillo orbital y estrella maestra de Cosmorion
          px(cx - 9, cy - 20, 18, 2, "#f4b942");
          px(cx - 2, cy - 24, 4, 4, "#fff6cc");
          px(cx - 1, cy - 18, 2, 7, palette.outline);
        }
      }

      // Manto lateral en Etapa 3
      if (normalizedStage === 3) {
        const capeCol = speciesId === "huevo1" ? "#299c7a" : speciesId === "huevo2" ? "#ffd166" : "#f4b942";
        px(cx - 14, cy - 2, 4, 10, capeCol);
        px(cx + 10, cy - 2, 4, 10, capeCol);
      }

      // Cuerpo redondeado pixelado
      px(cx - 8, cy - 11, 16, 20, palette.outline);
      px(cx - 10, cy - 9, 20, 16, palette.outline);
      px(cx - 11, cy - 6, 22, 10, palette.outline);

      px(cx - 7, cy - 10, 14, 18, palette.main);
      px(cx - 9, cy - 8, 18, 14, palette.main);
      px(cx - 10, cy - 5, 20, 8, palette.main);

      px(cx - 6, cy - 9, 12, 3, palette.light);
      px(cx - 8, cy + 4, 16, 3, palette.dark);

      if (speciesId === "huevo3" && normalizedStage >= 2) {
        // Visor táctico dorado de Astrolín / Cosmorion
        px(cx - 8, cy - 7, 16, 2, "#ffd166");
      }
      if (normalizedStage >= 2) {
        // Collar / bufanda evolucionada
        const neckCol = speciesId === "huevo1" ? "#299c7a" : "#ffd166";
        px(cx - 9, cy + 4, 18, 3, neckCol);
        if (speciesId === "huevo3" || normalizedStage === 3) {
          px(cx + 7, cy + 6, 6, 3, neckCol);
        }
      } else if (speciesId === "huevo3") {
        // Bufanda de explorador etapa 1
        px(cx - 9, cy + 4, 18, 3, palette.accent);
        px(cx + 7, cy + 6, 5, 3, palette.accent);
      }

      const armOffset = pet.state === "happy" ? -2 : 0;
      px(cx - 12, cy - 1 + armOffset, 2, 4, palette.outline);
      px(cx + 10, cy - 1 + armOffset, 2, 4, palette.outline);

      px(cx - 7, cy + 9, 4, 3, palette.outline);
      px(cx + 3, cy + 9, 4, 3, palette.outline);

      // Expresión facial
      if (pet.state === "sleeping") {
        px(cx - 6, cy - 1, 3, 1, palette.outline);
        px(cx + 3, cy - 1, 3, 1, palette.outline);
        const zOff = Math.round((t * 8) % 10);
        px(cx + 12, cy - 12 - zOff, 3, 1, "#eef4f2");
        px(cx + 13, cy - 11 - zOff, 1, 1, "#eef4f2");
        px(cx + 12, cy - 10 - zOff, 3, 1, "#eef4f2");
      } else if (pet.state === "happy" || pet.state === "eating") {
        px(cx - 6, cy - 2, 1, 1, palette.outline);
        px(cx - 5, cy - 3, 1, 1, palette.outline);
        px(cx - 4, cy - 2, 1, 1, palette.outline);

        px(cx + 3, cy - 2, 1, 1, palette.outline);
        px(cx + 4, cy - 3, 1, 1, palette.outline);
        px(cx + 5, cy - 2, 1, 1, palette.outline);

        px(cx - 1, cy + 1, 3, 2, "#e56b6f");
      } else if (pet.isBlinking) {
        px(cx - 6, cy - 1, 3, 1, palette.outline);
        px(cx + 3, cy - 1, 3, 1, palette.outline);
        px(cx - 1, cy + 1, 2, 1, palette.outline);
      } else {
        px(cx - 6, cy - 2, 2, 3, palette.outline);
        px(cx + 4, cy - 2, 2, 3, palette.outline);
        px(cx - 1, cy + 1, 2, 1, palette.outline);
      }

      px(cx - 8, cy + 1, 2, 1, "#e56b6f");
      px(cx + 6, cy + 1, 2, 1, "#e56b6f");

      if (pet.activeSnack) {
        const sx = cx + 14;
        const chewBob = pet.state === "eating" ? Math.round(Math.sin(t * 14) * 1) : 0;
        const sy = baseCy + 7 + chewBob;
        const timer = pet.stateTimer;

        if (pet.activeSnack === "manzana_claro") {
          // 3 etapas de mordisco: entera -> mordida -> corazón
          if (timer > 1.35) {
            px(sx, sy, 6, 6, "#e63946");
            px(sx + 2, sy - 2, 2, 2, "#52b788");
            px(sx + 1, sy + 1, 1, 1, "#ffb3c1");
          } else if (timer > 0.65) {
            px(sx, sy, 5, 6, "#e63946");
            px(sx + 3, sy + 1, 3, 3, "#fae4c2");
            px(sx + 2, sy - 2, 2, 2, "#52b788");
          } else {
            px(sx + 1, sy, 3, 1, "#e63946");
            px(sx + 2, sy + 1, 1, 4, "#fae4c2");
            px(sx + 1, sy + 5, 3, 1, "#e63946");
            px(sx + 2, sy - 2, 1, 2, "#52b788");
          }
        } else if (pet.activeSnack === "platano_dulce") {
          // 3 etapas: plátano entero -> pelado -> cáscara
          if (timer > 1.35) {
            px(sx, sy + 2, 2, 4, "#ffd166");
            px(sx + 2, sy, 3, 4, "#ffd166");
            px(sx + 4, sy - 1, 1, 2, "#52b788");
          } else if (timer > 0.65) {
            px(sx + 1, sy, 3, 4, "#fff6e6");
            px(sx, sy + 3, 5, 3, "#ffd166");
          } else {
            px(sx, sy + 4, 6, 2, "#ffd166");
            px(sx + 2, sy + 2, 2, 2, "#e09f3e");
          }
        } else if (pet.activeSnack === "onigiri_bosque") {
          px(sx + 2, sy - 1, 3, 2, "#fff8f0");
          px(sx + 1, sy + 1, 5, 2, "#fff8f0");
          px(sx, sy + 3, 7, 3, "#fff8f0");
          px(sx + 2, sy + 4, 3, 2, "#1d2d44");
        } else if (pet.activeSnack === "sopa_letras") {
          px(sx, sy + 2, 8, 4, "#c8401e");
          px(sx + 1, sy + 1, 6, 2, "#ffd166");
          px(sx + 2, sy + 1, 1, 1, "#e63946");
          px(sx + 5, sy + 1, 1, 1, "#2a9d8f");
          const steamY = sy - 2 - Math.round((t * 4) % 3);
          px(sx + 2, steamY, 1, 2, "#ffffff");
          px(sx + 5, steamY - 1, 1, 2, "#ffffff");
        } else if (pet.activeSnack === "tortitas_miel") {
          px(sx, sy + 4, 7, 2, "#d97706");
          px(sx, sy + 2, 7, 2, "#f4a261");
          px(sx, sy, 7, 2, "#e9c46a");
          px(sx + 2, sy - 1, 3, 1, "#fff6cc");
        } else if (pet.activeSnack === "burger_estrella") {
          px(sx + 3, sy - 3, 1, 2, "#ffd166");
          px(sx + 1, sy - 1, 5, 2, "#e09f3e");
          px(sx, sy + 1, 7, 1, "#52b788");
          px(sx, sy + 2, 7, 2, "#6f1d1b");
          px(sx + 1, sy + 2, 5, 1, "#ffd166");
          px(sx + 1, sy + 4, 5, 2, "#e09f3e");
        } else if (pet.activeSnack === "te_hojas") {
          px(sx + 1, sy + 1, 5, 5, "#f1faee");
          px(sx + 2, sy + 1, 3, 2, "#52b788");
          px(sx + 6, sy + 2, 1, 3, "#f1faee");
          px(sx + 3, sy - 2 - Math.round((t * 3) % 2), 1, 2, "#ffffff");
        } else if (pet.activeSnack === "pastel_musgo") {
          px(sx, sy + 2, 7, 4, "#f4a261");
          px(sx, sy, 7, 2, "#fff6e6");
          px(sx + 2, sy - 1, 2, 2, "#e63946");
        } else {
          px(sx, sy, 5, 5, "#e63946");
          px(sx + 1, sy - 1, 3, 1, "#2a9d8f");
          px(sx + 1, sy + 1, 1, 1, "#ffd166");
        }
      }
    };

    const updateAndDrawLife = (dt: number, t: number, night: boolean) => {
      const W = pixelW;
      const H = pixelH;

      if (night) {
        bctx.fillStyle = "rgba(13, 21, 38, 0.44)";
        bctx.fillRect(0, 0, W, H);
      } else {
        const grad = bctx.createLinearGradient(0, 0, W * 0.7, H * 0.8);
        grad.addColorStop(0, "rgba(255, 248, 214, 0.14)");
        grad.addColorStop(1, "rgba(255, 248, 214, 0)");
        bctx.fillStyle = grad;
        bctx.fillRect(0, 0, W, H);
      }

      if (!night) {
        butterflies.forEach((b, i) => {
          b.phase += dt * 4;
          b.x += Math.sin(t * 0.9 + i) * dt * 0.035;
          b.y += Math.cos(t * 1.4 + i) * dt * 0.025;
          const bx = Math.round(b.x * W);
          const by = Math.round(b.y * H);
          const wing = Math.sin(t * 16 + i) > 0 ? 2 : 1;
          px(bx - wing, by, wing, 2, b.color);
          px(bx + 1, by, wing, 2, b.color);
        });
      }

      fireflies.forEach((f) => {
        f.phase += dt * 3;
        f.x += f.speedX * dt;
        f.y += f.speedY * dt;
        if (f.x < 0.05) f.x = 0.95;
        if (f.x > 0.95) f.x = 0.05;
        if (f.y < 0.2) f.y = 0.85;
        if (f.y > 0.88) f.y = 0.25;

        const alpha = (Math.sin(f.phase) + 1) * 0.5;
        if (!night && alpha < 0.65) return;

        const fx = Math.round(f.x * W);
        const fy = Math.round(f.y * H);
        bctx.fillStyle = night
          ? `rgba(217, 255, 112, ${0.35 + alpha * 0.65})`
          : `rgba(255, 250, 205, ${alpha * 0.55})`;
        bctx.fillRect(fx, fy, night ? 2 : 1, night ? 2 : 1);
      });

      const particles = runtimeRef.current.particles;
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        const pxX = Math.round(p.x * W);
        const pxY = Math.round(p.y * H);
        if (p.type === "heart") {
          px(pxX - 1, pxY, 1, 1, "#ff4d6d");
          px(pxX + 1, pxY, 1, 1, "#ff4d6d");
          px(pxX - 2, pxY + 1, 5, 1, "#ff4d6d");
          px(pxX - 1, pxY + 2, 3, 1, "#ff4d6d");
          px(pxX, pxY + 3, 1, 1, "#ff4d6d");
        } else if (p.type === "star") {
          px(pxX, pxY - 1, 1, 3, "#ffd166");
          px(pxX - 1, pxY, 3, 1, "#ffd166");
        } else {
          px(pxX, pxY, 2, 2, "#4cc9f0");
        }
      }
    };

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;
      const {
        eggId: currentEggId,
        stage: currentStage,
        isNight: night,
        decorations: dec,
        hidePet: shouldHidePet,
        onEnergyTick: tickEnergy,
      } = propsRef.current;

      const pet = runtimeRef.current.pet;
      pet.blinkTimer += dt;
      if (pet.blinkTimer > 3.4) {
        pet.isBlinking = true;
        if (pet.blinkTimer > 3.56) {
          pet.isBlinking = false;
          pet.blinkTimer = 0;
        }
      }

      if (pet.stateTimer > 0) {
        pet.stateTimer -= dt;
        if (pet.state === "happy") {
          pet.vy = -Math.abs(Math.sin(t * 14)) * 6;
        }
        if (pet.stateTimer <= 0) {
          pet.vy = 0;
          pet.activeSnack = null;
          pet.state = night ? "sleeping" : "idle";
        }
      } else {
        pet.state = night ? "sleeping" : "idle";
      }

      if (pet.state === "sleeping" && Math.random() < dt * 0.8) {
        tickEnergy();
      }

      bctx.clearRect(0, 0, pixelW, pixelH);
      drawForestBackground(t, night);
      drawDecorations(t, night, dec);
      if (!shouldHidePet) {
        drawCreature(t, currentEggId, currentStage);
      }
      updateAndDrawLife(dt, t, night);

      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
      ctx.drawImage(bufCanvas, 0, 0, canvasEl.width, canvasEl.height);

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resizeCanvas);
    };
  }, [runtimeRef]);

  return (
    <canvas
      ref={canvasRef}
      id="forestCanvas"
      onClick={(event) => {
        const nx = event.clientX / Math.max(1, window.innerWidth);
        const ny = event.clientY / Math.max(1, window.innerHeight);
        onCanvasClick(nx, ny);
      }}
      aria-label="Claro del bosque interactivo de RelicPocket"
    />
  );
}

export default ForestCanvas;
