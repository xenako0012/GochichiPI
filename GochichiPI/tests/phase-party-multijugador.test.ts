import test from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import { io, type Socket } from "socket.io-client";
import { pool } from "../src/db.js";
import type { PartyAck, PartySessionView } from "../src/types/partySession.js";

const PORT = Number(process.env.PORT || 3001);
const API_BASE = `http://localhost:${PORT}/api`;
const SOCKET_URL = `http://localhost:${PORT}`;

interface TestUser {
  id: string;
  username: string;
  token: string;
  headers: Record<string, string>;
}

async function registerUser(label: string, suffix: string): Promise<TestUser> {
  const username = `Party${label}_${suffix}`;
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      email: `party${label.toLowerCase()}_${suffix}@relicpocket.local`,
      password: "PasswordSegura123",
    }),
  });
  assert.equal(res.status, 201);
  const data = (await res.json()) as { token: string; user: { id: string; username: string } };
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${data.token}`,
  };
  const petRes = await fetch(`${API_BASE}/pet/select`, {
    method: "POST",
    headers,
    body: JSON.stringify({ eggId: label === "A" ? "huevo1" : "huevo2", petName: `Mascota${label}` }),
  });
  assert.ok([200, 201].includes(petRes.status));
  return { id: data.user.id, username: data.user.username, token: data.token, headers };
}

function connectSocket(user: TestUser): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(SOCKET_URL, { auth: { token: user.token }, transports: ["websocket"] });
    const timer = setTimeout(() => reject(new Error("Timeout conectando socket party")), 5_000);
    socket.on("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on("connect_error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function emitAck(socket: Socket, event: string, payload: unknown): Promise<PartyAck> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout en ${event}`)), 5_000);
    socket.emit(event, payload, (ack: PartyAck) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });
}

function waitForState(
  socket: Socket,
  predicate: (session: PartySessionView) => boolean,
  timeoutMs = 20_000,
): Promise<PartySessionView> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("party:state", onState);
      reject(new Error("Timeout esperando estado party"));
    }, timeoutMs);
    const onState = (payload: { session?: PartySessionView }) => {
      if (payload.session && predicate(payload.session)) {
        clearTimeout(timer);
        socket.off("party:state", onState);
        resolve(payload.session);
      }
    };
    socket.on("party:state", onState);
  });
}

