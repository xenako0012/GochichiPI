import { getItemImageSrc } from "./itemSprites.js";
import {
  STARTER_EGGS,
  type PocketBookState,
  type StarterEggSelection,
} from "../types/game";

// Claves compartidas por el flujo de selección e introducción del juego.
export const STARTER_SELECTION_STORAGE_KEY = "relicpocket.starter-selection";
export const FIRST_RUN_TUTORIAL_STORAGE_KEY = "relicpocket.tutorial-seen";
export const POCKET_STATE_STORAGE_KEY = "relicpocket.pocket-state";
export const PENDING_SNACK_ANIM_KEY = "relicpocket.pending-snack-anim";

/** Lee una elección guardada y comprueba que siga coincidiendo con un huevo existente. */
export function readStarterSelection(): StarterEggSelection | null {
  if (typeof window === "undefined") return null;

  try {
    const storedValue = window.localStorage.getItem(STARTER_SELECTION_STORAGE_KEY);
    if (!storedValue) return null;

    const parsedValue: unknown = JSON.parse(storedValue);
    if (typeof parsedValue !== "object" || parsedValue === null) return null;

    const selection = parsedValue as Partial<StarterEggSelection>;
    const matchingEgg = STARTER_EGGS.find(
      (egg) => egg.id === selection.eggId && egg.eggType === selection.eggType,
    );
    if (!matchingEgg || typeof selection.petName !== "string") return null;

    const trimmedName = selection.petName.trim();
    if (!trimmedName) return null;

    return {
      eggId: matchingEgg.id,
      eggType: matchingEgg.eggType,
      petName: trimmedName,
    };
  } catch {
    // Puede fallar si el navegador bloquea el almacenamiento local.
    return null;
  }
}

/** Indica si el jugador ya tiene una mascota inicial asignada y bloqueada. */
export function hasLockedStarterPet(): boolean {
  return readStarterSelection() !== null;
}

/**
 * Guarda la elección inicial por primera vez; impide sobrescribir si ya existe
 * una mascota activa o si el navegador bloquea localStorage.
 */
export function saveStarterSelection(selection: StarterEggSelection): boolean {
  if (typeof window === "undefined") return false;
  if (readStarterSelection() !== null) return false;

  try {
    window.localStorage.setItem(STARTER_SELECTION_STORAGE_KEY, JSON.stringify(selection));
    return true;
  } catch {
    return false;
  }
}

/**
 * Sincroniza en localStorage la mascota activa asociada a la cuenta autenticada en el servidor.
 */
export function hydrateStarterSelectionFromServer(pet: {
  name: string;
  eggId?: string | null;
  eggType?: string | null;
  egg_id?: string | null;
  egg_type?: string | null;
}): StarterEggSelection {
  const rawEggId = pet.eggId ?? pet.egg_id ?? null;
  const rawEggType = pet.eggType ?? pet.egg_type ?? null;
  const matched =
    STARTER_EGGS.find((egg) => egg.id === rawEggId) ??
    STARTER_EGGS.find((egg) => egg.eggType === rawEggType) ??
    STARTER_EGGS[0];

  const normalized: StarterEggSelection = {
    eggId: matched.id,
    eggType: matched.eggType,
    petName: pet.name.trim() || matched.title,
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STARTER_SELECTION_STORAGE_KEY, JSON.stringify(normalized));
      window.localStorage.setItem(FIRST_RUN_TUTORIAL_STORAGE_KEY, "true");
    } catch {
      // Continúa en memoria si localStorage está restringido.
    }
  }

  return normalized;
}

