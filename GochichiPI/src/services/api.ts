import type { EggId, EggType } from "../types/game";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

export const AUTH_TOKEN_STORAGE_KEY = "relicpocket.auth-token";
export const AUTH_USER_STORAGE_KEY = "relicpocket.auth-user";

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  coins: number;
  tutorialSeen: boolean;
  createdAt?: string;
}

export interface UserSettings {
  themeDark: boolean;
  visionProfile: "est" | "deu" | "pro" | "tri";
  soundEnabled: boolean;
  reducedMotion: boolean;
  bio: string;
}

export interface ServerPet {
  id: string;
  name: string;
  eggId: EggId;
  eggType: EggType;
  stage?: number;
  level?: number;
  xp?: number;
  xpForNextLevel?: number;
  hunger?: number;
  happiness?: number;
  energy?: number;
  hygiene?: number;
  isLightOn?: boolean;
  formName?: string;
  formTitle?: string;
  nextFormName?: string | null;
  nextFormMinLevel?: number | null;
  upgrades?: string[];
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  pet: ServerPet | null;
  settings?: UserSettings;
}

export interface PocketCatalogItem {
  id: string;
  category: "food" | "decoration";
  name: string;
  icon: string;
  description: string;
  price: number;
  hunger_boost: number;
  happy_boost: number;
}

export interface PocketInventoryItem extends PocketCatalogItem {
  item_id: string;
  quantity: number;
  is_placed: boolean;
}

export interface PocketFriendItem {
  id: string;
  username: string;
  pet_name: string | null;
  egg_type: EggType | null;
  egg_id: EggId | null;
  stage: number | null;
  level: number | null;
  status: "pending" | "accepted";
  friendship_id: string;
  direction: "sent" | "received";
}

export interface PocketServerResponse {
  coins: number;
  catalog: PocketCatalogItem[];
  inventory: PocketInventoryItem[];
  friends: PocketFriendItem[];
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: AuthUser): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Si el navegador restringe localStorage, mantiene sesión en memoria de la pestaña.
  }
}

export function readStoredAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
  } catch {
    // Ignora restricciones de almacenamiento local.
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      "No se pudo conectar con el servidor de RelicPocket (:3001). Ejecuta npm run dev para iniciar frontend y backend.",
    );
  }

  const data = (await response.json().catch(() => ({}))) as { message?: string };
  if (!response.ok) {
    throw new Error(data.message || `Error HTTP ${response.status}`);
  }

  return data as T;
}

