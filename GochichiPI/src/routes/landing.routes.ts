import { Router, type Request, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";

// Router agrupa los endpoints de datos que consume la página de inicio.
const router = Router();

// Formato esperado para una fila de evento devuelta por mysql2.
interface ActiveEventRow extends RowDataPacket {
  id: string;
  title: string;
  description: string;
  target_goal: number;
  current_progress: number;
  reward_coins: number;
  end_date: string;
}

// Formato esperado para la mascota destacada junto con el usuario que la cuida.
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

// Alias tipado de la fila que contiene el recuento de usuarios registrados.
interface CountRow extends RowDataPacket {
  total_players: number;
}

// GET /api/landing entrega en una única respuesta los datos públicos de la portada.
router.get("/landing", async (_req: Request, res: Response) => {
  try {
    // Evento cooperativo vigente (V12): el progreso es la suma real de
    // aportaciones registradas en MySQL, nunca un número sembrado. Se
    // prefiere el evento aún sin completar que antes termina.
    const [events] = await pool.query<ActiveEventRow[]>(
      `SELECT id, title, description, target_goal, current_progress, reward_coins, end_date
       FROM coop_events
       WHERE is_active = TRUE AND end_date > NOW()
       ORDER BY (current_progress >= target_goal) ASC, end_date ASC
       LIMIT 1`
    );

    // Selecciona la mascota activa de mayor nivel y añade el nombre de su cuidador.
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

    // Cuenta usuarios para mostrar el total de jugadores en la portada.
    const [counts] = await pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total_players FROM users`
    );

    // Normaliza el resultado: si no hay evento o mascota, devuelve null.
    res.json({
      activeEvent: events[0] ?? null,
      showcasePet: pets[0] ?? null,
      totalPlayers: counts[0]?.total_players ?? 0,
    });
  } catch (error) {
    // Registra el detalle en el servidor y responde al cliente con un mensaje genérico.
    console.error("Error en GET /api/landing:", error);
    res.status(500).json({
      message: "No se pudo cargar la información de inicio desde la base de datos.",
    });
  }
});

export default router;
