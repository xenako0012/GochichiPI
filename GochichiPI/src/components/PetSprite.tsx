import type { ReactElement } from "react";
import type { EggId, PetMood } from "../types/game";

// Cada fila es una línea de píxeles; cada carácter se traduce a un color de la paleta.
// "." deja el píxel transparente (o conserva el cuerpo cuando se dibuja la cara encima).
type PixelRows = readonly string[];

interface SpeciesSprite {
  body: PixelRows;
  faceOffset: { x: number; y: number };
  palette: Record<string, string>;
}

const OUTLINE = "var(--mascota-outline)";
const HIGHLIGHT = "var(--console-highlight)";
const CHEEK = "color-mix(in srgb, var(--accent-tertiary) 72%, transparent)";

// Tonos derivados del color de la mascota: luz, sombra y detalles propios de cada especie.
const body = (eggId: EggId) => `var(--mascota-${eggId})`;
const light = (eggId: EggId) => `color-mix(in srgb, var(--mascota-${eggId}) 55%, #ffffff)`;
const shade = (eggId: EggId) => `color-mix(in srgb, var(--mascota-${eggId}) 68%, var(--mascota-outline))`;

/**
 * Siluetas de 20x20 píxeles. Las tres especies tienen forma distinta:
 * - huevo1 (Brotito): cuerpo redondo con un brote de hojas sobre la cabeza.
 * - huevo2 (Orejitas): conejita de orejas largas, interior rosa, lazo y patitas.
 * - huevo3 (Cometín): explorador con antena estelar y bufanda ondeando.
 */
const SPRITES: Record<EggId, SpeciesSprite> = {
  huevo1: {
    body: [
      "......aa....aa......",
      ".....aaaa..aaaa.....",
      "......aaa.aaa.......",
      "........oo..........",
      "......oooooooo......",
      "....oollbbbbbboo....",
      "...olllbbbbbbbbbo...",
      "..olbbbbbbbbbbbbbo..",
      "..obbbbbbbbbbbbbbo..",
      ".obbbbbbbbbbbbbbbbo.",
      ".obbbbbbbbbbbbbbbbo.",
      ".obbbbbbbbbbbbbbbbo.",
      ".obbbbbbbbbbbbbbbso.",
      ".obbbbbbbbbbbbbbsso.",
      "..obbbbbbbbbbbbsso..",
      "..osbbbbbbbbbbssso..",
      "...ossbbbbbbbssso...",
      "....oossssssssoo....",
      "....oo..oooo..oo....",
      "....................",
    ],
    faceOffset: { x: 5, y: 9 },
    palette: {
      o: OUTLINE,
      b: body("huevo1"),
      l: light("huevo1"),
      s: shade("huevo1"),
      a: "color-mix(in srgb, var(--mascota-huevo1) 78%, var(--mascota-outline))",
    },
  },
  huevo2: {
    body: [
      "...ooo........ooo...",
      "..oabo........obao..",
      "..oabo........obao..",
      "..oabo........obao..",
      "..oabo........obao..",
      "..oabbokk..kkobbao..",
      "...obboooooooobbo...",
      "..obllbbbbbbbbbbbo..",
      ".obllbbbbbbbbbbbbbo.",
      ".oblbbbbbbbbbbbbbbo.",
      ".obbbbbbbbbbbbbbbbo.",
      ".obbbbbbbbbbbbbbbbo.",
      ".obbbbbbbbbbbbbbbso.",
      "..obbbbbbbbbbbbbso..",
      "..obbbbbbbbbbbbsso..",
      "...obbbbbbbbbbsso...",
      "...oabbbbbbbbbbao...",
      "....oossssssssoo....",
      "....oo........oo....",
      "....................",
    ],
    faceOffset: { x: 5, y: 9 },
    palette: {
      o: OUTLINE,
      b: body("huevo2"),
      l: light("huevo2"),
      s: shade("huevo2"),
      a: "color-mix(in srgb, var(--mascota-huevo2) 45%, #ffffff)",
      k: "var(--accent-secondary)",
    },
  },
  huevo3: {
    body: [
      ".........k..........",
      "........kkk.........",
      ".........k..........",
      ".........o..........",
      ".........o..........",
      ".....oooooooooo.....",
      "....obllbbbbbbbo....",
      "...obllbbbbbbbbbo...",
      "..obbbbbbbbbbbbbbo..",
      ".obbbbbbbbbbbbbbbbo.",
      ".obbbbbbbbbbbbbbbbo.",
      ".obbbbbbbbbbbbbbbso.",
      ".obbbbbbbbbbbbbbsso.",
      "..okkkkkkkkkkkkkko..",
      "..okkkkkkkkkkkkkkokk",
      "...osbbbbbbbbbsso.kk",
      "....ossssssssso.....",
      ".....oo......oo.....",
      "....................",
      "....................",
    ],
    faceOffset: { x: 5, y: 8 },
    palette: {
      o: OUTLINE,
      b: body("huevo3"),
      l: light("huevo3"),
      s: shade("huevo3"),
      k: "var(--accent-secondary)",
    },
  },
};

// Expresiones de 10x4 píxeles que se superponen al cuerpo según el estado de ánimo.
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

/** Convierte filas de caracteres en rectángulos SVG, agrupando píxeles iguales consecutivos. */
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
  mood: PetMood;
  isBlinking?: boolean;
  className?: string;
  label: string;
}

/** Criatura pixel art: la silueta depende de la especie y la cara del estado de ánimo. */
export function PetSprite({ eggId, mood, isBlinking = false, className, label }: PetSpriteProps) {
  const sprite = SPRITES[eggId];
  const faceKey = mood === "idle" && isBlinking ? "blink" : mood;

  return (
    <svg
      viewBox="0 0 20 20"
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
