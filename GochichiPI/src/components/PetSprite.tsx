import type { ReactElement } from "react";
import type { EggId, PetMood } from "../types/game";
import type { PetStage } from "../utils/evolution";

type PixelRows = readonly string[];

interface SpeciesSprite {
  body: PixelRows;
  faceOffset: { x: number; y: number };
  palette: Record<string, string>;
}

const OUTLINE = "var(--mascota-outline)";
const HIGHLIGHT = "var(--console-highlight)";
const CHEEK = "color-mix(in srgb, var(--accent-tertiary) 72%, transparent)";
const GOLD = "#f4b942";
const CORAL = "#ff7b89";

const body = (eggId: EggId) => `var(--mascota-${eggId})`;
const light = (eggId: EggId) => `color-mix(in srgb, var(--mascota-${eggId}) 55%, #ffffff)`;
const shade = (eggId: EggId) => `color-mix(in srgb, var(--mascota-${eggId}) 68%, var(--mascota-outline))`;

function makePalette(eggId: EggId): Record<string, string> {
  return {
    o: OUTLINE,
    b: body(eggId),
    l: light(eggId),
    s: shade(eggId),
    a:
      eggId === "huevo1"
        ? "color-mix(in srgb, var(--mascota-huevo1) 78%, var(--mascota-outline))"
        : eggId === "huevo2"
          ? "color-mix(in srgb, var(--mascota-huevo2) 45%, #ffffff)"
          : "var(--accent-secondary)",
    k: "var(--accent-secondary)",
    g: GOLD,
    f: CORAL,
    w: "#ffffff",
  };
}

/**
 * Siluetas de 22x22 píxeles para las 3 especies × 3 etapas evolutivas (9 formas distintas).
 */
