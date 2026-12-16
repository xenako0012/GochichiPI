import test from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import { pool } from "../src/db.js";
import {
  applyXpGain,
  cumulativeXpForLevel,
  xpRequiredForLevel,
} from "../src/utils/evolution.js";
import {
  CARE_DAILY_XP_CAP,
  computeCareXp,
} from "../src/utils/careProgression.js";

const API_BASE = `http://localhost:${process.env.PORT || 3001}/api`;

test("Curva de nivel creciente: cada nivel cuesta más que el anterior", () => {
  assert.equal(xpRequiredForLevel(1), 100);
  assert.equal(xpRequiredForLevel(2), 150);
  assert.equal(xpRequiredForLevel(3), 200);
  assert.equal(xpRequiredForLevel(4), 250);
  assert.equal(xpRequiredForLevel(5), 300);
  // Etapa 2 (nivel 3) y Etapa 3 (nivel 6) en XP acumulada.
  assert.equal(cumulativeXpForLevel(3), 250);
  assert.equal(cumulativeXpForLevel(6), 1000);

  // 100 XP ya no basta para subir dos niveles: solo llega al nivel 2.
  const step = applyXpGain({ currentLevel: 1, currentXp: 0, currentStage: 1, baseXpGain: 100 });
  assert.equal(step.level, 2);
  assert.equal(step.xp, 0);
});

test("Cuidados: sin necesidad real no hay XP, aunque se repita la acción", () => {
  const full = computeCareXp({
    action: "pet",
    statValue: 100,
    rewardedCountTodaySameAction: 0,
    distinctRewardedToday: [],
    dailyCareXpToday: 0,
    minutesSinceLastRewardedSameAction: null,
    xpMultiplier: 1,
  });
  assert.equal(full.baseXp, 0);
  assert.equal(full.reason, "stat_full");

  const needed = computeCareXp({
    action: "pet",
    statValue: 60,
    rewardedCountTodaySameAction: 0,
    distinctRewardedToday: [],
    dailyCareXpToday: 0,
    minutesSinceLastRewardedSameAction: null,
    xpMultiplier: 1,
  });
  assert.equal(needed.baseXp, 8);
  assert.equal(needed.reason, "rewarded");
});

test("Cuidados: enfriamiento, rendimientos decrecientes, variedad y tope diario", () => {
  const base = {
    action: "pet" as const,
    statValue: 50,
    distinctRewardedToday: ["pet" as const],
    dailyCareXpToday: 8,
    xpMultiplier: 1,
  };

  // Repetir enseguida: enfriamiento.
  const cooldown = computeCareXp({
    ...base,
    rewardedCountTodaySameAction: 1,
    minutesSinceLastRewardedSameAction: 2,
  });
  assert.equal(cooldown.baseXp, 0);
  assert.equal(cooldown.reason, "cooldown");
  assert.equal(cooldown.retryInMinutes, 28);

  // Pasado el enfriamiento, la segunda vez da la mitad y la tercera un cuarto.
  const second = computeCareXp({
    ...base,
    rewardedCountTodaySameAction: 1,
    minutesSinceLastRewardedSameAction: 45,
  });
  assert.equal(second.baseXp, 4);
  const third = computeCareXp({
    ...base,
    rewardedCountTodaySameAction: 2,
    minutesSinceLastRewardedSameAction: 45,
  });
  assert.equal(third.baseXp, 2);

  // La cuarta vez el mismo día ya no da XP.
  const fourth = computeCareXp({
    ...base,
    rewardedCountTodaySameAction: 3,
    minutesSinceLastRewardedSameAction: 45,
  });
  assert.equal(fourth.baseXp, 0);
  assert.equal(fourth.reason, "diminishing_exhausted");

  // Un cuidado distinto suma bonus de variedad.
  const variety = computeCareXp({
    action: "clean",
    statValue: 50,
    rewardedCountTodaySameAction: 0,
    distinctRewardedToday: ["pet"],
    dailyCareXpToday: 8,
    minutesSinceLastRewardedSameAction: null,
    xpMultiplier: 1,
  });
  assert.equal(variety.baseXp, 14); // 10 base + 4 de variedad

  // Tope diario alcanzado: 0 XP aunque haya necesidad.
  const capped = computeCareXp({
    ...base,
    rewardedCountTodaySameAction: 0,
    distinctRewardedToday: [],
    dailyCareXpToday: CARE_DAILY_XP_CAP,
    minutesSinceLastRewardedSameAction: null,
  });
  assert.equal(capped.baseXp, 0);
  assert.equal(capped.reason, "daily_cap");
});

