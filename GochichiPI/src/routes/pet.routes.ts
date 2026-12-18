import { randomUUID } from "node:crypto";
import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { decideAndRecordCareXp } from "../database/careEvents.js";
import {
  contributeToCoopEvents,
  describeCoopContributions,
} from "../database/coopEvents.js";
import { CARE_RULES, type CareActionId } from "../utils/careProgression.js";
import {
  applyXpGain,
  computePetStage,
  getEvolutionForm,
  getNextEvolutionForm,
  MAX_PET_STAGE,
  PET_UPGRADES,
  xpRequiredForLevel,
  type PetStage,
} from "../utils/evolution.js";

const router = Router();

type EggId = "huevo1" | "huevo2" | "huevo3";
type EggType = "verde" | "rosa" | "azul";

interface PetRow extends RowDataPacket {
  id: string;
  user_id: string;
  name: string;
  egg_id: EggId;
  egg_type: EggType;
  stage: number;
  level: number;
  xp: number;
  hunger: number;
  happiness: number;
  energy: number;
  hygiene: number;
  is_light_on: number | boolean;
  last_updated_at: Date | string;
}

interface UpgradeRow extends RowDataPacket {
  upgrade_id: string;
}

interface UserCoinsRow extends RowDataPacket {
  coins: number;
}

const STARTER_DEFAULTS: Record<
  EggId,
  { eggType: EggType; hunger: number; happiness: number; energy: number; hygiene: number }
> = {
  huevo1: { eggType: "verde", hunger: 82, happiness: 82, energy: 82, hygiene: 82 },
  huevo2: { eggType: "rosa", hunger: 76, happiness: 96, energy: 82, hygiene: 86 },
  huevo3: { eggType: "azul", hunger: 80, happiness: 82, energy: 96, hygiene: 82 },
};

const clampStat = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

async function getUnlockedUpgrades(userId: string): Promise<string[]> {
  const [rows] = await pool.query<UpgradeRow[]>(
    `SELECT upgrade_id FROM pet_upgrades WHERE user_id = ?`,
    [userId],
  );
  return rows.map((r) => r.upgrade_id);
}

function serializePet(row: PetRow, upgrades: readonly string[] = []) {
  const stage = (Math.min(MAX_PET_STAGE, Math.max(1, row.stage || 1)) as PetStage);
  const currentForm = getEvolutionForm(row.egg_id, stage);
  const nextForm = getNextEvolutionForm(row.egg_id, stage);

  return {
    id: row.id,
    name: row.name,
    eggId: row.egg_id,
    eggType: row.egg_type,
    stage,
    level: row.level,
    xp: row.xp,
    xpForNextLevel: xpRequiredForLevel(row.level),
    hunger: row.hunger,
    happiness: row.happiness,
    energy: row.energy,
    hygiene: row.hygiene,
    isLightOn: Boolean(row.is_light_on),
    lastUpdatedAt: row.last_updated_at,
    formName: currentForm.formName,
    formTitle: currentForm.title,
    nextFormName: nextForm?.formName ?? null,
    nextFormMinLevel: nextForm
      ? nextForm.stage === 2 && upgrades.includes("amuleto_rocio")
        ? 2
        : nextForm.stage === 3 && upgrades.includes("corona_reliquia")
          ? 5
          : nextForm.minLevel
      : null,
    upgrades,
  };
}

