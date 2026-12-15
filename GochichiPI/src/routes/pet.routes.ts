import { randomUUID } from "node:crypto";
import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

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

const STARTER_DEFAULTS: Record<
  EggId,
  { eggType: EggType; hunger: number; happiness: number; energy: number; hygiene: number }
> = {
  huevo1: { eggType: "verde", hunger: 82, happiness: 82, energy: 82, hygiene: 82 },
  huevo2: { eggType: "rosa", hunger: 76, happiness: 96, energy: 82, hygiene: 86 },
  huevo3: { eggType: "azul", hunger: 80, happiness: 82, energy: 96, hygiene: 82 },
};

const clampStat = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

function serializePet(row: PetRow) {
  return {
    id: row.id,
    name: row.name,
    eggId: row.egg_id,
    eggType: row.egg_type,
    stage: row.stage,
    level: row.level,
    xp: row.xp,
    hunger: row.hunger,
    happiness: row.happiness,
    energy: row.energy,
    hygiene: row.hygiene,
    isLightOn: Boolean(row.is_light_on),
    lastUpdatedAt: row.last_updated_at,
  };
}

// GET /api/pet — Obtiene la mascota activa aplicando el desgaste temporal offline.
router.get("/", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;

  try {
    const [rows] = await pool.query<PetRow[]>(
      `SELECT id, user_id, name, egg_id, egg_type, stage, level, xp,
              hunger, happiness, energy, hygiene, is_light_on, last_updated_at
       FROM pets
       WHERE user_id = ? AND is_active = TRUE
       LIMIT 1`,
      [userId],
    );

    const pet = rows[0];
    if (!pet) {
      res.json({ pet: null });
      return;
    }

    // Calcula minutos transcurridos desde la última actualización para simular vida real.
    const elapsedMinutes = Math.max(
      0,
      Math.floor((Date.now() - new Date(pet.last_updated_at).getTime()) / 60_000),
    );
    const decayTicks = Math.floor(elapsedMinutes / 10);

    if (decayTicks > 0) {
      pet.hunger = clampStat(pet.hunger - decayTicks);
      pet.hygiene = clampStat(pet.hygiene - Math.floor(decayTicks / 2));
      pet.energy = pet.is_light_on
        ? clampStat(pet.energy - Math.floor(decayTicks / 2))
        : clampStat(pet.energy + decayTicks);
      pet.happiness = clampStat(pet.happiness - Math.floor(decayTicks / 3));

      await pool.query(
        `UPDATE pets
         SET hunger = ?, happiness = ?, energy = ?, hygiene = ?, last_updated_at = NOW()
         WHERE id = ?`,
        [pet.hunger, pet.happiness, pet.energy, pet.hygiene, pet.id],
      );
    }

    res.json({ pet: serializePet(pet) });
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
      },
    });
  } catch (error) {
    console.error("Error en POST /api/pet/select:", error);
    res.status(500).json({ message: "No se pudo registrar la selección de mascota." });
  }
});

// POST /api/pet/care — Ejecuta una acción de cuidado y persiste sus estadísticas en MySQL.
router.post("/care", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const action = req.body?.action as string | undefined;

  try {
    const [rows] = await pool.query<PetRow[]>(
      `SELECT id, user_id, name, egg_id, egg_type, stage, level, xp,
              hunger, happiness, energy, hygiene, is_light_on, last_updated_at
       FROM pets
       WHERE user_id = ? AND is_active = TRUE
       LIMIT 1`,
      [userId],
    );

    const pet = rows[0];
    if (!pet) {
      res.status(404).json({ message: "Aún no tienes ninguna mascota asignada." });
      return;
    }

    let xpGain = 5;
    switch (action) {
      case "feed":
        pet.hunger = clampStat(pet.hunger + 16);
        pet.happiness = clampStat(pet.happiness + 4);
        break;
      case "play":
        pet.happiness = clampStat(pet.happiness + 14);
        pet.energy = clampStat(pet.energy - 8);
        pet.hunger = clampStat(pet.hunger - 4);
        xpGain = 10;
        break;
      case "clean":
        pet.hygiene = clampStat(pet.hygiene + 20);
        pet.happiness = clampStat(pet.happiness + 4);
        break;
      case "pet":
        pet.happiness = clampStat(pet.happiness + 10);
        break;
      case "toggle_light":
        pet.is_light_on = !pet.is_light_on;
        if (!pet.is_light_on) {
          pet.energy = clampStat(pet.energy + 12);
        }
        xpGain = 0;
        break;
      default:
        res.status(400).json({ message: "Acción de cuidado no reconocida." });
        return;
    }

    pet.xp += xpGain;
    while (pet.xp >= 100) {
      pet.xp -= 100;
      pet.level += 1;
    }

    await pool.query(
      `UPDATE pets
       SET hunger = ?, happiness = ?, energy = ?, hygiene = ?,
           is_light_on = ?, xp = ?, level = ?, last_updated_at = NOW()
       WHERE id = ?`,
      [
        pet.hunger,
        pet.happiness,
        pet.energy,
        pet.hygiene,
        Boolean(pet.is_light_on),
        pet.xp,
        pet.level,
        pet.id,
      ],
    );

    res.json({ pet: serializePet(pet) });
  } catch (error) {
    console.error("Error en POST /api/pet/care:", error);
    res.status(500).json({ message: "No se pudo guardar la acción de cuidado." });
  }
});

export default router;
