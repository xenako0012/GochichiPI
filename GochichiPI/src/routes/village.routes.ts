import { Router, type Response } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../db.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { CROPS, cropStage, fishingResult, type CropId } from '../utils/villageLife.js';

const router = Router();
const CROP_IDS = Object.keys(CROPS) as CropId[];
const FURNITURE_IDS = ['bed', 'sofa', 'table', 'plant', 'tv', 'shelf'];

async function plots(userId: string) {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT slot,crop_id,planted_at,watered_at FROM village_plots WHERE user_id=? ORDER BY slot',
    [userId],
  );
  const map = new Map(rows.map((r) => [Number(r.slot), r]));
  return Array.from({ length: 12 }, (_, slot) => {
    const r = map.get(slot);
    if (!r?.crop_id || !CROP_IDS.includes(r.crop_id as CropId)) {
      return { slot, cropId: null, plantedAt: null, wateredAt: null, stage: 0, ready: false };
    }
    const s = cropStage(r.crop_id as CropId, new Date(r.planted_at), r.watered_at ? new Date(r.watered_at) : null);
    return {
      slot,
      cropId: r.crop_id,
      plantedAt: new Date(r.planted_at).toISOString(),
      wateredAt: r.watered_at ? new Date(r.watered_at).toISOString() : null,
      ...s,
    };
  });
}

router.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.auth!.userId;
    const [npc] = await pool.query<RowDataPacket[]>('SELECT npc_id,points FROM village_npc_friendship WHERE user_id=?', [uid]);
    const [layout] = await pool.query<RowDataPacket[]>('SELECT layout_json FROM user_houses WHERE user_id=?', [uid]);
    res.json({
      plots: await plots(uid),
      npc: Object.fromEntries(npc.map((r) => [r.npc_id, Number(r.points)])),
      layout: layout[0]?.layout_json ? JSON.parse(layout[0].layout_json) : {},
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'No se pudo cargar la vida de la aldea.' });
  }
});

router.post('/plots/:slot/:action', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.auth!.userId;
  const slot = Number(req.params.slot);
  const action = req.params.action;
  if (!Number.isInteger(slot) || slot < 0 || slot > 11) {
    res.status(400).json({ message: 'Parcela no válida.' });
    return;
  }
  try {
    if (action === 'plant') {
      const cropId = String(req.body?.cropId || '') as CropId;
      if (!CROP_IDS.includes(cropId)) {
        res.status(400).json({ message: 'Cultivo no válido.' });
        return;
      }
      // Siembra atomica: solo entra si la parcela esta vacia.
      const [r] = await pool.query<ResultSetHeader>(
        `INSERT INTO village_plots(user_id,slot,crop_id,planted_at,watered_at) VALUES(?,?,?,NOW(),NULL)
         ON DUPLICATE KEY UPDATE crop_id=IF(crop_id IS NULL,VALUES(crop_id),crop_id),
           planted_at=IF(crop_id IS NULL,NOW(),planted_at), watered_at=IF(crop_id IS NULL,NULL,watered_at)`,
        [uid, slot, cropId],
      );
      if (r.affectedRows === 0) {
        res.status(409).json({ message: 'Esa parcela ya tiene un cultivo.' });
        return;
      }
    } else if (action === 'water') {
      await pool.query('UPDATE village_plots SET watered_at=NOW() WHERE user_id=? AND slot=? AND crop_id IS NOT NULL', [uid, slot]);
    } else if (action === 'harvest') {
      const current = (await plots(uid))[slot];
      if (!current.cropId || !current.ready) {
        res.status(409).json({ message: 'Todavía no está listo para cosechar.' });
        return;
      }
      const coins = CROPS[current.cropId as CropId].coins;
      // Cosecha atomica: solo cobra quien limpia esa siembra concreta.
      const [r] = await pool.query<ResultSetHeader>(
        'UPDATE village_plots SET crop_id=NULL,planted_at=NULL,watered_at=NULL WHERE user_id=? AND slot=? AND crop_id=? AND planted_at=?',
        [uid, slot, current.cropId, new Date(current.plantedAt!)],
      );
      if (r.affectedRows === 0) {
        res.status(409).json({ message: 'Esa cosecha ya se recogió.' });
        return;
      }
      await pool.query('UPDATE users SET coins=coins+? WHERE id=?', [coins, uid]);
      res.json({ plots: await plots(uid), coins, message: `Cosecha recogida: +${coins} monedas.` });
      return;
    } else {
      res.status(400).json({ message: 'Acción no válida.' });
      return;
    }
    res.json({ plots: await plots(uid) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'No se pudo actualizar la parcela.' });
  }
});

