import test from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import { pool } from "../src/db.js";
import { normalizeMinigameId } from "../src/types/minigames.js";
import { validateAndComputeMinigameReward } from "../src/utils/minigameRules.js";

const API_BASE = `http://localhost:${process.env.PORT || 3001}/api`;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("Anti-trampas (unidad): puntuación 0 no paga monedas ni XP", () => {
  const outcome = validateAndComputeMinigameReward({
    gameId: "rhythm",
    score: 0,
    durationSec: 40,
  });
  assert.equal(outcome.valid, true);
  if (outcome.valid) {
    assert.equal(outcome.coinsEarned, 0);
    assert.equal(outcome.baseXpEarned, 0);
    assert.equal(outcome.happinessDelta, 0);
  }
});

test("Anti-trampas (unidad): en party autoritativo, 0 puntos paga la mínima de participación", () => {
  const outcome = validateAndComputeMinigameReward({
    gameId: "look_away",
    score: 0,
    durationSec: 40,
    trustedParty: true,
  });
  assert.equal(outcome.valid, true);
  if (outcome.valid) {
    assert.ok(outcome.coinsEarned > 0);
    assert.ok(outcome.baseXpEarned > 0);
  }
});

test("Anti-trampas (unidad): puntuación imposible para la duración real", () => {
  const cheat = validateAndComputeMinigameReward({
    gameId: "rhythm",
    score: 9000,
    durationSec: 2,
  });
  assert.equal(cheat.valid, false);

  const legit = validateAndComputeMinigameReward({
    gameId: "rhythm",
    score: 600,
    durationSec: 3,
  });
  assert.equal(legit.valid, true);
});

test("Anti-trampas (unidad): Spa exige manchas limpiadas para puntos e higiene", () => {
  const sinLimpiar = validateAndComputeMinigameReward({
    gameId: "spa_clean",
    score: 400,
    durationSec: 10,
    details: { cleanedSpots: 0 },
  });
  assert.equal(sinLimpiar.valid, false);

  const sinDetalle = validateAndComputeMinigameReward({
    gameId: "spa_clean",
    score: 400,
    durationSec: 10,
  });
  assert.equal(sinDetalle.valid, false);

  const mitad = validateAndComputeMinigameReward({
    gameId: "spa_clean",
    score: 240,
    durationSec: 10,
    details: { cleanedSpots: 6 },
  });
  assert.equal(mitad.valid, true);
  if (mitad.valid) {
    assert.equal(mitad.setsFullHygiene, false);
    assert.equal(mitad.hygieneFloor, 50);
  }

  const completo = validateAndComputeMinigameReward({
    gameId: "spa_clean",
    score: 700,
    durationSec: 10,
    details: { cleanedSpots: 12 },
  });
  assert.equal(completo.valid, true);
  if (completo.valid) assert.equal(completo.setsFullHygiene, true);
});

test("Anti-trampas (unidad): Recolección penaliza y acota el exceso de receta", () => {
  const imposible = validateAndComputeMinigameReward({
    gameId: "harvest",
    score: 4000,
    durationSec: 35,
    details: { harvestCounts: { berries: 2, drops: 1, acorns: 0 } },
  });
  assert.equal(imposible.valid, false);

  const recetaJusta = validateAndComputeMinigameReward({
    gameId: "harvest",
    score: 1500,
    durationSec: 35,
    details: { harvestCounts: { berries: 8, drops: 5, acorns: 3 } },
  });
  assert.equal(recetaJusta.valid, true);
});

test("Marcas (unidad): alias antiguos se leen como identificadores propios", () => {
  assert.equal(normalizeMinigameId("bowser_boom"), "caldero_boom");
  assert.equal(normalizeMinigameId("bobomb_golf"), "espora_golf");
  assert.equal(normalizeMinigameId("caldero_boom"), "caldero_boom");
  assert.equal(normalizeMinigameId("espora_golf"), "espora_golf");
});

