import { randomUUID } from "node:crypto";
import { Router, type Response } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "../db.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { createNotification } from "../database/notifications.js";
import { getEvolutionForm, MAX_PET_STAGE } from "../utils/evolution.js";
import type { EggId } from "../types/game.js";

/**
 * Amigos, eventos cooperativos y notificaciones reales (V12).
 *
 * Todo vive en MySQL: solicitudes en `friendships`, aportaciones en
 * `event_contributions` (+ log) y avisos en `notifications`. Privacidad:
 * ninguna respuesta de este router incluye correo ni datos sensibles de
 * otras personas; solo nombre de usuario y su mascota pública (nombre,
 * especie/forma, etapa y nivel).
 */
const router = Router();

type Relation = "none" | "pending_sent" | "pending_received" | "accepted";

interface PublicPet {
  name: string;
  eggId: EggId;
  speciesName: string;
  formName: string;
  stage: number;
  level: number;
}

interface PublicPlayerRow extends RowDataPacket {
  user_id: string;
  username: string;
  pet_name: string | null;
  egg_id: EggId | null;
  stage: number | null;
  level: number | null;
  hunger?: number | null;
  happiness?: number | null;
  energy?: number | null;
  hygiene?: number | null;
}

interface FriendRow extends PublicPlayerRow {
  friendship_id: string;
  status: "pending" | "accepted";
  direction: "sent" | "received";
  created_at: string;
}

interface SearchRow extends PublicPlayerRow {
  friendship_id: string | null;
  status: "pending" | "accepted" | null;
  requester_id: string | null;
}

function serializePet(row: PublicPlayerRow): PublicPet | null {
  if (!row.pet_name || !row.egg_id) return null;
  const stage = Math.min(MAX_PET_STAGE, Math.max(1, Number(row.stage ?? 1)));
  const form = getEvolutionForm(row.egg_id, stage);
  return {
    name: row.pet_name,
    eggId: row.egg_id,
    speciesName: getEvolutionForm(row.egg_id, 1).formName,
    formName: form.formName,
    stage,
    level: Number(row.level ?? 1),
  };
}

function serializePlayer(row: PublicPlayerRow) {
  return {
    userId: row.user_id,
    username: row.username,
    pet: serializePet(row),
  };
}

const PUBLIC_PLAYER_SELECT = `
  u.id AS user_id, u.username,
  p.name AS pet_name, p.egg_id, p.stage, p.level
`;
const PUBLIC_PET_JOIN = `
  LEFT JOIN pets p ON p.user_id = u.id AND p.is_active = TRUE
`;

// ---------------------------------------------------------------------------
// Amigos
// ---------------------------------------------------------------------------

// GET /api/social/friends — Amigos aceptados y solicitudes en ambos sentidos.
router.get("/friends", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  try {
    const [rows] = await pool.query<FriendRow[]>(
      `SELECT f.id AS friendship_id, f.status, f.created_at,
              CASE WHEN f.requester_id = ? THEN 'sent' ELSE 'received' END AS direction,
              ${PUBLIC_PLAYER_SELECT}
       FROM friendships f
       INNER JOIN users u
         ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
       ${PUBLIC_PET_JOIN}
       WHERE f.requester_id = ? OR f.addressee_id = ?
       ORDER BY f.status ASC, u.username ASC`,
      [userId, userId, userId, userId],
    );

    const friends = rows
      .filter((row) => row.status === "accepted")
      .map((row) => ({ friendshipId: row.friendship_id, ...serializePlayer(row) }));
    const incomingRequests = rows
      .filter((row) => row.status === "pending" && row.direction === "received")
      .map((row) => ({
        friendshipId: row.friendship_id,
        createdAt: row.created_at,
        ...serializePlayer(row),
      }));
    const outgoingRequests = rows
      .filter((row) => row.status === "pending" && row.direction === "sent")
      .map((row) => ({
        friendshipId: row.friendship_id,
        createdAt: row.created_at,
        ...serializePlayer(row),
      }));

    res.json({ friends, incomingRequests, outgoingRequests });
  } catch (error) {
    console.error("Error en GET /api/social/friends:", error);
    res.status(500).json({ message: "No se pudo cargar tu lista de amigos." });
  }
});

