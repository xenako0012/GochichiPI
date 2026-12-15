import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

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

// POST /api/house/:userId/water — Riega el huerto de una casa del poblado (+10 monedas).
router.post("/:userId/water", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  try {
    await pool.query(`UPDATE users SET coins = coins + 10 WHERE id = ?`, [userId]);
    const [rows] = await pool.query<CoinsRow[]>(
      `SELECT coins FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    res.json({ coins: rows[0]?.coins ?? 0, reward: 10 });
  } catch (error) {
    console.error("Error en POST /api/house/:userId/water:", error);
    res.status(500).json({ message: "No se pudo regar el huerto." });
  }
});

export default router;
