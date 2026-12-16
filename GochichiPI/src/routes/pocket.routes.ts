import { Router, type Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { applyXpGain } from "../utils/evolution.js";
import { decideAndRecordCareXp } from "../database/careEvents.js";
import {
  contributeToCoopEvents,
  describeCoopContributions,
} from "../database/coopEvents.js";

const router = Router();

interface CatalogRow extends RowDataPacket {
  id: string;
  category: "food" | "decoration";
  name: string;
  icon: string;
  description: string;
  price: number;
  hunger_boost: number;
  happy_boost: number;
}

interface InventoryRow extends RowDataPacket {
  item_id: string;
  quantity: number;
  is_placed: number | boolean;
  category: "food" | "decoration";
  name: string;
  icon: string;
  description: string;
  price: number;
  hunger_boost: number;
  happy_boost: number;
}

interface UserCoinsRow extends RowDataPacket {
  coins: number;
}

interface FriendRow extends RowDataPacket {
  id: string;
  username: string;
  pet_name: string | null;
  egg_type: string | null;
  egg_id: string | null;
  stage: number | null;
  level: number | null;
  status: "pending" | "accepted";
  friendship_id: string;
  direction: "sent" | "received";
}

// GET /api/pocket — Devuelve monedero, catálogo, inventario/decoraciones y amigos para /libro.
router.get("/", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;

  try {
    const [users] = await pool.query<UserCoinsRow[]>(
      `SELECT coins FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    const [catalog] = await pool.query<CatalogRow[]>(
      `SELECT id, category, name, icon, description, price, hunger_boost, happy_boost
       FROM items_catalog
       ORDER BY category ASC, price ASC`,
    );
    const [inventory] = await pool.query<InventoryRow[]>(
      `SELECT pi.item_id, pi.quantity, pi.is_placed,
              ic.category, ic.name, ic.icon, ic.description, ic.price, ic.hunger_boost, ic.happy_boost
       FROM pocket_inventory pi
       INNER JOIN items_catalog ic ON ic.id = pi.item_id
       WHERE pi.user_id = ?`,
      [userId],
    );
    // Amigos reales (V12): la gestión completa vive en /api/social; aquí se
    // mantiene el resumen del Libro con la mascota real de cada amigo.
    const [friends] = await pool.query<FriendRow[]>(
      `SELECT u.id, u.username, p.name AS pet_name, p.egg_type, p.egg_id,
              p.stage, p.level, f.status, f.id AS friendship_id,
              CASE WHEN f.requester_id = ? THEN 'sent' ELSE 'received' END AS direction
       FROM friendships f
       INNER JOIN users u
         ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
       LEFT JOIN pets p ON p.user_id = u.id AND p.is_active = TRUE
       WHERE f.requester_id = ? OR f.addressee_id = ?`,
      [userId, userId, userId, userId],
    );

    res.json({
      coins: users[0]?.coins ?? 0,
      catalog,
      inventory: inventory.map((row) => ({
        ...row,
        is_placed: Boolean(row.is_placed),
      })),
      friends,
    });
  } catch (error) {
    console.error("Error en GET /api/pocket:", error);
    res.status(500).json({ message: "No se pudo cargar tu Libro de Bolsillo." });
  }
});

// POST /api/pocket/buy — Compra comida o decoración validando saldo en transacción SQL.
router.post("/buy", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const itemId = typeof req.body?.itemId === "string" ? req.body.itemId.trim() : "";
  const quantity = Number.isInteger(req.body?.quantity) ? Number(req.body.quantity) : 1;

  if (!itemId || quantity < 1 || quantity > 20) {
    res.status(400).json({ message: "Artículo o cantidad inválidos." });
    return;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [catalogRows] = await connection.query<CatalogRow[]>(
      `SELECT id, category, price FROM items_catalog WHERE id = ? LIMIT 1`,
      [itemId],
    );
    const item = catalogRows[0];
    if (!item) {
      await connection.rollback();
      res.status(404).json({ message: "El artículo no existe en la tienda." });
      return;
    }

    const [userRows] = await connection.query<UserCoinsRow[]>(
      `SELECT coins FROM users WHERE id = ? FOR UPDATE`,
      [userId],
    );
    const currentCoins = userRows[0]?.coins ?? 0;
    const totalCost = item.price * (item.category === "decoration" ? 1 : quantity);

    if (currentCoins < totalCost) {
      await connection.rollback();
      res.status(400).json({ message: "No tienes suficientes monedas para esta compra." });
      return;
    }

    if (item.category === "decoration") {
      const [owned] = await connection.query<RowDataPacket[]>(
        `SELECT quantity FROM pocket_inventory WHERE user_id = ? AND item_id = ? LIMIT 1`,
        [userId, itemId],
      );
      if ((owned[0]?.quantity ?? 0) > 0) {
        await connection.rollback();
        res.status(409).json({ message: "Ya tienes esta decoración en tu mochila." });
        return;
      }

      await connection.query(
        `INSERT INTO pocket_inventory (user_id, item_id, quantity, is_placed)
         VALUES (?, ?, 1, TRUE)
         ON DUPLICATE KEY UPDATE quantity = 1, is_placed = TRUE`,
        [userId, itemId],
      );
    } else {
      await connection.query(
        `INSERT INTO pocket_inventory (user_id, item_id, quantity, is_placed)
         VALUES (?, ?, ?, FALSE)
         ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
        [userId, itemId, quantity],
      );
    }

    const remainingCoins = currentCoins - totalCost;
    await connection.query(`UPDATE users SET coins = ? WHERE id = ?`, [remainingCoins, userId]);
    await connection.commit();

    res.json({ coins: remainingCoins, purchasedItemId: itemId });
  } catch (error) {
    await connection.rollback();
    console.error("Error en POST /api/pocket/buy:", error);
    res.status(500).json({ message: "No se pudo completar la compra." });
  } finally {
    connection.release();
  }
});

