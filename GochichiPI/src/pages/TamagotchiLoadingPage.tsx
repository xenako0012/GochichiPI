import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { STARTER_EGGS } from "../types/game";
import { readStarterSelection } from "../utils/gameStorage";

type TransitionPhase = "approach" | "darkening";

/** Transición breve entre la guía de inicio y la futura pantalla del Tamagotchi. */
export function TamagotchiLoadingPage() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<TransitionPhase>("approach");
  const [selection] = useState(() => readStarterSelection());

  const selectedEgg = STARTER_EGGS.find((egg) => egg.id === selection?.eggId);
  const petName = selection?.petName || selectedEgg?.defaultPetName || "RELICPOCKET";

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // El zoom se detiene primero; después la LCD se apaga y se funde a negro.
    const darkenTimer = window.setTimeout(
      () => setPhase("darkening"),
      reducedMotion ? 40 : 1650,
    );
    const finishTimer = window.setTimeout(
      () => navigate("/mascota", { replace: true }),
      reducedMotion ? 420 : 2550,
    );

    return () => {
      window.clearTimeout(darkenTimer);
      window.clearTimeout(finishTimer);
    };
  }, [navigate]);

  return (
    <main
      className={`tamagotchi-transition tamagotchi-transition--${phase}`}
      data-phase={phase}
      aria-label="Transición hacia el Tamagotchi"
    >
      <div className="tamagotchi-transition__device" aria-hidden="true">
        <div className="tamagotchi-transition__topline">
          <span className="tamagotchi-transition__led" />
          <span>RELIC-POCKET · 90s</span>
          <span>★</span>
        </div>

        <div className="tamagotchi-transition__lcd">
          <span className="tamagotchi-transition__lcd-label">PRIMERA CONEXIÓN</span>
          {selectedEgg ? (
            <img
              src={selectedEgg.imageSrc}
              alt=""
              className="tamagotchi-transition__egg"
              draggable="false"
            />
          ) : (
            <span className="tamagotchi-transition__pixel-heart">♥</span>
          )}
          <span className="tamagotchi-transition__pet-name">{petName.toUpperCase()}</span>
          <span className="tamagotchi-transition__lcd-hint">PREPARANDO TU AVENTURA...</span>
          <span className="tamagotchi-transition__lcd-off" />
        </div>

        <div className="tamagotchi-transition__buttons">
          <span>A</span>
          <span>B</span>
          <span>C</span>
        </div>
        <div className="tamagotchi-transition__speaker" />
      </div>

      <div className="tamagotchi-transition__caption" aria-live="polite">
        <span className="tamagotchi-transition__caption-dot" />
        {phase === "approach" ? "ENTRANDO EN TU TAMAGOTCHI..." : "PANTALLA EN REPOSO"}
      </div>

      {/* Capa final: deja la vista completamente oscura antes de abrir /mascota. */}
      <div className="tamagotchi-transition__veil" aria-hidden="true" />
    </main>
  );
}

export default TamagotchiLoadingPage;
