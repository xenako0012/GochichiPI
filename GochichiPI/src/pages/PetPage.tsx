import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ForestCanvas,
  type CanvasParticleType,
  type ForestRuntimeState,
} from "../components/ForestCanvas";
import {
  EvolutionCelebrationModal,
  EvolutionDrawerModal,
} from "../components/EvolutionModals";
import { PetSprite } from "../components/PetSprite";
import { MobileNav } from "../components/MobileNav";
import { useAvisos } from "../components/avisos-context";
import { CoopEventsPanel } from "../components/CoopEventsPanel";
import { NotificationsPanel } from "../components/NotificationsPanel";
import {
  STARTER_EGGS,
  type PocketBookState,
  type VisionProfile,
} from "../types/game";
import {
  normalizeMinigameId,
  PARTY_MINIGAMES,
  PLAYABLE_MINIGAMES,
} from "../types/minigames";
import {
  clearAuthSession,
  consumePocketSnackOnServer,
  discoverPocketCoinOnServer,
  fetchNotificationsFromServer,
  fetchPetFromServer,
  fetchPocketFromServer,
  getAuthToken,
  readStoredAuthUser,
  sendPetCareAction,
  unlockPetUpgradeOnServer,
  type CareFeedback,
} from "../services/api";
import {
  getEvolutionForm,
  getNextEvolutionForm,
  xpRequiredForLevel,
  type PetStage,
} from "../utils/evolution";
import {
  PENDING_SNACK_ANIM_KEY,
  hydrateStarterSelectionFromServer,
  readPocketState,
  readStarterSelection,
  savePocketState,
} from "../utils/gameStorage";
import { ForestSoundFX } from "../utils/retroSound";
import { getItemImageSrc } from "../utils/itemSprites";
import { forestPetHitbox, petHitboxContains } from "../utils/petHitbox";

type HeaderModalKind = "eventos" | "creditos" | "notificaciones" | "cuenta" | null;

const VISION_MODES: ReadonlyArray<{
  id: VisionProfile;
  label: string;
  className: string;
  toastName: string;
}> = [
  { id: "est", label: "NORM", className: "", toastName: "NORMAL" },
  { id: "pro", label: "PROT", className: "vision-protanopia", toastName: "PROTANOPIA" },
  { id: "deu", label: "DEUT", className: "vision-deuteranopia", toastName: "DEUTERANOPIA" },
  { id: "tri", label: "TRIT", className: "vision-tritanopia", toastName: "TRITANOPIA" },
];

function readInitialVision(): VisionProfile {
  if (typeof document === "undefined") return "est";
  const attr = document.documentElement.getAttribute("data-vision");
  return VISION_MODES.some((m) => m.id === attr) ? (attr as VisionProfile) : "est";
}

function SegmentedBar({ value }: { value: number }) {
  const rounded = Math.round(value);
  const filledCount = Math.round((rounded / 100) * 20);
  const levelClass = rounded <= 30 ? " low" : rounded <= 60 ? " warn" : "";

  return (
    <div
      className="segmented-track"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={rounded}
    >
      {Array.from({ length: 20 }, (_, i) => (
        <div
          key={i}
          className={`segment-cell${i < filledCount ? ` filled${levelClass}` : ""}`}
        />
      ))}
    </div>
  );
}

