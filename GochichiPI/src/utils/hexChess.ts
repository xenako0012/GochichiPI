/**
 * Motor puro del Ajedrez Hexagonal Relic para 6 jugadores.
 *
 * Compartido entre cliente y servidor (el servidor es la autoridad: valida
 * cada jugada con este mismo motor). Coordenadas axiales (q, r) con
 * s = -q - r; el tablero es un hexágono de radio 6 (127 casillas).
 *
 * Reglas (decisiones documentadas también en InicioBGC V8):
 * - 6 ejércitos de 10 piezas, generados por rotación de 60° del asiento 0,
 *   así que la posición inicial es totalmente simétrica.
 * - Torre: 6 direcciones ortogonales hexagonales. Alfil: 6 diagonales
 *   hexagonales. Dama: ambas. Rey: 1 paso en las 12 direcciones.
 *   Caballo: salta a las 12 casillas del anillo 3 no alcanzables por la
 *   dama (permutaciones cúbicas de (3, -1, -2) y sus opuestas).
 * - Peón: avanza 1 hacia el centro (dirección ortogonal propia de su
 *   asiento), captura en las 2 diagonales delanteras, puede dar doble paso
 *   inicial si ambas casillas están libres (sin captura al paso) y
 *   promociona a dama automáticamente al alcanzar la proyección del borde
 *   opuesto en su dirección de avance (proyección >= 6). Sin enroque.
 * - Una jugada es legal solo si no deja a tu rey en jaque por ningún rival
 *   vivo. Está prohibido capturar reyes.
 * - Al empezar tu turno, si no tienes jugadas legales quedas eliminado:
 *   jaque mate si estás en jaque (bonus de eliminación para quien hizo la
 *   última jugada) o ahogado si no lo estás (sin bonus). Tus piezas quedan
 *   neutrales: ocupan casilla y se pueden capturar, pero no atacan ni se
 *   mueven; tu rey se retira del tablero para que no bloquee.
 * - Turnos rotativos saltando eliminados. Gana el último en pie.
 *   Rendirse es eliminación voluntaria.
 * - Puntos: capturas según valor (peón 1, caballo/alfil 3, torre 5,
 *   dama 9) y bonus de 10 por eliminación por mate.
 */

export type HexPieceType = "k" | "q" | "r" | "b" | "n" | "p";

export interface HexCoord {
  q: number;
  r: number;
}

export interface HexPiece {
  id: string;
  type: HexPieceType;
  seat: number;
  q: number;
  r: number;
  /** Pieza de un jugador eliminado: ocupa casilla, no ataca ni se mueve. */
  neutral?: boolean;
  /** Para el doble paso inicial del peón. */
  moved?: boolean;
}

export interface HexElimination {
  seat: number;
  reason: "mate" | "ahogado" | "rendicion";
  bonusSeat: number | null;
}

export interface HexLastMove {
  seat: number;
  type: HexPieceType;
  from: HexCoord;
  to: HexCoord;
  captureType: HexPieceType | null;
  promotion: boolean;
  byBotTimeout?: boolean;
}

export interface HexState {
  pieces: HexPiece[];
  turnSeat: number;
  alive: boolean[];
  scores: number[];
  winnerSeat: number | null;
  /** Asientos en orden de eliminación (el primero que cayó, primero). */
  eliminationOrder: number[];
  lastMoverSeat: number | null;
  lastMove: HexLastMove | null;
  lastEliminations: HexElimination[];
  moveCount: number;
}

export interface HexMove {
  seat: number;
  pieceId: string;
  type: HexPieceType;
  from: HexCoord;
  to: HexCoord;
  capturePieceId: string | null;
  captureType: HexPieceType | null;
  promotion: boolean;
  points: number;
}

export const HEX_RADIUS = 6;
export const HEX_SEATS = 6;
export const ELIMINATION_BONUS = 10;

export const HEX_PIECE_VALUES: Record<HexPieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const HEX_PIECE_NAMES: Record<HexPieceType, string> = {
  k: "rey",
  q: "dama",
  r: "torre",
  b: "alfil",
  n: "caballo",
  p: "peón",
};

export const HEX_PIECE_GLYPHS: Record<HexPieceType, string> = {
  k: "♔",
  q: "♕",
  r: "♖",
  b: "♗",
  n: "♘",
  p: "♙",
};

