export type MinigameId =
  | "rhythm"
  | "harvest"
  | "lights"
  | "spa_clean"
  | "look_away"
  | "bowser_boom"
  | "buffet_frenzy"
  | "bobomb_golf";

export interface MinigameResult {
  gameId: MinigameId;
  score: number;
  coinsEarned: number;
  happinessDelta: number;
  energyDelta: number;
  summary: string;
}

export interface PlayableMinigameInfo {
  id: MinigameId;
  title: string;
  players: string;
  badge: string;
  description: string;
  rewardLabel: string;
}

export const PLAYABLE_MINIGAMES: readonly PlayableMinigameInfo[] = [
  {
    id: "rhythm",
    title: "Salto Rítmico en el Claro",
    players: "1–2 JUGADORES / FANTASMA",
    badge: "JUGAR",
    description:
      "Mantén el compás chiptune saltando troncos musgosos y setas musicales con ESPACIO o clic.",
    rewardLabel: "Monedas + Felicidad",
  },
  {
    id: "harvest",
    title: "Recolección Cooperativa",
    players: "2–4 JUGADORES CO-OP",
    badge: "RECETA",
    description:
      "Atrapa frutas reales junto a Momo para completar la Merienda del Bosque.",
    rewardLabel: "Monedas + Snacks",
  },
  {
    id: "lights",
    title: "Secuencia de Luces · Memoria",
    players: "2–4 JUGADORES POR TURNOS",
    badge: "SIMON",
    description:
      "Repite en el Simon Retro la melodía luminosa de los 5 pétalos del claro.",
    rewardLabel: "Monedas raras + Calma",
  },
  {
    id: "spa_clean",
    title: "Limpieza y Spa del Claro",
    players: "CO-OP RÁPIDO · 15s",
    badge: "SPA",
    description:
      "Frota manchas de barro y hojas con burbujas sincronizadas junto a tus amigos para dejar el claro reluciente.",
    rewardLabel: "Higiene 100% + Monedas",
  },
];

export const PARTY_MINIGAMES: readonly PlayableMinigameInfo[] = [
  {
    id: "look_away",
    title: "¡Mira Fuera!",
    players: "1 vs 3",
    badge: "PARTY",
    description:
      "Elige una dirección en 5 rondas con las flechas o botones: evita mirar hacia donde señala el rival.",
    rewardLabel: "Monedas + Reflejos",
  },
  {
    id: "bowser_boom",
    title: "Explosión de Bowser",
    players: "TURNO Y SUERTE",
    badge: "AZAR",
    description:
      "Cinco botones por ronda: cuatro sueltan humo y uno detona. El último en pie gana el duelo.",
    rewardLabel: "Monedas + Adrenalina",
  },
  {
    id: "buffet_frenzy",
    title: "Bufé Frenético",
    players: "EQUIPOS CO-OP",
    badge: "COCINA",
    description:
      "Recoge ingredientes y entrega platillos en el mostrador esquivando ayudantes por 35 segundos.",
    rewardLabel: "Monedas + Platillos",
  },
  {
    id: "bobomb_golf",
    title: "Golf a prueba de Bob-omba",
    players: "PRECISIÓN",
    badge: "GOLF",
    description:
      "Golpea las 10 pelotas con ESPACIO o clic buscando máxima fuerza, ¡pero no golpees los Bob-omb!",
    rewardLabel: "Monedas + Puntería",
  },
];