test("Integración API + MySQL: mimar 100 veces seguidas no sube de nivel", async () => {
  const suffix = Date.now().toString(36);
  const username = `TestSpam_${suffix}`;
  const email = `testspam_${suffix}@relicpocket.local`;
  const password = "PasswordSegura123";
  let createdUserId: string | null = null;

  try {
    const registerRes = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
    });
    assert.equal(registerRes.status, 201);
    const registerBody = (await registerRes.json()) as {
      token: string;
      user: { id: string };
    };
    createdUserId = registerBody.user.id;
    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${registerBody.token}`,
    };

    const selectRes = await fetch(`${API_BASE}/pet/select`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ eggId: "huevo1", petName: "AntiSpam" }),
    });
    assert.equal(selectRes.status, 201);

    // Spam de mimos: solo el primero puede dar XP (felicidad 82 -> 94, llena).
    let totalXp = 0;
    let lastLevel = 1;
    let lastFeedbackReason = "";
    for (let i = 0; i < 100; i += 1) {
      const careRes = await fetch(`${API_BASE}/pet/care`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ action: "pet" }),
      });
      assert.equal(careRes.status, 200);
      const careBody = (await careRes.json()) as {
        xpGained: number;
        pet: { level: number; xp: number };
        careFeedback: { reason: string } | null;
      };
      totalXp += careBody.xpGained;
      lastLevel = careBody.pet.level;
      lastFeedbackReason = careBody.careFeedback?.reason ?? "";
    }
    assert.ok(totalXp <= 8, `100 mimos dieron ${totalXp} XP; deberían dar como mucho 8`);
    assert.equal(lastLevel, 1);
    assert.equal(lastFeedbackReason, "stat_full");

    // La variedad sí premia: alimentar (hambre 82) y limpiar (higiene 82)
    // cubren necesidades reales distintas y dan XP con bonus de variedad.
    const feedRes = await fetch(`${API_BASE}/pet/care`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "feed" }),
    });
    const feedBody = (await feedRes.json()) as { xpGained: number };
    assert.equal(feedBody.xpGained, 14); // 10 base + 4 variedad

    const cleanRes = await fetch(`${API_BASE}/pet/care`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "clean" }),
    });
    const cleanBody = (await cleanRes.json()) as { xpGained: number; pet: { level: number } };
    assert.equal(cleanBody.xpGained, 14);
    assert.equal(cleanBody.pet.level, 1);

    // El historial quedó persistido en MySQL: 3 eventos recompensados hoy.
    const [events] = await pool.query(
      `SELECT COUNT(*) AS total, COALESCE(SUM(xp_awarded), 0) AS xp
       FROM pet_care_events WHERE user_id = ? AND DATE(created_at) = CURDATE()`,
      [createdUserId],
    );
    const row = (events as Array<{ total: number; xp: number }>)[0];
    assert.equal(Number(row.total), 3);
    assert.equal(Number(row.xp), totalXp + 28);
    assert.ok(Number(row.xp) <= CARE_DAILY_XP_CAP);
  } finally {
    if (createdUserId) {
      await pool.query(`DELETE FROM pet_care_events WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pets WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pet_upgrades WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM user_settings WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pocket_inventory WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM users WHERE id = ?`, [createdUserId]);
    }
    await pool.end();
  }
});
