import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  Lock,
  Moon,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EggSprite } from "../components/EggSprite";
import { useAvisos } from "../components/avisos-context";
import { PetSprite } from "../components/PetSprite";
import {
  PET_SPECIES,
  STARTER_EGGS,
  type EggId,
  type StarterEgg,
  type StarterEggSelection,
  type VisionProfile,
} from "../types/game";
import {
  fetchPetFromServer,
  getAuthToken,
  selectStarterPetOnServer,
} from "../services/api";
import {
  hasSeenFirstRunTutorial,
  hydrateStarterSelectionFromServer,
  readStarterSelection,
  saveStarterSelection,
} from "../utils/gameStorage";
import { playRetroBeep } from "../utils/retroSound";
import { EVOLUTION_LINES } from "../utils/evolution";

// Los perfiles disponibles mantienen las mismas claves que los temas globales de index.css.
const VISION_OPTIONS: { value: VisionProfile; label: string; short: string }[] = [
  { value: "est", label: "Estándar", short: "EST" },
  { value: "deu", label: "Deuteranopia", short: "DEU" },
  { value: "pro", label: "Protanopia", short: "PRO" },
  { value: "tri", label: "Tritanopia", short: "TRI" },
];

// Etiquetas legibles para las cuatro estadísticas que comparten los huevos iniciales.
const STAT_ROWS: { key: keyof StarterEgg["baseStats"]; label: string }[] = [
  { key: "hunger", label: "HAMBRE" },
  { key: "happiness", label: "FELICIDAD" },
  { key: "energy", label: "ENERGÍA" },
  { key: "hygiene", label: "HIGIENE" },
];

/** Lee el perfil que la página anterior dejó en el elemento raíz del documento. */
function readVisionProfile(): VisionProfile {
  if (typeof document === "undefined") return "est";

  const value = document.documentElement.getAttribute("data-vision");
  return VISION_OPTIONS.some((option) => option.value === value)
    ? (value as VisionProfile)
    : "est";
}

