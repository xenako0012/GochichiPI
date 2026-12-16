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
import { createRateLimiter } from "../middleware/rateLimit.js";

const router = Router();

interface UserRow extends RowDataPacket {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  coins: number;
  tutorial_seen: number | boolean;
  created_at?: Date | string;
}

interface PetSummaryRow extends RowDataPacket {
  id: string;
  name: string;
  egg_id: "huevo1" | "huevo2" | "huevo3" | null;
  egg_type: "verde" | "rosa" | "azul" | null;
  stage?: number;
  level?: number;
  xp?: number;
}

interface SettingsRow extends RowDataPacket {
  theme_dark: number | boolean;
  vision_profile: "est" | "deu" | "pro" | "tri";
  sound_enabled: number | boolean;
  reduced_motion: number | boolean;
  bio: string;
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_.\-áéíóúÁÉÍÓÚñÑ]{3,32}$/;

// Límites de intentos para proteger login y registro frente a fuerza bruta sin penalizar uso normal.
const loginLimiter = createRateLimiter({
  windowMs: 5 * 60_000,
  maxAttempts: 12,
  keyBuilder: (req) => {
    const id =
      typeof req.body?.identifier === "string"
        ? req.body.identifier.trim().toLowerCase()
        : typeof req.body?.email === "string"
          ? req.body.email.trim().toLowerCase()
          : "";
    return `${req.ip || "local"}:${id}`;
  },
  message: "Demasiados intentos seguidos de inicio de sesión.",
});

const registerLimiter = createRateLimiter({
  windowMs: 10 * 60_000,
  maxAttempts: 10,
  message: "Has realizado demasiados registros seguidos desde esta conexión.",
});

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
    stage: pet.stage ?? 1,
    level: pet.level ?? 1,
    xp: pet.xp ?? 0,
  };
}

function serializeSettings(row: SettingsRow | undefined) {
  return {
    themeDark: Boolean(row?.theme_dark ?? false),
    visionProfile: row?.vision_profile ?? "est",
    soundEnabled: row ? Boolean(row.sound_enabled) : true,
    reducedMotion: Boolean(row?.reduced_motion ?? false),
    bio: row?.bio ?? "",
  };
}

// Inventario inicial que recibe cada cuenta nueva al registrarse.
const INITIAL_INVENTORY: ReadonlyArray<{
  itemId: string;
  quantity: number;
  isPlaced: boolean;
}> = [
  { itemId: "baya_roja", quantity: 4, isPlaced: false },
  { itemId: "manzana_claro", quantity: 2, isPlaced: false },
  { itemId: "pastel_musgo", quantity: 2, isPlaced: false },
  { itemId: "te_hojas", quantity: 3, isPlaced: false },
  { itemId: "lantern", quantity: 1, isPlaced: true },
];

// POST /api/auth/register — Crea una cuenta nueva con validación sólida y entrega su token JWT.
router.post("/register", registerLimiter.middleware, async (req, res: Response) => {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!USERNAME_REGEX.test(username)) {
    res.status(400).json({
      message: "El nombre de usuario debe tener entre 3 y 32 caracteres (letras, números, guion o punto).",
    });
    return;
  }
  if (!EMAIL_REGEX.test(email) || email.length > 120) {
    res.status(400).json({ message: "Introduce un correo electrónico válido (ejemplo: nombre@dominio.com)." });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ message: "La contraseña debe tener entre 6 y 128 caracteres." });
    return;
  }

  const connection = await pool.getConnection();
  try {
    const [existing] = await connection.query<RowDataPacket[]>(
      `SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1`,
      [username, email],
    );
    if (existing.length > 0) {
      res.status(409).json({ message: "Ese nombre de usuario o correo electrónico ya está registrado." });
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

    await connection.query(
      `INSERT INTO user_settings (user_id, theme_dark, vision_profile, sound_enabled, reduced_motion, bio)
       VALUES (?, FALSE, 'est', TRUE, FALSE, '')`,
      [userId],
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
      settings: serializeSettings(undefined),
    });
  } catch (error) {
    await connection.rollback();
    console.error("Error en POST /api/auth/register:", error);
    res.status(500).json({ message: "No se pudo completar el registro." });
  } finally {
    connection.release();
  }
});

