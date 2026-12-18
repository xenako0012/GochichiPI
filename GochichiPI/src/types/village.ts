import type { EggId } from "./game.js";

export interface VillageFriendPlot {
  userId: string;
  username: string;
  petName: string;
  eggId: EggId;
  level: number;
  roomCode: string;
  roofMain: string;
  roofLight: string;
  petColor: string;
}

export interface RemoteVillageWalker {
  userId: string;
  username: string;
  petName: string;
  eggId: EggId;
  x: number;
  y: number;
}

export type CoreBuildingId = "home" | "market" | "flowers" | "plaza";
export type VillageTargetId = CoreBuildingId | "friend_0" | "friend_1" | "friend_2";

export const CORE_BUILDINGS: ReadonlyArray<{
  id: CoreBuildingId;
  x: number;
  y: number;
  doorX: number;
  doorY: number;
  labelOffsetPx: number;
}> = [
  { id: "home", x: 0.235, y: 0.34, doorX: 0.245, doorY: 0.45, labelOffsetPx: 30 },
  { id: "market", x: 0.49, y: 0.29, doorX: 0.49, doorY: 0.39, labelOffsetPx: 28 },
  { id: "flowers", x: 0.47, y: 0.685, doorX: 0.46, doorY: 0.765, labelOffsetPx: 33 },
  { id: "plaza", x: 0.835, y: 0.51, doorX: 0.77, doorY: 0.57, labelOffsetPx: 31 },
];

export const FRIEND_PLOTS: ReadonlyArray<{
  slot: 0 | 1 | 2;
  x: number;
  y: number;
  doorX: number;
  doorY: number;
}> = [
  { slot: 0, x: 0.19, y: 0.7, doorX: 0.22, doorY: 0.65 },
  { slot: 1, x: 0.7, y: 0.23, doorX: 0.67, doorY: 0.29 },
  { slot: 2, x: 0.67, y: 0.82, doorX: 0.64, doorY: 0.77 },
];

export interface VillageRuntime {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  waypoints: Array<{ x: number; y: number }>;
  pendingAction: VillageTargetId | null;
  /** Casa cerrada (v8) a cuya puerta se camina para tocar. */
  pendingClosedHouseId?: string | null;
}
