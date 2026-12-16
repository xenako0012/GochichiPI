import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { STARTER_EGGS } from "../types/game";
import { readStarterSelection } from "../utils/gameStorage";

type TransitionPhase = "approach" | "darkening";

/** Transición breve entre la guía de inicio y la pantalla de la mascota en la consola de bolsillo RelicPocket. */
export function ConsolaLoadingPage() {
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
      className={`consola-transition consola-transition--${phase}`}
      data-phase={phase}
      aria-label="Transición hacia la consola RelicPocket"
    >
      <div className="consola-transition__device" aria-hidden="true">
        <div className="consola-transition__topline">
          <span className="consola-transition__led" />
          <span>RELIC-POCKET · 90s</span>
          <span>★</span>
        </div>

        <div className="consola-transition__lcd">
          <span className="consola-transition__lcd-label">PRIMERA CONEXIÓN</span>
          {selectedEgg ? (
            <img
              src={selectedEgg.imageSrc}
              alt=""
              className="consola-transition__egg"
              draggable="false"
            />
          ) : (
            <span className="consola-transition__pixel-heart">♥</span>
          )}
          <span className="consola-transition__pet-name">{petName.toUpperCase()}</span>
          <span className="consola-transition__lcd-hint">PREPARANDO TU AVENTURA...</span>
          <span className="consola-transition__lcd-off" />
        </div>

        <div className="consola-transition__buttons">
          <span>A</span>
          <span>B</span>
          <span>C</span>
        </div>
        <div className="consola-transition__speaker" />
      </div>

      <div className="consola-transition__caption" aria-live="polite">
        <span className="consola-transition__caption-dot" />
        {phase === "approach" ? "ENTRANDO EN TU CONSOLA RELICPOCKET..." : "PANTALLA EN REPOSO"}
      </div>

      {/* Capa final: deja la vista completamente oscura antes de abrir /mascota. */}
      <div className="consola-transition__veil" aria-hidden="true" />
    </main>
  );
}

export default ConsolaLoadingPage;