// GET /api/pet — Obtiene la mascota activa aplicando desgaste temporal offline y estado evolutivo.
router.get("/", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;

  try {
    const [rows] = await pool.query<PetRow[]>(
      `SELECT id, user_id, name, egg_id, egg_type, stage, level, xp,
              hunger, happiness, energy, hygiene, is_light_on, last_updated_at
       FROM pets
       WHERE user_id = ?
       ORDER BY is_active DESC
       LIMIT 1`,
      [userId],
    );

    const pet = rows[0];
    const upgrades = await getUnlockedUpgrades(userId);
    if (!pet) {
      res.json({ pet: null, upgrades, catalogUpgrades: PET_UPGRADES });
      return;
    }

    const elapsedMinutes = Math.max(
      0,
      Math.floor((Date.now() - new Date(pet.last_updated_at).getTime()) / 60_000),
    );
    const decayTicks = Math.floor(elapsedMinutes / 10);
    const clampedStoredStage = Math.min(MAX_PET_STAGE, Math.max(1, pet.stage || 1));
    const expectedStage = Math.max(clampedStoredStage, computePetStage(pet.level, upgrades));
    const stageChanged = expectedStage !== pet.stage;

    if (decayTicks > 0 || stageChanged) {
      if (decayTicks > 0) {
        pet.hunger = clampStat(pet.hunger - decayTicks);
        pet.hygiene = clampStat(pet.hygiene - Math.floor(decayTicks / 2));
        pet.energy = pet.is_light_on
          ? clampStat(pet.energy - Math.floor(decayTicks / 2))
          : clampStat(pet.energy + decayTicks);
        pet.happiness = clampStat(pet.happiness - Math.floor(decayTicks / 3));
      }
      pet.stage = expectedStage;

      await pool.query(
        `UPDATE pets
         SET hunger = ?, happiness = ?, energy = ?, hygiene = ?, stage = ?, last_updated_at = NOW()
         WHERE id = ?`,
        [pet.hunger, pet.happiness, pet.energy, pet.hygiene, pet.stage, pet.id],
      );
    }

    res.json({
      pet: serializePet(pet, upgrades),
      upgrades,
      catalogUpgrades: PET_UPGRADES,
    });
  } catch (error) {
    console.error("Error en GET /api/pet:", error);
    res.status(500).json({ message: "No se pudo cargar tu mascota." });
  }
});