// GET /api/social/search?q= — Busca cuidadores por nombre de usuario.
// Nunca devuelve correos; la relación actual acompaña a cada resultado.
router.get("/search", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 2) {
    res.json({ players: [] });
    return;
  }
  const escaped = query.replace(/[%_\\]/g, (ch) => `\\${ch}`);

  try {
    const [rows] = await pool.query<SearchRow[]>(
      `SELECT ${PUBLIC_PLAYER_SELECT},
              f.id AS friendship_id, f.status, f.requester_id
       FROM users u
       ${PUBLIC_PET_JOIN}
       LEFT JOIN friendships f
         ON (f.requester_id = ? AND f.addressee_id = u.id)
         OR (f.requester_id = u.id AND f.addressee_id = ?)
       WHERE u.id <> ? AND u.username LIKE ? ESCAPE '\\\\'
       ORDER BY u.username ASC
       LIMIT 20`,
      [userId, userId, userId, `%${escaped}%`],
    );

    const players = rows.map((row) => {
      let relation: Relation = "none";
      if (row.status === "accepted") relation = "accepted";
      else if (row.status === "pending") {
        relation = row.requester_id === userId ? "pending_sent" : "pending_received";
      }
      return {
        ...serializePlayer(row),
        relation,
        friendshipId: row.friendship_id,
      };
    });

    res.json({ players });
  } catch (error) {
    console.error("Error en GET /api/social/search:", error);
    res.status(500).json({ message: "No se pudo buscar cuidadores en el poblado." });
  }
});

const friendRequestLimiter = createRateLimiter({
  windowMs: 10 * 60_000,
  maxAttempts: 30,
  keyBuilder: (req) => (req as AuthenticatedRequest).auth?.userId ?? req.ip ?? "local",
  message: "Has enviado muchas solicitudes seguidas.",
});

// POST /api/social/friends/request { userId } — Envía una solicitud real.
router.post(
  "/friends/request",
  requireAuth,
  friendRequestLimiter.middleware,
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    const targetUserId = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";

    if (!targetUserId) {
      res.status(400).json({ message: "Debes indicar a quién quieres enviar la solicitud." });
      return;
    }
    if (targetUserId === userId) {
      res.status(400).json({ message: "No puedes enviarte una solicitud de amistad a ti." });
      return;
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [targets] = await connection.query<RowDataPacket[]>(
        `SELECT id, username FROM users WHERE id = ? LIMIT 1`,
        [targetUserId],
      );
      if (!targets[0]) {
        await connection.rollback();
        res.status(404).json({ message: "Ese cuidador no existe en el poblado." });
        return;
      }

      const [existing] = await connection.query<RowDataPacket[]>(
        `SELECT id, requester_id, status FROM friendships
         WHERE (requester_id = ? AND addressee_id = ?)
            OR (requester_id = ? AND addressee_id = ?)
         LIMIT 1 FOR UPDATE`,
        [userId, targetUserId, targetUserId, userId],
      );
      if (existing[0]) {
        await connection.rollback();
        const message =
          existing[0].status === "accepted"
            ? "Ya sois amigos en RelicPocket."
            : existing[0].requester_id === userId
              ? "Ya tienes una solicitud pendiente para esta persona."
              : "Esta persona ya te ha enviado una solicitud: acéptala desde tu Libro.";
        res.status(409).json({ message });
        return;
      }

      const friendshipId = randomUUID();
      await connection.query(
        `INSERT INTO friendships (id, requester_id, addressee_id, status)
         VALUES (?, ?, ?, 'pending')`,
        [friendshipId, userId, targetUserId],
      );
      await createNotification(connection, {
        userId: targetUserId,
        type: "friend_request",
        title: "Nueva solicitud de amistad",
        message: `${req.auth!.username} quiere ser tu amigo en RelicPocket. Puedes aceptarla en el Libro de Bolsillo, pestaña Amigos.`,
        relatedUserId: userId,
      });
      await connection.commit();

      res.status(201).json({
        friendshipId,
        relation: "pending_sent" as Relation,
        message: `Solicitud enviada a ${targets[0].username}.`,
      });
    } catch (error) {
      await connection.rollback();
      console.error("Error en POST /api/social/friends/request:", error);
      res.status(500).json({ message: "No se pudo enviar la solicitud de amistad." });
    } finally {
      connection.release();
    }
  },
);

