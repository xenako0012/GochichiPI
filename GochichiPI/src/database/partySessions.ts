import { randomInt, randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import type { EggId } from "../types/game.js";
import {
  PARTY_TARGET_PLAYERS,
  type LookDirection,
  type PartyGameId,
  type PartyGameStateView,
  type PartyPlayerView,
  type PartySessionStatus,
  type PartySessionView,
} from "../types/partySession.js";
import { MINIGAME_RULES, validateAndComputeMinigameReward } from "../utils/minigameRules.js";
import { applyValidatedMinigameReward } from "./minigameRewards.js";
import type { RoomDetail } from "./rooms.js";

const COUNTDOWN_MS = 3_000;
const LOOK_CHOOSE_MS = 4_500;
const REVEAL_MS = 1_600;
const CALDERO_TURN_MS = 15_000;
const SPA_MS = 15_000;
const BUFFET_MS = 35_000;
const GOLF_MS = 90_000;
const DISCONNECT_GRACE_MS = 5_000;
const ALL_DIRS: readonly LookDirection[] = ["up", "down", "left", "right"];
const BOT_PROFILES = [
  { name: "LunaPixel", eggId: "huevo2" as EggId },
  { name: "Momo", eggId: "huevo1" as EggId },
  { name: "Kiko", eggId: "huevo3" as EggId },
];

interface InternalPlayer extends PartyPlayerView {
  entered: boolean;
  socketIds: Set<string>;
  rewardAwarded: boolean;
  lastScoreAt: number;
}

interface InternalSession {
  id: string;
  roomId: string;
  roomCode: string;
  gameId: PartyGameId;
  hostUserId: string;
  status: PartySessionStatus;
  seed: number;
  includeBots: boolean;
  targetPlayers: number;
  startsAt: number | null;
  endsAt: number | null;
  startedAt: number | null;
  players: Map<string, InternalPlayer>;
  gameState: PartyGameStateView;
  picks: Map<string, LookDirection>;
  bombButton: number;
  timers: Set<NodeJS.Timeout>;
  finalizing: boolean;
  result: PartyPlayerView[] | null;
}

interface SessionRow extends RowDataPacket {
  id: string;
  room_id: string;
  room_code: string;
  game_id: PartyGameId;
  host_user_id: string;
  seed: number;
  status: PartySessionStatus;
  include_bots: number | boolean;
  target_players: number;
  state_json: string | null;
  result_json: string | null;
  starts_at: Date | string | null;
  ends_at: Date | string | null;
}

interface PlayerRow extends RowDataPacket {
  player_key: string;
  user_id: string | null;
  username: string;
  pet_name: string;
  egg_id: EggId;
  is_bot: number | boolean;
  is_host: number | boolean;
  connected: number | boolean;
  ready: number | boolean;
  score: number;
  combo: number;
  status: string;
  alive: number | boolean;
  finished: number | boolean;
  placement: number | null;
  reward_json: string | null;
}

type StateListener = (session: PartySessionView) => void;

function initialGameState(): PartyGameStateView {
  return {
    round: 1,
    phase: "waiting",
    deadlineAt: null,
    message: "Sala de espera: marca que estás lista y la anfitriona iniciará la cuenta atrás.",
    rivalDir: null,
    revealedPicks: {},
    pickedPlayerKeys: [],
    pressedButtons: [],
    explodedButton: null,
    turnPlayerKey: null,
    cleanedSpotIds: [],
  };
}

function playerView(player: InternalPlayer): PartyPlayerView {
  return structuredClone({
    key: player.key,
    userId: player.userId,
    username: player.username,
    petName: player.petName,
    eggId: player.eggId,
    stage: player.stage,
    isBot: player.isBot,
    isHost: player.isHost,
    connected: player.connected,
    entered: player.entered,
    ready: player.ready,
    score: player.score,
    combo: player.combo,
    status: player.status,
    alive: player.alive,
    finished: player.finished,
    placement: player.placement,
    reward: player.reward,
  });
}

function sessionView(session: InternalSession): PartySessionView {
  return {
    id: session.id,
    roomCode: session.roomCode,
    gameId: session.gameId,
    hostUserId: session.hostUserId,
    status: session.status,
    seed: session.seed,
    includeBots: session.includeBots,
    targetPlayers: session.targetPlayers,
    startsAt: session.startsAt ? new Date(session.startsAt).toISOString() : null,
    endsAt: session.endsAt ? new Date(session.endsAt).toISOString() : null,
    serverNow: new Date().toISOString(),
    players: [...session.players.values()].map(playerView),
    gameState: structuredClone(session.gameState),
    result: session.result ? structuredClone(session.result) : null,
  };
}

export class PartySessionManager {
  private sessions = new Map<string, InternalSession>();
  private listener: StateListener | null = null;

  setListener(listener: StateListener): void {
    this.listener = listener;
  }

  private emit(session: InternalSession): PartySessionView {
    const view = sessionView(session);
    this.listener?.(view);
    void this.persist(session).catch((error) => {
      console.error("No se pudo persistir la sesión party:", error);
    });
    return view;
  }

  private schedule(session: InternalSession, ms: number, fn: () => unknown): void {
    const timer = setTimeout(() => {
      session.timers.delete(timer);
      void Promise.resolve(fn()).catch((error) => {
        console.error("Error en temporizador de sesión party:", error);
      });
    }, ms);
    session.timers.add(timer);
  }

  private clearTimers(session: InternalSession): void {
    for (const timer of session.timers) clearTimeout(timer);
    session.timers.clear();
  }

  private async persist(session: InternalSession): Promise<void> {
    const internalState = {
      gameState: session.gameState,
      picks: [...session.picks.entries()],
      bombButton: session.bombButton,
      startedAt: session.startedAt,
      enteredKeys: [...session.players.values()].filter((p) => p.entered).map((p) => p.key),
    };
    await pool.query(
      `UPDATE party_game_sessions
       SET status = ?, include_bots = ?, state_json = ?, result_json = ?,
           starts_at = ?, ends_at = ?, finished_at = ?
       WHERE id = ?`,
      [
        session.status,
        session.includeBots,
        JSON.stringify(internalState),
        session.result ? JSON.stringify(session.result) : null,
        session.startsAt ? new Date(session.startsAt) : null,
        session.endsAt ? new Date(session.endsAt) : null,
        session.status === "finished" ? new Date() : null,
        session.id,
      ],
    );
    for (const player of session.players.values()) {
      await pool.query(
        `INSERT INTO party_game_players
          (session_id, player_key, user_id, username, pet_name, egg_id, is_bot, is_host,
           connected, ready, score, combo, status, alive, finished, placement,
           coins_awarded, xp_awarded, reward_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           username = VALUES(username), pet_name = VALUES(pet_name), egg_id = VALUES(egg_id),
           is_host = VALUES(is_host), connected = VALUES(connected), ready = VALUES(ready),
           score = VALUES(score), combo = VALUES(combo), status = VALUES(status),
           alive = VALUES(alive), finished = VALUES(finished), placement = VALUES(placement),
           coins_awarded = VALUES(coins_awarded), xp_awarded = VALUES(xp_awarded),
           reward_json = VALUES(reward_json)`,
        [
          session.id,
          player.key,
          player.userId,
          player.username,
          player.petName,
          player.eggId,
          player.isBot,
          player.isHost,
          player.connected,
          player.ready,
          player.score,
          player.combo,
          player.status,
          player.alive,
          player.finished,
          player.placement,
          player.reward?.coinsEarned ?? 0,
          player.reward?.xpGained ?? 0,
          player.reward ? JSON.stringify(player.reward) : null,
        ],
      );
    }
  }

  private syncRoomMembers(session: InternalSession, room: RoomDetail): void {
    for (const member of room.members) {
      const existing = session.players.get(member.userId);
      if (existing) {
        existing.username = member.username;
        existing.petName = member.pet?.name ?? member.username;
        existing.eggId = (member.pet?.eggId as EggId | undefined) ?? existing.eggId;
        existing.isHost = member.userId === session.hostUserId;
        continue;
      }
      session.players.set(member.userId, {
        key: member.userId,
        userId: member.userId,
        username: member.username,
        petName: member.pet?.name ?? member.username,
        eggId: (member.pet?.eggId as EggId | undefined) ?? "huevo1",
        stage: member.pet?.stage ?? 1,
        isBot: false,
        isHost: member.userId === session.hostUserId,
        connected: false,
        ready: false,
        score: 0,
        combo: 0,
        status: "En el salón, aún no ha entrado a la consola",
        alive: true,
        finished: false,
        placement: null,
        reward: null,
        entered: false,
        socketIds: new Set(),
        rewardAwarded: false,
        lastScoreAt: 0,
      });
    }
  }

  private async createSession(room: RoomDetail, gameId: PartyGameId): Promise<InternalSession> {
    const session: InternalSession = {
      id: randomUUID(),
      roomId: room.id,
      roomCode: room.code,
      gameId,
      hostUserId: room.hostUserId,
      status: "waiting",
      seed: randomInt(10_000, 1_000_000),
      includeBots: false,
      targetPlayers: PARTY_TARGET_PLAYERS[gameId],
      startsAt: null,
      endsAt: null,
      startedAt: null,
      players: new Map(),
      gameState: initialGameState(),
      picks: new Map(),
      bombButton: randomInt(0, 5),
      timers: new Set(),
      finalizing: false,
      result: null,
    };
    this.syncRoomMembers(session, room);
    await pool.query(
      `INSERT INTO party_game_sessions
        (id, room_id, room_code, game_id, host_user_id, seed, status, include_bots, target_players, state_json)
       VALUES (?, ?, ?, ?, ?, ?, 'waiting', FALSE, ?, ?)`,
      [
        session.id,
        session.roomId,
        session.roomCode,
        session.gameId,
        session.hostUserId,
        session.seed,
        session.targetPlayers,
        JSON.stringify({ gameState: session.gameState, picks: [], bombButton: session.bombButton }),
      ],
    );
    this.sessions.set(session.id, session);
    await this.persist(session);
    return session;
  }

  private async loadSession(sessionId: string): Promise<InternalSession | null> {
    const cached = this.sessions.get(sessionId);
    if (cached) return cached;
    const [rows] = await pool.query<SessionRow[]>(
      `SELECT * FROM party_game_sessions WHERE id = ? LIMIT 1`,
      [sessionId],
    );
    const row = rows[0];
    if (!row) return null;
    const [playerRows] = await pool.query<PlayerRow[]>(
      `SELECT * FROM party_game_players WHERE session_id = ? ORDER BY joined_at ASC`,
      [sessionId],
    );
    let parsed: {
      gameState?: PartyGameStateView;
      picks?: Array<[string, LookDirection]>;
      bombButton?: number;
      startedAt?: number | null;
      enteredKeys?: string[];
    };
    try {
      parsed = row.state_json ? JSON.parse(row.state_json) : {};
    } catch {
      parsed = {};
    }
    const session: InternalSession = {
      id: row.id,
      roomId: row.room_id,
      roomCode: row.room_code,
      gameId: row.game_id,
      hostUserId: row.host_user_id,
      status: row.status,
      seed: Number(row.seed),
      includeBots: Boolean(row.include_bots),
      targetPlayers: Number(row.target_players),
      startsAt: row.starts_at ? new Date(row.starts_at).getTime() : null,
      endsAt: row.ends_at ? new Date(row.ends_at).getTime() : null,
      startedAt: parsed.startedAt ?? null,
      players: new Map(),
      gameState: parsed.gameState ?? initialGameState(),
      picks: new Map(parsed.picks ?? []),
      bombButton: parsed.bombButton ?? randomInt(0, 5),
      timers: new Set(),
      finalizing: false,
      result: row.result_json ? JSON.parse(row.result_json) : null,
    };
    for (const p of playerRows) {
      session.players.set(p.player_key, {
        key: p.player_key,
        userId: p.user_id,
        username: p.username,
        petName: p.pet_name,
        eggId: p.egg_id,
        // La etapa no se persiste en la sesión: al restaurar se muestra la
        // forma base hasta que la sesión se recrea desde el salón.
        stage: 1,
        isBot: Boolean(p.is_bot),
        isHost: Boolean(p.is_host),
        connected: Boolean(p.is_bot),
        ready: Boolean(p.ready),
        score: Number(p.score),
        combo: Number(p.combo),
        status: p.status,
        alive: Boolean(p.alive),
        finished: Boolean(p.finished),
        placement: p.placement,
        reward: p.reward_json ? JSON.parse(p.reward_json) : null,
        entered: Boolean(p.is_bot) || (parsed.enteredKeys?.includes(p.player_key) ?? false),
        socketIds: new Set(),
        rewardAwarded: Boolean(p.reward_json),
        lastScoreAt: 0,
      });
    }
    this.sessions.set(session.id, session);
    if (session.status === "countdown" || session.status === "playing") {
      // Tras un reinicio del servidor no se fingen temporizadores: la sesión
      // se cierra con el estado persistido para no bloquear el salón.
      session.status = "cancelled";
      session.gameState.message = "La sesión se interrumpió por un reinicio del servidor. La anfitriona puede crear otra.";
      await this.persist(session);
    }
    return session;
  }

  private async findActive(room: RoomDetail, gameId: PartyGameId): Promise<InternalSession | null> {
    for (const session of this.sessions.values()) {
      if (
        session.roomCode === room.code &&
        session.gameId === gameId &&
        ["waiting", "countdown", "playing"].includes(session.status)
      ) {
        return session;
      }
    }
    const [rows] = await pool.query<SessionRow[]>(
      `SELECT id FROM party_game_sessions
       WHERE room_code = ? AND game_id = ? AND status IN ('waiting', 'countdown', 'playing')
       ORDER BY created_at DESC LIMIT 1`,
      [room.code, gameId],
    );
    return rows[0] ? this.loadSession(rows[0].id) : null;
  }

  async enter(params: {
    room: RoomDetail;
    gameId: PartyGameId;
    userId: string;
    socketId: string;
    sessionId?: string;
    forceNew?: boolean;
  }): Promise<PartySessionView> {
    let session: InternalSession | null = null;
    if (params.sessionId && !params.forceNew) {
      session = await this.loadSession(params.sessionId);
      if (!session || session.roomCode !== params.room.code || session.gameId !== params.gameId) {
        throw new Error("La sesión party indicada no pertenece a este salón.");
      }
      if (session.status === "finished" || session.status === "cancelled") session = null;
    }
    if (!session && !params.forceNew) session = await this.findActive(params.room, params.gameId);
    if (!session) session = await this.createSession(params.room, params.gameId);

    this.syncRoomMembers(session, params.room);
    const player = session.players.get(params.userId);
    if (!player) throw new Error("No perteneces a este salón.");
    player.entered = true;
    player.connected = true;
    player.socketIds.add(params.socketId);
    if (session.status === "waiting") {
      player.status = player.ready ? "Lista" : "En la sala de espera";
    } else if (!player.finished) {
      player.status = "Jugando";
    }
    return this.emit(session);
  }

  async launch(room: RoomDetail, gameId: PartyGameId): Promise<PartySessionView> {
    const active = await this.findActive(room, gameId);
    if (active && active.status === "waiting") {
      this.syncRoomMembers(active, room);
      return this.emit(active);
    }
    if (active) return sessionView(active);
    const session = await this.createSession(room, gameId);
    return this.emit(session);
  }

  private requireSession(sessionId: string): InternalSession {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error("La sesión party ya no existe.");
    return session;
  }

  private requirePlayer(session: InternalSession, userId: string): InternalPlayer {
    const player = session.players.get(userId);
    if (!player || player.isBot) throw new Error("No participas en esta sesión party.");
    return player;
  }

  setReady(sessionId: string, userId: string, ready: boolean): PartySessionView {
    const session = this.requireSession(sessionId);
    if (session.status !== "waiting") throw new Error("La partida ya ha empezado.");
    const player = this.requirePlayer(session, userId);
    player.entered = true;
    player.connected = true;
    player.ready = ready;
    player.status = ready ? "Lista" : "En la sala de espera";
    return this.emit(session);
  }

  configureBots(sessionId: string, userId: string, includeBots: boolean): PartySessionView {
    const session = this.requireSession(sessionId);
    if (session.hostUserId !== userId) throw new Error("Solo la anfitriona puede decidir si entran CPU.");
    if (session.status !== "waiting") throw new Error("La partida ya ha empezado.");
    session.includeBots = includeBots;
    session.gameState.message = includeBots
      ? "La anfitriona ha aceptado rellenar las plazas libres con CPU etiquetadas."
      : "Sin CPU: solo jugarán las personas del salón.";
    return this.emit(session);
  }

  private enteredHumans(session: InternalSession): InternalPlayer[] {
    return [...session.players.values()].filter((p) => !p.isBot && p.entered);
  }

  private addBots(session: InternalSession): void {
    if (!session.includeBots) return;
    const humans = this.enteredHumans(session).length;
    const needed = Math.max(0, session.targetPlayers - humans);
    for (let i = 0; i < needed; i += 1) {
      const profile = BOT_PROFILES[i % BOT_PROFILES.length];
      const key = `cpu-${i + 1}`;
      if (session.players.has(key)) continue;
      session.players.set(key, {
        key,
        userId: null,
        username: `CPU · ${profile.name}`,
        petName: profile.name,
        eggId: profile.eggId,
        stage: 1,
        isBot: true,
        isHost: false,
        connected: true,
        ready: true,
        score: 0,
        combo: 0,
        status: "CPU aceptada por la anfitriona",
        alive: true,
        finished: false,
        placement: null,
        reward: null,
        entered: true,
        socketIds: new Set(),
        rewardAwarded: false,
        lastScoreAt: 0,
      });
    }
  }

  start(sessionId: string, userId: string): PartySessionView {
    const session = this.requireSession(sessionId);
    if (session.hostUserId !== userId) throw new Error("Solo la anfitriona puede iniciar la partida.");
    if (session.status !== "waiting") throw new Error("La partida ya ha empezado.");
    const humans = this.enteredHumans(session);
    const host = this.requirePlayer(session, userId);
    host.entered = true;
    host.connected = true;
    host.ready = true;
    host.status = "Lista";
    const notReady = humans.filter((p) => p.connected && !p.ready);
    if (notReady.length > 0) {
      throw new Error(`Esperando a que se marquen listas: ${notReady.map((p) => p.username).join(", ")}.`);
    }
    if (humans.length < 2 && !session.includeBots) {
      throw new Error("Espera a otra persona del salón o acepta explícitamente rellenar con CPU.");
    }
    this.addBots(session);
    session.status = "countdown";
    session.startsAt = Date.now() + COUNTDOWN_MS;
    session.gameState.phase = "waiting";
    session.gameState.deadlineAt = new Date(session.startsAt).toISOString();
    session.gameState.message = "Cuenta atrás sincronizada por el servidor…";
    const view = this.emit(session);
    this.schedule(session, COUNTDOWN_MS, () => this.beginPlaying(session));
    return view;
  }

  private beginPlaying(session: InternalSession): void {
    if (session.status !== "countdown") return;
    session.status = "playing";
    session.startedAt = Date.now();
    for (const player of session.players.values()) {
      if (player.entered || player.isBot) {
        player.status = player.isBot ? "CPU jugando" : "Jugando";
        player.score = 0;
        player.combo = 0;
        player.alive = true;
        player.finished = false;
      }
    }
    if (session.gameId === "look_away") this.beginLookRound(session);
    else if (session.gameId === "caldero_boom") this.beginCalderoRound(session, true);
    else if (session.gameId === "spa_clean") {
      session.endsAt = Date.now() + SPA_MS;
      session.gameState = {
        ...initialGameState(),
        phase: "playing",
        deadlineAt: new Date(session.endsAt).toISOString(),
        message: "Limpiad entre todas las personas del salón antes de que acabe el tiempo.",
      };
      this.scheduleBotScores(session);
      this.schedule(session, SPA_MS, () => this.finalize(session));
    } else if (session.gameId === "buffet_frenzy") {
      session.endsAt = Date.now() + BUFFET_MS;
      session.gameState = {
        ...initialGameState(),
        phase: "playing",
        deadlineAt: new Date(session.endsAt).toISOString(),
        message: "Cada persona cocina en su tablero; el marcador compartido es del servidor.",
      };
      this.scheduleBotScores(session);
      this.schedule(session, BUFFET_MS, () => this.finalize(session));
    } else {
      session.endsAt = Date.now() + GOLF_MS;
      session.gameState = {
        ...initialGameState(),
        phase: "playing",
        deadlineAt: new Date(session.endsAt).toISOString(),
        message: "Diez tiros por persona; el resultado se comparte al terminar todas.",
      };
      this.scheduleBotScores(session, true);
      this.schedule(session, GOLF_MS, () => this.finalize(session));
    }
    this.emit(session);
  }

  private scheduleBotScores(session: InternalSession, finishAtEnd = false): void {
    for (const bot of session.players.values()) {
      if (!bot.isBot) continue;
      const tick = () => {
        if (session.status !== "playing" || bot.finished) return;
        if (session.gameId === "spa_clean") {
          const remaining = Array.from({ length: 12 }, (_, i) => i).filter(
            (id) => !session.gameState.cleanedSpotIds.includes(id),
          );
          if (remaining.length > 0 && randomInt(0, 100) < 55) {
            const spot = remaining[randomInt(0, remaining.length)];
            session.gameState.cleanedSpotIds.push(spot);
            bot.score += 60;
            bot.combo += 1;
            bot.status = `${bot.combo} manchas`;
            if (session.gameState.cleanedSpotIds.length >= 12) {
              void this.finalize(session);
              return;
            }
          }
        } else {
          const gain = session.gameId === "buffet_frenzy" ? randomInt(0, 2) * 120 : randomInt(80, 301);
          bot.score = Math.min(MINIGAME_RULES[session.gameId].maxPlausibleScore, bot.score + gain);
          bot.combo += gain > 0 ? 1 : 0;
          bot.status = session.gameId === "buffet_frenzy" ? `${Math.floor(bot.score / 120)} platillos` : "CPU jugando";
        }
        this.emit(session);
        this.schedule(session, session.gameId === "buffet_frenzy" ? 3_000 : 2_500, tick);
      };
      this.schedule(session, 2_000, tick);
      if (finishAtEnd) {
        this.schedule(session, randomInt(18_000, 32_000), () => {
          bot.finished = true;
          bot.status = "CPU terminada";
          this.emit(session);
          void this.maybeFinalize(session);
        });
      }
    }
  }

  private beginLookRound(session: InternalSession): void {
    session.picks.clear();
    session.gameState = {
      ...initialGameState(),
      round: session.gameState.round,
      phase: "choose",
      deadlineAt: new Date(Date.now() + LOOK_CHOOSE_MS).toISOString(),
      message: `Ronda ${session.gameState.round}/5: elegid dirección a la vez.`,
    };
    for (const bot of session.players.values()) {
      if (bot.isBot && bot.alive) session.picks.set(bot.key, ALL_DIRS[randomInt(0, 4)]);
    }
    session.gameState.pickedPlayerKeys = [...session.picks.keys()];
    this.schedule(session, LOOK_CHOOSE_MS, () => this.revealLookRound(session));
  }

  private revealLookRound(session: InternalSession): void {
    if (session.status !== "playing" || session.gameState.phase !== "choose") return;
    const rival = ALL_DIRS[randomInt(0, 4)];
    const revealed: Record<string, LookDirection> = {};
    for (const player of session.players.values()) {
      if (!player.entered && !player.isBot) continue;
      if (!player.alive) continue;
      const pick = session.picks.get(player.key) ?? "up";
      revealed[player.key] = pick;
      if (pick === rival) {
        player.alive = false;
        player.finished = true;
        player.score = (session.gameState.round - 1) * 150;
        player.status = `Eliminada en la ronda ${session.gameState.round}`;
      } else {
        player.score = session.gameState.round * 150;
        player.combo = session.gameState.round;
        player.status = `Superó la ronda ${session.gameState.round}`;
      }
    }
    session.gameState.phase = "reveal";
    session.gameState.rivalDir = rival;
    session.gameState.revealedPicks = revealed;
    session.gameState.deadlineAt = new Date(Date.now() + REVEAL_MS).toISOString();
    session.gameState.message = `El guía miró hacia ${rival}.`;
    this.emit(session);

    const alive = [...session.players.values()].filter((p) => (p.entered || p.isBot) && p.alive);
    if (session.gameState.round >= 5 || alive.length <= 1) {
      for (const player of alive) {
        player.score = 650 + alive.length * 100;
        player.finished = true;
        player.status = "Superviviente";
      }
      this.schedule(session, REVEAL_MS, () => this.finalize(session));
      return;
    }
    this.schedule(session, REVEAL_MS, () => {
      session.gameState.round += 1;
      this.beginLookRound(session);
      this.emit(session);
    });
  }

  private activePlayers(session: InternalSession): InternalPlayer[] {
    return [...session.players.values()].filter((p) => p.entered || p.isBot);
  }

  private beginCalderoRound(session: InternalSession, first = false): void {
    session.bombButton = randomInt(0, 5);
    const alive = this.activePlayers(session).filter((p) => p.alive);
    const currentTurn = session.gameState.turnPlayerKey;
    const turn = alive.find((p) => p.key === currentTurn) ?? alive[0];
    session.gameState = {
      ...initialGameState(),
      round: first ? 1 : session.gameState.round,
      phase: "turn",
      deadlineAt: new Date(Date.now() + CALDERO_TURN_MS).toISOString(),
      message: turn ? `Turno de ${turn.username}.` : "Sin jugadores vivos.",
      turnPlayerKey: turn?.key ?? null,
    };
    this.armCalderoTurn(session);
  }

  private armCalderoTurn(session: InternalSession): void {
    const turnKey = session.gameState.turnPlayerKey;
    const turn = turnKey ? session.players.get(turnKey) : null;
    if (!turn) return;
    session.gameState.deadlineAt = new Date(Date.now() + CALDERO_TURN_MS).toISOString();
    if (turn.isBot) {
      this.schedule(session, 900, () => {
        if (session.gameState.turnPlayerKey !== turn.key || session.status !== "playing") return;
        const available = [0, 1, 2, 3, 4].filter((i) => !session.gameState.pressedButtons.includes(i));
        if (available.length) void this.pressCaldero(session, turn, available[randomInt(0, available.length)]);
      });
    } else {
      this.schedule(session, CALDERO_TURN_MS, () => {
        if (session.gameState.turnPlayerKey !== turn.key || session.status !== "playing") return;
        turn.status = "Turno saltado por inactividad o desconexión";
        this.advanceCalderoTurn(session);
        this.emit(session);
      });
    }
  }

  private advanceCalderoTurn(session: InternalSession): void {
    const players = this.activePlayers(session);
    const currentIdx = players.findIndex((p) => p.key === session.gameState.turnPlayerKey);
    for (let step = 1; step <= players.length; step += 1) {
      const next = players[(currentIdx + step) % players.length];
      if (next.alive) {
        session.gameState.turnPlayerKey = next.key;
        session.gameState.message = `Turno de ${next.username}.`;
        this.armCalderoTurn(session);
        return;
      }
    }
  }

  private async pressCaldero(session: InternalSession, player: InternalPlayer, button: number): Promise<void> {
    if (session.status !== "playing" || session.gameState.turnPlayerKey !== player.key) return;
    if (button < 0 || button > 4 || session.gameState.pressedButtons.includes(button)) return;
    session.gameState.pressedButtons.push(button);
    if (button === session.bombButton) {
      session.gameState.explodedButton = button;
      player.alive = false;
      player.finished = true;
      player.score = (session.gameState.round - 1) * 150;
      player.status = `Desbordó el caldero en la ronda ${session.gameState.round}`;
      session.gameState.message = `¡${player.username} desbordó el caldero!`;
      const alive = this.activePlayers(session).filter((p) => p.alive);
      this.emit(session);
      if (alive.length <= 1) {
        if (alive[0]) {
          alive[0].score = 800;
          alive[0].finished = true;
          alive[0].status = "Última superviviente";
        }
        this.schedule(session, REVEAL_MS, () => this.finalize(session));
        return;
      }
      this.schedule(session, REVEAL_MS, () => {
        session.gameState.round += 1;
        session.gameState.turnPlayerKey = alive[0].key;
        this.beginCalderoRound(session);
        this.emit(session);
      });
      return;
    }
    player.score = Math.min(750, player.score + 50);
    player.combo += 1;
    player.status = "Válvula segura";
    this.advanceCalderoTurn(session);
    this.emit(session);
  }

  async action(params: {
    sessionId: string;
    userId: string;
    action: string;
    data?: Record<string, unknown>;
  }): Promise<PartySessionView> {
    const session = this.requireSession(params.sessionId);
    const player = this.requirePlayer(session, params.userId);
    if (session.status !== "playing") throw new Error("La partida party no está en juego.");
    const data = params.data ?? {};

    if (session.gameId === "look_away" && params.action === "pick") {
      if (session.gameState.phase !== "choose" || !player.alive) throw new Error("No puedes elegir dirección ahora.");
      const dir = data.dir;
      if (typeof dir !== "string" || !ALL_DIRS.includes(dir as LookDirection)) {
        throw new Error("Dirección no válida.");
      }
      session.picks.set(player.key, dir as LookDirection);
      session.gameState.pickedPlayerKeys = [...session.picks.keys()];
      player.status = "Dirección elegida";
      const aliveHumans = this.activePlayers(session).filter((p) => !p.isBot && p.alive && p.connected);
      if (aliveHumans.every((p) => session.picks.has(p.key))) {
        this.clearTimers(session);
        this.revealLookRound(session);
        return sessionView(session);
      }
      return this.emit(session);
    }

    if (session.gameId === "caldero_boom" && params.action === "press") {
      if (session.gameState.turnPlayerKey !== player.key) throw new Error("No es tu turno.");
      await this.pressCaldero(session, player, Number(data.button));
      return sessionView(session);
    }

    if (session.gameId === "spa_clean" && params.action === "scrub") {
      const spotId = Number(data.spotId);
      if (!Number.isInteger(spotId) || spotId < 0 || spotId > 11) throw new Error("Mancha no válida.");
      if (!session.gameState.cleanedSpotIds.includes(spotId)) {
        session.gameState.cleanedSpotIds.push(spotId);
        player.score += 60;
        player.combo += 1;
        player.status = `${player.combo} manchas`;
      }
      const view = this.emit(session);
      if (session.gameState.cleanedSpotIds.length >= 12) void this.finalize(session);
      return view;
    }

    if ((session.gameId === "buffet_frenzy" || session.gameId === "espora_golf") && params.action === "score") {
      const now = Date.now();
      const reported = Math.round(Number(data.score));
      const max = MINIGAME_RULES[session.gameId].maxPlausibleScore;
      if (!Number.isFinite(reported) || reported < player.score || reported > max) {
        throw new Error("Puntuación party no plausible.");
      }
      const maxGain = session.gameId === "buffet_frenzy" ? 240 : 300;
      if (reported - player.score > maxGain && now - player.lastScoreAt < 1_500) {
        throw new Error("Puntuación party demasiado rápida.");
      }
      player.score = reported;
      player.combo = Math.max(0, Math.min(99, Math.round(Number(data.combo ?? player.combo))));
      player.status = typeof data.status === "string" ? data.status.slice(0, 60) : "Jugando";
      player.lastScoreAt = now;
      return this.emit(session);
    }

    if (params.action === "finish") {
      const reported = Math.round(Number(data.score ?? player.score));
      const max = MINIGAME_RULES[session.gameId].maxPlausibleScore;
      if (Number.isFinite(reported)) player.score = Math.max(player.score, Math.min(max, reported));
      player.finished = true;
      player.status = "Terminado, esperando al resto";
      const view = this.emit(session);
      void this.maybeFinalize(session);
      return view;
    }

    throw new Error("Acción party no reconocida para este minijuego.");
  }

  private async maybeFinalize(session: InternalSession): Promise<void> {
    if (session.status !== "playing") return;
    const humans = this.activePlayers(session).filter((p) => !p.isBot);
    const connected = humans.filter((p) => p.connected);
    if (connected.length > 0 && connected.every((p) => p.finished || !p.alive)) {
      if (humans.some((p) => !p.connected && !p.finished && p.alive)) {
        this.schedule(session, DISCONNECT_GRACE_MS, () => this.maybeFinalize(session));
        // Si sigue desconectada tras la gracia, finalize usa su puntuación parcial.
        this.schedule(session, DISCONNECT_GRACE_MS + 50, () => {
          const still = this.activePlayers(session).filter((p) => !p.isBot && p.connected);
          if (still.every((p) => p.finished || !p.alive)) void this.finalize(session);
        });
        return;
      }
      await this.finalize(session);
    }
  }

  async finalize(session: InternalSession): Promise<PartySessionView> {
    if (session.status === "finished" || session.finalizing) return sessionView(session);
    session.finalizing = true;
    this.clearTimers(session);
    try {
      if (session.gameId === "spa_clean" && session.gameState.cleanedSpotIds.length >= 12) {
        const secondsLeft = session.endsAt ? Math.max(0, Math.round((session.endsAt - Date.now()) / 1000)) : 0;
        for (const player of this.activePlayers(session)) {
          player.score += 200 + secondsLeft * 10;
          player.status = "Spa completado en equipo";
        }
      }
      const ranking = this.activePlayers(session).sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        return a.username.localeCompare(b.username);
      });
      ranking.forEach((player, index) => {
        player.placement = index + 1;
        player.finished = true;
        if (!player.connected && !player.isBot) player.status = "Desconectada · resultado parcial";
      });
      const durationSec = Math.max(
        MINIGAME_RULES[session.gameId].minDurationSec,
        session.startedAt ? Math.round((Date.now() - session.startedAt) / 1000) : 10,
      );
      for (const player of ranking) {
        if (player.isBot || !player.userId || player.rewardAwarded) continue;
        const outcome = validateAndComputeMinigameReward({
          gameId: session.gameId,
          score: Math.min(player.score, MINIGAME_RULES[session.gameId].maxPlausibleScore),
          durationSec,
          // El estado party ya es autoritativo en servidor: en el Spa la
          // higiene depende de las manchas limpiadas registradas aquí.
          trustedParty: true,
          details: {
            cleanedSpots: session.gameState.cleanedSpotIds.length,
          },
        });
        if (!outcome.valid) continue;
        const reward = await applyValidatedMinigameReward({
          userId: player.userId,
          outcome,
          roomCode: session.roomCode,
        });
        player.reward = reward;
        player.rewardAwarded = true;
      }
      session.status = "finished";
      session.endsAt = Date.now();
      session.gameState.phase = "finished";
      session.gameState.deadlineAt = null;
      session.gameState.message = "Resultado compartido validado y guardado en MySQL.";
      session.result = ranking.map(playerView);
      await this.persist(session);
      return this.emit(session);
    } finally {
      session.finalizing = false;
    }
  }

  disconnect(userId: string, socketId: string, leftConsole = false): void {
    for (const session of this.sessions.values()) {
      const player = session.players.get(userId);
      if (!player) continue;
      player.socketIds.delete(socketId);
      if (player.socketIds.size > 0) continue;
      player.connected = false;
      player.ready = false;
      player.status = leftConsole
        ? session.status === "playing"
          ? "Ha salido de la consola · la partida continúa"
          : "Ha salido de la consola"
        : session.status === "playing"
          ? "Desconectada · la partida continúa"
          : "Desconectada";
      if (session.status === "playing" && session.gameId === "caldero_boom" && session.gameState.turnPlayerKey === player.key) {
        this.schedule(session, DISCONNECT_GRACE_MS, () => {
          if (!player.connected && session.gameState.turnPlayerKey === player.key && session.status === "playing") {
            player.status = "Desconectada · turno saltado";
            this.advanceCalderoTurn(session);
            this.emit(session);
          }
        });
      }
      this.emit(session);
      void this.maybeFinalize(session);
    }
  }

  get(sessionId: string): PartySessionView | null {
    const session = this.sessions.get(sessionId);
    return session ? sessionView(session) : null;
  }
}

export const partySessions = new PartySessionManager();
