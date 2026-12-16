import { Router, type Response } from "express";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import {
  HexChessError,
  createHexMatch,
  getActiveHexMatchView,
  getHexMatchView,
  joinHexMatch,
  moveHexMatch,
  resignHexMatch,
  startHexMatch,
} from "../database/hexChess.js";
import type { HexCoord } from "../utils/hexChess.js";

const router = Router();

/**
 * Ajedrez Hexagonal para 6 jugadores (modo estrella multijugador).
 * Rutas finas sobre el servicio autoritativo de database/hexChess.ts:
 * salón propio de 6 con código, bots que rellenan asientos y sustituyen
 * por temporizador, y estado completo listo para pintar en cada respuesta.
 */

function handleError(error: unknown, res: Response, context: string): void {
  if (error instanceof HexChessError) {
    res.status(error.status).json({ message: error.message });
    return;
  }
  console.error(`Error en ${context}:`, error);
  res.status(500).json({ message: "No se pudo completar la acción del ajedrez hexagonal." });
}

function parseCoord(raw: unknown): HexCoord | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { q, r } = raw as { q?: unknown; r?: unknown };
  if (!Number.isInteger(q) || !Number.isInteger(r)) return null;
  return { q: q as number, r: r as number };
}

// POST /api/hex-chess/create — Crear salón hexagonal (devuelve el código).
router.post("/create", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const fillBots = req.body?.fillBots !== false;
    const turnSeconds = Number(req.body?.turnSeconds ?? 60);
    const match = await createHexMatch(
      req.auth!.userId,
      req.auth!.username,
      fillBots,
      Number.isFinite(turnSeconds) ? turnSeconds : 60,
    );
    res.status(201).json({ match });
  } catch (error) {
    handleError(error, res, "POST /api/hex-chess/create");
  }
});

// POST /api/hex-chess/join — Unirse por código a un asiento libre.
router.post("/join", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const match = await joinHexMatch(
      String(req.body?.code ?? ""),
      req.auth!.userId,
      req.auth!.username,
    );
    res.json({ match });
  } catch (error) {
    handleError(error, res, "POST /api/hex-chess/join");
  }
});

// GET /api/hex-chess/active — Salón en espera o partida en curso para retomar.
router.get("/active", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const match = await getActiveHexMatchView(req.auth!.userId);
    res.json({ match });
  } catch (error) {
    handleError(error, res, "GET /api/hex-chess/active");
  }
});

// GET /api/hex-chess/:code — Estado completo (solo miembros).
router.get("/:code", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const match = await getHexMatchView(String(req.params.code), req.auth!.userId);
    res.json({ match });
  } catch (error) {
    handleError(error, res, "GET /api/hex-chess/:code");
  }
});

// POST /api/hex-chess/:code/start — Empezar (solo anfitrión; vacíos = bots).
router.post("/:code/start", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const match = await startHexMatch(String(req.params.code), req.auth!.userId);
    res.json({ match });
  } catch (error) {
    handleError(error, res, "POST /api/hex-chess/:code/start");
  }
});

// POST /api/hex-chess/:code/move — Jugada validada por el servidor.
router.post("/:code/move", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const from = parseCoord(req.body?.from);
  const to = parseCoord(req.body?.to);
  if (!from || !to) {
    res.status(400).json({ message: "Casillas no válidas: envía from y to como { q, r }." });
    return;
  }
  try {
    const match = await moveHexMatch(String(req.params.code), req.auth!.userId, from, to);
    res.json({ match });
  } catch (error) {
    handleError(error, res, "POST /api/hex-chess/:code/move");
  }
});

// POST /api/hex-chess/:code/resign — Rendición (eliminación voluntaria).
router.post("/:code/resign", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const match = await resignHexMatch(String(req.params.code), req.auth!.userId);
    res.json({ match });
  } catch (error) {
    handleError(error, res, "POST /api/hex-chess/:code/resign");
  }
});

export default router;