async function registerUser(tag: string): Promise<{
  userId: string;
  headers: Record<string, string>;
}> {
  const suffix = `${Date.now().toString(36)}${tag}`;
  const reg = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: `TestPausa_${suffix}`,
      email: `testpausa_${suffix}@relicpocket.local`,
      password: "PasswordSegura123",
    }),
  });
  assert.equal(reg.status, 201);
  const data = (await reg.json()) as { token: string; user: { id: string } };
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${data.token}`,
  };
  await fetch(`${API_BASE}/pet/select`, {
    method: "POST",
    headers,
    body: JSON.stringify({ eggId: "huevo1", petName: "Pausita" }),
  });
  return { userId: data.user.id, headers };
}

async function startSession(
  headers: Record<string, string>,
  gameId: string,
): Promise<{ sessionId: string; nonce: string }> {
  const res = await fetch(`${API_BASE}/minigames/start`, {
    method: "POST",
    headers,
    body: JSON.stringify({ gameId }),
  });
  assert.equal(res.status, 201);
  return (await res.json()) as { sessionId: string; nonce: string };
}

async function cleanupUser(userId: string): Promise<void> {
  await pool.query(`DELETE FROM minigame_sessions WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM minigame_scores WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM user_settings WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM pocket_inventory WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM pets WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM users WHERE id = ?`, [userId]);
}

test("Integración: nonce de un solo uso, pista cobrada y 0 puntos sin pago", async () => {
  const { userId, headers } = await registerUser("a");
  try {
    // Sin sesión/nonce no hay recompensa.
    const sinNonce = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers,
      body: JSON.stringify({ gameId: "lights", score: 500, durationSec: 20 }),
    });
    assert.equal(sinNonce.status, 400);

    // Pista de Luces: cobra 10 monedas reales en servidor (240 -> 230).
    const session = await startSession(headers, "lights");
    const hint = await fetch(`${API_BASE}/minigames/hint`, {
      method: "POST",
      headers,
      body: JSON.stringify({ sessionId: session.sessionId, nonce: session.nonce }),
    });
    assert.equal(hint.status, 200);
    const hintData = (await hint.json()) as { totalCoins: number; cost: number };
    assert.equal(hintData.cost, 10);
    assert.equal(hintData.totalCoins, 230);

    // Terminar con 0 puntos no paga monedas ni XP.
    const cero = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        gameId: "lights",
        score: 0,
        durationSec: 2,
        sessionId: session.sessionId,
        nonce: session.nonce,
      }),
    });
    assert.equal(cero.status, 200);
    const ceroData = (await cero.json()) as {
      coinsEarned: number;
      xpGained: number;
      totalCoins: number;
      hintCoinsCharged: number;
    };
    assert.equal(ceroData.coinsEarned, 0);
    assert.equal(ceroData.xpGained, 0);
    assert.equal(ceroData.totalCoins, 230);
    assert.equal(ceroData.hintCoinsCharged, 10);

    // Reutilizar el nonce se rechaza: recompensa una sola vez.
    const reutilizado = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        gameId: "lights",
        score: 500,
        durationSec: 20,
        sessionId: session.sessionId,
        nonce: session.nonce,
      }),
    });
    assert.equal(reutilizado.status, 409);

    // Duración falsa / puntuación imposible para el tiempo real: rechazado,
    // y la sesión sigue viva para terminar de forma legítima.
    const rhythm = await startSession(headers, "rhythm");
    const trampa = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        gameId: "rhythm",
        score: 9000,
        durationSec: 40,
        sessionId: rhythm.sessionId,
        nonce: rhythm.nonce,
      }),
    });
    assert.equal(trampa.status, 400);

    const legit = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        gameId: "rhythm",
        score: 240,
        durationSec: 2,
        sessionId: rhythm.sessionId,
        nonce: rhythm.nonce,
      }),
    });
    assert.equal(legit.status, 200);
    const legitData = (await legit.json()) as { coinsEarned: number; totalCoins: number };
    assert.ok(legitData.coinsEarned > 0);
    assert.equal(legitData.totalCoins, 230 + legitData.coinsEarned);
  } finally {
    await cleanupUser(userId);
  }
});

test("Integración: pausas registradas, Spa honesto, pista sin saldo y alias en stats", async () => {
  const { userId, headers } = await registerUser("b");
  try {
    await pool.query(`UPDATE pets SET hygiene = 20 WHERE user_id = ?`, [userId]);

    // Pausa registrada en servidor: 1,2 s en pausa no cuentan como duración.
    const spa = await startSession(headers, "spa_clean");
    const pauseRes = await fetch(`${API_BASE}/minigames/pause`, {
      method: "POST",
      headers,
      body: JSON.stringify({ sessionId: spa.sessionId, nonce: spa.nonce, paused: true }),
    });
    assert.equal(pauseRes.status, 200);
    await sleep(1200);
    const resumeRes = await fetch(`${API_BASE}/minigames/pause`, {
      method: "POST",
      headers,
      body: JSON.stringify({ sessionId: spa.sessionId, nonce: spa.nonce, paused: false }),
    });
    assert.equal(resumeRes.status, 200);
    const resumeData = (await resumeRes.json()) as { pausedTotalMs: number };
    assert.ok(resumeData.pausedTotalMs >= 1000);

    // Spa sin limpiar no puede cobrar puntos ni higiene.
    const spaTrampa = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        gameId: "spa_clean",
        score: 400,
        durationSec: 1,
        sessionId: spa.sessionId,
        nonce: spa.nonce,
        details: { cleanedSpots: 0 },
      }),
    });
    assert.equal(spaTrampa.status, 400);

    // Limpiar 6/12 sube la higiene hasta el 50 % (desde 20), no al 100 %.
    const spaOk = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        gameId: "spa_clean",
        score: 240,
        durationSec: 1,
        sessionId: spa.sessionId,
        nonce: spa.nonce,
        details: { cleanedSpots: 6 },
      }),
    });
    assert.equal(spaOk.status, 200);
    const spaData = (await spaOk.json()) as {
      serverDurationSec: number;
      pet: { hygiene: number } | null;
    };
    assert.ok(spaData.serverDurationSec <= 1, "la pausa no cuenta como duración activa");
    assert.equal(spaData.pet?.hygiene, 50);

    // Pista sin saldo: 402 y el saldo nunca queda negativo.
    await pool.query(`UPDATE users SET coins = 5 WHERE id = ?`, [userId]);
    const lights = await startSession(headers, "lights");
    const hint = await fetch(`${API_BASE}/minigames/hint`, {
      method: "POST",
      headers,
      body: JSON.stringify({ sessionId: lights.sessionId, nonce: lights.nonce }),
    });
    assert.equal(hint.status, 402);
    const [coinRows] = await pool.query(
      `SELECT coins FROM users WHERE id = ?`,
      [userId],
    ) as unknown as [Array<{ coins: number }>];
    assert.equal(Number(coinRows[0].coins), 5);

    // Datos antiguos con alias se leen en stats bajo el identificador propio.
    await pool.query(
      `INSERT INTO minigame_scores (user_id, game_id, score, duration_sec, coins_earned, xp_earned)
       VALUES (?, 'bowser_boom', 321, 20, 10, 10), (?, 'bobomb_golf', 222, 20, 8, 8)`,
      [userId, userId],
    );
    const statsRes = await fetch(`${API_BASE}/minigames/stats`, { headers });
    assert.equal(statsRes.status, 200);
    const stats = (await statsRes.json()) as {
      byGame: Record<string, { bestScore: number }>;
    };
    assert.equal(stats.byGame.caldero_boom?.bestScore, 321);
    assert.equal(stats.byGame.espora_golf?.bestScore, 222);
    assert.equal(stats.byGame.bowser_boom, undefined);
  } finally {
    await cleanupUser(userId);
    await pool.end();
  }
});
