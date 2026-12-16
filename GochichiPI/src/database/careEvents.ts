import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import {
  computeCareXp,
  type CareActionId,
  type CareXpDecision,
} from "../utils/careProgression.js";
import { computeXpMultiplier } from "../utils/evolution.js";

interface CareStatsRow extends RowDataPacket {
  action: string;
  rewarded_count: number;
  xp_today: number;
  minutes_since_last: number | null;
}

/**
 * Decide cuánta XP da un cuidado consultando el historial persistido en
 * MySQL (pet_care_events) dentro de la transacción en curso, y registra el
 * evento si la acción queda recompensada. Devuelve la XP base a aplicar con
 * applyXpGain y el feedback para la interfaz.
 */
export async function decideAndRecordCareXp(
  connection: PoolConnection,
  params: {
    userId: string;
    petId: string;
    action: CareActionId;
    statValue: number;
    unlockedUpgrades: readonly string[];
  },
): Promise<CareXpDecision> {
  const [rows] = await connection.query<CareStatsRow[]>(
    `SELECT action,
            COUNT(*) AS rewarded_count,
            COALESCE(SUM(xp_awarded), 0) AS xp_today,
            TIMESTAMPDIFF(MINUTE, MAX(created_at), NOW()) AS minutes_since_last
     FROM pet_care_events
     WHERE user_id = ? AND DATE(created_at) = CURDATE()
     GROUP BY action`,
    [params.userId],
  );

  const sameAction = rows.find((row) => row.action === params.action);
  const dailyCareXpToday = rows.reduce((sum, row) => sum + Number(row.xp_today ?? 0), 0);
  const xpMultiplier = computeXpMultiplier(params.unlockedUpgrades);

  const decision = computeCareXp({
    action: params.action,
    statValue: params.statValue,
    rewardedCountTodaySameAction: Number(sameAction?.rewarded_count ?? 0),
    distinctRewardedToday: rows.map((row) => row.action as CareActionId),
    dailyCareXpToday,
    minutesSinceLastRewardedSameAction:
      sameAction?.minutes_since_last === null || sameAction?.minutes_since_last === undefined
        ? null
        : Number(sameAction.minutes_since_last),
    xpMultiplier,
  });

  if (decision.baseXp > 0) {
    const effectiveXp = Math.round(decision.baseXp * xpMultiplier);
    await connection.query(
      `INSERT INTO pet_care_events (user_id, pet_id, action, xp_awarded) VALUES (?, ?, ?, ?)`,
      [params.userId, params.petId, params.action, effectiveXp],
    );
  }

  return decision;
}