test("Party real: dos personas juegan sin CPU, comparten resultados y la desconexión no bloquea", async () => {
  const suffix = Date.now().toString(36);
  const users: TestUser[] = [];
  const sockets: Socket[] = [];
  let roomCode: string | null = null;
  let sessionId: string | null = null;

  try {
    const host = await registerUser("A", suffix);
    const guest = await registerUser("B", suffix);
    users.push(host, guest);

    const roomRes = await fetch(`${API_BASE}/rooms`, {
      method: "POST",
      headers: host.headers,
      body: JSON.stringify({ name: "Salón party de prueba" }),
    });
    assert.equal(roomRes.status, 201);
    const roomData = (await roomRes.json()) as { room: { code: string } };
    roomCode = roomData.room.code;

    const joinRes = await fetch(`${API_BASE}/rooms/join`, {
      method: "POST",
      headers: guest.headers,
      body: JSON.stringify({ code: roomCode }),
    });
    assert.equal(joinRes.status, 200);

    const hostSocket = await connectSocket(host);
    const guestSocket = await connectSocket(guest);
    sockets.push(hostSocket, guestSocket);

    const hostEnter = await emitAck(hostSocket, "party:enter", {
      code: roomCode,
      gameId: "look_away",
    });
    assert.equal(hostEnter.ok, true, hostEnter.message);
    assert.ok(hostEnter.session);
    sessionId = hostEnter.session.id;

    const guestEnter = await emitAck(guestSocket, "party:enter", {
      code: roomCode,
      gameId: "look_away",
      sessionId,
    });
    assert.equal(guestEnter.ok, true, guestEnter.message);
    assert.equal(guestEnter.session?.players.filter((p) => p.entered && !p.isBot).length, 2);
    assert.equal(guestEnter.session?.players.some((p) => p.isBot), false);
    assert.ok(guestEnter.session?.players.some((p) => p.userId === host.id && p.connected));
    assert.ok(guestEnter.session?.players.some((p) => p.userId === guest.id && p.connected));

    const guestReady = await emitAck(guestSocket, "party:ready", { sessionId, ready: true });
    assert.equal(guestReady.ok, true, guestReady.message);

    const hostPlaying = waitForState(hostSocket, (s) => s.id === sessionId && s.status === "playing");
    const guestPlaying = waitForState(guestSocket, (s) => s.id === sessionId && s.status === "playing");
    const started = await emitAck(hostSocket, "party:start", { sessionId });
    assert.equal(started.ok, true, started.message);
    assert.equal(started.session?.status, "countdown");
    const [hostState, guestState] = await Promise.all([hostPlaying, guestPlaying]);
    assert.equal(hostState.seed, guestState.seed);
    assert.equal(hostState.players.some((p) => p.isBot), false);

    const dirs = ["up", "left", "down", "right", "up"] as const;
    const hostFinished = waitForState(
      hostSocket,
      (s) => s.id === sessionId && s.status === "finished",
      30_000,
    );
    const guestFinished = waitForState(
      guestSocket,
      (s) => s.id === sessionId && s.status === "finished",
      30_000,
    );

    let current = hostState;
    for (let round = 1; round <= 5 && current.status === "playing"; round += 1) {
      const dir = dirs[round - 1];
      const [hostPick, guestPick]: PartyAck[] = await Promise.all([
        emitAck(hostSocket, "party:action", { sessionId, action: "pick", data: { dir } }),
        emitAck(guestSocket, "party:action", { sessionId, action: "pick", data: { dir } }),
      ]);
      assert.equal(hostPick.ok, true, hostPick.message);
      assert.equal(guestPick.ok, true, guestPick.message);
      if (round < 5) {
        current = await waitForState(
          hostSocket,
          (s) =>
            s.id === sessionId &&
            (s.status === "finished" ||
              (s.gameState.round === round + 1 && s.gameState.phase === "choose")),
          10_000,
        );
      }
    }

    const [hostResult, guestResult] = await Promise.all([hostFinished, guestFinished]);
    assert.deepEqual(hostResult.result, guestResult.result);
    assert.equal(hostResult.result?.length, 2);
    assert.ok(hostResult.result?.every((p) => !p.isBot && p.reward && p.reward.coinsEarned > 0));

    const [sessionRows] = await pool.query(
      `SELECT status, include_bots FROM party_game_sessions WHERE id = ?`,
      [sessionId],
    );
    const sessionRow = (sessionRows as Array<{ status: string; include_bots: number }>)[0];
    assert.equal(sessionRow.status, "finished");
    assert.equal(Number(sessionRow.include_bots), 0);

    const [scoreRows] = await pool.query(
      `SELECT user_id, score, coins_earned, xp_earned
       FROM minigame_scores
       WHERE room_code = ? AND game_id = 'look_away' AND user_id IN (?, ?)`,
      [roomCode, host.id, guest.id],
    );
    assert.equal((scoreRows as unknown[]).length, 2);

    // Spa cooperativo: las manchas limpiadas por una persona desaparecen para la otra.
    const spaEnter = await emitAck(hostSocket, "party:enter", { code: roomCode, gameId: "spa_clean" });
    assert.equal(spaEnter.ok, true, spaEnter.message);
    const spaId = spaEnter.session!.id;
    await emitAck(guestSocket, "party:enter", { code: roomCode, gameId: "spa_clean", sessionId: spaId });
    await emitAck(guestSocket, "party:ready", { sessionId: spaId, ready: true });
    const spaPlaying = waitForState(guestSocket, (state) => state.id === spaId && state.status === "playing");
    await emitAck(hostSocket, "party:start", { sessionId: spaId });
    await spaPlaying;
    const spaFinished = waitForState(guestSocket, (state) => state.id === spaId && state.status === "finished");
    for (let spot = 0; spot < 12; spot += 1) {
      const ack = await emitAck(spot % 2 ? guestSocket : hostSocket, "party:action", {
        sessionId: spaId,
        action: "scrub",
        data: { spotId: spot },
      });
      assert.equal(ack.ok, true, ack.message);
    }
    const spaResult = await spaFinished;
    assert.equal(spaResult.gameState.cleanedSpotIds.length, 12);
    assert.equal(spaResult.result?.some((player) => player.isBot), false);
    await pool.query(`DELETE FROM party_game_players WHERE session_id = ?`, [spaId]);
    await pool.query(`DELETE FROM party_game_sessions WHERE id = ?`, [spaId]);

    // Bufé y Golf: puntuaciones en directo y final compartido sin esperar al temporizador largo.
    for (const gameId of ["buffet_frenzy", "espora_golf"] as const) {
      const enter = await emitAck(hostSocket, "party:enter", { code: roomCode, gameId });
      assert.equal(enter.ok, true, enter.message);
      const id = enter.session!.id;
      await emitAck(guestSocket, "party:enter", { code: roomCode, gameId, sessionId: id });
      await emitAck(guestSocket, "party:ready", { sessionId: id, ready: true });
      const playing = waitForState(guestSocket, (state) => state.id === id && state.status === "playing");
      await emitAck(hostSocket, "party:start", { sessionId: id });
      await playing;
      const finished = waitForState(hostSocket, (state) => state.id === id && state.status === "finished");
      await emitAck(hostSocket, "party:action", {
        sessionId: id,
        action: "score",
        data: { score: 240, combo: 2, status: "Jugando" },
      });
      const guestScore = await emitAck(guestSocket, "party:action", {
        sessionId: id,
        action: "score",
        data: { score: 120, combo: 1, status: "Jugando" },
      });
      assert.equal(guestScore.session?.players.find((player) => player.userId === host.id)?.score, 240);
      await emitAck(hostSocket, "party:action", { sessionId: id, action: "finish", data: { score: 240 } });
      await emitAck(guestSocket, "party:action", { sessionId: id, action: "finish", data: { score: 120 } });
      const result = await finished;
      assert.equal(result.result?.[0].userId, host.id);
      assert.equal(result.result?.some((player) => player.isBot), false);
      await pool.query(`DELETE FROM party_game_players WHERE session_id = ?`, [id]);
      await pool.query(`DELETE FROM party_game_sessions WHERE id = ?`, [id]);
    }

    // Caldero: si la invitada se desconecta, queda marcada y su turno se salta.
    const calderoEnter = await emitAck(hostSocket, "party:enter", {
      code: roomCode,
      gameId: "caldero_boom",
    });
    assert.equal(calderoEnter.ok, true, calderoEnter.message);
    const calderoId = calderoEnter.session!.id;
    await emitAck(guestSocket, "party:enter", {
      code: roomCode,
      gameId: "caldero_boom",
      sessionId: calderoId,
    });
    await emitAck(guestSocket, "party:ready", { sessionId: calderoId, ready: true });
    const calderoPlaying = waitForState(
      hostSocket,
      (state) => state.id === calderoId && state.status === "playing",
    );
    await emitAck(hostSocket, "party:start", { sessionId: calderoId });
    const calderoState = await calderoPlaying;
    assert.equal(calderoState.players.some((player) => player.isBot), false);
    const disconnected = waitForState(
      hostSocket,
      (state) =>
        state.id === calderoId &&
        state.players.some((player) => player.userId === guest.id && !player.connected),
    );
    guestSocket.disconnect();
    const disconnectedState = await disconnected;
    assert.match(
      disconnectedState.players.find((player) => player.userId === guest.id)?.status ?? "",
      /Desconectada/,
    );
    await pool.query(`DELETE FROM party_game_players WHERE session_id = ?`, [calderoId]);
    await pool.query(`DELETE FROM party_game_sessions WHERE id = ?`, [calderoId]);
  } finally {
    for (const socket of sockets) socket.disconnect();
    if (sessionId) {
      await pool.query(`DELETE FROM party_game_players WHERE session_id = ?`, [sessionId]);
      await pool.query(`DELETE FROM party_game_sessions WHERE id = ?`, [sessionId]);
    }
    if (roomCode) {
      await pool.query(
        `DELETE pm FROM party_members pm
         INNER JOIN party_rooms pr ON pr.id = pm.room_id
         WHERE pr.code = ?`,
        [roomCode],
      );
      await pool.query(`DELETE FROM party_rooms WHERE code = ?`, [roomCode]);
    }
    for (const user of users) {
      await pool.query(`DELETE FROM minigame_scores WHERE user_id = ?`, [user.id]);
      await pool.query(`DELETE FROM user_settings WHERE user_id = ?`, [user.id]);
      await pool.query(`DELETE FROM pocket_inventory WHERE user_id = ?`, [user.id]);
      await pool.query(`DELETE FROM pets WHERE user_id = ?`, [user.id]);
      await pool.query(`DELETE FROM users WHERE id = ?`, [user.id]);
    }
    await pool.end();
  }
});
