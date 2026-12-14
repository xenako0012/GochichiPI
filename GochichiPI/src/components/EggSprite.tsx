import type { EggType } from "../types/game";

interface EggSpriteProps {
  eggType: EggType;
  imageSrc: string;
  isSelected?: boolean;
}

/** Renderiza el PNG transparente del huevo y marca el estado para las animaciones CSS. */
export function EggSprite({ eggType, imageSrc, isSelected = false }: EggSpriteProps) {
  return (
    <div className={`egg-artwork${isSelected ? " egg-artwork--selected" : ""}`}>
      <img
        src={imageSrc}
        alt={`Huevo inicial ${eggType}`}
        className="egg-artwork__image w-28 h-36 sm:w-32 sm:h-40 object-contain select-none"
        loading="eager"
        decoding="async"
        draggable={false}
      />
    </div>
  );
}
