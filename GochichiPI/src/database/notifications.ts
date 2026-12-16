import { randomUUID } from "node:crypto";
import type { PoolConnection } from "mysql2/promise";

/**
 * Notificaciones reales de RelicPocket (V12): cada aviso nace de un hecho
 * guardado en MySQL (solicitud de amistad recibida/aceptada, evento
 * cooperativo completado con recompensa disponible). Nada de avisos
 * estáticos de demostración: si no ha pasado nada, la lista está vacía.
 */
export type NotificationType =
  | "friend_request"
  | "friend_accepted"
  | "event_completed";

export interface NewNotification {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedUserId?: string | null;
  eventId?: string | null;
}

/** Inserta una notificación dentro de la transacción que la provoca. */
export async function createNotification(
  connection: PoolConnection,
  notification: NewNotification,
): Promise<void> {
  await connection.query(
    `INSERT INTO notifications (id, user_id, type, title, message, related_user_id, event_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      randomUUID(),
      notification.userId,
      notification.type,
      notification.title,
      notification.message,
      notification.relatedUserId ?? null,
      notification.eventId ?? null,
    ],
  );
}