export function EggSelectionPage() {
  const navigate = useNavigate();
  const avisos = useAvisos();
  const [savedSelection, setSavedSelection] = useState<StarterEggSelection | null>(() =>
    readStarterSelection(),
  );
  const [selectedEggId, setSelectedEggId] = useState<EggId>(savedSelection?.eggId ?? "huevo1");
  const [petName, setPetName] = useState(savedSelection?.petName ?? "");

  // Exige sesión iniciada para que la mascota creada quede siempre persistida en MySQL;
  // si la cuenta ya tiene mascota en MySQL, restaura su vínculo y entra directo a /mascota.
  useEffect(() => {
    if (!getAuthToken()) {
      navigate("/?auth=required", { replace: true });
      return;
    }
    let active = true;
    void (async () => {
      try {
        const res = await fetchPetFromServer();
        if (!active || !res.pet) return;
        const synced = hydrateStarterSelectionFromServer(res.pet);
        setSavedSelection(synced);
        setSelectedEggId(synced.eggId);
        setPetName(synced.petName);
        navigate("/mascota", { replace: true });
      } catch {
        // Conserva selección local si no hay conexión temporal al servidor.
      }
    })();
    return () => {
      active = false;
    };
  }, [navigate]);

  // Inicializa las preferencias desde LandingPage para que el cambio de ruta no altere el tema.
  const [isDark, setIsDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark-mode"),
  );
  const [vision, setVision] = useState<VisionProfile>(() => readVisionProfile());
  const [soundEnabled, setSoundEnabled] = useState(
    () => typeof document === "undefined" || document.documentElement.dataset.soundEnabled !== "false",
  );

  // Mantiene las preferencias sincronizadas para esta pantalla y la siguiente ruta.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark-mode", isDark);
    root.setAttribute("data-vision", vision);
    root.dataset.soundEnabled = String(soundEnabled);
  }, [isDark, vision, soundEnabled]);

  const selectedEgg =
    STARTER_EGGS.find((egg) => egg.id === selectedEggId) ?? STARTER_EGGS[0];
  const isPetLocked = savedSelection !== null;
  const colorMode = isDark ? "mo" : "mc";
  const selectedEggColor = `var(--${selectedEgg.id}_${colorMode}_${vision})`;

  const getEggColor = (eggId: EggId) => `var(--${eggId}_${colorMode}_${vision})`;

  // Seleccionar una tarjeta actualiza el resumen, o bloquea el cambio si ya hay mascota fijada.
  const handleSelectEgg = (eggId: EggId) => {
    if (isPetLocked && savedSelection) {
      playRetroBeep("locked", soundEnabled);
      avisos.aviso(
        `Ya tienes a ${savedSelection.petName} (${selectedEgg.title}) fijada en crianza. No puedes cambiar a otra mascota mientras siga activa.`,
        "Mascota ya elegida",
      );
      return;
    }

    setSelectedEggId(eggId);
    playRetroBeep("pet", soundEnabled);
  };

  // Guarda una elección tipada por primera vez; impide sobrescribir si ya existe mascota activa.
  const handleConfirm = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isPetLocked && savedSelection) {
      playRetroBeep("locked", soundEnabled);
      avisos.aviso(
        `Ya tienes a ${savedSelection.petName} asignada. Vuelve a Mi Mascota para seguir con su crianza.`,
        "Mascota ya elegida",
      );
      return;
    }

    const trimmedName = petName.trim();
    if (!trimmedName) {
      playRetroBeep("locked", soundEnabled);
      avisos.aviso("El nombre de tu mascota es obligatorio para poder avanzar.", "Falta el nombre");
      return;
    }

    const selection: StarterEggSelection = {
      eggId: selectedEgg.id,
      eggType: selectedEgg.eggType,
      petName: trimmedName,
    };

    if (getAuthToken()) {
      try {
        await selectStarterPetOnServer({
          eggId: selection.eggId,
          petName: selection.petName,
        });
      } catch (error) {
        playRetroBeep("locked", soundEnabled);
        avisos.error(
          error instanceof Error
            ? error.message
            : "No se pudo guardar la mascota en el servidor.",
          "No se pudo guardar",
        );
        return;
      }
    }

    playRetroBeep("wake", soundEnabled);
    if (!saveStarterSelection(selection)) {
      avisos.error("No se pudo guardar la elección en este navegador. Revisa los permisos de almacenamiento.", "No se pudo guardar");
      return;
    }

    avisos.exito(`¡${trimmedName} ha nacido! Cuídala bien en el claro.`, "¡Ha nacido!");
    navigate(hasSeenFirstRunTutorial() ? "/mascota" : "/intro");
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: "var(--bg-page)", color: "var(--text-main)" }}
    >
      <header
        className="w-full px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b-2"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-retro)" }}
      >
        <div className="flex items-center gap-3">
          <img
            src="/LogoJPN.png"
            alt="Logo de RelicPocket"
            className="h-12 sm:h-14 w-auto object-contain select-none"
          />
          <div>
            <span className="font-pixel-title text-sm sm:text-base tracking-wider block">
              RELICPOCKET
            </span>
            <span className="font-pixel-ui text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              TU PRIMERA AVENTURA · RETRO 90s
            </span>
          </div>
        </div>

        {/* Controles compartidos de tema, visión cromática y audio retro. */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDark((previous) => !previous)}
            className="retro-btn px-3 py-2 rounded-lg font-pixel-ui text-[10px] flex items-center gap-2 cursor-pointer"
            style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-main)" }}
            aria-label="Cambiar entre modo claro y modo oscuro"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{isDark ? "MODO CLARO" : "MODO OSCURO"}</span>
          </button>

          <label
            className="retro-btn px-3 py-2 rounded-lg font-pixel-ui text-[10px] flex items-center gap-2"
            style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-main)" }}
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">VISIÓN:</span>
            <select
              value={vision}
              onChange={(event) => setVision(event.target.value as VisionProfile)}
              className="bg-transparent font-bold uppercase focus:outline-none cursor-pointer"
              aria-label="Seleccionar perfil de visión cromática"
            >
              {VISION_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  style={{ backgroundColor: "var(--bg-surface)", color: "var(--text-main)" }}
                >
                  {option.label} ({option.short})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setSoundEnabled((previous) => !previous)}
            className="retro-btn p-2 rounded-lg cursor-pointer"
            style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-main)" }}
            aria-label={soundEnabled ? "Silenciar sonido retro" : "Activar sonido retro"}
            title={soundEnabled ? "Sonido activado" : "Sonido silenciado"}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="retro-btn inline-flex items-center gap-2 rounded-lg px-3 py-2 font-pixel-ui text-[10px] cursor-pointer"
          style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-main)" }}
        >
          <ArrowLeft className="w-4 h-4" />
          VOLVER AL INICIO
        </button>

        <section className="text-center max-w-3xl mx-auto py-6 sm:py-8">
          <span
            className="font-pixel-ui text-xs tracking-widest"
            style={{ color: "var(--accent-primary)" }}
          >
            {isPetLocked ? (
              <Lock className="inline-block w-4 h-4 mr-2 -mt-1" />
            ) : (
              <Sparkles className="inline-block w-4 h-4 mr-2 -mt-1" />
            )}
            {isPetLocked ? "MASCOTA FIJADA · EN CRIANZA" : "PRIMER PASO DE TU AVENTURA"}
          </span>
          <h1 className="font-pixel-title text-lg sm:text-2xl leading-relaxed mt-4">
            {isPetLocked ? "TU COMPAÑÍA YA ESTÁ ASIGNADA" : "ELIGE TU HUEVO INICIAL"}
          </h1>
          <p className="mt-3 text-sm sm:text-base" style={{ color: "var(--text-muted)" }}>
            {isPetLocked && savedSelection
              ? `${savedSelection.petName} está vinculada a esta partida. La selección de huevo queda bloqueada mientras siga activa.`
              : "Cada huevo guarda una personalidad distinta. Elige el que acompañará tus primeros días."}
          </p>

          {isPetLocked && (
            <div
              className="retro-card rounded-2xl p-4 mt-5 flex flex-wrap items-center justify-between gap-3 text-left"
              role="status"
              style={{ backgroundColor: "var(--bg-surface)" }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-9 h-9 rounded-lg border-2 flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    borderColor: "var(--border-retro)",
                    color: "var(--accent-text)",
                  }}
                >
                  <Lock className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-pixel-ui text-[10px]" style={{ color: "var(--accent-primary)" }}>
                    VÍNCULO BLOQUEADO · {selectedEgg.title}
                  </p>
                  <p className="text-xs sm:text-sm mt-1" style={{ color: "var(--text-muted)" }}>
                    No es posible cambiar o sobrescribir tu mascota inicial activa.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate("/mascota")}
                className="retro-btn px-4 py-2.5 rounded-xl font-pixel-ui text-[10px] flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }}
              >
                <span>IR A MI MASCOTA</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <section className="lg:col-span-7" aria-label="Huevos iniciales disponibles">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {STARTER_EGGS.map((egg) => {
                const eggColor = getEggColor(egg.id);
                const isSelected = selectedEggId === egg.id;
                const isLockedOther = isPetLocked && !isSelected;

                return (
                  <button
                    key={egg.id}
                    type="button"
                    onClick={() => handleSelectEgg(egg.id)}
                    className={`retro-card egg-choice-card w-full rounded-2xl p-4 text-left focus-visible:outline-4 focus-visible:outline-offset-2 ${
                      isLockedOther ? "opacity-55 cursor-not-allowed" : "cursor-pointer"
                    }`}
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: isSelected ? eggColor : "var(--border-retro)",
                      boxShadow: isSelected ? `5px 5px 0 ${eggColor}` : undefined,
                    }}
                    aria-pressed={isSelected}
                    aria-disabled={isLockedOther}
                    aria-label={`${egg.title}, arquetipo ${egg.archetype}${
                      isSelected ? ", seleccionada y fijada" : isLockedOther ? ", bloqueada" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-pixel-ui text-[9px] px-2 py-1 rounded-md border"
                        style={{
                          color: "var(--text-main)",
                          backgroundColor: "var(--bg-subtle)",
                          borderColor: eggColor,
                        }}
                      >
                        {egg.badgeText}
                      </span>
                      {isSelected && (
                        <span
                          className="w-6 h-6 rounded-full flex items-center justify-center border-2"
                          style={{ backgroundColor: eggColor, borderColor: "var(--lcd-ink)" }}
                          aria-hidden="true"
                        >
                          {isPetLocked ? (
                            <Lock className="w-3.5 h-3.5" style={{ color: "var(--accent-text)" }} />
                          ) : (
                            <Check className="w-3.5 h-3.5" style={{ color: "var(--accent-text)" }} />
                          )}
                        </span>
                      )}
                    </div>

                    <div className="flex justify-center py-3">
                      <EggSprite eggType={egg.eggType} imageSrc={egg.imageSrc} isSelected={isSelected} />
                    </div>

                    <span className="font-pixel-ui text-[10px] block" style={{ color: eggColor }}>
                      {egg.archetype.toUpperCase()}
                    </span>
                    <span className="font-pixel-title text-[10px] leading-relaxed block mt-2">
                      {egg.title}
                    </span>
                    <span className="block text-xs leading-relaxed mt-2" style={{ color: "var(--text-muted)" }}>
                      {egg.description}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-center font-pixel-ui text-[10px]" style={{ color: "var(--text-muted)" }}>
              {isPetLocked
                ? "SELECCIÓN BLOQUEADA · YA TIENES UNA MASCOTA ASIGNADA"
                : "TOCA UN HUEVO PARA VER SUS ATRIBUTOS"}
            </p>
          </section>

          <aside className="lg:col-span-5">
            <div className="retro-card rounded-2xl p-5 sm:p-6">
              <div
                className="flex items-start justify-between gap-3 border-b-2 pb-4 mb-4"
                style={{ borderColor: "var(--border-retro)" }}
              >
                <div>
                  <p className="font-pixel-ui text-[10px] mb-2" style={{ color: "var(--text-muted)" }}>
                    HUEVO SELECCIONADO
                  </p>
                  <h2 className="font-pixel-title text-sm leading-relaxed">{selectedEgg.title}</h2>
                  <p className="font-pixel-ui text-xs mt-2" style={{ color: selectedEggColor }}>
                    {selectedEgg.archetype.toUpperCase()} · {selectedEgg.badgeText}
                  </p>
                </div>
                <span
                  className="font-pixel-ui text-[9px] px-2 py-1 rounded-md border shrink-0"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: selectedEggColor,
                    color: "var(--text-main)",
                  }}
                >
                  INICIAL
                </span>
              </div>

              <p className="text-sm leading-relaxed mb-5" style={{ color: "var(--text-muted)" }}>
                {selectedEgg.description}
              </p>

              <div
                className="flex items-center gap-4 rounded-xl border-2 border-dashed p-3 mb-5"
                style={{ borderColor: selectedEggColor, backgroundColor: "var(--bg-subtle)" }}
              >
                <PetSprite
                  eggId={selectedEgg.id}
                  stage={1}
                  mood="happy"
                  className="w-20 h-20 shrink-0 animate-bob"
                  label={`Así nacerá: ${PET_SPECIES[selectedEgg.id].name}`}
                />
                <div className="min-w-0">
                  <p className="font-pixel-ui text-[10px] mb-1" style={{ color: "var(--text-muted)" }}>
                    ASÍ NACERÁ
                  </p>
                  <p className="font-pixel-title text-xs leading-relaxed">
                    {PET_SPECIES[selectedEgg.id].name}
                  </p>
                  <p className="text-xs leading-relaxed mt-1" style={{ color: "var(--text-muted)" }}>
                    {PET_SPECIES[selectedEgg.id].trait}. Evolucionará dos veces al subir de nivel, hasta alcanzar su forma suprema.
                  </p>
                </div>
              </div>

              {/* Línea evolutiva completa de 3 etapas en pixel art */}
              <div className="mb-5" aria-label="Línea evolutiva completa">
                <p className="font-pixel-ui text-[10px] mb-2" style={{ color: "var(--text-muted)" }}>
                  SU LÍNEA EVOLUTIVA · 3 ETAPAS (FORMA SUPREMA AL NIVEL 6)
                </p>
                <ol className="grid grid-cols-3 gap-2.5 list-none m-0 p-0">
                  {EVOLUTION_LINES[selectedEgg.id].map((form) => (
                    <li
                      key={form.stage}
                      className="rounded-xl border-2 border-dashed p-2 flex flex-col items-center gap-1 text-center"
                      style={{ borderColor: selectedEggColor, backgroundColor: "var(--bg-subtle)" }}
                    >
                      <PetSprite
                        eggId={selectedEgg.id}
                        stage={form.stage}
                        mood="idle"
                        className="w-14 h-14 sm:w-16 sm:h-16"
                        label={`Etapa ${form.stage}: ${form.formName}`}
                      />
                      <span className="font-pixel-ui text-[9px] leading-tight">
                        {form.formName}
                      </span>
                      <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                        Nv.{form.minLevel}+
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              <div
                className="rounded-xl border-2 p-4 mb-5"
                style={{ backgroundColor: "var(--lcd-screen)", borderColor: "var(--lcd-ink)" }}
              >
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="font-pixel-ui text-xs" style={{ color: "var(--lcd-ink)" }}>
                    ESTADÍSTICAS BASE
                  </h3>
                  <span className="font-pixel-ui text-[9px]" style={{ color: "var(--lcd-ink)" }}>
                    Nv. 1
                  </span>
                </div>
                <div className="space-y-3">
                  {STAT_ROWS.map(({ key, label }) => {
                    const value = selectedEgg.baseStats[key];
                    const meterLabel = `${label}: ${value}%`;

                    return (
                      <div key={key}>
                        <div className="flex justify-between font-pixel-ui text-[10px] mb-1">
                          <span>{label}</span>
                          <span>{value}%</span>
                        </div>
                        <div
                          className="h-3 border-2 overflow-hidden"
                          style={{ borderColor: "var(--lcd-ink)" }}
                          role="meter"
                          aria-label={meterLabel}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={value}
                        >
                          <span
                            className="block h-full"
                            style={{ width: `${value}%`, backgroundColor: selectedEggColor }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleConfirm} className="space-y-3" noValidate>
                <div>
                  <label htmlFor="starter-pet-name" className="font-pixel-ui text-[10px] block mb-2">
                    NOMBRE DE TU MASCOTA (OBLIGATORIO)
                  </label>
                  <input
                    id="starter-pet-name"
                    type="text"
                    aria-required="true"
                    value={petName}
                    disabled={isPetLocked}
                    onChange={(event) => {
                      if (isPetLocked) return;
                      setPetName(event.target.value);
                    }}
                    placeholder={`Ej. ${selectedEgg.defaultPetName}`}
                    maxLength={18}
                    autoComplete="nickname"
                    className="w-full px-3 py-3 rounded-xl border-2 text-sm focus:outline-none focus:ring-2 disabled:opacity-70 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-retro)",
                      color: "var(--text-main)",
                    }}
                  />
                  <p className="text-xs mt-1.5" style={{ color: "var(--text-muted)" }}>
                    {isPetLocked
                      ? "Nombre fijado para esta mascota activa."
                      : "Elige un nombre único para tu mascota (campo obligatorio)."}
                  </p>
                </div>

                {isPetLocked ? (
                  <button
                    type="button"
                    onClick={() => navigate("/mascota")}
                    className="retro-btn w-full mt-1 py-3.5 px-4 rounded-xl font-pixel-ui text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                    style={{ backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }}
                  >
                    <Lock className="w-4 h-4" />
                    <span>VOLVER CON MI MASCOTA</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="retro-btn w-full mt-1 py-3.5 px-4 rounded-xl font-pixel-ui text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                    style={{ backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }}
                  >
                    <span>INCUBAR Y CONTINUAR</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </form>
            </div>
          </aside>
        </div>
      </main>

      <footer
        className="w-full px-4 sm:px-6 py-3 border-t-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-retro)",
          color: "var(--text-muted)",
        }}
      >
        <span className="font-pixel-ui text-[10px]">RELICPOCKET · ELIGE A TU PRIMERA COMPAÑÍA</span>
        <span className="font-pixel-ui text-[10px]">
          {isDark ? "MODO OSCURO" : "MODO CLARO"} · {VISION_OPTIONS.find((option) => option.value === vision)?.label}
        </span>
      </footer>
    </div>
  );
}

export default EggSelectionPage;