/** Colores por asiento, de la paleta RelicPocket. */
export const HEX_SEAT_COLORS: { name: string; color: string }[] = [
  { name: "Terracota", color: "#C74322" },
  { name: "Dorado", color: "#B8860B" },
  { name: "Rosa", color: "#D14D7E" },
  { name: "Verde LCD", color: "#1F7A5C" },
  { name: "Azul", color: "#2E6FB7" },
  { name: "Morado", color: "#7B5EA7" },
];

export const HEX_NEUTRAL_COLOR = "#8A8178";

/** 6 direcciones ortogonales hexagonales (vecinas por un lado). */
export const ORTH_DIRS: HexCoord[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

/** 6 direcciones diagonales hexagonales (vecinas por un vértice). */
export const DIAG_DIRS: HexCoord[] = [
  { q: 2, r: -1 },
  { q: 1, r: -2 },
  { q: -1, r: -1 },
  { q: -2, r: 1 },
  { q: -1, r: 2 },
  { q: 1, r: 1 },
];

/** Saltos de caballo: permutaciones cúbicas de (3,-1,-2) y sus opuestas. */
export const KNIGHT_JUMPS: HexCoord[] = (() => {
  const base = [3, -1, -2];
  const perms: number[][] = [];
  for (const a of base)
    for (const b of base)
      for (const c of base)
        if (a !== b && b !== c && a !== c) perms.push([a, b, c]);
  const jumps: HexCoord[] = [];
  for (const [q, r] of perms) jumps.push({ q, r });
  for (const [q, r] of perms) jumps.push({ q: -q, r: -r });
  return jumps;
})();

export function hexS(coord: HexCoord): number {
  return -coord.q - coord.r;
}

export function inBoard(q: number, r: number): boolean {
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r)) <= HEX_RADIUS;
}

export function cellKey(q: number, r: number): string {
  return `${q},${r}`;
}

/** Todas las casillas del tablero (127). */
export function boardCells(): HexCoord[] {
  const cells: HexCoord[] = [];
  for (let q = -HEX_RADIUS; q <= HEX_RADIUS; q += 1) {
    for (let r = -HEX_RADIUS; r <= HEX_RADIUS; r += 1) {
      if (inBoard(q, r)) cells.push({ q, r });
    }
  }
  return cells;
}

/** Rotación de 60° en coordenadas axiales: (q, r, s) -> (-s, -q, -r). */
export function rotate60(coord: HexCoord, times = 1): HexCoord {
  const n = ((times % 6) + 6) % 6;
  let cq = coord.q;
  let cr = coord.r;
  for (let i = 0; i < n; i += 1) {
    const cs = -cq - cr;
    const nq = -cs;
    const nr = -cq;
    cq = nq;
    cr = nr;
  }
  return { q: cq, r: cr };
}

/** Dirección de avance del peón de cada asiento (hacia el centro). */
export function pawnForward(seat: number): HexCoord {
  return rotate60({ q: 0, r: -1 }, seat);
}

/** Las 2 diagonales delanteras de captura del peón de cada asiento. */
export function pawnCaptureDirs(seat: number): HexCoord[] {
  return [rotate60({ q: 1, r: -2 }, seat), rotate60({ q: -1, r: -1 }, seat)];
}

/**
 * Proyección de una casilla en la dirección de avance de un asiento.
 * El borde propio vale -9 en el centro; el borde opuesto, +9. El peón
 * promociona al llegar a proyección >= 6 (la proyección más baja del
 * borde opuesto), documentado en la V8.
 */
export function pawnProjection(seat: number, coord: HexCoord): number {
  const f = pawnForward(seat);
  const fs = -f.q - f.r;
  return coord.q * f.q + coord.r * f.r + hexS(coord) * fs;
}

export const PROMOTION_PROJECTION = 6;

/** Nombre sencillo de casilla para el historial: letra q (a-m) + número r (1-13). */
export function hexCoordName(coord: HexCoord): string {
  return `${"abcdefghijklm"[coord.q + HEX_RADIUS]}${coord.r + HEX_RADIUS + 1}`;
}

/**
 * Ejército del asiento 0: fila trasera de 5 centrada en su borde (r = 6)
 * —torre, caballo, rey, dama, alfil— y 5 peones delante (r = 5),
 * desplazados un paso hacia el alfil: con los peones alineados, la dama
 * nacía capturable por un peón del ejército vecino y las seis damas
 * caían en la primera ronda (verificado por test). Los demás asientos
 * son rotaciones de 60° de este.
 */
