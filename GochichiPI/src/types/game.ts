// Colores disponibles para las mascotas iniciales y el huevo que las representa.
export type EggType = "verde" | "rosa" | "azul";

// Identificadores usados en las variables CSS de color de cada huevo.
export type EggId = "huevo1" | "huevo2" | "huevo3";

// Perfiles cromáticos que adapta el tema visual de la interfaz.
export type VisionProfile = "est" | "deu" | "pro" | "tri";

// Estados reactivos del personaje dentro de la habitación de la consola de bolsillo.
export type PetMood = "idle" | "happy" | "feed" | "play" | "clean" | "sleep";

/** Rasgos de la especie que nace de cada huevo: cambian la silueta, no solo el color. */
export interface PetSpecies {
  name: string;
  trait: string;
  greeting: string;
}

// Cada huevo nace directamente en la primera de sus 3 etapas pixel-art: escarabajo, conejo-flor o medusa.
export const PET_SPECIES: Record<EggId, PetSpecies> = {
  huevo1: {
    name: "Florabrote",
    trait: "Escarabajo verde acorazado de cuernos dorados y alas translúcidas",
    greeting: "¡LISTO PARA EL CLARO!",
  },
  huevo2: {
    name: "Lunareja",
    trait: "Coneja crema envuelta en pétalos rojos y flores naranjas",
    greeting: "¡HOLI ♥!",
  },
  huevo3: {
    name: "Astrolín",
    trait: "Medusa violeta y celeste que flota sobre la marea lunar",
    greeting: "¡A EXPLORAR!",
  },
};

/** Datos de diseño y estadísticas iniciales de una opción del menú de huevos. */
export interface StarterEgg {
  id: EggId;
  eggType: EggType;
  imageSrc: string;
  title: string;
  archetype: string;
  description: string;
  defaultPetName: string;
  baseStats: {
    hunger: number;
    happiness: number;
    energy: number;
    hygiene: number;
  };
  badgeText: string;
}

/** Forma guardada en localStorage para que la pantalla de mascota pueda recuperarla. */
export interface StarterEggSelection {
  eggId: EggId;
  eggType: EggType;
  petName: string;
}

/** Pestañas principales del libro de bolsillo (/libro). */
export type PocketBookTab = "objetos" | "comida" | "inventario" | "amigos";

/** Decoraciones colocables en el claro del bosque (no comestibles). */
export interface ForestDecorations {
  lantern: boolean;
  picnic: boolean;
  signpost: boolean;
  apple_basket: boolean;
  cheese_table: boolean;
  honey_jar: boolean;
}

/** Snack disponible en tienda e inventario (con efectos y animación propia). */
export interface PocketSnack {
  id: string;
  name: string;
  icon: string;
  imageSrc?: string;
  count: number;
  price: number;
  hunger: number;
  happy: number;
  energy?: number;
  description: string;
}

/** Estado persistido compartido entre /mascota y /libro. */
export interface PocketBookState {
  coins: number;
  decorations: ForestDecorations;
  snacks: PocketSnack[];
  stats: {
    hambre: number;
    felicidad: number;
    energia: number;
    higiene: number;
  };
}

// Huevo verde: crecimiento equilibrado, rosa: sociabilidad, azul: exploración.
export const STARTER_EGGS = [
  {
    id: "huevo1",
    eggType: "verde",
    imageSrc: "/eggs/egg-green.png",
    title: "HUEVO VERDE",
    archetype: "Equilibrado",
    description: "Un comienzo sereno: crece con rutinas equilibradas y se adapta a cada aventura.",
    defaultPetName: "Broti",
    baseStats: { hunger: 82, happiness: 82, energy: 82, hygiene: 82 },
    badgeText: "EQUILIBRIO",
  },
  {
    id: "huevo2",
    eggType: "rosa",
    imageSrc: "/eggs/egg-pink.png",
    title: "HUEVO ROSA",
    archetype: "Social",
    description: "Cariñosa y expresiva, florece al recibir atención y compartir momentos contigo.",
    defaultPetName: "Chispa",
    baseStats: { hunger: 76, happiness: 96, energy: 82, hygiene: 86 },
    badgeText: "VÍNCULO",
  },
  {
    id: "huevo3",
    eggType: "azul",
    imageSrc: "/eggs/egg-blue.png",
    title: "HUEVO AZUL",
    archetype: "Explorador",
    description: "Curiosa e incansable: disfruta explorar y mantiene la energía lista para salir.",
    defaultPetName: "Nébula",
    baseStats: { hunger: 80, happiness: 82, energy: 96, hygiene: 82 },
    badgeText: "AVENTURA",
  },
] as const satisfies readonly StarterEgg[];
