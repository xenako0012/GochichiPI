import type { EggId } from "./game.js";
import type { MinigameId } from "./minigames.js";

export type PartyGameId = Extract<
  MinigameId,
  "spa_clean" | "look_away" | "caldero_boom" | "buffet_frenzy" | "espora_golf"
>;

export const PARTY_GAME_IDS: readonly PartyGameId[] = [
  "spa_clean",
  "look_away",
  "caldero_boom",
  "buffet_frenzy",
  "espora_golf",
];

export function isPartyGameId(value: unknown): value is PartyGameId {
  return typeof value === "string" && PARTY_GAME_IDS.includes(value as PartyGameId);
}

/** Plazas que se intentan cubrir cuando la anfitriona acepta CPU explícitamente. */
export const PARTY_TARGET_PLAYERS: Record<PartyGameId, number> = {
  spa_clean: 2,
  look_away: 3,
  caldero_boom: 4,
  buffet_frenzy: 2,
  espora_golf: 2,
};

export type PartySessionStatus =
  | "waiting"
  | "countdown"
  | "playing"
  | "finished"
  | "cancelled";

export interface PartyRewardView {
  coinsEarned: number;
  xpGained: number;
  totalCoins: number;
  bestScore: number;
  isNewBest: boolean;
  evolvedFromStage: number | null;
  pet: {
    id: string;
    name: string;
    eggId: EggId;
    stage: number;
    level: number;
    xp: number;
    hunger: number;
    happiness: number;
    energy: number;
    hygiene: number;
    formName: string;
  } | null;
}

export interface PartyPlayerView {
  key: string;
  userId: string | null;
  username: string;
  petName: string;
  eggId: EggId;
  /** Etapa evolutiva 1..3 para mostrar el sprite real de cada mascota. */
  stage: number;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  entered: boolean;
  ready: boolean;
  score: number;
  combo: number;
  status: string;
  alive: boolean;
  finished: boolean;
  placement: number | null;
  reward: PartyRewardView | null;
}

export type LookDirection = "up" | "down" | "left" | "right";

export interface PartyGameStateView {
  round: number;
  phase: "waiting" | "choose" | "reveal" | "turn" | "playing" | "finished";
  deadlineAt: string | null;
  message: string;
  rivalDir: LookDirection | null;
  revealedPicks: Record<string, LookDirection>;
  pickedPlayerKeys: string[];
  pressedButtons: number[];
  explodedButton: number | null;
  turnPlayerKey: string | null;
  cleanedSpotIds: number[];
}

export interface PartySessionView {
  id: string;
  roomCode: string;
  gameId: PartyGameId;
  hostUserId: string;
  status: PartySessionStatus;
  seed: number;
  includeBots: boolean;
  targetPlayers: number;
  startsAt: string | null;
  endsAt: string | null;
  serverNow: string;
  players: PartyPlayerView[];
  gameState: PartyGameStateView;
  result: PartyPlayerView[] | null;
}

export interface PartyAck {
  ok: boolean;
  message?: string;
  session?: PartySessionView;
}