// POST /api/social/friends/:friendshipId/accept — Solo quien la recibió.
router.post(
  "/friends/:friendshipId/accept",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    const friendshipId = String(req.params.friendshipId || "");

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<RowDataPacket[]>(
        `SELECT f.id, f.requester_id, f.addressee_id, f.status, u.username AS requester_username
         FROM friendships f
         INNER JOIN users u ON u.id = f.requester_id
         WHERE f.id = ? LIMIT 1 FOR UPDATE`,
        [friendshipId],
      );
      const friendship = rows[0];
      if (!friendship || friendship.addressee_id !== userId) {
        await connection.rollback();
        res.status(404).json({ message: "Esa solicitud ya no existe." });
        return;
      }
      if (friendship.status !== "pending") {
        await connection.rollback();
        res.status(409).json({ message: "Esa solicitud ya estaba resuelta." });
        return;
      }

      await connection.query(`UPDATE friendships SET status = 'accepted' WHERE id = ?`, [
        friendshipId,
      ]);
      await createNotification(connection, {
        userId: friendship.requester_id,
        type: "friend_accepted",
        title: "¡Solicitud aceptada!",
        message: `${req.auth!.username} ha aceptado tu solicitud de amistad. Ya podéis visitaros el claro desde el Libro de Bolsillo.`,
        relatedUserId: userId,
      });
      await connection.commit();

      res.json({
        friendshipId,
        relation: "accepted" as Relation,
        message: `Ahora eres amigo de ${friendship.requester_username}.`,
      });
    } catch (error) {
      await connection.rollback();
      console.error("Error en POST /api/social/friends/:id/accept:", error);
      res.status(500).json({ message: "No se pudo aceptar la solicitud." });
    } finally {
      connection.release();
    }
  },
);

// POST /api/social/friends/:friendshipId/reject — Rechaza y borra la fila,
// para que en el futuro se pueda volver a pedir sin quedar bloqueado.
router.post(
  "/friends/:friendshipId/reject",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    const friendshipId = String(req.params.friendshipId || "");
    try {
      const [result] = await pool.query<ResultSetHeader>(
        `DELETE FROM friendships
         WHERE id = ? AND addressee_id = ? AND status = 'pending'`,
        [friendshipId, userId],
      );
      if (result.affectedRows === 0) {
        res.status(404).json({ message: "Esa solicitud ya no existe." });
        return;
      }
      res.json({ rejected: true, message: "Solicitud rechazada." });
    } catch (error) {
      console.error("Error en POST /api/social/friends/:id/reject:", error);
      res.status(500).json({ message: "No se pudo rechazar la solicitud." });
    }
  },
);

// DELETE /api/social/friends/:userId — Elimina a un amigo aceptado o
// cancela una solicitud que tú enviaste. No borra solicitudes recibidas
// (para eso está reject, que deja claro quién decide).
router.delete(
  "/friends/:userId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    const targetUserId = String(req.params.userId || "");
    try {
      const [result] = await pool.query<ResultSetHeader>(
        `DELETE FROM friendships
         WHERE (status = 'accepted'
                AND ((requester_id = ? AND addressee_id = ?)
                  OR (requester_id = ? AND addressee_id = ?)))
            OR (status = 'pending' AND requester_id = ? AND addressee_id = ?)`,
        [userId, targetUserId, targetUserId, userId, userId, targetUserId],
      );
      if (result.affectedRows === 0) {
        res.status(404).json({ message: "No hay amistad ni solicitud enviada con esa persona." });
        return;
      }
      res.json({ removed: true, message: "Amistad eliminada de tu Libro." });
    } catch (error) {
      console.error("Error en DELETE /api/social/friends/:userId:", error);
      res.status(500).json({ message: "No se pudo eliminar la amistad." });
    }
  },
);