/** Pantalla principal del hábitat del bosque con libro de bolsillo cerrado y vínculo bloqueado. */
export function PetPage() {
  const avisos = useAvisos();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [savedSelection, setSavedSelection] = useState(() => readStarterSelection());
  const [isHydratingPet, setIsHydratingPet] = useState(
    () => !readStarterSelection() && Boolean(getAuthToken()),
  );

  const [isDark, setIsDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark-mode"),
  );
  const [lightsOn, setLightsOn] = useState(() => searchParams.get("minigame") !== "lights");
  const [vision, setVision] = useState<VisionProfile>(() => readInitialVision());
  const [soundEnabled, setSoundEnabled] = useState(
    () => typeof document === "undefined" || document.documentElement.dataset.soundEnabled !== "false",
  );

  const [pocket, setPocket] = useState<PocketBookState>(() =>
    readPocketState(savedSelection?.eggId ?? "huevo1"),
  );
  const [petStage, setPetStage] = useState<PetStage>(1);
  const [petLevel, setPetLevel] = useState<number>(1);
  const [petXp, setPetXp] = useState<number>(0);
  const [unlockedUpgrades, setUnlockedUpgrades] = useState<string[]>([]);
  const [busyUpgradeId, setBusyUpgradeId] = useState<string | null>(null);
  const [evolutionOpen, setEvolutionOpen] = useState(false);
  const [evolutionCelebration, setEvolutionCelebration] = useState<{
    fromStage: PetStage;
    toStage: PetStage;
  } | null>(null);
  const [authUser] = useState(() => readStoredAuthUser());
  const [hasUnreadNotifs, setHasUnreadNotifs] = useState(false);
  const [isOpeningBook, setIsOpeningBook] = useState(false);
  const [openModal, setOpenModal] = useState<HeaderModalKind>(() => {
    const modal = searchParams.get("modal");
    return modal === "cuenta" || modal === "eventos" || modal === "notificaciones"
      ? modal
      : null;
  });
  const activeRoomCode = searchParams.get("room");
  const [toast, setToast] = useState<{ icon: string; text: string } | null>(null);

  const selectedEgg =
    STARTER_EGGS.find((egg) => egg.id === savedSelection?.eggId) ?? STARTER_EGGS[0];

  const runtimeRef = useRef<ForestRuntimeState>({
    pet: {
      x: 0.5,
      y: 0.62,
      vy: 0,
      state: "idle",
      stateTimer: 0,
      blinkTimer: 0,
      isBlinking: false,
      activeSnack: null,
    },
    particles: [],
  });

  // Exige sesión autenticada para garantizar que todo el progreso persista en MySQL sin datos huérfanos.
  useEffect(() => {
    if (!getAuthToken()) {
      navigate("/?auth=required", { replace: true });
      return;
    }
    if (!savedSelection && !isHydratingPet) {
      navigate("/seleccion-huevo", { replace: true });
    }
  }, [isHydratingPet, navigate, savedSelection]);

  // Sincroniza modo oscuro, visión cromática y audio con el documento raíz.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark-mode", isDark);
    root.setAttribute("data-vision", vision);
    root.dataset.soundEnabled = String(soundEnabled);
  }, [isDark, vision, soundEnabled]);

  // Persiste caché visual temporal en localStorage sincronizada con MySQL.
  useEffect(() => {
    savePocketState(pocket);
  }, [pocket]);

  // Redirige enlaces heredados ?minigame=... a la nueva consola dedicada /minijuegos/:gameId.
  useEffect(() => {
    const legacyMg = normalizeMinigameId(searchParams.get("minigame"));
    if (!legacyMg) return;
    const qs = new URLSearchParams();
    if (activeRoomCode) qs.set("room", activeRoomCode);
    if (searchParams.get("seed")) qs.set("seed", searchParams.get("seed")!);
    qs.set("from", "/mascota");
    navigate(`/minijuegos/${legacyMg}?${qs.toString()}`, { replace: true });
  }, [activeRoomCode, navigate, searchParams]);

  // Punto rojo de avisos: solo si hay notificaciones reales sin leer en MySQL.
  useEffect(() => {
    if (!getAuthToken()) return;
    let active = true;
    fetchNotificationsFromServer()
      .then(({ unreadCount }) => {
        if (active) setHasUnreadNotifs(unreadCount > 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Si hay sesión iniciada con JWT, hidrata monedas, inventario, decoraciones y mascota desde MySQL.
  useEffect(() => {
    if (!getAuthToken()) return;
    let active = true;

    async function syncFromServer() {
      try {
        const [petRes, pocketRes] = await Promise.all([
          fetchPetFromServer(),
          fetchPocketFromServer(),
        ]);
        if (!active) return;

        if (petRes.pet) {
          const syncedSelection = hydrateStarterSelectionFromServer(petRes.pet);
          setSavedSelection(syncedSelection);
          setPetStage((Math.min(3, Math.max(1, petRes.pet.stage ?? 1)) as PetStage));
          setPetLevel(Math.max(1, petRes.pet.level ?? 1));
          setPetXp(Math.max(0, petRes.pet.xp ?? 0));
          setUnlockedUpgrades(petRes.upgrades ?? petRes.pet.upgrades ?? []);
        }

        if (petRes.pet?.isLightOn !== undefined) {
          setLightsOn(petRes.pet.isLightOn);
        }

        setPocket((prev) => {
          const invMap = new Map(pocketRes.inventory.map((i) => [i.item_id, i]));
          const foodCatalog = pocketRes.catalog.filter((c) => c.category === "food");
          return {
            coins: pocketRes.coins,
            decorations: {
              lantern: invMap.get("lantern")?.is_placed ?? prev.decorations.lantern,
              picnic: invMap.get("picnic")?.is_placed ?? prev.decorations.picnic,
              signpost: invMap.get("signpost")?.is_placed ?? prev.decorations.signpost,
              apple_basket: invMap.get("apple_basket")?.is_placed ?? prev.decorations.apple_basket,
              cheese_table: invMap.get("cheese_table")?.is_placed ?? prev.decorations.cheese_table,
              honey_jar: invMap.get("honey_jar")?.is_placed ?? prev.decorations.honey_jar,
            },
            snacks:
              foodCatalog.length > 0
                ? foodCatalog.map((item) => ({
                    id: item.id,
                    name: item.name,
                    icon: item.icon,
                    // El catálogo de MySQL no trae imagen ni energía:
                    // sin esto el libro caía al emoji y la fruta no se veía.
                    imageSrc: getItemImageSrc(item.id),
                    energy: prev.snacks.find((s) => s.id === item.id)?.energy,
                    count: invMap.get(item.id)?.quantity ?? 0,
                    price: item.price,
                    hunger: item.hunger_boost,
                    happy: item.happy_boost,
                    description: item.description,
                  }))
                : prev.snacks,
            stats: petRes.pet
              ? {
                  hambre: petRes.pet.hunger ?? prev.stats.hambre,
                  felicidad: petRes.pet.happiness ?? prev.stats.felicidad,
                  energia: petRes.pet.energy ?? prev.stats.energia,
                  higiene: petRes.pet.hygiene ?? prev.stats.higiene,
                }
              : prev.stats,
          };
        });
      } catch {
        // Si el backend no responde, conserva el estado local sin interrumpir el juego.
      } finally {
        if (active) {
          setIsHydratingPet(false);
        }
      }
    }

    syncFromServer();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeoutId = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  // Si el jugador dio un alimento desde /libro, reproduce su animación al entrar al claro.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PENDING_SNACK_ANIM_KEY);
      if (!raw) return;
      window.localStorage.removeItem(PENDING_SNACK_ANIM_KEY);
      const pending = JSON.parse(raw) as { id?: string; name?: string; icon?: string };
      if (!pending.id) return;

      const pet = runtimeRef.current.pet;
      pet.state = "eating";
      pet.stateTimer = 2.2;
      pet.activeSnack = pending.id;
      ForestSoundFX.eat(soundEnabled);
      const timerId = window.setTimeout(() => {
        setToast({
          icon: pending.icon ?? "🍓",
          text: `¡Ñam! ${savedSelection?.petName ?? "Tu mascota"} saborea ${pending.name ?? "su merienda"} en el claro.`,
        });
      }, 60);
      return () => window.clearTimeout(timerId);
    } catch {
      // Ignora JSON inválido.
    }
  }, [savedSelection?.petName, soundEnabled]);

  // Al pulsar el libro cerrado, ejecuta la animación de apertura y navega a /libro.
  useEffect(() => {
    if (!isOpeningBook) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => navigate("/libro"),
      reduced ? 40 : 620,
    );
    return () => window.clearTimeout(timer);
  }, [isOpeningBook, navigate]);

  const showForestToast = useCallback((icon: string, text: string) => {
    setToast({ icon, text });
  }, []);

  /**
   * Feedback de cuidado del servidor como aviso de color (V15): verde si el
   * cuidado dio XP, amarillo si la estadística ya estaba llena (0 XP) y
   * azul si es un enfriamiento o el tope diario.
   */
  const mostrarCareFeedback = useCallback(
    (feedback: CareFeedback | null | undefined) => {
      if (!feedback) return;
      if (feedback.reason === "rewarded") {
        avisos.exito(feedback.message, "¡Buen cuidado!");
      } else if (feedback.reason === "stat_full") {
        avisos.aviso(`${feedback.message} (0 XP)`, "Ya está cubierta");
      } else {
        avisos.info(feedback.message, "Cuidado sin XP por ahora");
      }
    },
    [avisos],
  );

  const spawnParticles = useCallback((type: CanvasParticleType, count = 6) => {
    const pet = runtimeRef.current.pet;
    for (let i = 0; i < count; i += 1) {
      runtimeRef.current.particles.push({
        type,
        x: pet.x + (Math.random() - 0.5) * 0.08,
        y: pet.y - 0.04 + (Math.random() - 0.5) * 0.04,
        vx: (Math.random() - 0.5) * 0.07,
        vy: -0.05 - Math.random() * 0.05,
        life: 0.9 + Math.random() * 0.5,
      });
    }
  }, []);

  const handleEnergyTick = useCallback(() => {
    setPocket((prev) =>
      prev.stats.energia < 100
        ? {
            ...prev,
            stats: { ...prev.stats, energia: Math.min(100, prev.stats.energia + 1) },
          }
        : prev,
    );
  }, []);

  if (!savedSelection) return null;

  const currentEvoForm = getEvolutionForm(selectedEgg.id, petStage);
  const nextEvoForm = getNextEvolutionForm(selectedEgg.id, petStage);
  const petName = savedSelection.petName;
  const visionConfig = VISION_MODES.find((m) => m.id === vision) ?? VISION_MODES[0];
  const { stats, coins, decorations } = pocket;

  const avgStat = (stats.hambre + stats.felicidad + stats.energia + stats.higiene) / 4;
  const moodLabel = !lightsOn
    ? `${currentEvoForm.formName.toUpperCase()} · DURMIENDO ZZZ`
    : avgStat >= 90
      ? `${currentEvoForm.formName.toUpperCase()} · RADIANTE · NV.${petLevel}`
      : avgStat >= 65
        ? `${currentEvoForm.formName.toUpperCase()} · TRANQUILO · NV.${petLevel}`
        : `${currentEvoForm.formName.toUpperCase()} · NECESITA MIMOS`;

  const applyServerProgression = (payload: {
    level?: number;
    xp?: number;
    stage?: number;
    evolvedFromStage?: number | null;
  }) => {
    if (typeof payload.level === "number") {
      if (payload.level > petLevel) {
        avisos.exito(
          `¡${petName} ha subido al nivel ${payload.level}! Sigue cuidándola para ver su próxima forma.`,
          "¡Subida de nivel!",
        );
      }
      setPetLevel(payload.level);
    }
    if (typeof payload.xp === "number") setPetXp(payload.xp);
    if (typeof payload.stage === "number") {
      const nextSt = Math.min(3, Math.max(1, payload.stage)) as PetStage;
      setPetStage(nextSt);
      if (payload.evolvedFromStage && payload.evolvedFromStage < nextSt) {
        ForestSoundFX.love(soundEnabled);
        spawnParticles("star", 14);
        avisos.exito(
          `¡${petName} ha evolucionado a su etapa ${nextSt} de 4!`,
          "¡Evolución!",
        );
        setEvolutionCelebration({
          fromStage: Math.min(3, Math.max(1, payload.evolvedFromStage)) as PetStage,
          toStage: nextSt,
        });
      }
    }
  };

  const handleUnlockUpgrade = async (upgradeId: string) => {
    if (!getAuthToken() || busyUpgradeId) return;
    setBusyUpgradeId(upgradeId);
    try {
      const res = await unlockPetUpgradeOnServer(upgradeId);
      setPocket((prev) => ({ ...prev, coins: res.coins }));
      setUnlockedUpgrades(res.upgrades);
      applyServerProgression({
        level: res.pet.level,
        xp: res.pet.xp,
        stage: res.pet.stage,
        evolvedFromStage: res.evolvedFromStage,
      });
      ForestSoundFX.love(soundEnabled);
      avisos.exito(
        `¡Mejora activada! Nivel ${res.pet.level ?? petLevel} (${res.pet.xp ?? petXp}/${xpRequiredForLevel(res.pet.level ?? petLevel)} XP).`,
        "Mejora desbloqueada",
      );
    } catch (err) {
      avisos.error(
        err instanceof Error ? err.message : "No se pudo desbloquear la mejora.",
        "Mejora no desbloqueada",
      );
    } finally {
      setBusyUpgradeId(null);
    }
  };

  const handleOpenBook = () => {
    if (isOpeningBook) return;
    ForestSoundFX.bookOpen(soundEnabled);
    setIsOpeningBook(true);
  };

  const triggerCareAction = (
    action: "comer" | "jugar" | "limpiar" | "mimar" | "luz",
    fromDirectPet = false,
  ) => {
    if (action === "luz") {
      const nextLights = !lightsOn;
      setLightsOn(nextLights);
      ForestSoundFX.sleepToggle(nextLights, soundEnabled);
      if (getAuthToken()) {
        void sendPetCareAction("toggle_light").catch(() => {});
      }
      showForestToast(
        nextLights ? "☀️" : "🌙",
        nextLights
          ? `Amanece en el claro. ¡${petName} despierta con energía!`
          : "Cae la noche en el bosque. Las luciérnagas iluminan el claro.",
      );
      return;
    }

    if (!lightsOn) {
      setLightsOn(true);
    }

    const pet = runtimeRef.current.pet;

    if (action === "comer") {
      ForestSoundFX.eat(soundEnabled);
      const nextSnack = pocket.snacks.find((s) => s.count > 0);
      if (nextSnack) {
        if (getAuthToken()) {
          void consumePocketSnackOnServer(nextSnack.id)
            .then((res) => {
              applyServerProgression(res);
              mostrarCareFeedback(res.careFeedback);
            })
            .catch(() => {});
        }
        setPocket((prev) => ({
          ...prev,
          snacks: prev.snacks.map((s) =>
            s.id === nextSnack.id ? { ...s, count: Math.max(0, s.count - 1) } : s,
          ),
          stats: {
            ...prev.stats,
            hambre: Math.min(100, prev.stats.hambre + nextSnack.hunger),
            felicidad: Math.min(100, prev.stats.felicidad + nextSnack.happy),
            energia: Math.min(100, prev.stats.energia + (nextSnack.energy ?? 0)),
          },
        }));
        pet.state = "eating";
        pet.stateTimer = 2.2;
        pet.activeSnack = nextSnack.id;
        spawnParticles("heart", 5);
        showForestToast(nextSnack.icon, `¡Ñam! ${petName} disfruta de ${nextSnack.name} en el claro.`);
      } else {
        if (getAuthToken()) {
          void sendPetCareAction("feed")
            .then((res) => {
              applyServerProgression({
                level: res.pet.level,
                xp: res.pet.xp,
                stage: res.pet.stage,
                evolvedFromStage: res.evolvedFromStage,
              });
              mostrarCareFeedback(res.careFeedback);
            })
            .catch(() => {});
        }
        setPocket((prev) => ({
          ...prev,
          stats: {
            ...prev.stats,
            hambre: Math.min(100, prev.stats.hambre + 15),
            felicidad: Math.min(100, prev.stats.felicidad + 4),
          },
        }));
        pet.state = "eating";
        pet.stateTimer = 2.0;
        pet.activeSnack = "baya_roja";
        spawnParticles("heart", 4);
        showForestToast("🍓", `¡Ñam! ${petName} disfruta de una baya silvestre del bosque.`);
      }
    } else if (action === "jugar") {
      if (pocket.stats.energia <= 10) {
        ForestSoundFX.blip(soundEnabled);
        avisos.aviso(
          `${petName} está cansada (${Math.round(pocket.stats.energia)}%). Activa LUZ OFF para descansar antes de jugar.`,
          "Necesita descansar",
        );
        return;
      }
      ForestSoundFX.playJump(soundEnabled);
      navigate("/minijuegos/rhythm?from=%2Fmascota");
    } else if (action === "limpiar") {
      ForestSoundFX.clean(soundEnabled);
      if (getAuthToken()) {
        void sendPetCareAction("clean")
          .then((res) => {
            applyServerProgression({
              level: res.pet.level,
              xp: res.pet.xp,
              stage: res.pet.stage,
              evolvedFromStage: res.evolvedFromStage,
            });
            mostrarCareFeedback(res.careFeedback);
          })
          .catch(() => {});
      }
      setPocket((prev) => ({
        ...prev,
        stats: {
          ...prev.stats,
          higiene: 100,
          felicidad: Math.min(100, prev.stats.felicidad + 5),
        },
      }));
      pet.state = "happy";
      pet.stateTimer = 1.6;
      spawnParticles("water", 9);
      showForestToast("💧", `¡Brillante! ${petName} reluce con rocío fresco del bosque.`);
    } else {
      ForestSoundFX.love(soundEnabled);
      if (getAuthToken()) {
        void sendPetCareAction("pet")
          .then((res) => {
            applyServerProgression({
              level: res.pet.level,
              xp: res.pet.xp,
              stage: res.pet.stage,
              evolvedFromStage: res.evolvedFromStage,
            });
            mostrarCareFeedback(res.careFeedback);
          })
          .catch(() => {});
      }
      setPocket((prev) => ({
        ...prev,
        stats: {
          ...prev.stats,
          felicidad: Math.min(100, prev.stats.felicidad + 10),
        },
      }));
      pet.state = "happy";
      pet.stateTimer = 1.7;
      spawnParticles("heart", 7);
      showForestToast(
        "💚",
        fromDirectPet
          ? `Acaricias a ${petName}. ¡Se sonroja feliz!`
          : `¡${petName} salta de cariño en el claro!`,
      );
    }
  };

  const handleCanvasClick = (nx: number, ny: number) => {
    const pet = runtimeRef.current.pet;
    // Caricias: la hitbox es el sprite visible (cabeza incluida),
    // y tiene prioridad sobre troncos, flores y setas de detrás.
    if (petHitboxContains(forestPetHitbox(pet, selectedEgg.id, petStage), nx, ny)) {
      triggerCareAction("mimar", true);
      return;
    }

    if (nx < 0.24 && ny > 0.44 && ny < 0.72) {
      ForestSoundFX.blip(soundEnabled);
      showForestToast("🪵", "Tronco hueco: ¡Un pequeño escarabajo brillante te saluda!");
    } else if (nx > 0.52 && nx < 0.68 && ny > 0.76) {
      ForestSoundFX.blip(soundEnabled);
      showForestToast("🌸", `Flores silvestres: Desprenden un aroma dulce que alegra a ${petName}.`);
    } else if (nx > 0.7 && nx < 0.86 && ny > 0.34 && ny < 0.52) {
      ForestSoundFX.blip(soundEnabled);
      if (getAuthToken()) {
        void discoverPocketCoinOnServer(5)
          .then((res) => {
            setPocket((prev) => ({ ...prev, coins: res.coins }));
            avisos.exito("Setas del bosque: ¡Has encontrado +5 monedas de bolsillo!", "¡Monedas!");
          })
          .catch((err) => {
            avisos.info(
              err instanceof Error ? err.message : "Espera un poco para buscar más setas.",
              "Setas del bosque",
            );
          });
      }
    } else if (ny > 0.45 && ny < 0.85 && nx > 0.25 && nx < 0.75) {
      pet.x = Math.max(0.32, Math.min(0.68, nx));
      pet.y = Math.max(0.52, Math.min(0.74, ny));
      ForestSoundFX.blip(soundEnabled);
    }
  };

  const handleCycleVision = () => {
    const currentIndex = VISION_MODES.findIndex((m) => m.id === vision);
    const next = VISION_MODES[(currentIndex + 1) % VISION_MODES.length];
    setVision(next.id);
    ForestSoundFX.blip(soundEnabled);
    showForestToast("👁️", `Modo de visión cambiado a: ${next.toastName}`);
  };

  const modalHeader =
    openModal === "eventos"
      ? { sub: "TEMPORADA 90s", title: "SALÓN DE EVENTOS DEL BOSQUE" }
      : openModal === "creditos"
        ? { sub: "MONEDERO Y EQUIPO", title: "CRÉDITOS DE BOLSILLO" }
        : openModal === "notificaciones"
          ? { sub: "AVISOS DEL BOLSILLO", title: "NOTIFICACIONES" }
          : { sub: "PERFIL DE CUIDADOR", title: "CUENTA · RELICPOCKET" };

  return (
    <div className={`forest-hud-root${isDark ? " dark-hud" : ""}`}>
      {/* Filtros SVG para accesibilidad visual */}
      <svg className="hidden" aria-hidden="true">
        <defs>
          <filter id="protanopia-filter">
            <feColorMatrix
              type="matrix"
              values="0.567, 0.433, 0,     0, 0
                      0.558, 0.442, 0,     0, 0
                      0,     0.242, 0.758, 0, 0
                      0,     0,     0,     1, 0"
            />
          </filter>
          <filter id="deuteranopia-filter">
            <feColorMatrix
              type="matrix"
              values="0.625, 0.375, 0,   0, 0
                      0.7,   0.3,   0,   0, 0
                      0,     0.3,   0.7, 0, 0
                      0,     0,     0,   1, 0"
            />
          </filter>
          <filter id="tritanopia-filter">
            <feColorMatrix
              type="matrix"
              values="0.95, 0.05,  0,     0, 0
                      0,    0.433, 0.567, 0, 0
                      0,    0.475, 0.525, 0, 0
                      0,    0,     0,     1, 0"
            />
          </filter>
        </defs>
      </svg>

      <div
        id="appRoot"
        className={`relative w-screen h-screen overflow-hidden ${visionConfig.className}`}
      >
        <ForestCanvas
          eggId={selectedEgg.id}
          stage={petStage}
          isNight={!lightsOn}
          decorations={decorations}
          runtimeRef={runtimeRef}
          onEnergyTick={handleEnergyTick}
          onCanvasClick={handleCanvasClick}
        />

        <div className="relative z-10 w-full h-full flex flex-col justify-between p-2.5 sm:p-4 pb-24 lg:pb-4 pointer-events-none">
          {/* 1. BARRA SUPERIOR FLOTANTE */}
          <header
            className="forest-panel pointer-events-auto px-3 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 transition-all duration-300"
          >
            <div className="flex items-center gap-2.5">
              <img
                src="/LogoJPN.png"
                alt="Logo de RelicPocket"
                className="h-9 sm:h-10 w-auto object-contain select-none shrink-0"
              />
              <div>
                <div className="font-pixel-ui font-bold text-sm sm:text-base tracking-wider leading-none">
                  RELICPOCKET
                </div>
                <div className="text-[9px] sm:text-[10px] tracking-widest uppercase opacity-75 mt-0.5">
                  MASCOTAS DE BOLSILLO · 90s
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setIsDark((prev) => !prev);
                  ForestSoundFX.blip(soundEnabled);
                }}
                className="forest-btn px-2.5 py-1.5 text-[10px] sm:text-[11px] font-pixel-ui font-bold flex items-center gap-1.5"
              >
                <span>{isDark ? "☀️" : "🌙"}</span>
                <span>{isDark ? "MODO DÍA" : "MODO OSCURO"}</span>
              </button>

              <button
                type="button"
                onClick={handleCycleVision}
                className="forest-btn px-2.5 py-1.5 text-[10px] sm:text-[11px] font-pixel-ui font-bold flex items-center gap-1.5"
              >
                <span>👁️</span>
                <span>
                  VISIÓN{" "}
                  <span className="text-[var(--hud-accent)] underline">{visionConfig.label}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) ForestSoundFX.blip(true);
                }}
                className="forest-btn px-2.5 py-1.5 text-[10px] sm:text-[11px] font-pixel-ui font-bold flex items-center gap-1.5"
              >
                <span>{soundEnabled ? "🔊" : "🔇"}</span>
                <span>{soundEnabled ? "SONIDO" : "MUDO"}</span>
              </button>
            </div>

            <nav className="hidden md:flex items-center gap-1.5" aria-label="Navegación de RelicPocket">
              <button
                type="button"
                onClick={() => navigate("/minijuegos")}
                className="forest-btn px-3 py-1.5 text-[11px] font-pixel-ui font-bold flex items-center gap-1.5"
              >
                <span>🕹️</span>
                <span>MINIJUEGOS</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  ForestSoundFX.blip(soundEnabled);
                  setOpenModal("eventos");
                }}
                className="forest-btn forest-btn-primary px-3 py-1.5 text-[11px] font-pixel-ui font-bold flex items-center gap-1.5"
              >
                <span>🎮</span>
                <span>SALÓN DE EVENTOS</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  ForestSoundFX.blip(soundEnabled);
                  setOpenModal("creditos");
                }}
                className="forest-btn px-2.5 py-1.5 text-[11px] font-pixel-ui font-bold flex items-center gap-1"
              >
                <span>🪙</span>
                <span>{coins}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  ForestSoundFX.blip(soundEnabled);
                  setHasUnreadNotifs(false);
                  setOpenModal("notificaciones");
                }}
                className="forest-btn relative px-2.5 py-1.5 text-[11px] font-pixel-ui font-bold flex items-center gap-1"
              >
                <span>🔔</span>
                <span className="hidden lg:inline">AVISOS</span>
                {hasUnreadNotifs && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#e63946] border border-[var(--hud-border)]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  ForestSoundFX.blip(soundEnabled);
                  setOpenModal("cuenta");
                }}
                className="forest-btn px-2.5 py-1.5 text-[11px] font-pixel-ui font-bold flex items-center gap-1.5"
              >
                <span>👤</span>
                <span>CUENTA</span>
              </button>
            </nav>
          </header>

          {/* ÁREA CENTRAL: LIBRO CERRADO IZQUIERDA + CLARO ABIERTO + ESTADÍSTICAS DERECHA */}
          <main className="flex-1 flex items-stretch justify-between gap-3 py-2.5 min-h-0">
            {/* 2. LATERAL IZQUIERDO: LIBRO DE BOLSILLO CERRADO */}
            <aside className="hidden lg:flex flex-col justify-center w-56 xl:w-64 shrink-0 pointer-events-none transition-all duration-300">
              <div className="flex flex-col gap-2 pointer-events-auto">
                <span className="text-[10px] font-bold tracking-widest uppercase text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] px-1">
                  01 · BOLSILLO
                </span>

                <button
                  type="button"
                  onClick={handleOpenBook}
                  className={`pocket-book-closed${isOpeningBook ? " is-opening" : ""}`}
                  aria-label="Abrir Libro de Bolsillo (Tienda, Amigos e Inventario)"
                >
                  <span className="pocket-book-closed__spine" aria-hidden="true" />
                  <span className="pocket-book-closed__inner" aria-hidden="true">
                    <span className="pocket-book-closed__inner-sheet">
                      <span className="pocket-book-closed__inner-lines" />
                    </span>
                  </span>
                  <span className="pocket-book-closed__cover">
                    <span className="pocket-book-closed__clasp pocket-book-closed__clasp--top" aria-hidden="true" />
                    <span className="pocket-book-closed__clasp pocket-book-closed__clasp--bottom" aria-hidden="true" />
                    <span className="pocket-book-closed__badge font-pixel-ui">📖 BOLSILLO</span>
                    <strong className="pocket-book-closed__title font-pixel-title">
                      LIBRO
                    </strong>
                    <span className="pocket-book-closed__sub">
                      Tienda · Amigos · Mochila
                    </span>
                    <span className="pocket-book-closed__cta font-pixel-ui">
                      {isOpeningBook ? "ABRIENDO..." : "ABRIR LIBRO"}
                    </span>
                  </span>
                  <span className="pocket-book-closed__pages" aria-hidden="true" />
                  <span className="pocket-book-closed__ribbon" aria-hidden="true" />
                </button>

                {/* Botón del Mapa del Poblado con icono de brújula pixel-art */}
                <button
                  type="button"
                  onClick={() => {
                    ForestSoundFX.playJump(soundEnabled);
                    navigate("/mapa");
                  }}
                  className="forest-panel pointer-events-auto mt-2 px-3 py-2.5 flex items-center gap-2.5 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
                  aria-label="Abrir Mapa del Poblado y casas de amigos"
                >
                  <img
                    src="/map/compass-icon.png"
                    alt="Mapa del Poblado"
                    className="w-10 h-10 object-contain shrink-0"
                    style={{ imageRendering: "pixelated" }}
                  />
                  <div className="min-w-0">
                    <div className="font-pixel-ui text-[10px] font-bold text-[var(--hud-accent)]">
                      MAPA DEL POBLADO
                    </div>
                    <div className="text-[10px] opacity-80 leading-tight">
                      Visita a tu grupo y decora tu casa
                    </div>
                  </div>
                </button>
              </div>
            </aside>

            {/* 3. CENTRO: CLARO DEL BOSQUE ABIERTO */}
            <section className="flex-1 flex flex-col justify-start gap-2 items-center min-w-0 pointer-events-none">
              <div className="forest-panel pointer-events-auto w-full max-w-2xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-all duration-300">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[9px] font-bold tracking-widest uppercase px-1.5 py-0.5 rounded bg-[var(--hud-accent)] text-white">
                      02 · HÁBITAT EN VIVO
                    </span>
                    <span className="text-[10px] font-pixel-ui opacity-75">
                      CLARO DEL BOSQUE · NV. {String(petLevel).padStart(2, "0")} · ETAPA {petStage}/3 ({currentEvoForm.formName.toUpperCase()})
                    </span>
                  </div>
                  <h1 className="font-pixel-title text-xs sm:text-sm md:text-base tracking-wide mt-1.5 leading-snug">
                    HABITACIÓN DE {petName.toUpperCase()}
                  </h1>
                  <p className="text-[11px] opacity-80 leading-snug mt-0.5">
                    {currentEvoForm.summary}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      ForestSoundFX.blip(soundEnabled);
                      setEvolutionOpen(true);
                    }}
                    className="forest-btn forest-btn-primary px-2.5 py-1 font-pixel-ui text-[10px] font-bold flex items-center gap-1"
                  >
                    <span>✨</span>
                    <span>EVOLUCIÓN</span>
                  </button>
                  <span className="px-2.5 py-1 rounded-lg border-2 border-[var(--hud-border)] bg-[var(--hud-accent-soft)] font-pixel-ui text-[10px] font-bold flex items-center gap-1">
                    🔒 VÍNCULO FIJADO
                  </span>
                </div>
              </div>

                {/* Estadísticas en móvil: el panel lateral solo existe desde
                    md, así que en teléfono se resumen aquí en 4 columnas. */}
                <div
                  className="forest-panel pointer-events-auto w-full max-w-2xl px-2.5 py-2 grid grid-cols-4 gap-2 md:hidden"
                  aria-label="Estadísticas de la mascota"
                >
                  {(
                    [
                      ["🍴", "Hambre", stats.hambre],
                      ["💚", "Felicidad", stats.felicidad],
                      ["⚡", "Energía", stats.energia],
                      ["💧", "Higiene", stats.higiene],
                    ] as const
                  ).map(([icon, label, value]) => (
                    <div key={label} className="min-w-0">
                      <div className="text-[10px] font-bold whitespace-nowrap">
                        {icon} {label}
                      </div>
                      <div className="mt-1 flex items-center gap-1">
                        <span className="font-pixel-ui text-[10px] font-bold">
                          {Math.round(value)}%
                        </span>
                      <div
                        className="h-2 flex-1 rounded-full border border-[var(--hud-border)] bg-black/15 overflow-hidden"
                        role="progressbar"
                        aria-label={label}
                        aria-valuenow={Math.round(value)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className={`h-full transition-all duration-300 ${
                            value < 25
                              ? "bg-[#dc2626]"
                              : value < 50
                                ? "bg-[#d97706]"
                                : "bg-[var(--hud-accent)]"
                          }`}
                          style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
                        />
                      </div>
                      </div>
                    </div>
                  ))}
                </div>


              <div className="flex flex-col items-center gap-2 my-auto">
                <div
                  className={`transition-all duration-300 pointer-events-none forest-panel px-3.5 py-1.5 text-xs font-medium flex items-center gap-2 ${
                    toast ? "opacity-100" : "opacity-0"
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  <span>{toast?.icon ?? "🌿"}</span>
                  <span>{toast?.text ?? ""}</span>
                </div>
              </div>

              <div className="w-full max-w-2xl flex flex-col items-center gap-2 pointer-events-auto transition-all duration-300">
                <div className="forest-card px-4 py-1 text-center animate-bob">
                  <div className="font-pixel-ui font-bold text-xs sm:text-sm tracking-wider">
                    {petName}
                  </div>
                  <div className="text-[9px] font-bold tracking-widest uppercase text-[var(--hud-accent)]">
                    {moodLabel}
                  </div>
                </div>

                <div className="forest-panel w-full p-2 grid grid-cols-5 gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => triggerCareAction("comer")}
                    className="forest-btn py-2 px-1 flex flex-col items-center justify-center gap-1"
                  >
                    <span className="text-base sm:text-lg leading-none">🍴</span>
                    <span className="font-pixel-ui text-[9px] sm:text-[10px] font-bold tracking-wider">
                      COMER
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerCareAction("jugar")}
                    className="forest-btn py-2 px-1 flex flex-col items-center justify-center gap-1"
                  >
                    <span className="text-base sm:text-lg leading-none">✨</span>
                    <span className="font-pixel-ui text-[9px] sm:text-[10px] font-bold tracking-wider">
                      JUGAR
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerCareAction("limpiar")}
                    className="forest-btn py-2 px-1 flex flex-col items-center justify-center gap-1"
                  >
                    <span className="text-base sm:text-lg leading-none">💧</span>
                    <span className="font-pixel-ui text-[9px] sm:text-[10px] font-bold tracking-wider">
                      LIMPIAR
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerCareAction("mimar")}
                    className="forest-btn py-2 px-1 flex flex-col items-center justify-center gap-1"
                  >
                    <span className="text-base sm:text-lg leading-none">💚</span>
                    <span className="font-pixel-ui text-[9px] sm:text-[10px] font-bold tracking-wider">
                      MIMAR
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerCareAction("luz")}
                    className="forest-btn forest-btn-primary py-2 px-1 flex flex-col items-center justify-center gap-1"
                  >
                    <span className="text-base sm:text-lg leading-none">
                      {lightsOn ? "☀️" : "🌙"}
                    </span>
                    <span className="font-pixel-ui text-[9px] sm:text-[10px] font-bold tracking-wider">
                      {lightsOn ? "LUZ ON" : "LUZ OFF"}
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* 4. LATERAL DERECHO: SOLO ESTADÍSTICAS + VÍNCULO ACTIVO */}
            <aside className="hidden md:flex flex-col justify-end w-64 xl:w-72 shrink-0 pointer-events-none transition-all duration-300">
              <div className="forest-panel pointer-events-auto p-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[9px] font-bold tracking-widest uppercase text-[var(--hud-accent)]">
                      03 · ESTADO DE MASCOTA
                    </div>
                    <div className="font-pixel-ui font-bold text-xs tracking-wide">
                      ESTADÍSTICAS
                    </div>
                  </div>
                  <span className="w-6 h-6 rounded border border-[var(--hud-border)] flex items-center justify-center text-xs bg-black/5">
                    🔒
                  </span>
                </div>

                <div className="forest-card p-2 flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-lg border-2 border-[var(--hud-border)] bg-[var(--lcd-screen)] flex items-center justify-center shrink-0 p-1">
                    <PetSprite
                      eggId={selectedEgg.id}
                      stage={petStage}
                      mood="happy"
                      className="w-8 h-8"
                      label={`${petName} (${currentEvoForm.formName})`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <div className="font-bold text-xs leading-tight truncate">{petName}</div>
                      <span className="font-pixel-ui text-[10px] font-bold text-[var(--hud-accent)]">
                        NV.{petLevel}
                      </span>
                    </div>
                    <div className="text-[9px] tracking-wider uppercase opacity-75 mt-0.5 truncate">
                      {currentEvoForm.formName.toUpperCase()} · ETAPA {petStage}/3
                    </div>
                    <div className="mt-1 w-full h-1.5 rounded-full bg-black/15 overflow-hidden">
                      <div
                        className="h-full bg-[var(--hud-accent)] transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(4, (petXp / xpRequiredForLevel(petLevel)) * 100))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[9px] opacity-75 mt-0.5">
                      <span>{petXp}/{xpRequiredForLevel(petLevel)} XP</span>
                      <span>
                        {nextEvoForm ? `Próx: ${nextEvoForm.formName}` : "Forma Suprema"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 text-xs">
                  <div>
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="font-medium flex items-center gap-1 text-[11px]">🍴 Hambre</span>
                      <span className="font-pixel-ui font-bold text-[11px]">{Math.round(stats.hambre)}%</span>
                    </div>
                    <SegmentedBar value={stats.hambre} />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="font-medium flex items-center gap-1 text-[11px]">💚 Felicidad</span>
                      <span className="font-pixel-ui font-bold text-[11px]">{Math.round(stats.felicidad)}%</span>
                    </div>
                    <SegmentedBar value={stats.felicidad} />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="font-medium flex items-center gap-1 text-[11px]">⚡ Energía</span>
                      <span className="font-pixel-ui font-bold text-[11px]">{Math.round(stats.energia)}%</span>
                    </div>
                    <SegmentedBar value={stats.energia} />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="font-medium flex items-center gap-1 text-[11px]">💧 Higiene</span>
                      <span className="font-pixel-ui font-bold text-[11px]">{Math.round(stats.higiene)}%</span>
                    </div>
                    <SegmentedBar value={stats.higiene} />
                  </div>
                </div>

                <div className="rounded-xl border-2 border-[var(--hud-accent)] bg-[var(--hud-accent-soft)] p-2">
                  <div className="text-[9px] font-bold tracking-wider uppercase text-[var(--hud-accent)] flex items-center gap-1">
                    🛡️ VÍNCULO ACTIVO · BLOQUEADO
                  </div>
                  <p className="text-[10px] leading-snug opacity-85 mt-0.5">
                    Asignada desde {selectedEgg.title}. No se puede cambiar.
                  </p>
                </div>
              </div>
            </aside>
          </main>

          {/* Mapa sigue alcanzable en móvil/tablet junto a la nav inferior */}
          <div className="flex lg:hidden justify-center pointer-events-auto">
            <button
              type="button"
              onClick={() => navigate("/mapa")}
              className="forest-btn px-4 py-2 text-[11px] font-pixel-ui font-bold flex items-center gap-1.5 min-h-11"
            >
              <img src="/map/compass-icon.png" alt="" className="w-4 h-4 object-contain" />
              <span>MAPA DEL POBLADO</span>
            </button>
          </div>
        </div>

        <MobileNav
          active={openModal === "cuenta" ? "cuenta" : "claro"}
          onAccount={() => setOpenModal("cuenta")}
        />

        {/* MODAL DE CABECERA (SALÓN DE EVENTOS, CRÉDITOS, AVISOS, CUENTA) */}
        {openModal && (
          <div
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                ForestSoundFX.blip(soundEnabled);
                setOpenModal(null);
              }
            }}
            className="fixed inset-0 z-30 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4 pointer-events-auto"
          >
            <div className="forest-panel animate-pop w-full max-w-md p-4 flex flex-col gap-3 max-h-[82vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b-2 border-[var(--hud-border)] pb-2">
                <div>
                  <div className="text-[9px] font-bold tracking-widest uppercase text-[var(--hud-accent)]">
                    {modalHeader.sub}
                  </div>
                  <h2 className="font-pixel-ui font-bold text-sm sm:text-base">{modalHeader.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    ForestSoundFX.blip(soundEnabled);
                    setOpenModal(null);
                  }}
                  className="forest-btn w-8 h-8 flex items-center justify-center font-pixel-ui font-bold text-xs"
                  aria-label="Cerrar ventana"
                >
                  ✕
                </button>
              </div>

              <div className="flex flex-col gap-2.5 text-xs">
                {openModal === "eventos" && (
                  <>
                    <CoopEventsPanel
                      soundEnabled={soundEnabled}
                      onCoinsChange={(nextCoins) =>
                        setPocket((prev) => ({ ...prev, coins: nextCoins }))
                      }
                    />
                    <div className="forest-card p-3 bg-[var(--hud-accent-soft)] flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-pixel-ui font-bold text-xs text-[var(--hud-accent)]">
                          SALONES MULTIJUGADOR CON CÓDIGO
                        </span>
                        <span className="forest-pill text-[9px]">EN VIVO</span>
                      </div>
                      <p className="opacity-85 leading-snug">
                        Genera un código de 6 caracteres para crear un grupo de amigos, únete a otros salones y mira qué jugadores están en línea.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenModal(null);
                          navigate("/salones");
                        }}
                        className="forest-btn forest-btn-primary w-full py-2 font-pixel-ui text-[10px] font-bold"
                      >
                        ABRIR SALONES MULTIJUGADOR →
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenModal(null);
                          navigate("/minijuegos");
                        }}
                        className="forest-btn w-full py-2 font-pixel-ui text-[10px] font-bold"
                      >
                        🕹️ VER CATÁLOGO DE MINIJUEGOS
                      </button>
                    </div>

                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--hud-accent)] pt-1">
                      ACTIVIDADES DISPONIBLES EN EL CLARO
                    </div>
                    {PLAYABLE_MINIGAMES.map((mg) => (
                      <div key={mg.id} className="forest-card p-3 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-pixel-ui font-bold text-xs text-[var(--hud-accent)]">
                            {mg.title}
                          </span>
                          <span className="forest-pill text-[9px]">{mg.players}</span>
                        </div>
                        <p className="opacity-85 leading-snug">{mg.description}</p>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[10px] font-semibold opacity-75">
                            Premio: {mg.rewardLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenModal(null);
                              ForestSoundFX.playJump(soundEnabled);
                              navigate(`/minijuegos/${mg.id}?from=%2Fmascota`);
                            }}
                            className="forest-btn forest-btn-primary px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                          >
                            JUGAR AHORA
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="forest-card p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-pixel-ui font-bold text-xs text-[var(--hud-accent)]">
                          ♞ Ajedrez Relic
                        </span>
                        <span className="forest-pill text-[9px]">CONTRA LA MÁQUINA</span>
                      </div>
                      <p className="opacity-85 leading-snug">
                        Partida completa en su ventana consola, en fácil o difícil. Se guarda en
                        tu cuenta tras cada jugada: sal y retómala cuando quieras.
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] font-semibold opacity-75">
                          Premio: hasta 45 🪙 + 50 XP
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenModal(null);
                            ForestSoundFX.playJump(soundEnabled);
                            navigate("/minijuegos/ajedrez?from=%2Fmascota");
                          }}
                          className="forest-btn forest-btn-primary px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                        >
                          JUGAR AHORA
                        </button>
                      </div>
                    </div>

                    <div className="forest-card p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-pixel-ui font-bold text-xs text-[var(--hud-accent)]">
                          ⬡ Ajedrez Hexagonal
                        </span>
                        <span className="forest-pill text-[9px]">6 JUGADORES</span>
                      </div>
                      <p className="opacity-85 leading-snug">
                        Modo estrella multijugador: seis ejércitos en un tablero hexagonal.
                        Crea un salón con código, invita a tus amistades y rellena con bots si
                        falta gente. Sé el último rey en pie.
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] font-semibold opacity-75">
                          Premio: hasta 60 🪙 + 70 XP
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenModal(null);
                            ForestSoundFX.playJump(soundEnabled);
                            navigate("/minijuegos/ajedrez-hexagonal?from=%2Fmascota");
                          }}
                          className="forest-btn forest-btn-primary px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                        >
                          JUGAR AHORA
                        </button>
                      </div>
                    </div>

                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--hud-accent)] pt-2">
                      MINIJUEGOS PARTY MULTIJUGADOR
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {PARTY_MINIGAMES.map((party) => (
                        <div key={party.id} className="forest-card p-2.5 flex flex-col justify-between gap-2">
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <strong className="font-pixel-ui text-[10px] text-[var(--hud-accent)]">
                                {party.title}
                              </strong>
                              <span className="text-[9px] font-bold opacity-70">{party.players}</span>
                            </div>
                            <p className="mt-1 text-[11px] leading-snug opacity-80">
                              {party.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenModal(null);
                              ForestSoundFX.playJump(soundEnabled);
                              navigate(`/minijuegos/${party.id}?from=%2Fmascota`);
                            }}
                            className="forest-btn forest-btn-primary w-full py-1.5 font-pixel-ui text-[9px] font-bold"
                          >
                            JUGAR AHORA
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {openModal === "creditos" && (
                  <div className="forest-card p-3 text-center">
                    <div className="font-pixel-title text-lg text-[var(--hud-accent)]">🪙 {coins}</div>
                    <p className="mt-2 opacity-80">
                      Gana más monedas cuidando a {petName} y explorando el claro del bosque.
                    </p>
                    <p className="mt-2 text-[11px] opacity-70">
                      Créditos de RelicPocket: Yan Studio · Belén Gutiérrez
                    </p>
                  </div>
                )}

                {openModal === "notificaciones" && (
                  <>
                    <NotificationsPanel
                      onUnreadChange={(unreadCount) => setHasUnreadNotifs(unreadCount > 0)}
                      onNavigate={() => setOpenModal(null)}
                    />
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--hud-accent)] pt-1">
                      ESTADO DE TU MASCOTA
                    </div>
                    <div className="forest-card p-2.5">
                      ✨ <b>{petName}</b> se encuentra en <b>{currentEvoForm.title}</b> (Nivel {petLevel}, {petXp}/{xpRequiredForLevel(petLevel)} XP).
                    </div>
                    <div className="forest-card p-2.5">
                      {nextEvoForm ? (
                        <>
                          🌱 Próxima evolución disponible: <b>{nextEvoForm.formName}</b> a partir del Nivel {nextEvoForm.minLevel}.
                        </>
                      ) : (
                        <>
                          👑 <b>{petName}</b> ha despertado su forma suprema de Guardián Reliquia.
                        </>
                      )}
                    </div>
                  </>
                )}

                {openModal === "cuenta" && (
                  <div className="flex flex-col gap-2.5">
                    <div className="forest-card p-3 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg border-2 border-[var(--hud-border)] bg-[var(--hud-accent)] text-white font-pixel-ui font-bold flex items-center justify-center">
                        {(authUser?.username ?? petName).slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold truncate">{authUser?.username ?? "Cuidador RelicPocket"}</div>
                        <div className="text-[11px] opacity-75 truncate">
                          {authUser?.email ?? ""} · {petName} ({currentEvoForm.formName})
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        clearAuthSession();
                        navigate("/");
                      }}
                      className="forest-btn w-full py-2 font-pixel-ui text-[10px] font-bold"
                    >
                      🚪 CERRAR SESIÓN
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      {isOpeningBook && (
        <div className="pocket-book-transition-backdrop" aria-hidden="true" />
      )}
      <EvolutionDrawerModal
        open={evolutionOpen}
        eggId={selectedEgg.id}
        petName={petName}
        stage={petStage}
        level={petLevel}
        xp={petXp}
        coins={coins}
        unlockedUpgrades={unlockedUpgrades}
        busyUpgradeId={busyUpgradeId}
        onUnlockUpgrade={handleUnlockUpgrade}
        onClose={() => setEvolutionOpen(false)}
      />
      <EvolutionCelebrationModal
        celebration={evolutionCelebration}
        eggId={selectedEgg.id}
        petName={petName}
        level={petLevel}
        onClose={() => setEvolutionCelebration(null)}
      />
    </div>
  );
}

export default PetPage;
