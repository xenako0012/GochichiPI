import { randomUUID } from "node:crypto";
import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import {
  requireAuth,
  signAuthToken,
  type AuthenticatedRequest,
} from "../middleware/auth.js";

const router = Router();

interface UserRow extends RowDataPacket {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  coins: number;
  tutorial_seen: number | boolean;
}

interface PetSummaryRow extends RowDataPacket {
  id: string;
  name: string;
  egg_id: "huevo1" | "huevo2" | "huevo3" | null;
  egg_type: "verde" | "rosa" | "azul" | null;
}

const EGG_TYPE_TO_ID: Record<"verde" | "rosa" | "azul", "huevo1" | "huevo2" | "huevo3"> = {
  verde: "huevo1",
  rosa: "huevo2",
  azul: "huevo3",
};

const EGG_ID_TO_TYPE: Record<"huevo1" | "huevo2" | "huevo3", "verde" | "rosa" | "azul"> = {
  huevo1: "verde",
  huevo2: "rosa",
  huevo3: "azul",
};

function serializePetSummary(pet: PetSummaryRow | undefined) {
  if (!pet) return null;

  const eggType: "verde" | "rosa" | "azul" =
    pet.egg_type && pet.egg_type in EGG_TYPE_TO_ID
      ? pet.egg_type
      : pet.egg_id && pet.egg_id in EGG_ID_TO_TYPE
        ? EGG_ID_TO_TYPE[pet.egg_id]
        : "verde";
  const eggId: "huevo1" | "huevo2" | "huevo3" =
    pet.egg_id && pet.egg_id in EGG_ID_TO_TYPE ? pet.egg_id : EGG_TYPE_TO_ID[eggType];

  return {
    id: pet.id,
    name: pet.name,
    eggId,
    eggType,
  };
}

// Inventario inicial que recibe cada cuenta nueva al registrarse.
const INITIAL_INVENTORY: ReadonlyArray<{
  itemId: string;
  quantity: number;
  isPlaced: boolean;
}> = [
  { itemId: "baya_roja", quantity: 4, isPlaced: false },
  { itemId: "pastel_musgo", quantity: 2, isPlaced: false },
  { itemId: "te_hojas", quantity: 3, isPlaced: false },
  { itemId: "lantern", quantity: 1, isPlaced: true },
];

// POST /api/auth/register — Crea una cuenta nueva y entrega su token JWT.
router.post("/register", async (req, res: Response) => {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (username.length < 3 || username.length > 40) {
    res.status(400).json({ message: "El nombre de usuario debe tener entre 3 y 40 caracteres." });
    return;
  }
  if (!email.includes("@") || email.length > 120) {
    res.status(400).json({ message: "Introduce un correo electrónico válido." });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres." });
    return;
  }

  const connection = await pool.getConnection();
  try {
    const [existing] = await connection.query<RowDataPacket[]>(
      `SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1`,
      [username, email],
    );
    if (existing.length > 0) {
      res.status(409).json({ message: "Ese usuario o correo ya está registrado." });
      return;
    }

    const userId = randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    await connection.beginTransaction();
    await connection.query(
      `INSERT INTO users (id, username, email, password_hash, coins, tutorial_seen)
       VALUES (?, ?, ?, ?, 240, FALSE)`,
      [userId, username, email, passwordHash],
    );

    for (const entry of INITIAL_INVENTORY) {
      await connection.query(
        `INSERT INTO pocket_inventory (user_id, item_id, quantity, is_placed)
         VALUES (?, ?, ?, ?)`,
        [userId, entry.itemId, entry.quantity, entry.isPlaced],
      );
    }

    await connection.commit();

    const token = signAuthToken({ userId, username });
    res.status(201).json({
      token,
      user: {
        id: userId,
        username,
        email,
        coins: 240,
        tutorialSeen: false,
      },
      pet: null,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Error en POST /api/auth/register:", error);
    res.status(500).json({ message: "No se pudo completar el registro." });
  } finally {
    connection.release();
  }
});

// POST /api/auth/login — Inicia sesión con usuario o correo y devuelve el estado inicial.
router.post("/login", async (req, res: Response) => {
  const identifier =
    typeof req.body?.identifier === "string"
      ? req.body.identifier.trim()
      : typeof req.body?.email === "string"
        ? req.body.email.trim()
        : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!identifier || !password) {
    res.status(400).json({ message: "Introduce usuario/correo y contraseña." });
    return;
  }

  try {
    const [users] = await pool.query<UserRow[]>(
      `SELECT id, username, email, password_hash, coins, tutorial_seen
       FROM users
       WHERE username = ? OR email = ?
       LIMIT 1`,
      [identifier, identifier.toLowerCase()],
    );

    const user = users[0];
    if (!user) {
      res.status(401).json({ message: "Credenciales incorrectas." });
      return;
    }

    const passwordOk = await bcrypt.compare(password, user.password_hash);
    if (!passwordOk) {
      res.status(401).json({ message: "Credenciales incorrectas." });
      return;
    }

    const [pets] = await pool.query<PetSummaryRow[]>(
      `SELECT id, name, egg_id, egg_type FROM pets WHERE user_id = ? ORDER BY is_active DESC LIMIT 1`,
      [user.id],
    );

    const token = signAuthToken({ userId: user.id, username: user.username });
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        coins: user.coins,
        tutorialSeen: Boolean(user.tutorial_seen) || Boolean(pets[0]),
      },
      pet: serializePetSummary(pets[0]),
    });
  } catch (error) {
    console.error("Error en POST /api/auth/login:", error);
    res.status(500).json({ message: "No se pudo iniciar sesión." });
  }
});

// GET /api/auth/me — Recupera el perfil del usuario autenticado y su mascota activa.
router.get("/me", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;

  try {
    const [users] = await pool.query<UserRow[]>(
      `SELECT id, username, email, coins, tutorial_seen FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    const user = users[0];
    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado." });
      return;
    }

    const [pets] = await pool.query<PetSummaryRow[]>(
      `SELECT id, name, egg_id, egg_type FROM pets WHERE user_id = ? ORDER BY is_active DESC LIMIT 1`,
      [userId],
    );

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        coins: user.coins,
        tutorialSeen: Boolean(user.tutorial_seen) || Boolean(pets[0]),
      },
      pet: serializePetSummary(pets[0]),
    });
  } catch (error) {
    console.error("Error en GET /api/auth/me:", error);
    res.status(500).json({ message: "No se pudo obtener el perfil." });
  }
});

// PATCH /api/auth/tutorial — Marca la intro inicial como completada para la cuenta.
router.patch("/tutorial", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await pool.query(`UPDATE users SET tutorial_seen = TRUE WHERE id = ?`, [req.auth!.userId]);
    res.json({ tutorialSeen: true });
  } catch (error) {
    console.error("Error en PATCH /api/auth/tutorial:", error);
    res.status(500).json({ message: "No se pudo actualizar el estado del tutorial." });
  }
});

export default router;