const SPRITES_BY_STAGE: Record<EggId, Record<PetStage, SpeciesSprite>> = {
  huevo1: {
    // Etapa 1: Brotito (brote tierno)
    1: {
      body: [
        "......................",
        ".......aa....aa.......",
        "......aaaa..aaaa......",
        ".......aaa.aaa........",
        ".........oo...........",
        ".......oooooooo.......",
        ".....oollbbbbbboo.....",
        "....olllbbbbbbbbbo....",
        "...olbbbbbbbbbbbbbo...",
        "...obbbbbbbbbbbbbbo...",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbso..",
        "..obbbbbbbbbbbbbbsso..",
        "...obbbbbbbbbbbbsso...",
        "...osbbbbbbbbbbssso...",
        "....ossbbbbbbbssso....",
        ".....oossssssssoo.....",
        ".....oo..oooo..oo.....",
        "......................",
        "......................",
      ],
      faceOffset: { x: 6, y: 10 },
      palette: makePalette("huevo1"),
    },
    // Etapa 2: Florabrote (hojas dobles + capullo floral coral/dorado + collar de hojas)
    2: {
      body: [
        ".........ffff.........",
        ".....aaa.fggf.aaa.....",
        "....aaaaa.ff.aaaaa....",
        ".....aaaa.oo.aaaa.....",
        ".......oooooooo.......",
        ".....oolllbbbbboo.....",
        "....olllbbbbbbbbbo....",
        "...olbbbbbbbbbbbbbo...",
        "..olbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbso..",
        "..obbbbbbbbbbbbbbsso..",
        "..oaakkaaaaaaakkaaao..",
        "...oaaabbbbbbbbaaao...",
        "...osbbbbbbbbbbbssso..",
        "....ossbbbbbbbbssso...",
        ".....oossssssssssoo...",
        ".....ooo......ooo.....",
        "......................",
        "......................",
        "......................",
      ],
      faceOffset: { x: 6, y: 8 },
      palette: makePalette("huevo1"),
    },
    // Etapa 3: Arboris (corona arbórea dorada con flor abierta, manto real y polen flotante)
    3: {
      body: [
        "........ff..ff........",
        "..g...aaafggfaaa...g..",
        ".....aaaaagggaaaaa....",
        "......aaaoooooaaa.....",
        ".g....ooggbbbggoo...g.",
        ".....oolllbbbbbboo....",
        "....olllbbbbbbbbbbo...",
        "...olbbbbbbbbbbbbbbo..",
        "..olbbbbbbbbbbbbbbbbo.",
        "..obbbbbbbbbbbbbbbbbo.",
        "..obbbbbbbbbbbbbbbbbo.",
        ".oobbbbbbbbbbbbbbbbsoo",
        "oaobbbbbbbbbbbbbbbsoao",
        "oaaooggggggggggggooaa.",
        "oaaosbbbbbbbbbbbbsaao.",
        ".ooosbbbbbbbbbbbbsoo..",
        "...ossbbbbbbbbbbssso..",
        "....oosssssssssssoo...",
        "....ooo..oooo..ooo....",
        "......................",
        "......................",
        "......................",
      ],
      faceOffset: { x: 6, y: 8 },
      palette: makePalette("huevo1"),
    },
  },
  huevo2: {
    // Etapa 1: Orejitas
    1: {
      body: [
        "......................",
        "....ooo........ooo....",
        "...oabo........obao...",
        "...oabo........obao...",
        "...oabo........obao...",
        "...oabo........obao...",
        "...oabbokk..kkobbao...",
        "....obboooooooobbo....",
        "...obllbbbbbbbbbbbo...",
        "..obllbbbbbbbbbbbbbo..",
        "..oblbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbso..",
        "...obbbbbbbbbbbbbso...",
        "...obbbbbbbbbbbbsso...",
        "....obbbbbbbbbbsso....",
        "....oabbbbbbbbbbao....",
        ".....oossssssssoo.....",
        ".....oo........oo.....",
        "......................",
        "......................",
      ],
      faceOffset: { x: 6, y: 10 },
      palette: makePalette("huevo2"),
    },
    // Etapa 2: Lunareja (orejas aladas con puntas doradas, lazo doble y cascabel)
    2: {
      body: [
        "..ggo............ogg..",
        "..ogbo..........obgo..",
        "..oabo..........obao..",
        "..oabo..........obao..",
        "...oabo........obao...",
        "...oabbokk..kkobbao...",
        "....obboooooooobbo....",
        "...obllbbbbbbbbbbbo...",
        "..obllbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbso..",
        "..obbbbbbbbbbbbbbsso..",
        "...okkkkkggggkkkkko...",
        "...osbbbbbgwggbbbso...",
        "...osbbbbbbbbbbbbsso..",
        "....oabbbbbbbbbbbao...",
        ".....oossssssssssoo...",
        ".....ooo........ooo...",
        "......................",
        "......................",
        "......................",
      ],
      faceOffset: { x: 6, y: 9 },
      palette: makePalette("huevo2"),
    },
    // Etapa 3: Celestina (diadema de media luna dorada, alas de oreja y manto estelar)
    3: {
      body: [
        ".ggo.....gggg.....ogg.",
        ".ogbo...gg..gg...obgo.",
        ".oabo....gggg....obao.",
        "..oabo....gg....obao..",
        "..oabbo..oooo..obbao..",
        "...oabbokkkkkkobbao...",
        "....obboooooooobbo....",
        "...obllbbbbbbbbbbbo...",
        "..obllbbbbbbbbbbbbbo..",
        ".oobbbbbbbbbbbbbbbboo.",
        "okobbbbbbbbbbbbbbbboko",
        "okobbbbbbbbbbbbbbbbsko",
        "okooggggggggggggggooko",
        ".oosbbbbbbgwggbbbbsoo.",
        "..osbbbbbbbbbbbbbbso..",
        "...osbbbbbbbbbbbbsso..",
        "...oabbbbbbbbbbbbbao..",
        "....oosssssssssssoo...",
        "....ooo........ooo....",
        "......................",
        "......................",
        "......................",
      ],
      faceOffset: { x: 6, y: 8 },
      palette: makePalette("huevo2"),
    },
  },
  huevo3: {
    // Etapa 1: Cometín
    1: {
      body: [
        "......................",
        "..........k...........",
        ".........kkk..........",
        "..........k...........",
        "..........o...........",
        "..........o...........",
        "......oooooooooo......",
        ".....obllbbbbbbbo.....",
        "....obllbbbbbbbbbo....",
        "...obbbbbbbbbbbbbbo...",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbso..",
        "..obbbbbbbbbbbbbbsso..",
        "...okkkkkkkkkkkkkko...",
        "...okkkkkkkkkkkkkkokk.",
        "....osbbbbbbbbbsso.kk.",
        ".....ossssssssso......",
        "......oo......oo......",
        "......................",
        "......................",
        "......................",
      ],
      faceOffset: { x: 6, y: 9 },
      palette: makePalette("huevo3"),
    },
    // Etapa 2: Astrolín (doble antena en V, banda visor dorada y capa ondeante)
    2: {
      body: [
        "....g............g....",
        "...ggg..........ggg...",
        "....o............o....",
        ".....o..........o.....",
        "......oooooooooo......",
        ".....obllbbbbbbbo.....",
        "....obggggggggggbo....",
        "...obbbbbbbbbbbbbbo...",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbso..",
        "..obbbbbbbbbbbbbbsso..",
        "...okkkkkkkkkkkkkkko..",
        "..kkokkkkkkkkkkkkkkokk",
        ".kkkosbbbbbbbbbbbssokk",
        ".kk..osbbbbbbbbbsso.kk",
        "......oossssssssoo....",
        "......ooo......ooo....",
        "......................",
        "......................",
        "......................",
        "......................",
      ],
      faceOffset: { x: 6, y: 8 },
      palette: makePalette("huevo3"),
    },
    // Etapa 3: Cosmorion (anillo orbital dorado, estrella maestra, hombreras y manto cósmico)
    3: {
      body: [
        "..........gg..........",
        "....gggggggggggggg....",
        "...gg....gggg....gg...",
        "..........oo..........",
        "......oooooooooo......",
        "....oobllbbbbbbboo....",
        "...oobggggwwwwggboo...",
        "..oobbbbbbbbbbbbbboo..",
        "..obbbbbbbbbbbbbbbbo..",
        "..obbbbbbbbbbbbbbbbo..",
        ".gobbbbbbbbbbbbbbbbsg.",
        "ggobbbbbbbbbbbbbbbssgg",
        "ggookkkkkkkkkkkkkkoogg",
        ".kkokkkkkkkkkkkkkkokk.",
        "kkkosbbbbbbbbbbbbssokk",
        "kkk.osbbbbbbbbbbbsokkk",
        "kk...oossssssssssoo.kk",
        "......ooo......ooo....",
        "......................",
        "......................",
        "......................",
        "......................",
      ],
      faceOffset: { x: 6, y: 8 },
      palette: makePalette("huevo3"),
    },
  },
};