function seatZeroArmy(): { type: HexPieceType; q: number; r: number }[] {
  const backRow: HexPieceType[] = ["r", "n", "k", "q", "b"];
  const army: { type: HexPieceType; q: number; r: number }[] = [];
  backRow.forEach((type, i) => army.push({ type, q: -5 + i, r: 6 }));
  for (let i = 0; i < 5; i += 1) army.push({ type: "p", q: -4 + i, r: 5 });
  return army;
}

export function initialHexState(): HexState {
  const pieces: HexPiece[] = [];
  for (let seat = 0; seat < HEX_SEATS; seat += 1) {
    seatZeroArmy().forEach((spec, index) => {
      const pos = rotate60(spec, seat);
      pieces.push({
        id: `s${seat}-${index}`,
        type: spec.type,
        seat,
        q: pos.q,
        r: pos.r,
        moved: false,
      });
    });
  }
  return {
    pieces,
    turnSeat: 0,
    alive: Array.from({ length: HEX_SEATS }, () => true),
    scores: Array.from({ length: HEX_SEATS }, () => 0),
    winnerSeat: null,
    eliminationOrder: [],
    lastMoverSeat: null,
    lastMove: null,
    lastEliminations: [],
    moveCount: 0,
  };
}

function cloneState(state: HexState): HexState {
  return {
    pieces: state.pieces.map((piece) => ({ ...piece })),
    turnSeat: state.turnSeat,
    alive: [...state.alive],
    scores: [...state.scores],
    winnerSeat: state.winnerSeat,
    eliminationOrder: [...state.eliminationOrder],
    lastMoverSeat: state.lastMoverSeat,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    lastEliminations: state.lastEliminations.map((entry) => ({ ...entry })),
    moveCount: state.moveCount,
  };
}

export function pieceAt(state: HexState, q: number, r: number): HexPiece | null {
  return state.pieces.find((piece) => piece.q === q && piece.r === r) ?? null;
}

function occupancy(state: HexState): Map<string, HexPiece> {
  const map = new Map<string, HexPiece>();
  for (const piece of state.pieces) map.set(cellKey(piece.q, piece.r), piece);
  return map;
}

/** ¿Puede `piece` capturar en (q, r)? (sin reyes, sin piezas propias vivas). */
function canCapture(piece: HexPiece, target: HexPiece | undefined): boolean {
  if (!target) return false;
  if (target.type === "k") return false;
  if (target.neutral) return true;
  return target.seat !== piece.seat;
}

/** Destinos pseudo-legales de una pieza (sin comprobar el jaque propio). */
function pseudoDestinations(
  piece: HexPiece,
  occ: Map<string, HexPiece>,
): { to: HexCoord; capture: HexPiece | null }[] {
  const results: { to: HexCoord; capture: HexPiece | null }[] = [];
  const pushStep = (q: number, r: number): boolean => {
    if (!inBoard(q, r)) return false;
    const target = occ.get(cellKey(q, r));
    if (!target) {
      results.push({ to: { q, r }, capture: null });
      return true;
    }
    if (canCapture(piece, target)) {
      results.push({ to: { q, r }, capture: target });
    }
    return false;
  };
  const slide = (dirs: HexCoord[]) => {
    for (const dir of dirs) {
      let q = piece.q;
      let r = piece.r;
      for (;;) {
        q += dir.q;
        r += dir.r;
        if (!pushStep(q, r)) break;
      }
    }
  };
  const stepAll = (dirs: HexCoord[]) => {
    for (const dir of dirs) pushStep(piece.q + dir.q, piece.r + dir.r);
  };

  switch (piece.type) {
    case "r":
      slide(ORTH_DIRS);
      break;
    case "b":
      slide(DIAG_DIRS);
      break;
    case "q":
      slide([...ORTH_DIRS, ...DIAG_DIRS]);
      break;
    case "k":
      stepAll([...ORTH_DIRS, ...DIAG_DIRS]);
      break;
    case "n":
      stepAll(KNIGHT_JUMPS);
      break;
    case "p": {
      const forward = pawnForward(piece.seat);
      const oneQ = piece.q + forward.q;
      const oneR = piece.r + forward.r;
      if (inBoard(oneQ, oneR) && !occ.has(cellKey(oneQ, oneR))) {
        results.push({ to: { q: oneQ, r: oneR }, capture: null });
        // Doble paso inicial (sin captura al paso).
        const twoQ = piece.q + forward.q * 2;
        const twoR = piece.r + forward.r * 2;
        if (!piece.moved && inBoard(twoQ, twoR) && !occ.has(cellKey(twoQ, twoR))) {
          results.push({ to: { q: twoQ, r: twoR }, capture: null });
        }
      }
      for (const dir of pawnCaptureDirs(piece.seat)) {
        const q = piece.q + dir.q;
        const r = piece.r + dir.r;
        if (!inBoard(q, r)) continue;
        const target = occ.get(cellKey(q, r));
        if (target && canCapture(piece, target)) {
          results.push({ to: { q, r }, capture: target });
        }
      }
      break;
    }
  }
  return results;
}

