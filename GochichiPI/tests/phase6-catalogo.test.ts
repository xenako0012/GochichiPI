import test from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import { pool } from "../src/db.js";
import {
  PARTY_MINIGAMES,
  PLAYABLE_MINIGAMES,
  normalizeMinigameId,
} from "../src/types/minigames.js";

const API_BASE = `http://localhost:${process.env.PORT || 3001}/api`;

test("Catálogo: 8 juegos de consola con objetivo y controles; desconocido no resuelve", () => {
  const all = [...PLAYABLE_MINIGAMES, ...PARTY_MINIGAMES];
  assert.equal(all.length, 8);
  for (const game of all) {
    assert.ok(game.objective.length > 10, game.id);
    assert.ok(game.controls.length > 5, game.id);
    assert.equal(normalizeMinigameId(game.id), game.id);
  }
  assert.equal(normalizeMinigameId("no-existe"), null);
});

test("Catálogo: /minigames/stats resume arcade y ambos ajedreces desde MySQL", async () => {
  const suffix = Date.now().toString(36);
  const email = `testcat_${suffix}@relicpocket.local`;
  let userId: string | null = null;
  try {
    const reg = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: `TestCat_${suffix}`, email, password: "PasswordSegura123" }),
    });
    assert.equal(reg.status, 201);
    const data = (await reg.json()) as { token: string; user: { id: string } };
    userId = data.user.id;
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${data.token}` };
    await fetch(`${API_BASE}/pet/select`, {
      method: "POST", headers, body: JSON.stringify({ eggId: "huevo1", petName: "Catalogo" }),
    });
    const start = await fetch(`${API_BASE}/minigames/start`, {
      method: "POST", headers,
      body: JSON.stringify({ gameId: "rhythm" }),
    });
    assert.equal(start.status, 201);
    const session = (await start.json()) as { sessionId: string; nonce: string };
    const complete = await fetch(`${API_BASE}/minigames/complete`, {
      method: "POST", headers,
      body: JSON.stringify({
        gameId: "rhythm", score: 240, durationSec: 2,
        sessionId: session.sessionId, nonce: session.nonce,
      }),
    });
    assert.equal(complete.status, 200);

    // Partidas de ajedrez terminadas sembradas para verificar el resumen real.
    await pool.query(
      `INSERT INTO chess_matches (id, white_user_id, mode, status, winner, board_state_json, moves_json, coins_awarded)
       VALUES (UUID(), ?, 'ai_easy', 'checkmate', 'white', '{}', '[]', 30)`,
      [userId],
    );
    const matchId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO hex_chess_matches (id, code, host_user_id, status, state_json, moves_json, winner_seat)
       VALUES (?, ?, ?, 'finished', '{}', '[]', 0)`,
      [matchId, suffix.slice(-6).toUpperCase().padStart(6, "X"), userId],
    );
    await pool.query(
      `INSERT INTO hex_chess_players (match_id, seat, user_id, display_name, score, coins_awarded)
       VALUES (?, 0, ?, 'TestCat', 42, 55)`,
      [matchId, userId],
    );

    const statsRes = await fetch(`${API_BASE}/minigames/stats`, { headers });
    assert.equal(statsRes.status, 200);
    const stats = (await statsRes.json()) as {
      byGame: Record<string, { bestScore: number; timesPlayed: number; totalCoins: number }>;
    };
    assert.equal(stats.byGame.rhythm.timesPlayed, 1);
    assert.equal(stats.byGame.ajedrez.bestScore, 1); // victorias
    assert.equal(stats.byGame.ajedrez.totalCoins, 30);
    assert.equal(stats.byGame["ajedrez-hexagonal"].bestScore, 42);
    assert.equal(stats.byGame["ajedrez-hexagonal"].totalCoins, 55);
  } finally {
    if (userId) {
      await pool.query("DELETE FROM hex_chess_matches WHERE host_user_id = ?", [userId]);
      await pool.query("DELETE FROM users WHERE id = ?", [userId]);
    }
    await pool.end();
  }
});
