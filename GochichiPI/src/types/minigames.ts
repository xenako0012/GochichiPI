export type MinigameId =
  | "rhythm"
  | "harvest"
  | "lights"
  | "spa_clean"
  | "look_away"
  | "caldero_boom"
  | "buffet_frenzy"
  | "espora_golf";

export function normalizeMinigameId(raw: string | null | undefined): MinigameId | null {
  if (!raw) return null;
  if (raw === "bowser_boom") return "caldero_boom";
  if (raw === "bobomb_golf") return "espora_golf";
  const valid: readonly MinigameId[] = [
    "rhythm",
    "harvest",
    "lights",
    "spa_clean",
    "look_away",
    "caldero_boom",
    "buffet_frenzy",
    "espora_golf",
  ];
  return valid.includes(raw as MinigameId) ? (raw as MinigameId) : null;
}

export interface MinigameResult {
  gameId: MinigameId;
  score: number;
  coinsEarned: number;
  happinessDelta: number;
  energyDelta: number;
  summary: string;
  /** Detalle verificable que exige el servidor (Spa y Recolección). */
  details?: {
    cleanedSpots?: number;
    harvestCounts?: { berries: number; drops: number; acorns: number };
  };
}

export interface PlayableMinigameInfo {
  id: MinigameId;
  title: string;
  category: "arcade" | "coop" | "party";
  players: string;
  badge: string;
  objective: string;
  controls: string;
  description: string;
  rewardLabel: string;
  durationLabel: string;
  pausable: boolean;
}

export const PLAYABLE_MINIGAMES: readonly PlayableMinigameInfo[] = [
  {
    id: "rhythm",
    title: "Salto Rítmico en el Claro",
    category: "arcade",
    players: "1 JUGADOR · CPU OPCIONAL",
    badge: "RITMO",
    objective: "Esquiva los troncos musgosos y rebota sobre las setas musicales sin perder tus 3 corazones.",
    controls: "ESPACIO / ↑, clic o botón táctil SALTAR",
    description:
      "Mantén el compás chiptune saltando troncos y haciendo volteretas sobre setas elásticas del claro.",
    rewardLabel: "Hasta 38 🪙 + 34 XP base + Felicidad",
    durationLabel: "40 s",
    pausable: true,
  },
  {
    id: "harvest",
    title: "Recolección Cooperativa",
    category: "coop",
    players: "1 JUGADOR · CPU OPCIONAL",
    badge: "RECETA",
    objective: "Atrapa las bayas, manzanas y plátanos de la receta antes de que caigan al suelo.",
    controls: "Ratón, ← → / A D o botones táctiles ◀ ▶",
    description:
      "Completa la Merienda del Bosque en solitario o con CPU · Momo si la aceptas, evitando exceder los ingredientes ya completos.",
    rewardLabel: "Hasta 36 🪙 + 34 XP base + Felicidad",
    durationLabel: "45 s",
    pausable: true,
  },
  {
    id: "lights",
    title: "Secuencia de Luces · Memoria",
    category: "arcade",
    players: "1 JUGADOR · CPU OPCIONAL",
    badge: "MEMORIA",
    objective: "Memoriza y repite en orden exacto la melodía luminosa de los 5 pétalos bioluminiscentes.",
    controls: "Teclas 1–5, clic o toque directo en cada pétalo",
    description:
      "Supera las 5 rondas nocturnas del dispositivo de luces; puedes iluminar una pista si dudas.",
    rewardLabel: "Hasta 40 🪙 + 36 XP base + Calma",
    durationLabel: "5 rondas",
    pausable: true,
  },
  {
    id: "spa_clean",
    title: "Limpieza y Spa del Claro",
    category: "coop",
    players: "PARTY CO-OP · PERSONAS O CPU OPCIONAL",
    badge: "SPA",
    objective: "Frota todas las manchas de barro y hojas secas con burbujas antes de que termine el tiempo.",
    controls: "Clic o toque táctil sobre cada mancha o tecla ESPACIO",
    description:
      "Sesión rápida de burbujas: la higiene sube según las manchas que limpies de verdad, al 100 % solo si las limpias todas.",
    rewardLabel: "Higiene según manchas (100 % si limpias todas) + hasta 32 🪙 + 28 XP base",
    durationLabel: "15 s",
    pausable: true,
  },
];

export const PARTY_MINIGAMES: readonly PlayableMinigameInfo[] = [
  {
    id: "look_away",
    title: "¡Mira Fuera!",
    category: "party",
    players: "PARTY · PERSONAS O CPU OPCIONAL",
    badge: "PARTY",
    objective: "Elige hacia dónde mirar en cada ronda evitando coincidir con la dirección que señala el rival.",
    controls: "Flechas / WASD, clic o botones táctiles de dirección",
    description:
      "Supera las 5 rondas de reflejos sin cruzar la mirada con el guía del claro; ideal en salones multijugador.",
    rewardLabel: "Hasta 36 🪙 + 30 XP base + Reflejos",
    durationLabel: "5 rondas",
    pausable: true,
  },
  {
    id: "caldero_boom",
    title: "Caldero Humeante",
    category: "party",
    players: "PARTY · PERSONAS O CPU OPCIONAL",
    badge: "AZAR",
    objective: "Pulsa por turnos una de las 5 válvulas del caldero alquímico sin activar la que desborda espuma.",
    controls: "Teclas 1–5, clic o toque táctil en válvula disponible",
    description:
      "Cuatro válvulas liberan vapor aromático y una hace estallar el caldero mágico. El último en pie gana.",
    rewardLabel: "Hasta 38 🪙 + 30 XP base + Adrenalina",
    durationLabel: "Por turnos",
    pausable: true,
  },
  {
    id: "buffet_frenzy",
    title: "Bufé Frenético del Bosque",
    category: "party",
    players: "PARTY · PERSONAS O CPU OPCIONAL",
    badge: "COCINA",
    objective: "Recoge el ingrediente solicitado y sírvelo en el mostrador esquivando al Duende Seta ayudante.",
    controls: "Flechas / WASD, clic en casilla o cruceta táctil",
    description:
      "Encadena entregas seguidas para activar el modo Fiebre ×2 durante 35 segundos en la cocina del poblado.",
    rewardLabel: "Hasta 38 🪙 + 34 XP base + Platillos",
    durationLabel: "35 s",
    pausable: true,
  },
  {
    id: "espora_golf",
    title: "Golf Espora-Bomba",
    category: "party",
    players: "PARTY · PERSONAS O CPU OPCIONAL",
    badge: "GOLF",
    objective: "Golpea las bellotas en la zona dorada (82–96 %) y deja pasar las Esporas Espinosas explosivas.",
    controls: "ESPACIO / botón GOLPEAR y SHIFT / ↓ / botón DEJAR PASAR",
    description:
      "Diez lanzamientos de precisión sobre la pradera del claro con marcador compartido en tiempo real.",
    rewardLabel: "Hasta 36 🪙 + 30 XP base + Puntería",
    durationLabel: "10 tiros",
    pausable: true,
  },
];

export const ALL_ARCADE_MINIGAMES: readonly PlayableMinigameInfo[] = [
  ...PLAYABLE_MINIGAMES,
  ...PARTY_MINIGAMES,
];

export function getMinigameInfo(id: MinigameId): PlayableMinigameInfo {
  return ALL_ARCADE_MINIGAMES.find((g) => g.id === id) ?? PLAYABLE_MINIGAMES[0];
}
