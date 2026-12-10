import { Router, type Request, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";

const router = Router();

interface ActiveEventRow extends RowDataPacket {
  id: string;
  title: string;
  description: string;
  target_goal: number;
  current_progress: number;
  reward_coins: number;
  end_date: string;
}

interface ShowcasePetRow extends RowDataPacket {
  id: string;
  name: string;
  egg_type: "verde" | "rosa" | "azul";
  stage: number;
  level: number;
  hunger: number;
  happiness: number;
  energy: number;
  hygiene: number;
  owner_username: string;
}

interface CountRow extends RowDataPacket {
  total_players: number;
}

router.get("/landing", async (_req: Request, res: Response) => {
  try {
    const [events] = await pool.query<ActiveEventRow[]>(
      `SELECT id, title, description, target_goal, current_progress, reward_coins, end_date
       FROM coop_events
       WHERE is_active = TRUE
       ORDER BY end_date ASC
       LIMIT 1`
    );

    const [pets] = await pool.query<ShowcasePetRow[]>(
      `SELECT p.id, p.name, p.egg_type, p.stage, p.level,
              p.hunger, p.happiness, p.energy, p.hygiene,
              u.username AS owner_username
       FROM pets p
       INNER JOIN users u ON u.id = p.user_id
       WHERE p.is_active = TRUE
       ORDER BY p.level DESC
       LIMIT 1`
    );

    const [counts] = await pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total_players FROM users`
    );

    res.json({
      activeEvent: events[0] ?? null,
      showcasePet: pets[0] ?? null,
      totalPlayers: counts[0]?.total_players ?? 0,
    });
  } catch (error) {
    console.error("Error en GET /api/landing:", error);
    res.status(500).json({
      message: "No se pudo cargar la información de inicio desde la base de datos.",
    });
  }
});

export default router;