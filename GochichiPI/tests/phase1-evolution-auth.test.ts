import test from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import { pool } from "../src/db.js";
import {
  applyXpGain,
  computePetStage,
  computeXpMultiplier,
  getEvolutionForm,
} from "../src/utils/evolution.js";

const API_BASE = `http://localhost:${process.env.PORT || 3001}/api`;

test("Evoluciones: etapas por nivel y desbloqueo temprano con reliquias", () => {
  assert.equal(computePetStage(1, []), 1);
  assert.equal(computePetStage(2, []), 1);
  assert.equal(computePetStage(3, []), 2);
  assert.equal(computePetStage(5, []), 2);
  assert.equal(computePetStage(6, []), 3);

  // Con Amuleto de Rocío evoluciona a Etapa 2 desde Nivel 2
  assert.equal(computePetStage(2, ["amuleto_rocio"]), 2);
  // Con Corona Reliquia evoluciona a Etapa 3 desde Nivel 5
  assert.equal(computePetStage(5, ["corona_reliquia"]), 3);
});

test("Evoluciones: multiplicador de XP y progresión sin regresión de etapa", () => {
  assert.equal(computeXpMultiplier([]), 1);
  assert.equal(computeXpMultiplier(["amuleto_rocio", "corona_reliquia"]), 1.75);

  const step = applyXpGain({
    currentLevel: 1,
    currentXp: 85,
    currentStage: 1,
    baseXpGain: 24,
    unlockedUpgrades: ["amuleto_rocio"],
  });

  assert.equal(step.level, 2);
  assert.equal(step.stage, 2);
  assert.equal(step.evolvedFromStage, 1);

  const form = getEvolutionForm("huevo1", step.stage);
  assert.equal(form.formName, "Florabrote");
});

test("Integración API + MySQL: registro validado, mascota, mejora, evolución, ajustes y anti-abuso", async () => {
  const suffix = Date.now().toString(36);
  const username = `TestEvo_${suffix}`;
  const email = `testevo_${suffix}@relicpocket.local`;
  const password = "PasswordSegura123";
  let createdUserId: string | null = null;

  try {
    // 1. Validación rechaza correo inválido
    const badRes = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email: "correo-invalido", password }),
    });
    assert.equal(badRes.status, 400);

    // 2. Registro válido
    const regRes = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
    });
    assert.equal(regRes.status, 201);
    const regData = (await regRes.json()) as {
      token: string;
      user: { id: string; coins: number };
    };
    createdUserId = regData.user.id;
    assert.equal(regData.user.coins, 240);

    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${regData.token}`,
    };

    // 3. Selección de mascota y bloqueo 409 ante intento de cambio
    const selRes = await fetch(`${API_BASE}/pet/select`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ eggId: "huevo1", petName: "BrotiTest" }),
    });
    assert.equal(selRes.status, 201);

    const dupSelRes = await fetch(`${API_BASE}/pet/select`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ eggId: "huevo2", petName: "Otra" }),
    });
    assert.equal(dupSelRes.status, 409);

    // 4. Desbloqueo de mejora Amuleto de Rocío (60 monedas, +15 XP base) y minijuegos hasta evolucionar
    const upgRes = await fetch(`${API_BASE}/pet/upgrade`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ upgradeId: "amuleto_rocio" }),
    });
    assert.equal(upgRes.status, 200);
    const upgData = (await upgRes.json()) as {
      coins: number;
      upgrades: string[];
      pet: { level: number; xp: number; stage: number };
    };
    assert.equal(upgData.coins, 180);
    assert.ok(upgData.upgrades.includes("amuleto_rocio"));

    // La XP principal viene de jugar: dos minijuegos validados en servidor
    // llevan al Nivel 2 y, con el amuleto, despiertan la Etapa 2 (Florabrote).
    // Repetir cuidados ya no basta (ver phase3-progression).
    let evolvedDetected = false;
    for (let i = 0; i < 3 && !evolvedDetected; i += 1) {
      // Sesión con nonce anti-trampas: sin ella el servidor no paga.
      const startRes = await fetch(`${API_BASE}/minigames/start`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ gameId: "look_away" }),
      });
      assert.equal(startRes.status, 201);
      const session = (await startRes.json()) as { sessionId: string; nonce: string };
      // Duración activa plausible medida en servidor (mínimo del juego: 1 s).
      await new Promise((resolve) => setTimeout(resolve, 1100));
      const gameRes = await fetch(`${API_BASE}/minigames/complete`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          gameId: "look_away",
          score: 900,
          durationSec: 4,
          sessionId: session.sessionId,
          nonce: session.nonce,
        }),
      });
      assert.equal(gameRes.status, 200);
      const gameData = (await gameRes.json()) as {
        evolvedFromStage: number | null;
        pet: { stage: number; formName: string } | null;
      };
      if (gameData.evolvedFromStage === 1 && gameData.pet?.stage === 2) {
        evolvedDetected = true;
        assert.equal(gameData.pet.formName, "Florabrote");
      }
    }
    assert.equal(evolvedDetected, true, "La mascota debe evolucionar de Etapa 1 a Etapa 2 en MySQL");

    // 5. Persistencia de ajustes en MySQL
    const setRes = await fetch(`${API_BASE}/auth/settings`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        themeDark: true,
        visionProfile: "deu",
        soundEnabled: false,
        reducedMotion: true,
        bio: "Probando persistencia académica",
      }),
    });
    assert.equal(setRes.status, 200);

    const meRes = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders });
    assert.equal(meRes.status, 200);
    const meData = (await meRes.json()) as {
      pet: { stage: number; level: number };
      settings: { visionProfile: string; bio: string };
    };
    assert.equal(meData.pet.stage, 2);
    assert.ok(meData.pet.level >= 2);
    assert.equal(meData.settings.visionProfile, "deu");
    assert.equal(meData.settings.bio, "Probando persistencia académica");

    // 6. Control anti-abuso en discover-coin rechaza spam inmediato con 429
    const c1 = await fetch(`${API_BASE}/pocket/discover-coin`, {
      method: "POST",
      headers: authHeaders,
    });
    assert.equal(c1.status, 200);
    const c2 = await fetch(`${API_BASE}/pocket/discover-coin`, {
      method: "POST",
      headers: authHeaders,
    });
    assert.equal(c2.status, 429);
  } finally {
    if (createdUserId) {
      await pool.query(`DELETE FROM minigame_scores WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pet_care_events WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pet_upgrades WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM user_settings WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pocket_inventory WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pets WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM users WHERE id = ?`, [createdUserId]);
    }
    await pool.end();
  }
});
