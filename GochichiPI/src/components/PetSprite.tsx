import { useState, type CSSProperties } from "react";
import type { EggId, PetMood } from "../types/game";
import {
  getPetSpriteDimensions,
  getPetSpriteSheetSrc,
  getPetSpriteSrc,
} from "../utils/petSprites";

interface PetSpriteProps {
  eggId: EggId;
  stage?: number;
  mood: PetMood;
  /** idle (respira), walk (pasos rápidos) o cheer (saltitos de alegría). */
  animation?: "idle" | "walk" | "cheer";
  isBlinking?: boolean;
  className?: string;
  label: string;
}

/** Escala dentro de la caja según etapa (1..3): la criatura crece visiblemente al evolucionar. */
const STAGE_SCALE: Record<number, number> = { 1: 0.86, 2: 0.94, 3: 1 };

/**
 * Mascota renderizada en Pixel Art auténtico de 16 bits con animación por
 * fotogramas escalonados (`steps(4, end)`) sobre hojas `*-sheet.png`.
 *
 * - Cada especie anima su propia anatomía en píxeles enteros: aleteo de
 *   élitros y destello de cuernos en el escarabajo; balanceo floral y pulso de
 *   pétalos en el conejo-flor; propulsión de campana y ondulación sinusoidal
 *   de tentáculos en la medusa.
 * - Incluye fallback automático al sprite pixel-art estático si la hoja aún no
 *   está disponible y respeta `prefers-reduced-motion`.
 */
export function PetSprite({
  eggId,
  stage = 1,
  mood,
  animation = "idle",
  isBlinking = false,
  className,
  label,
}: PetSpriteProps) {
  const normalizedStage = Math.min(3, Math.max(1, Math.round(stage || 1)));
  const scale = STAGE_SCALE[normalizedStage];
  const dims = getPetSpriteDimensions(eggId, normalizedStage);
  const sheetSrc = getPetSpriteSheetSrc(eggId, normalizedStage);
  const staticSrc = getPetSpriteSrc(eggId, normalizedStage);
  const [failedSheetKey, setFailedSheetKey] = useState<string | null>(null);
  const useStaticFallback = failedSheetKey === sheetSrc;

  const sleeping = mood === "sleep";
  const cheerful = mood === "happy" || mood === "play";
  const feeding = mood === "feed";
  const cleaning = mood === "clean";

  const stripMoodClass = sleeping
    ? "pet-pixel-strip--sleep"
    : animation === "walk"
      ? "pet-pixel-strip--walk"
      : cheerful
      ? "pet-pixel-strip--cheerful"
      : feeding
        ? "pet-pixel-strip--feed"
        : cleaning
          ? "pet-pixel-strip--clean"
          : "";

  const motionClass = sleeping
    ? ""
    : animation === "walk"
      ? "pet-pixel-motion--walk"
      : animation === "cheer" || cheerful
      ? "pet-pixel-motion--cheerful"
      : feeding
        ? "pet-pixel-motion--feed"
        : eggId === "huevo3"
          ? "pet-pixel-motion--medusa"
          : "";

  const viewportStyle: CSSProperties = {
    ["--pet-aspect" as string]: (dims.w / dims.h).toFixed(4),
    transform: `scale(${scale})${
      isBlinking && !sleeping ? " scaleY(0.95)" : ""
    }`,
    opacity: sleeping ? 0.92 : 1,
  };

  return (
    <span
      className={`relative inline-flex shrink-0 items-end justify-center [container-type:size] ${className ?? ""}`}
      role="img"
      aria-label={label}
    >
      {useStaticFallback ? (
        <img
          src={staticSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`h-full w-full object-contain [image-rendering:pixelated] [filter:drop-shadow(0_2px_0_rgba(16,24,32,0.34))] ${motionClass}`}
          style={{
            transform: `scale(${scale})${isBlinking && !sleeping ? " scaleY(0.95)" : ""}`,
            transformOrigin: "50% 100%",
            opacity: sleeping ? 0.92 : 1,
          }}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`pet-pixel-viewport ${motionClass}`}
          style={viewportStyle}
        >
          <img
            src={sheetSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            onError={() => setFailedSheetKey(sheetSrc)}
            className={`pet-pixel-strip ${stripMoodClass}`}
          />
        </span>
      )}

      {/* Corazón en pixel art 8x7 para alegría / juego / mimos */}
      {cheerful && (
        <svg
          aria-hidden="true"
          viewBox="0 0 9 8"
          shapeRendering="crispEdges"
          className="pet-pixel-badge pointer-events-none absolute -top-[4%] right-0 w-[25%] [filter:drop-shadow(0_1px_0_rgba(16,24,32,0.65))]"
        >
          <path
            fill="#18181b"
            d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1V0z"
          />
          <path
            fill="#fb4b6f"
            d="M1 1h2v1h1v1h1V2h1V1h2v2H7v1H6v1H5v1H4V5H3V4H2V3H1V1z"
          />
          <rect x="1" y="1" width="1" height="1" fill="#ffd6e0" />
        </svg>
      )}

      {/* Destello dorado en pixel art al comer */}
      {feeding && (
        <svg
          aria-hidden="true"
          viewBox="0 0 7 7"
          shapeRendering="crispEdges"
          className="pet-pixel-badge pointer-events-none absolute -top-[2%] right-0 w-[22%] [filter:drop-shadow(0_1px_0_rgba(16,24,32,0.6))]"
        >
          <rect x="3" y="0" width="1" height="7" fill="#ffd166" />
          <rect x="0" y="3" width="7" height="1" fill="#ffd166" />
          <rect x="2" y="2" width="3" height="3" fill="#fff8d6" />
        </svg>
      )}

      {/* Gotitas / burbujas pixel art al limpiar */}
      {cleaning && (
        <svg
          aria-hidden="true"
          viewBox="0 0 8 8"
          shapeRendering="crispEdges"
          className="pet-pixel-badge pointer-events-none absolute -top-[2%] right-0 w-[24%] [filter:drop-shadow(0_1px_0_rgba(16,24,32,0.6))]"
        >
          <rect x="4" y="0" width="2" height="1" fill="#7fd4f2" />
          <rect x="3" y="1" width="4" height="3" fill="#4cc9f0" />
          <rect x="4" y="1" width="1" height="1" fill="#ffffff" />
          <rect x="1" y="5" width="2" height="2" fill="#90e0ef" />
        </svg>
      )}

      {sleeping && (
        <span
          aria-hidden="true"
          className="pet-pixel-badge font-pixel-ui pointer-events-none absolute -top-[4%] right-0 leading-none text-sky-300 [font-size:24cqw] [text-shadow:0_1px_0_rgba(16,24,32,0.75)]"
        >
          Zzz
        </span>
      )}
    </span>
  );
}

export default PetSprite;