/** Casillas que ataca una pieza viva (para jaque); neutrales no atacan. */
function attackedCells(piece: HexPiece, occ: Map<string, HexPiece>): HexCoord[] {
  if (piece.neutral) return [];
  const cells: HexCoord[] = [];
  const slide = (dirs: HexCoord[]) => {
    for (const dir of dirs) {
      let q = piece.q;
      let r = piece.r;
      for (;;) {
        q += dir.q;
        r += dir.r;
        if (!inBoard(q, r)) break;
        cells.push({ q, r });
        if (occ.has(cellKey(q, r))) break;
      }
    }
  };
  const stepAll = (dirs: HexCoord[]) => {
    for (const dir of dirs) {
      const q = piece.q + dir.q;
      const r = piece.r + dir.r;
      if (inBoard(q, r)) cells.push({ q, r });
    }
  };
  switch (piece.type) {
    case "r":
      slide(ORTH_DIRS);
      break;
    case "b":
      slide(DIAG_DIRS);
      break;
    case "q":
      slide([...ORTH_DIRS, ...DIAG_DIRS]);
      break;
    case "k":
      stepAll([...ORTH_DIRS, ...DIAG_DIRS]);
      break;
    case "n":
      stepAll(KNIGHT_JUMPS);
      break;
    case "p":
      stepAll(pawnCaptureDirs(piece.seat));
      break;
  }
  return cells;
}

export function isSquareAttacked(
  state: HexState,
  q: number,
  r: number,
  exceptSeat: number,
): boolean {
  const occ = occupancy(state);
  for (const piece of state.pieces) {
    if (piece.neutral || piece.seat === exceptSeat) continue;
    if (!state.alive[piece.seat]) continue;
    if (attackedCells(piece, occ).some((cell) => cell.q === q && cell.r === r)) {
      return true;
    }
  }
  return false;
}

export function isKingInCheck(state: HexState, seat: number): boolean {
  const king = state.pieces.find(
    (piece) => piece.type === "k" && piece.seat === seat && !piece.neutral,
  );
  if (!king) return false;
  return isSquareAttacked(state, king.q, king.r, seat);
}

export function seatsInCheck(state: HexState): number[] {
  const result: number[] = [];
  for (let seat = 0; seat < HEX_SEATS; seat += 1) {
    if (state.alive[seat] && isKingInCheck(state, seat)) result.push(seat);
  }
  return result;
}

/** Jugadas legales de un asiento (por defecto, el que tiene el turno). */
export function legalMoves(state: HexState, seat: number = state.turnSeat): HexMove[] {
  if (state.winnerSeat !== null || !state.alive[seat]) return [];
  const occ = occupancy(state);
  const moves: HexMove[] = [];
  for (const piece of state.pieces) {
    if (piece.seat !== seat || piece.neutral) continue;
    for (const dest of pseudoDestinations(piece, occ)) {
      const promotion =
        piece.type === "p" && pawnProjection(seat, dest.to) >= PROMOTION_PROJECTION;
      const move: HexMove = {
        seat,
        pieceId: piece.id,
        type: piece.type,
        from: { q: piece.q, r: piece.r },
        to: dest.to,
        capturePieceId: dest.capture?.id ?? null,
        captureType: dest.capture?.type ?? null,
        promotion,
        points: dest.capture ? HEX_PIECE_VALUES[dest.capture.type] : 0,
      };
      // Legal solo si tu rey no queda en jaque por ningún rival vivo.
      const simulated = applyMoveUnchecked(state, move);
      if (!isKingInCheck(simulated, seat)) moves.push(move);
    }
  }
  return moves;
}

export function findLegalMove(
  state: HexState,
  seat: number,
  from: HexCoord,
  to: HexCoord,
): HexMove | null {
  return (
    legalMoves(state, seat).find(
      (move) =>
        move.from.q === from.q &&
        move.from.r === from.r &&
        move.to.q === to.q &&
        move.to.r === to.r,
    ) ?? null
  );
}

