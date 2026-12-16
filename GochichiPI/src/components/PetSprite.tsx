import type { EggId, PetMood } from "../types/game";
import { getPetSpriteSrc } from "../utils/petSprites";

interface PetSpriteProps {
  eggId: EggId;
  stage?: number;
  mood: PetMood;
  isBlinking?: boolean;
  className?: string;
  label: string;
}

/** Escala dentro de la caja según etapa: la forma crece al evolucionar. */
const STAGE_SCALE: Record<number, number> = { 1: 0.84, 2: 0.93, 3: 1 };

/**
 * Mascota con su sprite de personaje (PNG transparente embebido como data URI).
 * La caja la fija `className` (ancho/alto y animaciones como `animate-bob`);
 * dentro, la imagen se contiene sin deformar, crece con la etapa y el estado
 * de ánimo se expresa con overlays (corazones, Zzz) y micro-movimiento,
 * porque el sprite ya trae su propia cara. La sombra suave mantiene la
 * silueta legible en modo oscuro y con perfiles de daltonismo.
 */
export function PetSprite({
  eggId,
  stage = 1,
  mood,
  isBlinking = false,
  className,
  label,
}: PetSpriteProps) {
  const normalizedStage = Math.min(3, Math.max(1, Math.round(stage || 1)));
  const scale = STAGE_SCALE[normalizedStage];
  const sleeping = mood === "sleep";
  const cheerful = mood === "happy" || mood === "play";

  return (
    <span
      className={`relative inline-flex shrink-0 items-end justify-center [container-type:size] ${className ?? ""}`}
      role="img"
      aria-label={label}
    >
      <img
        src={getPetSpriteSrc(eggId, normalizedStage)}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="h-full w-full object-contain [image-rendering:pixelated] [filter:drop-shadow(0_2px_2px_rgba(16,24,32,0.35))]"
        style={{
          transform: `scale(${scale})${sleeping ? " rotate(-3deg)" : ""}${
            isBlinking && !sleeping ? " scaleY(0.97)" : ""
          }`,
          transformOrigin: "50% 100%",
          opacity: sleeping ? 0.92 : 1,
        }}
      />
      {cheerful && (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute -top-[4%] right-0 w-[26%] fill-rose-500 [filter:drop-shadow(0_1px_1px_rgba(16,24,32,0.45))]"
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      )}
      {sleeping && (
        <span
          aria-hidden="true"
          className="font-pixel-ui pointer-events-none absolute -top-[4%] right-0 leading-none text-sky-300 [font-size:24cqw] [text-shadow:0_1px_0_rgba(16,24,32,0.6)]"
        >
          Zzz
        </span>
      )}
    </span>
  );
}

export default PetSprite;
