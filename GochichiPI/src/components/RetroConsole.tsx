import { useEffect, useState } from "react";
import type { ShowcasePet } from "../services/landingService";
import { playRetroBeep } from "../utils/retroSound";

// Estados visuales que puede representar la mascota dentro de la pantalla LCD.
type PetMood = "idle" | "happy" | "feed" | "sleep";

// Datos que la landing entrega a la consola para personalizar mascota, color y sonido.
interface RetroConsoleProps {
  pet: ShowcasePet | null;
  eggColor: string;
  soundEnabled: boolean;
}

// Tiempo que duran las animaciones temporales de saludo y comida.
const ACTION_DURATION_MS = 2800;

// Dibuja la mascota como SVG pixelado y cambia su gesto según el estado recibido.
function PixelMascot({
  mood,
  isBlinking,
  bodyColor,
}: {
  mood: PetMood;
  isBlinking: boolean;
  bodyColor: string;
}) {
  const animClass =
    mood === "happy"
      ? "animate-tama-jump"
      : mood === "feed"
        ? "animate-tama-munch"
        : mood === "sleep"
          ? "animate-tama-sleep"
          : "animate-tama-bob";

  return (
    <svg
      viewBox="0 0 16 16"
      className={`w-24 h-24 ${animClass} select-none`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Mascota pixel en estado ${mood}`}
    >
      {/* Sombra en el suelo LCD */}
      <rect x="4" y="14" width="8" height="1" fill="var(--mascota-outline)" opacity="0.28" />

      {/* Contorno oscuro de orejas y cabeza */}
      <rect x="3" y="2" width="2" height="1" fill="var(--mascota-outline)" />
      <rect x="11" y="2" width="2" height="1" fill="var(--mascota-outline)" />
      <rect x="2" y="3" width="1" height="3" fill="var(--mascota-outline)" />
      <rect x="5" y="3" width="1" height="1" fill="var(--mascota-outline)" />
      <rect x="10" y="3" width="1" height="1" fill="var(--mascota-outline)" />
      <rect x="13" y="3" width="1" height="3" fill="var(--mascota-outline)" />
      <rect x="6" y="4" width="4" height="1" fill="var(--mascota-outline)" />

      {/* Cuerpo y contorno lateral */}
      <rect x="2" y="6" width="1" height="5" fill="var(--mascota-outline)" />
      <rect x="13" y="6" width="1" height="5" fill="var(--mascota-outline)" />
      <rect x="3" y="11" width="1" height="2" fill="var(--mascota-outline)" />
      <rect x="12" y="11" width="1" height="2" fill="var(--mascota-outline)" />
      <rect x="4" y="13" width="2" height="1" fill="var(--mascota-outline)" />
      <rect x="10" y="13" width="2" height="1" fill="var(--mascota-outline)" />
      <rect x="6" y="12" width="4" height="1" fill="var(--mascota-outline)" />

      {/* Relleno principal del personaje */}
      <rect x="3" y="3" width="2" height="2" fill={bodyColor} />
      <rect x="11" y="3" width="2" height="2" fill={bodyColor} />
      <rect x="3" y="5" width="10" height="6" fill={bodyColor} />
      <rect x="4" y="11" width="8" height="1" fill={bodyColor} />
      <rect x="4" y="12" width="2" height="1" fill={bodyColor} />
      <rect x="10" y="12" width="2" height="1" fill={bodyColor} />

      {/* Colita pixelada */}
      <rect x="14" y="9" width="1" height="2" fill="var(--mascota-outline)" />
      <rect x="15" y="8" width="1" height="2" fill="var(--mascota-outline)" />

      {/* Brillo en las orejas */}
      <rect x="3" y="3" width="1" height="1" fill="var(--console-highlight)" opacity="0.55" />
      <rect x="12" y="3" width="1" height="1" fill="var(--console-highlight)" opacity="0.55" />

      {/* Patitas levantadas si está feliz */}
      {mood === "happy" && (
        <>
          <rect x="1" y="6" width="1" height="2" fill="var(--mascota-outline)" />
          <rect x="14" y="6" width="1" height="2" fill="var(--mascota-outline)" />
        </>
      )}

      {/* Expresión de ojos y boca */}
      {mood === "sleep" ? (
        <>
          <rect x="5" y="7" width="2" height="1" fill="var(--mascota-outline)" />
          <rect x="9" y="7" width="2" height="1" fill="var(--mascota-outline)" />
          <rect x="7" y="9" width="2" height="1" fill="var(--mascota-outline)" />
        </>
      ) : mood === "happy" ? (
        <>
          <rect x="5" y="6" width="1" height="1" fill="var(--mascota-outline)" />
          <rect x="6" y="7" width="1" height="1" fill="var(--mascota-outline)" />
          <rect x="10" y="6" width="1" height="1" fill="var(--mascota-outline)" />
          <rect x="9" y="7" width="1" height="1" fill="var(--mascota-outline)" />
          <rect x="7" y="9" width="2" height="1" fill="var(--mascota-outline)" />
        </>
      ) : mood === "feed" ? (
        <>
          <rect x="5" y="7" width="1" height="1" fill="var(--mascota-outline)" />
          <rect x="10" y="7" width="1" height="1" fill="var(--mascota-outline)" />
          <rect x="7" y="9" width="2" height="2" fill="var(--mascota-outline)" />
        </>
      ) : isBlinking ? (
        <>
          <rect x="5" y="7" width="2" height="1" fill="var(--mascota-outline)" />
          <rect x="9" y="7" width="2" height="1" fill="var(--mascota-outline)" />
          <rect x="7" y="9" width="2" height="1" fill="var(--mascota-outline)" />
        </>
      ) : (
        <>
          <rect x="5" y="6" width="1" height="2" fill="var(--mascota-outline)" />
          <rect x="10" y="6" width="1" height="2" fill="var(--mascota-outline)" />
          <rect x="7" y="9" width="2" height="1" fill="var(--mascota-outline)" />
        </>
      )}

      {/* Mejillas */}
      <rect x="4" y="8" width="1" height="1" fill="var(--console-highlight)" opacity="0.55" />
      <rect x="11" y="8" width="1" height="1" fill="var(--console-highlight)" opacity="0.55" />
    </svg>
  );
}

// Pequeño SVG del snack pixelado que aparece mientras la mascota come.
function PixelSnack() {
  return (
    <svg
      viewBox="0 0 8 8"
      className="w-7 h-7 animate-tama-bob select-none"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Onigiri / fruta retro */}
      <rect x="3" y="1" width="2" height="1" fill="var(--mascota-outline)" />
      <rect x="2" y="2" width="4" height="1" fill="var(--console-highlight)" />
      <rect x="1" y="3" width="6" height="3" fill="var(--console-highlight)" />
      <rect x="3" y="4" width="2" height="2" fill="var(--mascota-outline)" />
      <rect x="1" y="6" width="6" height="1" fill="var(--mascota-outline)" />
    </svg>
  );
}

// Consola interactiva que dibuja la mascota, sus medidores y los controles físicos.
export function RetroConsole({ pet, eggColor, soundEnabled }: RetroConsoleProps) {
  // Estado visual de la mascota y texto breve que se muestra durante cada acción.
  const [mood, setMood] = useState<PetMood>("idle");
  const [isBlinking, setIsBlinking] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  // Contadores locales usados para actualizar de forma demostrativa los medidores.
  const [snackCount, setSnackCount] = useState(0);
  const [petCount, setPetCount] = useState(0);

  // Parpadeo natural en estado idle
  useEffect(() => {
    if (mood !== "idle") return;

    let blinkReset: number | undefined;
    const interval = window.setInterval(() => {
      setIsBlinking(true);
      blinkReset = window.setTimeout(() => setIsBlinking(false), 180);
    }, 3200);

    return () => {
      window.clearInterval(interval);
      if (blinkReset !== undefined) window.clearTimeout(blinkReset);
    };
  }, [mood]);

  // Vuelve a idle tras celebrar o comer
  useEffect(() => {
    if (mood !== "happy" && mood !== "feed") return;

    const timeout = window.setTimeout(() => {
      setMood("idle");
      setStatusText(null);
    }, ACTION_DURATION_MS);

    return () => window.clearTimeout(timeout);
  }, [mood]);

  // Acariciar activa el gesto feliz, actualiza el contador y reproduce su tono.
  const handlePetAction = () => {
    playRetroBeep("pet", soundEnabled);
    setMood("happy");
    setPetCount((prev) => prev + 1);
    setStatusText(pet ? `¡${pet.name.toUpperCase()} SALUDA!` : "¡SALUDOS!");
  };

  // Dar de comer muestra el snack, aumenta el valor de hambre y reproduce su tono.
  const handleFeedAction = () => {
    playRetroBeep("feed", soundEnabled);
    setMood("feed");
    setSnackCount((prev) => prev + 1);
    setStatusText("¡ÑAM! SNACK RETRO");
  };

  // El botón de descanso alterna entre dormir y volver al estado de reposo.
  const handleSleepToggle = () => {
    if (mood === "sleep") {
      playRetroBeep("wake", soundEnabled);
      setMood("idle");
      setStatusText(null);
    } else {
      playRetroBeep("sleep", soundEnabled);
      setMood("sleep");
      setStatusText("MODO DESCANSO ZZZ");
    }
  };

  // Calcula medidores de demostración y limita a 100 los valores que pueden aumentar.
  const hungerVal = pet ? Math.min(100, pet.hunger + snackCount * 3) : 85;
  const happyVal = pet ? Math.min(100, pet.happiness + petCount * 2) : 95;
  const energyVal = pet ? Math.min(100, pet.energy + (mood === "sleep" ? 5 : 0)) : 90;
  const hygieneVal = pet ? pet.hygiene : 80;

  return (
    <div className="xl:col-span-5 flex flex-col items-center justify-center">
      <div
        className="w-full max-w-[340px] rounded-3xl p-4 border-[3px]"
        style={{
          backgroundColor: "var(--console-shell)",
          borderColor: "var(--border-retro)",
          boxShadow: "6px 6px 0px var(--border-retro)",
        }}
      >
        <div
          className="flex items-center justify-between px-1 pb-2.5 font-pixel-ui text-[10px] tracking-wider"
          style={{ color: "var(--console-shell-text)" }}
        >
          <span className="flex items-center gap-1.5 font-bold">
            <span
              className="w-2.5 h-2.5 rounded-full border inline-block animate-tama-led"
              style={{ backgroundColor: "var(--accent-primary)", borderColor: "var(--console-shell-text)" }}
            />
            POWER
          </span>
          <span className="font-bold">RELIC-POCKET · 90s</span>
        </div>

        {/* Pantalla LCD interactiva */}
        <div
          onClick={handlePetAction}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handlePetAction();
            }
          }}
          title="Haz clic para saludar a la mascota"
          className="retro-scanlines rounded-xl p-5 border-[3px] flex flex-col justify-between min-h-[300px] cursor-pointer transition-all select-none focus:outline-none"
          style={{
            backgroundColor: "var(--lcd-screen)",
            borderColor: "var(--lcd-ink)",
            color: "var(--lcd-ink)",
            filter: mood === "sleep" ? "brightness(0.82)" : "none",
          }}
        >
          <div
            className="flex items-center justify-between font-pixel-ui text-xs border-b pb-2"
            style={{
              borderColor: "color-mix(in srgb, var(--lcd-ink) 30%, transparent)",
            }}
          >
            <span>
              {pet ? `${pet.name.toUpperCase()} · NV.${pet.level}` : "RELICPOCKET · NV.1"}
            </span>
            <span>{pet ? `ETAPA ${pet.stage}` : "EN LÍNEA"}</span>
          </div>

          {/* Escenario central animado */}
          <div className="my-4 relative flex flex-col items-center justify-center gap-2 min-h-[145px]">
            {/* Partículas LCD flotantes según estado */}
            {mood === "happy" && (
              <div className="absolute top-0 inset-x-6 flex justify-between font-pixel-ui text-sm pointer-events-none">
                <span className="animate-tama-float">♥</span>
                <span className="animate-tama-float" style={{ animationDelay: "0.4s" }}>
                  ★
                </span>
                <span className="animate-tama-float" style={{ animationDelay: "0.7s" }}>
                  ♥
                </span>
              </div>
            )}

            {mood === "sleep" && (
              <div className="absolute top-1 right-8 flex gap-1 font-pixel-ui text-xs font-bold pointer-events-none">
                <span className="animate-tama-float">Z</span>
                <span className="animate-tama-float" style={{ animationDelay: "0.5s" }}>
                  z
                </span>
              </div>
            )}

            {mood === "idle" && (
              <span className="absolute top-1 right-10 font-pixel-ui text-xs opacity-75 animate-tama-float pointer-events-none">
                ♪
              </span>
            )}

            <div className="flex items-end justify-center gap-2">
              <PixelMascot mood={mood} isBlinking={isBlinking} bodyColor={eggColor} />
              {mood === "feed" && <PixelSnack />}
            </div>

            <span className="font-pixel-ui text-xs tracking-wider font-bold">
              {statusText ?? (pet ? pet.name.toUpperCase() : "RELICPOCKET")}
            </span>
            {pet && (
              <span className="font-pixel-ui text-[10px] opacity-80">
                CUIDADOR: @{pet.owner_username}
              </span>
            )}
          </div>

          <div
            className="space-y-1.5 border-t pt-3 font-pixel-ui text-[11px]"
            style={{
              borderColor: "color-mix(in srgb, var(--lcd-ink) 30%, transparent)",
            }}
          >
            {pet ? (
              <>
                <div className="flex justify-between">
                  <span>HAMBRE: {hungerVal}%</span>
                  <span>FELICIDAD: {happyVal}%</span>
                </div>
                <div className="flex justify-between">
                  <span>ENERGÍA: {energyVal}%</span>
                  <span>HIGIENE: {hygieneVal}%</span>
                </div>
              </>
            ) : (
              <p className="text-center">¡HOLA! INICIA SESIÓN</p>
            )}
          </div>
        </div>

        {/* Botones físicos interactivos A · B · C */}
        <div className="flex items-start justify-center gap-5 pt-3.5 pb-1">
          <button
            type="button"
            onClick={handlePetAction}
            className="flex flex-col items-center gap-1 cursor-pointer group"
            aria-label="Botón A: Saludar o mimar a la mascota"
            title="A: Mimar"
          >
            <span
              className="console-hw-btn w-7 h-7 rounded-full flex items-center justify-center font-pixel-ui text-[10px] font-bold"
              style={{ backgroundColor: "var(--console-button-bg)", color: "var(--console-button-text)" }}
            >
              A
            </span>
            <span className="font-pixel-ui text-[9px] font-bold" style={{ color: "var(--console-shell-text)" }}>
              MIMAR
            </span>
          </button>

          <button
            type="button"
            onClick={handleFeedAction}
            className="flex flex-col items-center gap-1 cursor-pointer translate-y-1 group"
            aria-label="Botón B: Dar un snack a la mascota"
            title="B: Comer"
          >
            <span
              className="console-hw-btn w-7 h-7 rounded-full flex items-center justify-center font-pixel-ui text-[10px] font-bold"
              style={{ backgroundColor: "var(--console-button-bg)", color: "var(--console-button-text)" }}
            >
              B
            </span>
            <span className="font-pixel-ui text-[9px] font-bold" style={{ color: "var(--console-shell-text)" }}>
              COMER
            </span>
          </button>

          <button
            type="button"
            onClick={handleSleepToggle}
            className="flex flex-col items-center gap-1 cursor-pointer group"
            aria-label="Botón C: Activar o desactivar modo descanso"
            title="C: Luz / Dormir"
          >
            <span
              className="console-hw-btn w-7 h-7 rounded-full flex items-center justify-center font-pixel-ui text-[10px] font-bold"
              style={{ backgroundColor: "var(--console-button-bg)", color: "var(--console-button-text)" }}
            >
              C
            </span>
            <span className="font-pixel-ui text-[9px] font-bold" style={{ color: "var(--console-shell-text)" }}>
              {mood === "sleep" ? "LUZ ON" : "DORMIR"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
