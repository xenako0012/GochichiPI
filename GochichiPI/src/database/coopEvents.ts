import { randomUUID } from "node:crypto";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { createNotification } from "./notifications.js";

/**
 * Eventos cooperativos reales (V12).
 *
 * Antes, `coop_events.current_progress` era un número sembrado (340, 520…)
 * sin ningún endpoint que lo moviera: progreso inventado. Ahora el progreso
 * solo crece con acciones reales ya validadas en servidor:
 *
 * - `cuidar`: cuidado de la mascota recompensado (necesidad real cubierta,
 *   con su enfriamiento y tope diario anti-spam de careProgression).
 * - `regar`: riego de huerto recompensado (una vez por casa y día).
 * - `jugar`: minijuego completado con puntuación > 0 y recompensa validada.
 *
 * Cada aportación queda registrada por usuario en `event_contributions`
 * (total) y en `event_contribution_log` (auditoría y tope diario). Al
 * completar el objetivo se avisa a todas las personas que han aportado y la
 * recompensa se reclama una sola vez (ver routes/social.routes.ts).
 */
export type CoopActionKind = "cuidar" | "regar" | "jugar";

/** Puntos que suma cada acción real validada, según su tipo. */
export const COOP_POINTS: Record<CoopActionKind, number> = {
  cuidar: 2,
  regar: 3,
  jugar: 5,
};

/** Tope de puntos por persona, evento y día: cooperar sí, grindear no. */
export const COOP_DAILY_POINT_CAP = 30;

export interface CoopContributionResult {
  eventId: string;
  title: string;
  points: number;
  progress: number;
  target: number;
  completedNow: boolean;
}

interface CoopEventRow extends RowDataPacket {
  id: string;
  title: string;
  target_goal: number;
  current_progress: number;
  reward_coins: number;
}

interface DailyPointsRow extends RowDataPacket {
  points_today: number;
}

interface ContributorRow extends RowDataPacket {
  user_id: string;
}

/**
 * Suma los puntos de una acción real a los eventos activos de su tipo.
 * Debe llamarse dentro de la transacción que ya validó la acción (cuidado,
 * riego o minijuego), para que acción y aportación se guarden juntas o no
 * se guarde ninguna.
 */
export async function contributeToCoopEvents(
  connection: PoolConnection,
  userId: string,
  kind: CoopActionKind,
): Promise<CoopContributionResult[]> {
  const [events] = await connection.query<CoopEventRow[]>(
    `SELECT id, title, target_goal, current_progress, reward_coins
     FROM coop_events
     WHERE is_active = TRUE
       AND action_kind = ?
       AND completed_at IS NULL
       AND end_date > NOW()
     ORDER BY end_date ASC
     FOR UPDATE`,
    [kind],
  );

  const results: CoopContributionResult[] = [];

  for (const event of events) {
    const [daily] = await connection.query<DailyPointsRow[]>(
      `SELECT COALESCE(SUM(points), 0) AS points_today
       FROM event_contribution_log
       WHERE event_id = ? AND user_id = ? AND DATE(created_at) = CURDATE()`,
      [event.id, userId],
    );
    const pointsToday = Number(daily[0]?.points_today ?? 0);
    const allowed = Math.min(COOP_POINTS[kind], COOP_DAILY_POINT_CAP - pointsToday);
    if (allowed <= 0) continue;

    await connection.query(
      `INSERT INTO event_contributions (id, event_id, user_id, points_contributed)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE points_contributed = points_contributed + VALUES(points_contributed)`,
      [randomUUID(), event.id, userId, allowed],
    );
    await connection.query(
      `INSERT INTO event_contribution_log (event_id, user_id, points, action_kind)
       VALUES (?, ?, ?, ?)`,
      [event.id, userId, allowed, kind],
    );

    const progressBefore = Number(event.current_progress);
    const progressAfter = progressBefore + allowed;
    const target = Number(event.target_goal);
    const completedNow = progressBefore < target && progressAfter >= target;

    await connection.query(
      `UPDATE coop_events
       SET current_progress = ?${completedNow ? ", completed_at = NOW()" : ""}
       WHERE id = ?`,
      [progressAfter, event.id],
    );

    if (completedNow) {
      // Aviso real para cada persona que aportó: recompensa disponible.
      const [contributors] = await connection.query<ContributorRow[]>(
        `SELECT user_id FROM event_contributions
         WHERE event_id = ? AND points_contributed > 0`,
        [event.id],
      );
      for (const contributor of contributors) {
        await createNotification(connection, {
          userId: contributor.user_id,
          type: "event_completed",
          title: "¡Evento cooperativo completado!",
          message: `«${event.title}» ha alcanzado su objetivo entre toda la comunidad. Ya puedes reclamar tu recompensa de ${event.reward_coins} monedas en el Salón de Eventos.`,
          eventId: event.id,
        });
      }
    }

    results.push({
      eventId: event.id,
      title: event.title,
      points: allowed,
      progress: progressAfter,
      target,
      completedNow,
    });
  }

  return results;
}

/** Frase corta para contar la aportación en el mensaje de la acción. */
export function describeCoopContributions(results: CoopContributionResult[]): string {
  if (results.length === 0) return "";
  const parts = results.map(
    (r) =>
      `+${r.points} al evento «${r.title}» (${Math.min(r.progress, r.target)}/${r.target})${r.completedNow ? " ¡completado!" : ""}`,
  );
  return ` ${parts.join(" · ")}`;
}