// GET /api/social/friends/:userId/claro — Visita de solo lectura al claro
// de un amigo aceptado: su mascota, decoraciones colocadas y muebles de su
// casa. Sin monedas, sin correo, sin poder tocar nada.
router.get(
  "/friends/:userId/claro",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    const targetUserId = String(req.params.userId || "");
    try {
      const [friendship] = await pool.query<RowDataPacket[]>(
        `SELECT id FROM friendships
         WHERE status = 'accepted'
           AND ((requester_id = ? AND addressee_id = ?)
             OR (requester_id = ? AND addressee_id = ?))
         LIMIT 1`,
        [userId, targetUserId, targetUserId, userId],
      );
      if (!friendship[0]) {
        res.status(403).json({
          message: "Solo puedes visitar el claro de tus amigos aceptados.",
        });
        return;
      }

      const [players] = await pool.query<PublicPlayerRow[]>(
        `SELECT ${PUBLIC_PLAYER_SELECT},
                p.hunger, p.happiness, p.energy, p.hygiene
         FROM users u
         ${PUBLIC_PET_JOIN}
         WHERE u.id = ? LIMIT 1`,
        [targetUserId],
      );
      const player = players[0];
      if (!player) {
        res.status(404).json({ message: "Ese cuidador no existe en el poblado." });
        return;
      }

      const [decorations] = await pool.query<RowDataPacket[]>(
        `SELECT ic.id, ic.name, ic.icon
         FROM pocket_inventory pi
         INNER JOIN items_catalog ic ON ic.id = pi.item_id
         WHERE pi.user_id = ? AND pi.is_placed = TRUE AND ic.category = 'decoration'
         ORDER BY ic.name ASC`,
        [targetUserId],
      );
      const [houses] = await pool.query<RowDataPacket[]>(
        `SELECT furniture_json FROM user_houses WHERE user_id = ? LIMIT 1`,
        [targetUserId],
      );
      let furniture: Record<string, boolean> = {};
      if (houses[0]?.furniture_json) {
        try {
          const parsed = JSON.parse(String(houses[0].furniture_json)) as Record<string, unknown>;
          for (const key of ["bed", "sofa", "piano", "tv", "pc", "plant"]) {
            furniture[key] = Boolean(parsed[key]);
          }
        } catch {
          furniture = {};
        }
      }

      res.json({
        ...serializePlayer(player),
        petStats: player.pet_name
          ? {
              hunger: Number(player.hunger ?? 0),
              happiness: Number(player.happiness ?? 0),
              energy: Number(player.energy ?? 0),
              hygiene: Number(player.hygiene ?? 0),
            }
          : null,
        decorations: decorations.map((d) => ({
          id: String(d.id),
          name: String(d.name),
          icon: String(d.icon),
        })),
        furniture,
      });
    } catch (error) {
      console.error("Error en GET /api/social/friends/:userId/claro:", error);
      res.status(500).json({ message: "No se pudo visitar ese claro." });
    }
  },
);

// ---------------------------------------------------------------------------
// Eventos cooperativos
// ---------------------------------------------------------------------------

interface CoopEventListRow extends RowDataPacket {
  id: string;
  title: string;
  description: string;
  target_goal: number;
  current_progress: number;
  reward_coins: number;
  action_kind: "cuidar" | "regar" | "jugar";
  end_date: string;
  completed_at: string | null;
  my_points: number;
  contributors: number;
  reward_claimed: number;
}

// GET /api/social/events — Progreso compartido real y tu aportación.
router.get("/events", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  try {
    const [rows] = await pool.query<CoopEventListRow[]>(
      `SELECT e.id, e.title, e.description, e.target_goal, e.current_progress,
              e.reward_coins, e.action_kind, e.end_date, e.completed_at,
              COALESCE(mine.points_contributed, 0) AS my_points,
              (SELECT COUNT(*) FROM event_contributions ec
               WHERE ec.event_id = e.id AND ec.points_contributed > 0) AS contributors,
              EXISTS(SELECT 1 FROM event_reward_claims rc
                     WHERE rc.event_id = e.id AND rc.user_id = ?) AS reward_claimed
       FROM coop_events e
       LEFT JOIN event_contributions mine
         ON mine.event_id = e.id AND mine.user_id = ?
       WHERE e.is_active = TRUE
         AND (e.end_date > NOW() OR e.completed_at IS NOT NULL)
       ORDER BY (e.completed_at IS NOT NULL) ASC, e.end_date ASC`,
      [userId, userId],
    );

    const events = rows.map((row) => {
      const progress = Number(row.current_progress);
      const target = Number(row.target_goal);
      const completed = progress >= target;
      const myPoints = Number(row.my_points);
      const rewardClaimed = Boolean(row.reward_claimed);
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        actionKind: row.action_kind,
        target,
        progress,
        rewardCoins: Number(row.reward_coins),
        endDate: row.end_date,
        completed,
        completedAt: row.completed_at,
        myPoints,
        contributors: Number(row.contributors),
        rewardClaimed,
        canClaim: completed && myPoints > 0 && !rewardClaimed,
      };
    });

    res.json({ events });
  } catch (error) {
    console.error("Error en GET /api/social/events:", error);
    res.status(500).json({ message: "No se pudieron cargar los eventos cooperativos." });
  }
});