export function registerAccount(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginAccount(payload: {
  identifier: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchCurrentSession(): Promise<{
  user: AuthUser;
  pet: ServerPet | null;
  settings?: UserSettings;
}> {
  return apiRequest<{ user: AuthUser; pet: ServerPet | null; settings?: UserSettings }>("/auth/me");
}

export function fetchUserSettings(): Promise<{ settings: UserSettings }> {
  return apiRequest<{ settings: UserSettings }>("/auth/settings");
}

export function saveUserSettings(settings: UserSettings): Promise<{ settings: UserSettings }> {
  return apiRequest<{ settings: UserSettings }>("/auth/settings", {
    method: "PUT",
    body: JSON.stringify(settings),
  });
}

export function markTutorialSeenOnServer(): Promise<{ tutorialSeen: boolean }> {
  return apiRequest<{ tutorialSeen: boolean }>("/auth/tutorial", {
    method: "PATCH",
  });
}

export function fetchPetFromServer(): Promise<{
  pet: ServerPet | null;
  upgrades?: string[];
}> {
  return apiRequest<{ pet: ServerPet | null; upgrades?: string[] }>("/pet");
}

export function selectStarterPetOnServer(payload: {
  eggId: EggId;
  petName: string;
}): Promise<{ pet: ServerPet }> {
  return apiRequest<{ pet: ServerPet }>("/pet/select", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface CareFeedback {
  reason: "rewarded" | "stat_full" | "cooldown" | "diminishing_exhausted" | "daily_cap";
  message: string;
  retryInMinutes: number | null;
}

export function sendPetCareAction(
  action: "feed" | "play" | "clean" | "pet" | "toggle_light",
): Promise<{
  pet: ServerPet;
  xpGained?: number;
  evolvedFromStage?: number | null;
  careFeedback?: CareFeedback | null;
}> {
  return apiRequest<{
    pet: ServerPet;
    xpGained?: number;
    evolvedFromStage?: number | null;
    careFeedback?: CareFeedback | null;
  }>(
    "/pet/care",
    {
      method: "POST",
      body: JSON.stringify({ action }),
    },
  );
}

export function unlockPetUpgradeOnServer(upgradeId: string): Promise<{
  coins: number;
  upgrades: string[];
  pet: ServerPet;
  evolvedFromStage: number | null;
}> {
  return apiRequest<{
    coins: number;
    upgrades: string[];
    pet: ServerPet;
    evolvedFromStage: number | null;
  }>("/pet/upgrade", {
    method: "POST",
    body: JSON.stringify({ upgradeId }),
  });
}

export function fetchPocketFromServer(): Promise<PocketServerResponse> {
  return apiRequest<PocketServerResponse>("/pocket");
}

export function buyPocketItemOnServer(
  itemId: string,
  quantity = 1,
): Promise<{ coins: number; purchasedItemId: string }> {
  return apiRequest<{ coins: number; purchasedItemId: string }>("/pocket/buy", {
    method: "POST",
    body: JSON.stringify({ itemId, quantity }),
  });
}

export function consumePocketSnackOnServer(
  itemId: string,
): Promise<{
  usedItemId: string;
  remainingQuantity: number;
  level?: number;
  xp?: number;
  xpForNextLevel?: number;
  stage?: number;
  evolvedFromStage?: number | null;
  xpGained?: number;
  careFeedback?: CareFeedback | null;
}> {
  return apiRequest<{
    usedItemId: string;
    remainingQuantity: number;
    level?: number;
    xp?: number;
    stage?: number;
    evolvedFromStage?: number | null;
  }>("/pocket/use-snack", {
    method: "POST",
    body: JSON.stringify({ itemId }),
  });
}

export function togglePocketDecorationOnServer(
  itemId: string,
  isPlaced: boolean,
): Promise<{ itemId: string; isPlaced: boolean }> {
  return apiRequest<{ itemId: string; isPlaced: boolean }>("/pocket/decoration", {
    method: "PATCH",
    body: JSON.stringify({ itemId, isPlaced }),
  });
}

export function discoverPocketCoinOnServer(amount = 5): Promise<{ coins: number }> {
  return apiRequest<{ coins: number }>("/pocket/discover-coin", {
    method: "POST",
    body: JSON.stringify({ amount }),
  });
}

export interface RoomMemberInfo {
  userId: string;
  username: string;
  isHost: boolean;
  joinedAt: string;
  pet: {
    name: string;
    eggId: EggId;
    eggType: EggType;
    level: number;
    stage: number;
    hunger: number;
    happiness: number;
    energy: number;
    hygiene: number;
  } | null;
}

export interface RoomDetailInfo {
  id: string;
  code: string;
  name: string;
  hostUserId: string;
  maxMembers: number;
  createdAt: string;
  members: RoomMemberInfo[];
}

export interface MyRoomSummary {
  code: string;
  name: string;
  isHost: boolean;
  memberCount: number;
}

export interface DirectoryPlayerInfo {
  userId: string;
  username: string;
  isSelf: boolean;
  isOnline: boolean;
  pet: {
    name: string;
    eggId: EggId;
    eggType: EggType;
    level: number;
    stage: number;
  } | null;
}

export function fetchMyRooms(): Promise<{ rooms: MyRoomSummary[] }> {
  return apiRequest<{ rooms: MyRoomSummary[] }>("/rooms/mine");
}

export function fetchDirectoryPlayers(): Promise<{ players: DirectoryPlayerInfo[] }> {
  return apiRequest<{ players: DirectoryPlayerInfo[] }>("/rooms/players");
}

export function createMultiplayerRoom(name: string): Promise<{ room: RoomDetailInfo }> {
  return apiRequest<{ room: RoomDetailInfo }>("/rooms", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export function joinMultiplayerRoom(code: string): Promise<{ room: RoomDetailInfo; joined: boolean }> {
  return apiRequest<{ room: RoomDetailInfo; joined: boolean }>("/rooms/join", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export function fetchRoomDetail(code: string): Promise<{ room: RoomDetailInfo }> {
  return apiRequest<{ room: RoomDetailInfo }>(`/rooms/${encodeURIComponent(code)}`);
}

export function leaveMultiplayerRoom(code: string): Promise<{ left: boolean }> {
  return apiRequest<{ left: boolean }>(`/rooms/${encodeURIComponent(code)}/leave`, {
    method: "POST",
  });
}

export function fetchUserHouse(
  userId: string,
): Promise<{ userId: string; furniture: Record<string, boolean> }> {
  return apiRequest<{ userId: string; furniture: Record<string, boolean> }>(
    `/house/${encodeURIComponent(userId)}`,
  );
}

export function saveMyHouseInterior(
  furniture: Record<string, boolean>,
): Promise<{ userId: string; furniture: Record<string, boolean> }> {
  return apiRequest<{ userId: string; furniture: Record<string, boolean> }>("/house/interior", {
    method: "PUT",
    body: JSON.stringify({ furniture }),
  });
}

export function waterHouseGardenOnServer(
  userId: string,
): Promise<{ coins: number; reward: number; message?: string }> {
  return apiRequest<{ coins: number; reward: number; message?: string }>(
    `/house/${encodeURIComponent(userId)}/water`,
    { method: "POST" },
  );
}

export interface MinigameStatsResponse {
  byGame: Record<string, { bestScore: number; timesPlayed: number; totalCoins: number }>;
  recent: Array<{
    id: number;
    gameId: string;
    score: number;
    durationSec: number;
    coinsEarned: number;
    xpEarned: number;
    roomCode: string | null;
    createdAt: string;
  }>;
}

export interface CompleteMinigameResponse {
  gameId: string;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  coinsEarned: number;
  xpGained: number;
  totalCoins: number;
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
  evolvedFromStage: number | null;
  serverDurationSec?: number;
  hintsUsed?: number;
  hintCoinsCharged?: number;
}

export function fetchMinigameStats(): Promise<MinigameStatsResponse> {
  return apiRequest<MinigameStatsResponse>("/minigames/stats");
}

export interface MinigameSessionHandle {
  sessionId: string;
  nonce: string;
  gameId: string;
  hintCost: number;
  startedAt: string;
  expiresAt: string;
}

/** Registra el inicio de la partida en servidor y obtiene el nonce de un solo uso. */
export function startMinigameSession(gameId: string): Promise<MinigameSessionHandle> {
  return apiRequest<MinigameSessionHandle>("/minigames/start", {
    method: "POST",
    body: JSON.stringify({ gameId }),
  });
}

/** Registra pausa/reanudación para descontarla de la duración activa. */
export function reportMinigamePause(
  session: MinigameSessionHandle,
  paused: boolean,
): Promise<{ ok: boolean; pausedTotalMs: number }> {
  return apiRequest("/minigames/pause", {
    method: "POST",
    body: JSON.stringify({ sessionId: session.sessionId, nonce: session.nonce, paused }),
  });
}

/** Pide la pista de Secuencia de Luces: el servidor cobra y comprueba saldo. */
export function buyLightsHint(
  session: MinigameSessionHandle,
): Promise<{ ok: boolean; totalCoins: number; hintsUsed: number; cost: number }> {
  return apiRequest("/minigames/hint", {
    method: "POST",
    body: JSON.stringify({ sessionId: session.sessionId, nonce: session.nonce }),
  });
}

export function completeMinigameOnServer(payload: {
  gameId: string;
  score: number;
  durationSec: number;
  roomCode?: string | null;
  sessionId: string;
  nonce: string;
  details?: {
    cleanedSpots?: number;
    harvestCounts?: { berries: number; drops: number; acorns: number };
  };
}): Promise<CompleteMinigameResponse> {
  return apiRequest<CompleteMinigameResponse>("/minigames/complete", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// --- Ajedrez Relic contra la máquina (servidor autoritativo) ---

export interface ChessMatchView {
  id: string;
  mode: string;
  difficulty: "easy" | "hard";
  status: string;
  winner: "white" | "black" | "draw" | null;
  turn: "w" | "b";
  board: ({ type: string; color: "w" | "b" } | null)[];
  moves: string[];
  inCheck: boolean;
  statusReason: string;
  legalMoves: { from: string; to: string; promotion: string | null; capture: boolean }[];
  coinsAwarded: number;
}

export interface ChessReward {
  coins: number;
  xp: number;
  totalCoins: number | null;
}

export function startChessMatch(
  difficulty: "easy" | "hard",
): Promise<{ match: ChessMatchView }> {
  return apiRequest<{ match: ChessMatchView }>("/chess/start", {
    method: "POST",
    body: JSON.stringify({ difficulty }),
  });
}

export function fetchActiveChessMatch(): Promise<{ match: ChessMatchView | null }> {
  return apiRequest<{ match: ChessMatchView | null }>("/chess/active");
}

export function sendChessMove(
  matchId: string,
  from: string,
  to: string,
  promotion?: string,
): Promise<{ match: ChessMatchView; reward: ChessReward | null }> {
  return apiRequest<{ match: ChessMatchView; reward: ChessReward | null }>(
    `/chess/${encodeURIComponent(matchId)}/move`,
    { method: "POST", body: JSON.stringify({ from, to, promotion }) },
  );
}

export function resignChessMatch(
  matchId: string,
): Promise<{ match: ChessMatchView; reward: ChessReward | null }> {
  return apiRequest<{ match: ChessMatchView; reward: ChessReward | null }>(
    `/chess/${encodeURIComponent(matchId)}/resign`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

// --- Ajedrez Hexagonal para 6 jugadores (servidor autoritativo) ---

export interface HexPlayerView {
  seat: number;
  empty: boolean;
  displayName: string | null;
  userId: string | null;
  isBot: boolean;
  isHost: boolean;
  alive: boolean;
  score: number;
  coinsAwarded: number;
  xpAwarded: number;
  colorName: string;
  color: string;
}

export interface HexMatchView {
  id: string;
  code: string;
  status: "lobby" | "active" | "finished";
  hostUserId: string;
  isHost: boolean;
  mySeat: number | null;
  fillBots: boolean;
  turnSeconds: number;
  turnSeat: number;
  turnDeadline: string | null;
  winnerSeat: number | null;
  pieces: {
    id: string;
    type: string;
    seat: number;
    q: number;
    r: number;
    neutral?: boolean;
    moved?: boolean;
  }[];
  alive: boolean[];
  scores: number[];
  eliminationOrder: number[];
  lastMove: {
    seat: number;
    type: string;
    from: { q: number; r: number };
    to: { q: number; r: number };
    captureType: string | null;
    promotion: boolean;
    byBotTimeout?: boolean;
  } | null;
  lastEliminations: { seat: number; reason: string; bonusSeat: number | null }[];
  inCheckSeats: number[];
  moves: string[];
  legalMoves: {
    from: { q: number; r: number };
    to: { q: number; r: number };
    capture: boolean;
    promotion: boolean;
  }[];
  players: HexPlayerView[];
  ranking: number[] | null;
}

export function createHexMatch(payload: {
  fillBots: boolean;
  turnSeconds: number;
}): Promise<{ match: HexMatchView }> {
  return apiRequest<{ match: HexMatchView }>("/hex-chess/create", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function joinHexMatch(code: string): Promise<{ match: HexMatchView }> {
  return apiRequest<{ match: HexMatchView }>("/hex-chess/join", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export function fetchActiveHexMatch(): Promise<{ match: HexMatchView | null }> {
  return apiRequest<{ match: HexMatchView | null }>("/hex-chess/active");
}

export function fetchHexMatch(code: string): Promise<{ match: HexMatchView }> {
  return apiRequest<{ match: HexMatchView }>(`/hex-chess/${encodeURIComponent(code)}`);
}

export function startHexMatch(code: string): Promise<{ match: HexMatchView }> {
  return apiRequest<{ match: HexMatchView }>(`/hex-chess/${encodeURIComponent(code)}/start`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function sendHexMove(
  code: string,
  from: { q: number; r: number },
  to: { q: number; r: number },
): Promise<{ match: HexMatchView }> {
  return apiRequest<{ match: HexMatchView }>(`/hex-chess/${encodeURIComponent(code)}/move`, {
    method: "POST",
    body: JSON.stringify({ from, to }),
  });
}

export function resignHexMatch(code: string): Promise<{ match: HexMatchView }> {
  return apiRequest<{ match: HexMatchView }>(`/hex-chess/${encodeURIComponent(code)}/resign`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

// --- Amigos, eventos cooperativos y notificaciones reales (V12) ---

export type FriendRelation = "none" | "pending_sent" | "pending_received" | "accepted";

export interface PublicPetInfo {
  name: string;
  eggId: EggId;
  speciesName: string;
  formName: string;
  stage: number;
  level: number;
}

export interface PublicPlayerInfo {
  userId: string;
  username: string;
  pet: PublicPetInfo | null;
}

export interface FriendInfo extends PublicPlayerInfo {
  friendshipId: string;
}

export interface FriendRequestInfo extends FriendInfo {
  createdAt: string;
}

export interface FriendsResponse {
  friends: FriendInfo[];
  incomingRequests: FriendRequestInfo[];
  outgoingRequests: FriendRequestInfo[];
}

export interface PlayerSearchResult extends PublicPlayerInfo {
  relation: FriendRelation;
  friendshipId: string | null;
}

export interface FriendClearingInfo extends PublicPlayerInfo {
  petStats: {
    hunger: number;
    happiness: number;
    energy: number;
    hygiene: number;
  } | null;
  decorations: Array<{ id: string; name: string; icon: string }>;
  furniture: Record<string, boolean>;
}

export function fetchFriendsFromServer(): Promise<FriendsResponse> {
  return apiRequest<FriendsResponse>("/social/friends");
}

export function searchPlayersOnServer(
  query: string,
): Promise<{ players: PlayerSearchResult[] }> {
  return apiRequest<{ players: PlayerSearchResult[] }>(
    `/social/search?q=${encodeURIComponent(query)}`,
  );
}

export function sendFriendRequestOnServer(
  userId: string,
): Promise<{ friendshipId: string; relation: FriendRelation; message: string }> {
  return apiRequest("/social/friends/request", {
    method: "POST",
    body: JSON.stringify({ userId }),
  });
}

export function acceptFriendRequestOnServer(
  friendshipId: string,
): Promise<{ friendshipId: string; relation: FriendRelation; message: string }> {
  return apiRequest(`/social/friends/${encodeURIComponent(friendshipId)}/accept`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function rejectFriendRequestOnServer(
  friendshipId: string,
): Promise<{ rejected: boolean; message: string }> {
  return apiRequest(`/social/friends/${encodeURIComponent(friendshipId)}/reject`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function removeFriendOnServer(
  userId: string,
): Promise<{ removed: boolean; message: string }> {
  return apiRequest(`/social/friends/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
}

export function fetchFriendClearingOnServer(userId: string): Promise<FriendClearingInfo> {
  return apiRequest<FriendClearingInfo>(
    `/social/friends/${encodeURIComponent(userId)}/claro`,
  );
}

export type CoopActionKind = "cuidar" | "regar" | "jugar";

export interface CoopEventInfo {
  id: string;
  title: string;
  description: string;
  actionKind: CoopActionKind;
  target: number;
  progress: number;
  rewardCoins: number;
  endDate: string;
  completed: boolean;
  completedAt: string | null;
  myPoints: number;
  contributors: number;
  rewardClaimed: boolean;
  canClaim: boolean;
}

export function fetchCoopEventsFromServer(): Promise<{ events: CoopEventInfo[] }> {
  return apiRequest<{ events: CoopEventInfo[] }>("/social/events");
}

export function claimCoopEventRewardOnServer(
  eventId: string,
): Promise<{ eventId: string; rewardCoins: number; coins: number; message: string }> {
  return apiRequest(`/social/events/${encodeURIComponent(eventId)}/claim`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export interface NotificationInfo {
  id: string;
  type: "friend_request" | "friend_accepted" | "event_completed" | string;
  title: string;
  message: string;
  relatedUserId: string | null;
  eventId: string | null;
  isRead: boolean;
  createdAt: string;
}

export function fetchNotificationsFromServer(): Promise<{
  notifications: NotificationInfo[];
  unreadCount: number;
}> {
  return apiRequest("/social/notifications");
}

export function markNotificationsReadOnServer(): Promise<{ unreadCount: number }> {
  return apiRequest("/social/notifications/read", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

import type { Plot } from '../utils/villageLife';
export interface VillageLifeResponse{plots:Plot[];npc:Record<string,number>;layout:Record<string,{x:number;y:number;r:number}>}
export interface VillagePlotResponse{plots:Plot[];coins?:number;message?:string}
export interface VillageFishingResponse{label:string;coins:number;message:string}
export const fetchVillageLife=()=>apiRequest<VillageLifeResponse>("/village");
export const villagePlotAction=(slot:number,action:string,cropId?:string)=>apiRequest<VillagePlotResponse>(`/village/plots/${slot}/${action}`,{method:"POST",body:JSON.stringify({cropId})});
export const villageFishing=(position:number)=>apiRequest<VillageFishingResponse>("/village/fishing",{method:"POST",body:JSON.stringify({position})});
export const villageNpcTalk=(id:string)=>apiRequest<{npcId:string;points:number}>(`/village/npc/${id}/talk`,{method:"POST"});
export const saveVillageLayout=(layout:Record<string,{x:number;y:number;r:number}>)=>apiRequest<{layout:Record<string,{x:number;y:number;r:number}>}>("/village/interior-layout",{method:"PUT",body:JSON.stringify({layout})});
