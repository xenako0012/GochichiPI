import test from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import { pool } from "../src/db.js";
import { ALL_ARCADE_MINIGAMES, normalizeMinigameId } from "../src/types/minigames.js";
import { validateAndComputeMinigameReward } from "../src/utils/minigameRules.js";

const API_BASE = `http://localhost:${process.env.PORT || 3001}/api`;

test("Minijuegos: catálogo rebrandeado sin marcas externas y compatibilidad de alias", () => {
  assert.equal(ALL_ARCADE_MINIGAMES.length, 8);
  assert.equal(normalizeMinigameId("bowser_boom"), "caldero_boom");
  assert.equal(normalizeMinigameId("bobomb_golf"), "espora_golf");
  assert.equal(normalizeMinigameId("juego_inventado"), null);

  for (const g of ALL_ARCADE_MINIGAMES) {
    assert.ok(!/bowser|bob-omb|toad|kirby/i.test(g.title + " " + g.description + " " + g.objective));
  }
});

test("Minijuegos: validación anti-trampas en servidor rechaza puntuaciones manipuladas o imposibles", () => {
  const tampered = validateAndComputeMinigameReward({
    gameId: "rhythm",
    score: 999999,
    durationSec: 40,
  });
  assert.equal(tampered.valid, false);

  const instantCheat = validateAndComputeMinigameReward({
    gameId: "harvest",
    score: 2500,
    durationSec: 0,
  });
  assert.equal(instantCheat.valid, false);

  const validRun = validateAndComputeMinigameReward({
    gameId: "caldero_boom",
    score: 600,
    durationSec: 18,
  });
  assert.equal(validRun.valid, true);
  if (validRun.valid) {
    assert.ok(validRun.coinsEarned >= 8 && validRun.coinsEarned <= 38);
    assert.ok(validRun.baseXpEarned >= 18);
  }
});

test("Integración API + MySQL: POST /api/minigames/complete valida, guarda récords y actualiza mascota", async () => {
  const suffix = Date.now().toString(36);
  const username = `TestMg_${suffix}`;
  const email = `testmg_${suffix}@relicpocket.local`;
  const password = "PasswordSegura123";
  let createdUserId: string | null = null;

  try {
    const regRes = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
    });
    assert.equal(regRes.status, 201);
    const regData = (await regRes.json()) as { token: string; user: { id: string } };
    createdUserId = regData.user.id;

    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${regData.token}`,
    };

    await fetch(`${API_BASE}/pet/select`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ eggId: "huevo2", petName: "ChispaArcade" }),
    });

    // 1. Intento fraudulento rechazado con 400
    const cheatRes = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ gameId: "rhythm", score: 500000, durationSec: 30 }),
    });
    assert.equal(cheatRes.status, 400);

    // 2. Partida válida de Spa limpia higiene al 100 % y registra récord.
    // Exige sesión con nonce y manchas limpiadas reportadas; la duración
    // activa la mide el servidor, así que se espera lo plausible.
    const startRes = await fetch(`${API_BASE}/minigames/start`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ gameId: "spa_clean" }),
    });
    assert.equal(startRes.status, 201);
    const session = (await startRes.json()) as { sessionId: string; nonce: string };
    await new Promise((resolve) => setTimeout(resolve, 3100));
    const okRes = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        gameId: "spa_clean",
        score: 700,
        durationSec: 3,
        sessionId: session.sessionId,
        nonce: session.nonce,
        details: { cleanedSpots: 12 },
      }),
    });
    assert.equal(okRes.status, 200);
    const okData = (await okRes.json()) as {
      isNewBest: boolean;
      bestScore: number;
      coinsEarned: number;
      totalCoins: number;
      pet: { hygiene: number; xp: number };
    };
    assert.equal(okData.isNewBest, true);
    assert.equal(okData.bestScore, 700);
    assert.ok(okData.coinsEarned > 0);
    assert.equal(okData.totalCoins, 240 + okData.coinsEarned);
    assert.equal(okData.pet.hygiene, 100);
    assert.ok(okData.pet.xp > 0);

    // 3. Consulta de estadísticas confirma persistencia en minigame_scores
    const statsRes = await fetch(`${API_BASE}/minigames/stats`, { headers: authHeaders });
    assert.equal(statsRes.status, 200);
    const statsData = (await statsRes.json()) as {
      byGame: Record<string, { bestScore: number; timesPlayed: number }>;
    };
    assert.equal(statsData.byGame.spa_clean?.bestScore, 700);
    assert.equal(statsData.byGame.spa_clean?.timesPlayed, 1);
  } finally {
    if (createdUserId) {
      await pool.query(`DELETE FROM minigame_sessions WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM minigame_scores WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM user_settings WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pocket_inventory WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pets WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM users WHERE id = ?`, [createdUserId]);
    }
    await pool.end();
  }
});