// POST /api/auth/login — Inicia sesión con usuario o correo y devuelve mascota y ajustes guardados.
router.post("/login", loginLimiter.middleware, async (req, res: Response) => {
  const identifier =
    typeof req.body?.identifier === "string"
      ? req.body.identifier.trim()
      : typeof req.body?.email === "string"
        ? req.body.email.trim()
        : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!identifier || !password) {
    res.status(400).json({ message: "Introduce tu usuario o correo electrónico y tu contraseña." });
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
      res.status(401).json({ message: "Credenciales incorrectas. Revisa tu usuario/correo o contraseña." });
      return;
    }

    const passwordOk = await bcrypt.compare(password, user.password_hash);
    if (!passwordOk) {
      res.status(401).json({ message: "Credenciales incorrectas. Revisa tu usuario/correo o contraseña." });
      return;
    }

    // Restablece el contador de intentos tras autenticar con éxito.
    loginLimiter.resetKey(req);

    const [pets] = await pool.query<PetSummaryRow[]>(
      `SELECT id, name, egg_id, egg_type, stage, level, xp
       FROM pets
       WHERE user_id = ?
       ORDER BY is_active DESC
       LIMIT 1`,
      [user.id],
    );

    const [settingsRows] = await pool.query<SettingsRow[]>(
      `SELECT theme_dark, vision_profile, sound_enabled, reduced_motion, bio
       FROM user_settings
       WHERE user_id = ?
       LIMIT 1`,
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
      settings: serializeSettings(settingsRows[0]),
    });
  } catch (error) {
    console.error("Error en POST /api/auth/login:", error);
    res.status(500).json({ message: "No se pudo iniciar sesión." });
  }
});

// GET /api/auth/me — Recupera el perfil del usuario autenticado, su mascota activa y sus ajustes.
router.get("/me", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;

  try {
    const [users] = await pool.query<UserRow[]>(
      `SELECT id, username, email, coins, tutorial_seen, created_at FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    const user = users[0];
    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado." });
      return;
    }

    const [pets] = await pool.query<PetSummaryRow[]>(
      `SELECT id, name, egg_id, egg_type, stage, level, xp
       FROM pets
       WHERE user_id = ?
       ORDER BY is_active DESC
       LIMIT 1`,
      [userId],
    );

    const [settingsRows] = await pool.query<SettingsRow[]>(
      `SELECT theme_dark, vision_profile, sound_enabled, reduced_motion, bio
       FROM user_settings
       WHERE user_id = ?
       LIMIT 1`,
      [userId],
    );

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        coins: user.coins,
        tutorialSeen: Boolean(user.tutorial_seen) || Boolean(pets[0]),
        createdAt: user.created_at,
      },
      pet: serializePetSummary(pets[0]),
      settings: serializeSettings(settingsRows[0]),
    });
  } catch (error) {
    console.error("Error en GET /api/auth/me:", error);
    res.status(500).json({ message: "No se pudo obtener el perfil." });
  }
});

// GET /api/auth/settings — Devuelve las preferencias visuales y de perfil persistidas en MySQL.
router.get("/settings", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  try {
    const [rows] = await pool.query<SettingsRow[]>(
      `SELECT theme_dark, vision_profile, sound_enabled, reduced_motion, bio
       FROM user_settings
       WHERE user_id = ?
       LIMIT 1`,
      [userId],
    );
    res.json({ settings: serializeSettings(rows[0]) });
  } catch (error) {
    console.error("Error en GET /api/auth/settings:", error);
    res.status(500).json({ message: "No se pudieron cargar los ajustes." });
  }
});

// PUT /api/auth/settings — Guarda en MySQL tema, daltonismo, sonido, movimiento reducido y biografía.
router.put("/settings", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const themeDark = Boolean(req.body?.themeDark);
  const rawVision = req.body?.visionProfile;
  const visionProfile: "est" | "deu" | "pro" | "tri" =
    rawVision === "deu" || rawVision === "pro" || rawVision === "tri" ? rawVision : "est";
  const soundEnabled = req.body?.soundEnabled !== undefined ? Boolean(req.body.soundEnabled) : true;
  const reducedMotion = Boolean(req.body?.reducedMotion);
  const bio = typeof req.body?.bio === "string" ? req.body.bio.trim().slice(0, 160) : "";

  try {
    await pool.query(
      `INSERT INTO user_settings (user_id, theme_dark, vision_profile, sound_enabled, reduced_motion, bio)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         theme_dark = VALUES(theme_dark),
         vision_profile = VALUES(vision_profile),
         sound_enabled = VALUES(sound_enabled),
         reduced_motion = VALUES(reduced_motion),
         bio = VALUES(bio)`,
      [userId, themeDark, visionProfile, soundEnabled, reducedMotion, bio],
    );

    res.json({
      settings: {
        themeDark,
        visionProfile,
        soundEnabled,
        reducedMotion,
        bio,
      },
    });
  } catch (error) {
    console.error("Error en PUT /api/auth/settings:", error);
    res.status(500).json({ message: "No se pudieron guardar los ajustes." });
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