/** Aplica la jugada sin resolver turnos ni eliminaciones (uso interno). */
function applyMoveUnchecked(state: HexState, move: HexMove): HexState {
  const next = cloneState(state);
  if (move.capturePieceId) {
    next.pieces = next.pieces.filter((piece) => piece.id !== move.capturePieceId);
  }
  const piece = next.pieces.find((candidate) => candidate.id === move.pieceId);
  if (piece) {
    piece.q = move.to.q;
    piece.r = move.to.r;
    piece.moved = true;
    if (move.promotion) piece.type = "q";
  }
  return next;
}

function aliveSeats(state: HexState): number[] {
  const result: number[] = [];
  for (let seat = 0; seat < HEX_SEATS; seat += 1) {
    if (state.alive[seat]) result.push(seat);
  }
  return result;
}

function nextAliveSeat(state: HexState, fromSeat: number): number {
  for (let step = 1; step <= HEX_SEATS; step += 1) {
    const candidate = (fromSeat + step) % HEX_SEATS;
    if (state.alive[candidate]) return candidate;
  }
  return fromSeat;
}

/** Elimina un asiento: rey retirado, resto de piezas neutrales. */
function eliminateSeat(
  state: HexState,
  seat: number,
  reason: HexElimination["reason"],
  bonusSeat: number | null,
): void {
  state.alive[seat] = false;
  state.eliminationOrder.push(seat);
  state.pieces = state.pieces.filter(
    (piece) => !(piece.seat === seat && piece.type === "k"),
  );
  for (const piece of state.pieces) {
    if (piece.seat === seat) piece.neutral = true;
  }
  if (bonusSeat !== null && bonusSeat !== seat && state.alive[bonusSeat]) {
    state.scores[bonusSeat] += ELIMINATION_BONUS;
  } else {
    bonusSeat = null;
  }
  state.lastEliminations.push({ seat, reason, bonusSeat });
}

/**
 * Al empezar el turno de `state.turnSeat`, elimina en cadena a quien no
 * tenga jugadas legales (mate si está en jaque, ahogado si no) y declara
 * ganador si solo queda uno en pie.
 */
function resolveTurnStart(state: HexState): void {
  for (;;) {
    const alive = aliveSeats(state);
    if (alive.length <= 1) {
      state.winnerSeat = alive[0] ?? null;
      if (alive[0] !== undefined) state.turnSeat = alive[0];
      return;
    }
    if (!state.alive[state.turnSeat]) {
      state.turnSeat = nextAliveSeat(state, state.turnSeat);
      continue;
    }
    if (legalMoves(state, state.turnSeat).length > 0) return;
    const seat = state.turnSeat;
    const inCheck = isKingInCheck(state, seat);
    eliminateSeat(
      state,
      seat,
      inCheck ? "mate" : "ahogado",
      inCheck ? state.lastMoverSeat : null,
    );
    state.turnSeat = nextAliveSeat(state, seat);
  }
}

/**
 * Aplica una jugada legal: suma puntos de captura, pasa el turno al
 * siguiente vivo y resuelve mates/ahogados en cadena.
 */
export function applyHexMove(
  state: HexState,
  move: HexMove,
  options: { byBotTimeout?: boolean } = {},
): HexState {
  const next = applyMoveUnchecked(state, move);
  next.scores[move.seat] += move.points;
  next.moveCount += 1;
  next.lastMoverSeat = move.seat;
  next.lastMove = {
    seat: move.seat,
    type: move.type,
    from: { ...move.from },
    to: { ...move.to },
    captureType: move.captureType,
    promotion: move.promotion,
    byBotTimeout: Boolean(options.byBotTimeout),
  };
  next.lastEliminations = [];
  next.turnSeat = nextAliveSeat(next, move.seat);
  resolveTurnStart(next);
  return next;
}

/**
 * Rendición (eliminación voluntaria) en cualquier momento de la partida.
 * Si era su turno, el turno pasa al siguiente vivo y se resuelve la
 * cadena sin bonus de eliminación (nadie «dejó mate» rindiéndose).
 */