const FACES: Record<PetMood | "blink", PixelRows> = {
  idle: [".we....we.", ".ee....ee.", "c..e..e..c", "....ee...."],
  blink: ["..........", ".ee....ee.", "c..e..e..c", "....ee...."],
  happy: ["..e....e..", ".e.e..e.e.", "c..eeee..c", "....ee...."],
  play: ["..e....e..", ".e.e..e.e.", "c..eeee..c", "....cc...."],
  clean: ["..e....e..", ".e.e..e.e.", "c...ee...c", ".........."],
  feed: ["..........", ".ee....ee.", "c..eeee..c", "...eeee..."],
  sleep: ["..........", "eee....eee", "c........c", "....ee...."],
};

const FACE_PALETTE: Record<string, string> = { e: OUTLINE, w: HIGHLIGHT, c: CHEEK };

function renderPixels(
  rows: PixelRows,
  offsetX: number,
  offsetY: number,
  palette: Record<string, string>,
  keyPrefix: string,
): ReactElement[] {
  const rects: ReactElement[] = [];

  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const char = row[x];
      if (char === ".") {
        x += 1;
        continue;
      }

      let end = x + 1;
      while (end < row.length && row[end] === char) end += 1;

      const fill = palette[char];
      if (fill) {
        rects.push(
          <rect
            key={`${keyPrefix}-${y}-${x}`}
            x={offsetX + x}
            y={offsetY + y}
            width={end - x}
            height={1}
            fill={fill}
          />,
        );
      }
      x = end;
    }
  });

  return rects;
}

interface PetSpriteProps {
  eggId: EggId;
  stage?: number;
  mood: PetMood;
  isBlinking?: boolean;
  className?: string;
  label: string;
}

/** Criatura pixel art: silueta según especie + etapa evolutiva (1..3) y rostro según estado de ánimo. */
export function PetSprite({
  eggId,
  stage = 1,
  mood,
  isBlinking = false,
  className,
  label,
}: PetSpriteProps) {
  const normalizedStage = (Math.min(3, Math.max(1, Math.round(stage || 1))) as PetStage);
  const sprite = SPRITES_BY_STAGE[eggId]?.[normalizedStage] ?? SPRITES_BY_STAGE.huevo1[1];
  const faceKey = mood === "idle" && isBlinking ? "blink" : mood;

  return (
    <svg
      viewBox="0 0 22 22"
      shapeRendering="crispEdges"
      className={className}
      role="img"
      aria-label={label}
    >
      {renderPixels(sprite.body, 0, 0, sprite.palette, "body")}
      {renderPixels(FACES[faceKey], sprite.faceOffset.x, sprite.faceOffset.y, FACE_PALETTE, "face")}
    </svg>
  );
}

export default PetSprite;