// POST /api/social/events/:eventId/claim — Recompensa una sola vez para
// quien aportó, solo cuando la comunidad completó el objetivo.
router.post(
  "/events/:eventId/claim",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    const eventId = String(req.params.eventId || "");

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [events] = await connection.query<RowDataPacket[]>(
        `SELECT id, title, target_goal, current_progress, reward_coins
         FROM coop_events WHERE id = ? LIMIT 1 FOR UPDATE`,
        [eventId],
      );
      const event = events[0];
      if (!event) {
        await connection.rollback();
        res.status(404).json({ message: "Ese evento cooperativo no existe." });
        return;
      }
      if (Number(event.current_progress) < Number(event.target_goal)) {
        await connection.rollback();
        res.status(409).json({
          message: "El evento aún no está completado entre toda la comunidad.",
        });
        return;
      }

      const [mine] = await connection.query<RowDataPacket[]>(
        `SELECT points_contributed FROM event_contributions
         WHERE event_id = ? AND user_id = ? LIMIT 1`,
        [eventId, userId],
      );
      if (!mine[0] || Number(mine[0].points_contributed) <= 0) {
        await connection.rollback();
        res.status(403).json({
          message: "La recompensa es para quienes aportaron puntos al evento.",
        });
        return;
      }

      // La clave primaria (event_id, user_id) hace imposible reclamar dos
      // veces, incluso con dos peticiones a la vez.
      try {
        await connection.query(
          `INSERT INTO event_reward_claims (event_id, user_id) VALUES (?, ?)`,
          [eventId, userId],
        );
      } catch (claimError) {
        await connection.rollback();
        const code = (claimError as { code?: string }).code;
        if (code === "ER_DUP_ENTRY") {
          res.status(409).json({ message: "Ya reclamaste la recompensa de este evento." });
          return;
        }
        throw claimError;
      }

      const reward = Number(event.reward_coins);
      await connection.query(`UPDATE users SET coins = coins + ? WHERE id = ?`, [
        reward,
        userId,
      ]);
      const [users] = await connection.query<RowDataPacket[]>(
        `SELECT coins FROM users WHERE id = ? LIMIT 1`,
        [userId],
      );
      await connection.commit();

      res.json({
        eventId,
        rewardCoins: reward,
        coins: Number(users[0]?.coins ?? 0),
        message: `¡Recompensa reclamada! +${reward} monedas por «${event.title}».`,
      });
    } catch (error) {
      await connection.rollback();
      console.error("Error en POST /api/social/events/:id/claim:", error);
      res.status(500).json({ message: "No se pudo reclamar la recompensa del evento." });
    } finally {
      connection.release();
    }
  },
);

// ---------------------------------------------------------------------------
// Notificaciones
// ---------------------------------------------------------------------------

// GET /api/social/notifications — Avisos reales, del más reciente al más antiguo.
router.get("/notifications", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.auth!.userId;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, type, title, message, related_user_id, event_id, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 50`,
      [userId],
    );
    const notifications = rows.map((row) => ({
      id: String(row.id),
      type: String(row.type),
      title: String(row.title),
      message: String(row.message),
      relatedUserId: row.related_user_id ? String(row.related_user_id) : null,
      eventId: row.event_id ? String(row.event_id) : null,
      isRead: Boolean(row.is_read),
      createdAt: row.created_at,
    }));
    res.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length,
    });
  } catch (error) {
    console.error("Error en GET /api/social/notifications:", error);
    res.status(500).json({ message: "No se pudieron cargar tus notificaciones." });
  }
});

// POST /api/social/notifications/read — Marca todos tus avisos como leídos.
router.post(
  "/notifications/read",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.auth!.userId;
    try {
      await pool.query(
        `UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE`,
        [userId],
      );
      res.json({ unreadCount: 0 });
    } catch (error) {
      console.error("Error en POST /api/social/notifications/read:", error);
      res.status(500).json({ message: "No se pudieron marcar los avisos como leídos." });
    }
  },
);

export default router;