// POST /api/pocket/use-snack — Consume un snack de la mochila y mejora hambre/felicidad.
router.post("/use-snack", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const itemId = typeof req.body?.itemId === "string" ? req.body.itemId.trim() : "";

  if (!itemId) {
    res.status(400).json({ message: "Debes indicar el snack a usar." });
    return;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.query<InventoryRow[]>(
      `SELECT pi.item_id, pi.quantity, ic.category, ic.hunger_boost, ic.happy_boost
       FROM pocket_inventory pi
       INNER JOIN items_catalog ic ON ic.id = pi.item_id
       WHERE pi.user_id = ? AND pi.item_id = ?
       FOR UPDATE`,
      [userId, itemId],
    );

    const snack = rows[0];
    if (!snack || snack.category !== "food" || snack.quantity <= 0) {
      await connection.rollback();
      res.status(400).json({ message: "No quedan unidades de ese snack en tu inventario." });
      return;
    }

    await connection.query(
      `UPDATE pocket_inventory SET quantity = quantity - 1 WHERE user_id = ? AND item_id = ?`,
      [userId, itemId],
    );

    const [petRows] = await connection.query<RowDataPacket[]>(
      `SELECT id, stage, level, xp, hunger FROM pets WHERE user_id = ? ORDER BY is_active DESC LIMIT 1 FOR UPDATE`,
      [userId],
    );
    const [upgRows] = await connection.query<RowDataPacket[]>(
      `SELECT upgrade_id FROM pet_upgrades WHERE user_id = ?`,
      [userId],
    );
    const upgrades = upgRows.map((u) => String(u.upgrade_id));

    let evolvedFromStage: number | null = null;
    let nextLevel = 1;
    let nextXp = 0;
    let nextStage = 1;
    let xpGained = 0;
    let careFeedback: { reason: string; message: string; retryInMinutes: number | null } | null =
      null;
    let coopContributions: Awaited<ReturnType<typeof contributeToCoopEvents>> = [];

    if (petRows[0]) {
      // Comer también sigue las reglas de cuidado: solo da XP si tenía hambre,
      // con enfriamiento, rendimientos decrecientes y tope diario en MySQL.
      const decision = await decideAndRecordCareXp(connection, {
        userId,
        petId: String(petRows[0].id),
        action: "feed",
        statValue: Number(petRows[0].hunger ?? 100),
        unlockedUpgrades: upgrades,
      });
      const progression = applyXpGain({
        currentLevel: Number(petRows[0].level ?? 1),
        currentXp: Number(petRows[0].xp ?? 0),
        currentStage: Number(petRows[0].stage ?? 1),
        baseXpGain: decision.baseXp,
        unlockedUpgrades: upgrades,
      });
      xpGained = progression.effectiveXpGain;
      careFeedback = {
        reason: decision.reason,
        message:
          xpGained > 0 ? `${decision.message} (+${xpGained} XP)` : decision.message,
        retryInMinutes: decision.retryInMinutes,
      };
      nextLevel = progression.level;
      nextXp = progression.xp;
      nextStage = progression.stage;
      evolvedFromStage = progression.evolvedFromStage;

      // Comer cubriendo una necesidad real también aporta al evento «cuidar».
      if (decision.reason === "rewarded") {
        coopContributions = await contributeToCoopEvents(connection, userId, "cuidar");
        if (careFeedback) {
          careFeedback = {
            ...careFeedback,
            message: careFeedback.message + describeCoopContributions(coopContributions),
          };
        }
      }

      await connection.query(
        `UPDATE pets
         SET hunger = LEAST(100, hunger + ?),
             happiness = LEAST(100, happiness + ?),
             level = ?,
             xp = ?,
             stage = ?,
             last_updated_at = NOW()
         WHERE id = ?`,
        [snack.hunger_boost, snack.happy_boost, nextLevel, nextXp, nextStage, petRows[0].id],
      );
    }

    await connection.commit();
    res.json({
      coopContributions,
      usedItemId: itemId,
      remainingQuantity: snack.quantity - 1,
      level: nextLevel,
      xp: nextXp,
      stage: nextStage,
      evolvedFromStage,
      xpGained,
      careFeedback,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Error en POST /api/pocket/use-snack:", error);
    res.status(500).json({ message: "No se pudo usar el snack." });
  } finally {
    connection.release();
  }
});

// PATCH /api/pocket/decoration — Coloca o guarda una decoración adquirida en el claro.
router.patch("/decoration", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const itemId = typeof req.body?.itemId === "string" ? req.body.itemId.trim() : "";
  const isPlaced = Boolean(req.body?.isPlaced);

  if (!itemId) {
    res.status(400).json({ message: "Decoración no especificada." });
    return;
  }

  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT pi.id
       FROM pocket_inventory pi
       INNER JOIN items_catalog ic ON ic.id = pi.item_id
       WHERE pi.user_id = ? AND pi.item_id = ? AND pi.quantity > 0 AND ic.category = 'decoration'
       LIMIT 1`,
      [userId, itemId],
    );
    if (rows.length === 0) {
      res.status(404).json({ message: "No tienes esa decoración desbloqueada." });
      return;
    }

    await pool.query(
      `UPDATE pocket_inventory SET is_placed = ? WHERE user_id = ? AND item_id = ?`,
      [isPlaced, userId, itemId],
    );

    res.json({ itemId, isPlaced });
  } catch (error) {
    console.error("Error en PATCH /api/pocket/decoration:", error);
    res.status(500).json({ message: "No se pudo actualizar la decoración." });
  }
});

// Control anti-grindeo en servidor para hallazgos de setas en el claro.
const coinDiscoveryBuckets = new Map<string, number[]>();

// POST /api/pocket/discover-coin — Suma +5 monedas descubiertas en el claro con validación anti-abuso.
router.post("/discover-coin", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const now = Date.now();
  const history = (coinDiscoveryBuckets.get(userId) ?? []).filter((ts) => now - ts < 5 * 60_000);

  if (history.length > 0 && now - history[history.length - 1] < 2500) {
    res.status(429).json({ message: "Espera unos segundos antes de buscar otra seta brillante." });
    return;
  }
  if (history.length >= 10) {
    res.status(429).json({
      message: "Has recogido todas las setas brillantes del claro por ahora. ¡Prueba un minijuego!",
    });
    return;
  }

  history.push(now);
  coinDiscoveryBuckets.set(userId, history);
  const amount = 5;

  try {
    await pool.query(`UPDATE users SET coins = coins + ? WHERE id = ?`, [amount, userId]);
    const [users] = await pool.query<UserCoinsRow[]>(
      `SELECT coins FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    res.json({ coins: users[0]?.coins ?? amount, added: amount });
  } catch (error) {
    console.error("Error en POST /api/pocket/discover-coin:", error);
    res.status(500).json({ message: "No se pudieron sumar las monedas." });
  }
});

export default router;