export function resignHexSeat(state: HexState, seat: number): HexState {
  const next = cloneState(state);
  next.lastEliminations = [];
  if (!next.alive[seat] || next.winnerSeat !== null) return next;
  const wasTurn = next.turnSeat === seat;
  eliminateSeat(next, seat, "rendicion", null);
  const alive = aliveSeats(next);
  if (alive.length <= 1) {
    next.winnerSeat = alive[0] ?? null;
    if (alive[0] !== undefined) next.turnSeat = alive[0];
    return next;
  }
  if (wasTurn) {
    next.lastMoverSeat = null;
    next.turnSeat = nextAliveSeat(next, seat);
    resolveTurnStart(next);
  }
  return next;
}

/** Notación sencilla en español para el historial. */
export function hexMoveNotation(state: HexState, move: HexMove): string {
  const seatName = HEX_SEAT_COLORS[move.seat].name;
  const letter: Record<HexPieceType, string> = {
    k: "R",
    q: "D",
    r: "T",
    b: "A",
    n: "C",
    p: "",
  };
  const capture = move.captureType
    ? ` captura ${HEX_PIECE_NAMES[move.captureType]} (+${move.points})`
    : "";
  const promotion = move.promotion ? " y promociona a dama" : "";
  void state;
  return `${seatName}: ${letter[move.type]}${hexCoordName(move.from)}→${hexCoordName(move.to)}${capture}${promotion}`;
}

/**
 * Bot sencillo pero decente: valora captura material y bonus de
 * eliminación, promoción, dar jaque, seguridad propia básica (no regalar
 * la pieza movida si puede evitarlo) y un poco de aleatoriedad.
 */
export function chooseHexBotMove(
  state: HexState,
  seat: number = state.turnSeat,
  rng: () => number = Math.random,
): HexMove | null {
  const moves = legalMoves(state, seat);
  if (moves.length === 0) return null;
  let best: HexMove | null = null;
  let bestScore = -Infinity;
  for (const move of moves) {
    const simulated = applyHexMove(state, move);
    let score = (simulated.scores[seat] - state.scores[seat]) * 10;
    if (move.promotion) score += 8;
    // Dar jaque a rivales vivos presiona y puede eliminar.
    score += seatsInCheck(simulated).filter((s) => s !== seat).length * 4;
    // Cazar reyes: acercar piezas pesadas al rey rival más cercano.
    const enemyKings = simulated.pieces.filter(
      (piece) => piece.type === "k" && !piece.neutral && piece.seat !== seat,
    );
    if (enemyKings.length > 0 && move.type !== "p" && move.type !== "k") {
      const dist = Math.min(
        ...enemyKings.map((king) =>
          Math.max(
            Math.abs(move.to.q - king.q),
            Math.abs(move.to.r - king.r),
            Math.abs(-move.to.q - move.to.r + king.q + king.r),
          ),
        ),
      );
      score += Math.max(0, 7 - dist) * 0.35;
    }
    if (simulated.winnerSeat === seat) score += 100;
    // Seguridad: si la pieza movida queda atacada, penaliza su valor.
    const movedPiece = simulated.pieces.find((piece) => piece.id === move.pieceId);
    if (
      movedPiece &&
      simulated.winnerSeat === null &&
      isSquareAttacked(simulated, movedPiece.q, movedPiece.r, seat)
    ) {
      score -= HEX_PIECE_VALUES[movedPiece.type] * 6;
    }
    // Avanzar hacia el centro un poco, y salir de casillas atacadas.
    const centerDist = Math.max(
      Math.abs(move.to.q),
      Math.abs(move.to.r),
      Math.abs(-move.to.q - move.to.r),
    );
    score += (HEX_RADIUS - centerDist) * 0.15;
    if (isSquareAttacked(state, move.from.q, move.from.r, seat)) {
      score += HEX_PIECE_VALUES[move.type] * 2;
    }
    score += rng() * 3;
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

/** Clasificación final: ganador primero, luego eliminados en orden inverso. */
export function hexRanking(state: HexState): number[] {
  const ranking: number[] = [];
  if (state.winnerSeat !== null) ranking.push(state.winnerSeat);
  for (const seat of aliveSeats(state)) {
    if (!ranking.includes(seat)) ranking.push(seat);
  }
  for (let i = state.eliminationOrder.length - 1; i >= 0; i -= 1) {
    const seat = state.eliminationOrder[i];
    if (!ranking.includes(seat)) ranking.push(seat);
  }
  for (let seat = 0; seat < HEX_SEATS; seat += 1) {
    if (!ranking.includes(seat)) ranking.push(seat);
  }
  return ranking;
}