router.post('/fishing', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.auth!.userId;
  const position = Math.max(0, Math.min(100, Number(req.body?.position)));
  if (!Number.isFinite(position)) {
    res.status(400).json({ message: 'Lanzamiento no válido.' });
    return;
  }
  try {
    // Enfriamiento: un lanzamiento cada 15 segundos, mirado en servidor.
    const [last] = await pool.query<RowDataPacket[]>(
      'SELECT TIMESTAMPDIFF(SECOND,created_at,NOW()) age FROM village_catches WHERE user_id=? ORDER BY created_at DESC LIMIT 1',
      [uid],
    );
    if (last[0] && Number(last[0].age) < 15) {
      res.status(429).json({ message: 'Espera unos segundos antes de lanzar otra vez.' });
      return;
    }
    // El servidor mueve la zona: mandar position=50 no garantiza premio.
    const drift = Math.round((Math.random() * 2 - 1) * 18);
    const result = fishingResult(Math.max(0, Math.min(100, position + drift)));
    const [count] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) total FROM village_catches WHERE user_id=? AND coins>0 AND DATE(created_at)=CURDATE()',
      [uid],
    );
    const coins = Number(count[0].total) >= 10 ? 0 : result.coins;
    await pool.query('INSERT INTO village_catches(user_id,fish_label,coins) VALUES(?,?,?)', [uid, result.label, coins]);
    if (coins) await pool.query('UPDATE users SET coins=coins+? WHERE id=?', [coins, uid]);
    res.json({ ...result, coins, message: coins ? `${result.label}: +${coins} monedas.` : `${result.label}. Hoy ya no da monedas.` });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'No se pudo pescar.' });
  }
});

router.post('/npc/:id/talk', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!['brisa', 'tomas', 'luna'].includes(id)) {
    res.status(400).json({ message: 'NPC no válido.' });
    return;
  }
  try {
    // Amistad con enfriamiento de 60 segundos por NPC, en servidor.
    await pool.query(
      `INSERT INTO village_npc_friendship(user_id,npc_id,points,last_talk_at) VALUES(?,?,1,NOW())
       ON DUPLICATE KEY UPDATE
         points=IF(last_talk_at IS NULL OR TIMESTAMPDIFF(SECOND,last_talk_at,NOW())>=60, LEAST(points+1,100), points),
         last_talk_at=IF(last_talk_at IS NULL OR TIMESTAMPDIFF(SECOND,last_talk_at,NOW())>=60, NOW(), last_talk_at)`,
      [req.auth!.userId, id],
    );
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT points FROM village_npc_friendship WHERE user_id=? AND npc_id=?',
      [req.auth!.userId, id],
    );
    res.json({ npcId: id, points: Number(rows[0].points) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'No se pudo hablar ahora.' });
  }
});

router.put('/interior-layout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const raw = req.body?.layout && typeof req.body.layout === 'object' ? req.body.layout : {};
    const layout: Record<string, { x: number; y: number; r: number }> = {};
    const used = new Set<string>();
    for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
      if (!FURNITURE_IDS.includes(id) || !v || typeof v !== 'object') continue;
      const item = v as { x?: unknown; y?: unknown; r?: unknown };
      const x = Math.max(0, Math.min(10, Math.floor(Number(item.x) || 0)));
      const y = Math.max(0, Math.min(7, Math.floor(Number(item.y) || 0)));
      if (used.has(`${x},${y}`)) continue;
      used.add(`${x},${y}`);
      layout[id] = { x, y, r: [0, 90, 180, 270].includes(Number(item.r)) ? Number(item.r) : 0 };
    }
    await pool.query(
      'INSERT INTO user_houses(user_id,furniture_json,layout_json) VALUES(?,?,?) ON DUPLICATE KEY UPDATE layout_json=VALUES(layout_json)',
      [req.auth!.userId, '{}', JSON.stringify(layout)],
    );
    res.json({ layout });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'No se pudo guardar el interior.' });
  }
});

export default router;