/** Indica si ya se completó o se saltó la intro en este navegador. */
export function hasSeenFirstRunTutorial(): boolean {
  if (typeof window === "undefined") return false;

  try {
    return window.localStorage.getItem(FIRST_RUN_TUTORIAL_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

/** Marca la intro como vista para que no vuelva a aparecer tras futuras elecciones. */
export function markFirstRunTutorialSeen(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(FIRST_RUN_TUTORIAL_STORAGE_KEY, "true");
  } catch {
    // La navegación continúa aunque el navegador no permita persistir esta preferencia.
  }
}

export function createDefaultPocketState(eggId: StarterEggSelection["eggId"] = "huevo1"): PocketBookState {
  const starter = STARTER_EGGS.find((egg) => egg.id === eggId) ?? STARTER_EGGS[0];
  return {
    coins: 240,
    decorations: {
      lantern: true,
      picnic: false,
      signpost: false,
      apple_basket: false,
      cheese_table: false,
      honey_jar: false,
    },
    snacks: [
      {
        id: "baya_roja",
        name: "Baya del Claro",
        icon: "🍓",
        imageSrc: getItemImageSrc("baya_roja"),
        count: 4,
        price: 15,
        hunger: 15,
        happy: 5,
        energy: 2,
        description: "Fruta silvestre dulce recogida junto al claro del bosque.",
      },
      {
        id: "manzana_claro",
        name: "Manzana Crujiente",
        icon: "🍎",
        imageSrc: "/items/manzana_claro.png",
        count: 2,
        price: 18,
        hunger: 18,
        happy: 8,
        energy: 4,
        description: "Manzana roja fresca; tu mascota la disfruta mordisco a mordisco hasta el corazón.",
      },
      {
        id: "platano_dulce",
        name: "Plátano Dorado",
        icon: "🍌",
        imageSrc: "/items/platano_dulce.png",
        count: 2,
        price: 16,
        hunger: 14,
        happy: 10,
        energy: 8,
        description: "Fruta energética del claro; recarga fuerzas al instante tras pelarla.",
      },
      {
        id: "onigiri_bosque",
        name: "Onigiri Clásico",
        icon: "🍙",
        imageSrc: "/items/onigiri_bosque.png",
        count: 1,
        price: 22,
        hunger: 26,
        happy: 8,
        energy: 4,
        description: "Bola de arroz triangular con alga nori crujiente; sacia rápido.",
      },
      {
        id: "te_hojas",
        name: "Té de Rocío",
        icon: "🍵",
        imageSrc: "/items/te_hojas.png",
        count: 3,
        price: 20,
        hunger: 10,
        happy: 10,
        energy: 6,
        description: "Infusión tibia que reconforta a tu criatura tras jugar.",
      },
      {
        id: "pastel_musgo",
        name: "Pastelito Dulce",
        icon: "🍰",
        imageSrc: getItemImageSrc("pastel_musgo"),
        count: 2,
        price: 30,
        hunger: 25,
        happy: 15,
        energy: 5,
        description: "Bizcocho esponjoso horneado con miel de trébol.",
      },
      {
        id: "sopa_letras",
        name: "Sopa de Letras",
        icon: "🍲",
        imageSrc: "/items/sopa_letras.png",
        count: 0,
        price: 34,
        hunger: 28,
        happy: 18,
        energy: 10,
        description: "Tazón humeante con letras A-B-C-D flotantes; sube mucho el ánimo.",
      },
      {
        id: "tortitas_miel",
        name: "Torre de Tortitas",
        icon: "🥞",
        imageSrc: "/items/tortitas_miel.png",
        count: 0,
        price: 40,
        hunger: 32,
        happy: 24,
        energy: 12,
        description: "Torre esponjosa con mantequilla y sirope dorado; el festín favorito del claro.",
      },
      {
        id: "burger_estrella",
        name: "Burger Estrella",
        icon: "🍔",
        imageSrc: "/items/burger_estrella.png",
        count: 0,
        price: 45,
        hunger: 38,
        happy: 20,
        energy: 6,
        description: "Hamburguesa con queso fundido y palillo estelar para grandes aventuras.",
      },
    ],
    stats: {
      hambre: Math.min(100, starter.baseStats.hunger + 18),
      felicidad: Math.min(100, starter.baseStats.happiness + 18),
      energia: starter.baseStats.energy,
      higiene: Math.min(100, starter.baseStats.hygiene + 18),
    },
  };
}

/** Lee monedas, decoraciones, snacks y estadísticas compartidas entre /mascota y /libro. */
export function readPocketState(eggId: StarterEggSelection["eggId"] = "huevo1"): PocketBookState {
  const fallback = createDefaultPocketState(eggId);
  if (typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(POCKET_STATE_STORAGE_KEY);
    if (!raw) return fallback;

    const parsed = JSON.parse(raw) as Partial<PocketBookState>;
    return {
      coins: typeof parsed.coins === "number" ? Math.max(0, parsed.coins) : fallback.coins,
      decorations: {
        lantern: parsed.decorations?.lantern ?? fallback.decorations.lantern,
        picnic: parsed.decorations?.picnic ?? fallback.decorations.picnic,
        signpost: parsed.decorations?.signpost ?? fallback.decorations.signpost,
        apple_basket: parsed.decorations?.apple_basket ?? fallback.decorations.apple_basket,
        cheese_table: parsed.decorations?.cheese_table ?? fallback.decorations.cheese_table,
        honey_jar: parsed.decorations?.honey_jar ?? fallback.decorations.honey_jar,
      },
      snacks:
        Array.isArray(parsed.snacks) && parsed.snacks.length > 0
          ? fallback.snacks.map((defSnack) => {
              const saved = parsed.snacks?.find((s) => s.id === defSnack.id);
              return saved ? { ...defSnack, count: saved.count } : defSnack;
            })
          : fallback.snacks,
      stats: {
        hambre: typeof parsed.stats?.hambre === "number" ? parsed.stats.hambre : fallback.stats.hambre,
        felicidad: typeof parsed.stats?.felicidad === "number" ? parsed.stats.felicidad : fallback.stats.felicidad,
        energia: typeof parsed.stats?.energia === "number" ? parsed.stats.energia : fallback.stats.energia,
        higiene: typeof parsed.stats?.higiene === "number" ? parsed.stats.higiene : fallback.stats.higiene,
      },
    };
  } catch {
    return fallback;
  }
}

/** Persiste monedas, decoraciones, snacks y estadísticas en localStorage. */
export function savePocketState(state: PocketBookState): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(POCKET_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Continúa sin persistencia si el navegador restringe el almacenamiento.
  }
}
