import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import {
  contributeToCoopEvents,
  describeCoopContributions,
} from "../database/coopEvents.js";

const router = Router();

const DEFAULT_FURNITURE: Record<string, boolean> = {
  bed: true,
  sofa: true,
  piano: false,
  tv: true,
  pc: false,
  plant: true,
};

interface HouseRow extends RowDataPacket {
  user_id: string;
  furniture_json: string;
}

interface CoinsRow extends RowDataPacket {
  coins: number;
}

function sanitizeFurniture(raw: unknown): Record<string, boolean> {
  const clean: Record<string, boolean> = { ...DEFAULT_FURNITURE };
  if (raw && typeof raw === "object") {
    for (const key of Object.keys(DEFAULT_FURNITURE)) {
      if (key in (raw as Record<string, unknown>)) {
        clean[key] = Boolean((raw as Record<string, unknown>)[key]);
      }
    }
  }
  return clean;
}

// GET /api/house/:userId — Obtiene los muebles colocados en la casa de un jugador (tuya o de un amigo).
router.get("/:userId", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const targetUserId = String(req.params.userId || req.auth!.userId);
  try {
    const [rows] = await pool.query<HouseRow[]>(
      `SELECT user_id, furniture_json FROM user_houses WHERE user_id = ? LIMIT 1`,
      [targetUserId],
    );

    let furniture = { ...DEFAULT_FURNITURE };
    if (rows[0]?.furniture_json) {
      try {
        furniture = sanitizeFurniture(JSON.parse(rows[0].furniture_json));
      } catch {
        furniture = { ...DEFAULT_FURNITURE };
      }
    }

    res.json({ userId: targetUserId, furniture });
  } catch (error) {
    console.error("Error en GET /api/house/:userId:", error);
    res.status(500).json({ message: "No se pudo cargar el interior de la casa." });
  }
});

// PUT /api/house/interior — Guarda la decoración interior de tu propia casa en MySQL.
router.put("/interior", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const furniture = sanitizeFurniture(req.body?.furniture);

  try {
    await pool.query(
      `INSERT INTO user_houses (user_id, furniture_json)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE furniture_json = VALUES(furniture_json)`,
      [userId, JSON.stringify(furniture)],
    );
    res.json({ userId, furniture });
  } catch (error) {
    console.error("Error en PUT /api/house/interior:", error);
    res.status(500).json({ message: "No se pudo guardar la decoración de tu casa." });
  }
});

// POST /api/house/:userId/water — Riega el huerto de una casa del poblado.
// Recompensa validada en servidor: +10 monedas una vez por casa y día y con
// tope de 5 riegos recompensados al día (antes era repetible sin límite).
const WATER_REWARD_COINS = 10;
const WATER_DAILY_MAX = 5;

router.post("/:userId/water", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const houseUserId = String(req.params.userId || "");

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [houseRows] = await connection.query<RowDataPacket[]>(
      `SELECT id FROM users WHERE id = ? LIMIT 1`,
      [houseUserId],
    );
    if (!houseRows[0]) {
      await connection.rollback();
      res.status(404).json({ message: "Esa casa no existe en el poblado." });
      return;
    }

    const [todayRows] = await connection.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(house_user_id = ?), 0) AS same_house
       FROM garden_watering_events
       WHERE user_id = ? AND DATE(created_at) = CURDATE()
       FOR UPDATE`,
      [houseUserId, userId],
    );
    const totalToday = Number(todayRows[0]?.total ?? 0);
    const sameHouseToday = Number(todayRows[0]?.same_house ?? 0);

    let reward = 0;
    let message = "¡Huerto regado! Las plantas te lo agradecen.";
    if (sameHouseToday > 0) {
      message = "Este huerto ya lo has regado hoy. Mañana volverá a dar monedas.";
    } else if (totalToday >= WATER_DAILY_MAX) {
      message = "Ya has regado muchos huertos hoy. Mañana podrás ganar más monedas regando.";
    } else {
      reward = WATER_REWARD_COINS;
      await connection.query(
        `INSERT INTO garden_watering_events (user_id, house_user_id, coins_awarded)
         VALUES (?, ?, ?)`,
        [userId, houseUserId, reward],
      );
      await connection.query(`UPDATE users SET coins = coins + ? WHERE id = ?`, [
        reward,
        userId,
      ]);
    }

    // Evento cooperativo «regar»: solo el riego recompensado suma puntos.
    const coopContributions =
      reward > 0 ? await contributeToCoopEvents(connection, userId, "regar") : [];
    message += describeCoopContributions(coopContributions);

    const [rows] = await connection.query<CoinsRow[]>(
      `SELECT coins FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    await connection.commit();
    res.json({ coins: rows[0]?.coins ?? 0, reward, message, coopContributions });
  } catch (error) {
    await connection.rollback();
    console.error("Error en POST /api/house/:userId/water:", error);
    res.status(500).json({ message: "No se pudo regar el huerto." });
  } finally {
    connection.release();
  }
});

export default router;