// POST /api/pet/select — Asigna y bloquea de forma estricta la mascota inicial del jugador.
router.post("/select", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const eggId = req.body?.eggId as EggId | undefined;
  const petName = typeof req.body?.petName === "string" ? req.body.petName.trim() : "";

  if (!eggId || !(eggId in STARTER_DEFAULTS)) {
    res.status(400).json({ message: "Debes elegir un huevo válido (huevo1, huevo2 o huevo3)." });
    return;
  }
  if (!petName || petName.length > 40) {
    res.status(400).json({ message: "El nombre de la mascota es obligatorio (máximo 40 caracteres)." });
    return;
  }

  try {
    const [existing] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM pets WHERE user_id = ? LIMIT 1`,
      [userId],
    );
    if (existing.length > 0) {
      res.status(409).json({
        message: "Tu vínculo ya está fijado: no puedes cambiar ni sobrescribir tu mascota.",
      });
      return;
    }

    const defaults = STARTER_DEFAULTS[eggId];
    const petId = randomUUID();
    const initialForm = getEvolutionForm(eggId, 1);

    await pool.query(
      `INSERT INTO pets
       (id, user_id, name, egg_id, egg_type, stage, level, xp, hunger, happiness, energy, hygiene, is_light_on, is_active)
       VALUES (?, ?, ?, ?, ?, 1, 1, 0, ?, ?, ?, ?, TRUE, TRUE)`,
      [
        petId,
        userId,
        petName,
        eggId,
        defaults.eggType,
        defaults.hunger,
        defaults.happiness,
        defaults.energy,
        defaults.hygiene,
      ],
    );

    res.status(201).json({
      pet: {
        id: petId,
        name: petName,
        eggId,
        eggType: defaults.eggType,
        stage: 1,
        level: 1,
        xp: 0,
        hunger: defaults.hunger,
        happiness: defaults.happiness,
        energy: defaults.energy,
        hygiene: defaults.hygiene,
        isLightOn: true,
        formName: initialForm.formName,
        formTitle: initialForm.title,
        upgrades: [],
      },
    });
  } catch (error) {
    console.error("Error en POST /api/pet/select:", error);
    res.status(500).json({ message: "No se pudo registrar la selección de mascota." });
  }
});

// POST /api/pet/care — Ejecuta una acción de cuidado y persiste en MySQL.
// La XP solo premia cubrir una necesidad real, con enfriamiento por acción,
// rendimientos decrecientes y tope diario (ver utils/careProgression.ts):
// repetir «mimar» sin parar ya no sube niveles.
router.post("/care", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const action = req.body?.action as string | undefined;

  if (!action || !(action in CARE_RULES) && action !== "toggle_light") {
    res.status(400).json({ message: "Acción de cuidado no reconocida." });
    return;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.query<PetRow[]>(
      `SELECT id, user_id, name, egg_id, egg_type, stage, level, xp,
              hunger, happiness, energy, hygiene, is_light_on, last_updated_at
       FROM pets
       WHERE user_id = ?
       ORDER BY is_active DESC
       LIMIT 1
       FOR UPDATE`,
      [userId],
    );

    const pet = rows[0];
    if (!pet) {
      await connection.rollback();
      res.status(404).json({ message: "Aún no tienes ninguna mascota asignada." });
      return;
    }

    const [upgradeRows] = await connection.query<UpgradeRow[]>(
      `SELECT upgrade_id FROM pet_upgrades WHERE user_id = ?`,
      [userId],
    );
    const upgrades = upgradeRows.map((r) => r.upgrade_id);
    const hasLessFatigue = upgrades.includes("capa_solar");

    // Valor de la necesidad antes de actuar: decide si la acción da XP.
    const statBefore =
      action === "feed"
        ? pet.hunger
        : action === "clean"
          ? pet.hygiene
          : pet.happiness;

    switch (action) {
      case "feed":
        pet.hunger = clampStat(pet.hunger + 16);
        pet.happiness = clampStat(pet.happiness + 4);
        break;
      case "play":
        pet.happiness = clampStat(pet.happiness + 15);
        pet.energy = Math.max(10, clampStat(pet.energy - (hasLessFatigue ? 4 : 8)));
        pet.hunger = clampStat(pet.hunger - 4);
        break;
      case "clean":
        pet.hygiene = clampStat(pet.hygiene + 22);
        pet.happiness = clampStat(pet.happiness + 4);
        break;
      case "pet":
        pet.happiness = clampStat(pet.happiness + 12);
        break;
      case "toggle_light":
        pet.is_light_on = !pet.is_light_on;
        if (!pet.is_light_on) {
          pet.energy = clampStat(pet.energy + 14);
        }
        break;
    }

    const decision =
      action === "toggle_light"
        ? null
        : await decideAndRecordCareXp(connection, {
            userId,
            petId: pet.id,
            action: action as CareActionId,
            statValue: statBefore,
            unlockedUpgrades: upgrades,
          });

    const progression = applyXpGain({
      currentLevel: pet.level,
      currentXp: pet.xp,
      currentStage: pet.stage,
      baseXpGain: decision?.baseXp ?? 0,
      unlockedUpgrades: upgrades,
    });

    pet.level = progression.level;
    pet.xp = progression.xp;
    pet.stage = progression.stage;

    await connection.query(
      `UPDATE pets
       SET hunger = ?, happiness = ?, energy = ?, hygiene = ?,
           is_light_on = ?, xp = ?, level = ?, stage = ?, last_updated_at = NOW()
       WHERE id = ?`,
      [
        pet.hunger,
        pet.happiness,
        pet.energy,
        pet.hygiene,
        Boolean(pet.is_light_on),
        pet.xp,
        pet.level,
        pet.stage,
        pet.id,
      ],
    );

    // Evento cooperativo «cuidar»: solo suma si el cuidado cubrió una
    // necesidad real y fue recompensado (mismo criterio anti-spam que la XP).
    const coopContributions =
      decision?.reason === "rewarded"
        ? await contributeToCoopEvents(connection, userId, "cuidar")
        : [];

    await connection.commit();

    res.json({
      coopContributions,
      pet: serializePet(pet, upgrades),
      xpGained: progression.effectiveXpGain,
      evolvedFromStage: progression.evolvedFromStage,
      careFeedback: decision
        ? {
            reason: decision.reason,
            message:
              (progression.effectiveXpGain > 0
                ? `${decision.message} (+${progression.effectiveXpGain} XP)`
                : decision.message) + describeCoopContributions(coopContributions),
            retryInMinutes: decision.retryInMinutes,
          }
        : null,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Error en POST /api/pet/care:", error);
    res.status(500).json({ message: "No se pudo guardar la acción de cuidado." });
  } finally {
    connection.release();
  }
});

// POST /api/pet/upgrade — Desbloquea una mejora de crianza con monedas y aplica XP/evolución en transacción SQL.
router.post("/upgrade", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const upgradeId = typeof req.body?.upgradeId === "string" ? req.body.upgradeId.trim() : "";

  const upgradeDef = PET_UPGRADES.find((u) => u.id === upgradeId);
  if (!upgradeDef) {
    res.status(400).json({ message: "Mejora de crianza no válida." });
    return;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [ownedRows] = await connection.query<UpgradeRow[]>(
      `SELECT upgrade_id FROM pet_upgrades WHERE user_id = ? FOR UPDATE`,
      [userId],
    );
    const owned = ownedRows.map((r) => r.upgrade_id);
    if (owned.includes(upgradeDef.id)) {
      await connection.rollback();
      res.status(409).json({ message: "Ya has desbloqueado esta mejora para tu mascota." });
      return;
    }

    const [userRows] = await connection.query<UserCoinsRow[]>(
      `SELECT coins FROM users WHERE id = ? FOR UPDATE`,
      [userId],
    );
    const currentCoins = userRows[0]?.coins ?? 0;
    if (currentCoins < upgradeDef.price) {
      await connection.rollback();
      res.status(400).json({
        message: `Necesitas ${upgradeDef.price} monedas para desbloquear ${upgradeDef.name}.`,
      });
      return;
    }

    const [petRows] = await connection.query<PetRow[]>(
      `SELECT id, user_id, name, egg_id, egg_type, stage, level, xp,
              hunger, happiness, energy, hygiene, is_light_on, last_updated_at
       FROM pets
       WHERE user_id = ?
       ORDER BY is_active DESC
       LIMIT 1
       FOR UPDATE`,
      [userId],
    );
    const pet = petRows[0];
    if (!pet) {
      await connection.rollback();
      res.status(404).json({ message: "Primero debes elegir tu mascota inicial." });
      return;
    }

    const nextUpgrades = [...owned, upgradeDef.id];
    const remainingCoins = currentCoins - upgradeDef.price;

    await connection.query(
      `INSERT INTO pet_upgrades (user_id, upgrade_id) VALUES (?, ?)`,
      [userId, upgradeDef.id],
    );
    await connection.query(`UPDATE users SET coins = ? WHERE id = ?`, [remainingCoins, userId]);

    const progression = applyXpGain({
      currentLevel: pet.level,
      currentXp: pet.xp,
      currentStage: pet.stage,
      baseXpGain: upgradeDef.instantXp,
      unlockedUpgrades: nextUpgrades,
    });

    pet.level = progression.level;
    pet.xp = progression.xp;
    pet.stage = progression.stage;

    await connection.query(
      `UPDATE pets SET level = ?, xp = ?, stage = ?, last_updated_at = NOW() WHERE id = ?`,
      [pet.level, pet.xp, pet.stage, pet.id],
    );

    await connection.commit();

    res.json({
      coins: remainingCoins,
      upgrades: nextUpgrades,
      pet: serializePet(pet, nextUpgrades),
      evolvedFromStage: progression.evolvedFromStage,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Error en POST /api/pet/upgrade:", error);
    res.status(500).json({ message: "No se pudo adquirir la mejora de evolución." });
  } finally {
    connection.release();
  }
});

export default router;
