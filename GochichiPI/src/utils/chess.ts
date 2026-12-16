/**
 * Motor de ajedrez de RelicPocket (Ajedrez Relic).
 *
 * Reglas completas: movimientos legales, capturas, jaque, jaque mate,
 * rey ahogado, enroque (sin pasar por jaque), captura al paso, promoción,
 * tablas por material insuficiente, regla de los 50 movimientos y triple
 * repetición. El servidor usa este mismo motor para validar cada jugada y
 * mover a la máquina, así el cliente no puede inventarse el resultado.
 *
 * Tablero: 64 casillas, índice 0 = a8, 7 = h8, 56 = a1, 63 = h1.
 */

export type ChessColor = "w" | "b";
export type ChessPieceType = "p" | "n" | "b" | "r" | "q" | "k";

export interface ChessPiece {
  type: ChessPieceType;
  color: ChessColor;
}

export interface ChessState {
  board: (ChessPiece | null)[];
  turn: ChessColor;
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassant: number | null;
  halfmoveClock: number;
  fullmoveNumber: number;
  /** Claves de posición para la triple repetición. */
  positionKeys: string[];
}

export interface ChessMove {
  from: number;
  to: number;
  promotion?: ChessPieceType;
  capture?: boolean;
  castle?: "K" | "Q";
  enPassant?: boolean;
}

export type ChessDifficulty = "easy" | "hard";

const opponent = (color: ChessColor): ChessColor => (color === "w" ? "b" : "w");
const fileOf = (sq: number): number => sq % 8;
const rankOf = (sq: number): number => Math.floor(sq / 8);
const inside = (file: number, rank: number): boolean =>
  file >= 0 && file < 8 && rank >= 0 && rank < 8;
const squareAt = (file: number, rank: number): number => rank * 8 + file;

export function squareName(sq: number): string {
  return `${"abcdefgh"[fileOf(sq)]}${8 - rankOf(sq)}`;
}

export function initialChessState(): ChessState {
  const backRank: ChessPieceType[] = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const board: (ChessPiece | null)[] = Array.from({ length: 64 }, () => null);
  for (let file = 0; file < 8; file += 1) {
    board[squareAt(file, 0)] = { type: backRank[file], color: "b" };
    board[squareAt(file, 1)] = { type: "p", color: "b" };
    board[squareAt(file, 6)] = { type: "p", color: "w" };
    board[squareAt(file, 7)] = { type: backRank[file], color: "w" };
  }
  const state: ChessState = {
    board,
    turn: "w",
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    halfmoveClock: 0,
    fullmoveNumber: 1,
    positionKeys: [],
  };
  state.positionKeys = [positionKey(state)];
  return state;
}

function positionKey(state: ChessState): string {
  const pieces = state.board
    .map((piece) => (piece ? (piece.color === "w" ? piece.type.toUpperCase() : piece.type) : "."))
    .join("");
  const castling = `${state.castling.wK ? "K" : ""}${state.castling.wQ ? "Q" : ""}${
    state.castling.bK ? "k" : ""
  }${state.castling.bQ ? "q" : ""}`;
  return `${pieces} ${state.turn} ${castling || "-"} ${state.enPassant ?? "-"}`;
}

function findKing(board: (ChessPiece | null)[], color: ChessColor): number {
  return board.findIndex((piece) => piece?.type === "k" && piece.color === color);
}

export function isSquareAttacked(
  board: (ChessPiece | null)[],
  sq: number,
  byColor: ChessColor,
): boolean {
  const file = fileOf(sq);
  const rank = rankOf(sq);

  // Peones: un peón blanco ataca desde una fila mayor (rank+1), negro desde rank-1.
  const pawnRank = byColor === "w" ? rank + 1 : rank - 1;
  for (const df of [-1, 1]) {
    if (inside(file + df, pawnRank)) {
      const piece = board[squareAt(file + df, pawnRank)];
      if (piece?.type === "p" && piece.color === byColor) return true;
    }
  }

  const knightJumps: Array<[number, number]> = [
    [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2],
  ];
  for (const [df, dr] of knightJumps) {
    if (inside(file + df, rank + dr)) {
      const piece = board[squareAt(file + df, rank + dr)];
      if (piece?.type === "n" && piece.color === byColor) return true;
    }
  }

  for (let df = -1; df <= 1; df += 1) {
    for (let dr = -1; dr <= 1; dr += 1) {
      if (df === 0 && dr === 0) continue;
      if (inside(file + df, rank + dr)) {
        const piece = board[squareAt(file + df, rank + dr)];
        if (piece?.type === "k" && piece.color === byColor) return true;
      }
    }
  }

  const rayAttacks = (
    directions: Array<[number, number]>,
    types: ChessPieceType[],
  ): boolean => {
    for (const [df, dr] of directions) {
      let f = file + df;
      let r = rank + dr;
      while (inside(f, r)) {
        const piece = board[squareAt(f, r)];
        if (piece) {
          if (piece.color === byColor && types.includes(piece.type)) return true;
          break;
        }
        f += df;
        r += dr;
      }
    }
    return false;
  };

  if (rayAttacks([[1, 0], [-1, 0], [0, 1], [0, -1]], ["r", "q"])) return true;
  if (rayAttacks([[1, 1], [1, -1], [-1, 1], [-1, -1]], ["b", "q"])) return true;
  return false;
}

export function isInCheck(state: ChessState, color: ChessColor): boolean {
  const king = findKing(state.board, color);
  return king >= 0 && isSquareAttacked(state.board, king, opponent(color));
}

function pseudoLegalMoves(state: ChessState, color: ChessColor): ChessMove[] {
  const moves: ChessMove[] = [];
  const { board } = state;

  const pushStep = (from: number, to: number): boolean => {
    const target = board[to];
    if (!target) {
      moves.push({ from, to });
      return true;
    }
    if (target.color !== color) {
      moves.push({ from, to, capture: true });
    }
    return false;
  };

  for (let sq = 0; sq < 64; sq += 1) {
    const piece = board[sq];
    if (!piece || piece.color !== color) continue;
    const file = fileOf(sq);
    const rank = rankOf(sq);

    if (piece.type === "p") {
      const dir = color === "w" ? -1 : 1;
      const startRank = color === "w" ? 6 : 1;
      const promotionRank = color === "w" ? 0 : 7;
      const addPawnMove = (to: number, capture: boolean, enPassant = false) => {
        if (rankOf(to) === promotionRank) {
          for (const promotion of ["q", "r", "b", "n"] as ChessPieceType[]) {
            moves.push({ from: sq, to, promotion, capture, enPassant });
          }
        } else {
          moves.push({ from: sq, to, capture, enPassant });
        }
      };

      const oneStep = squareAt(file, rank + dir);
      if (inside(file, rank + dir) && !board[oneStep]) {
        addPawnMove(oneStep, false);
        const twoStep = squareAt(file, rank + dir * 2);
        if (rank === startRank && !board[twoStep]) {
          moves.push({ from: sq, to: twoStep });
        }
      }
      for (const df of [-1, 1]) {
        const targetFile = file + df;
        const targetRank = rank + dir;
        if (!inside(targetFile, targetRank)) continue;
        const to = squareAt(targetFile, targetRank);
        const target = board[to];
        if (target && target.color !== color) {
          addPawnMove(to, true);
        } else if (!target && state.enPassant === to) {
          addPawnMove(to, true, true);
        }
      }
    } else if (piece.type === "n" || piece.type === "k") {
      const jumps: Array<[number, number]> =
        piece.type === "n"
          ? [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
          : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      for (const [df, dr] of jumps) {
        if (inside(file + df, rank + dr)) pushStep(sq, squareAt(file + df, rank + dr));
      }

      if (piece.type === "k") {
        const homeRank = color === "w" ? 7 : 0;
        const enemy = opponent(color);
        const canCastle = (side: "K" | "Q"): boolean => {
          const right =
            color === "w"
              ? side === "K"
                ? state.castling.wK
                : state.castling.wQ
              : side === "K"
                ? state.castling.bK
                : state.castling.bQ;
          if (!right || sq !== squareAt(4, homeRank)) return false;
          const rookFile = side === "K" ? 7 : 0;
          const rook = board[squareAt(rookFile, homeRank)];
          if (rook?.type !== "r" || rook.color !== color) return false;
          const emptyFiles = side === "K" ? [5, 6] : [1, 2, 3];
          if (emptyFiles.some((f) => board[squareAt(f, homeRank)])) return false;
          const transitFiles = side === "K" ? [4, 5, 6] : [4, 3, 2];
          return transitFiles.every(
            (f) => !isSquareAttacked(board, squareAt(f, homeRank), enemy),
          );
        };
        if (canCastle("K")) moves.push({ from: sq, to: squareAt(6, homeRank), castle: "K" });
        if (canCastle("Q")) moves.push({ from: sq, to: squareAt(2, homeRank), castle: "Q" });
      }
    } else {
      const directions: Array<[number, number]> =
        piece.type === "b"
          ? [[1, 1], [1, -1], [-1, 1], [-1, -1]]
          : piece.type === "r"
            ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
            : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      for (const [df, dr] of directions) {
        let f = file + df;
        let r = rank + dr;
        while (inside(f, r)) {
          if (!pushStep(sq, squareAt(f, r))) break;
          f += df;
          r += dr;
        }
      }
    }
  }

  return moves;
}

export function applyMove(state: ChessState, move: ChessMove): ChessState {
  const board = state.board.map((piece) => (piece ? { ...piece } : null));
  const piece = board[move.from];
  if (!piece) return state;
  const captured = move.enPassant
    ? board[squareAt(fileOf(move.to), rankOf(move.from))]
    : board[move.to];

  board[move.from] = null;
  if (move.enPassant) {
    board[squareAt(fileOf(move.to), rankOf(move.from))] = null;
  }
  board[move.to] = move.promotion ? { type: move.promotion, color: piece.color } : piece;

  if (move.castle) {
    const homeRank = piece.color === "w" ? 7 : 0;
    const rookFrom = squareAt(move.castle === "K" ? 7 : 0, homeRank);
    const rookTo = squareAt(move.castle === "K" ? 5 : 3, homeRank);
    board[rookTo] = board[rookFrom];
    board[rookFrom] = null;
  }

  const castling = { ...state.castling };
  if (piece.type === "k") {
    if (piece.color === "w") {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  const rookHomes: Array<[number, keyof ChessState["castling"]]> = [
    [squareAt(7, 7), "wK"],
    [squareAt(0, 7), "wQ"],
    [squareAt(7, 0), "bK"],
    [squareAt(0, 0), "bQ"],
  ];
  for (const [sq, right] of rookHomes) {
    if (move.from === sq || move.to === sq) castling[right] = false;
  }

  const isDoublePush =
    piece.type === "p" && Math.abs(rankOf(move.to) - rankOf(move.from)) === 2;

  const next: ChessState = {
    board,
    turn: opponent(state.turn),
    castling,
    enPassant: isDoublePush
      ? squareAt(fileOf(move.from), (rankOf(move.from) + rankOf(move.to)) / 2)
      : null,
    halfmoveClock: piece.type === "p" || captured ? 0 : state.halfmoveClock + 1,
    fullmoveNumber: state.fullmoveNumber + (state.turn === "b" ? 1 : 0),
    positionKeys: [],
  };
  next.positionKeys = [...state.positionKeys, positionKey(next)];
  return next;
}

export function legalMoves(state: ChessState, color: ChessColor = state.turn): ChessMove[] {
  return pseudoLegalMoves(state, color).filter((move) => {
    const next = applyMove({ ...state, turn: color }, move);
    return !isInCheck(next, color);
  });
}

export function findLegalMove(
  state: ChessState,
  from: number,
  to: number,
  promotion?: ChessPieceType,
): ChessMove | null {
  const candidates = legalMoves(state).filter(
    (move) => move.from === from && move.to === to,
  );
  if (candidates.length === 0) return null;
  if (candidates[0].promotion) {
    return candidates.find((move) => move.promotion === (promotion ?? "q")) ?? candidates[0];
  }
  return candidates[0];
}

function hasInsufficientMaterial(board: (ChessPiece | null)[]): boolean {
  const pieces = board.filter((piece): piece is ChessPiece => piece !== null);
  const nonKings = pieces.filter((piece) => piece.type !== "k");
  if (nonKings.length === 0) return true;
  if (nonKings.length === 1 && (nonKings[0].type === "b" || nonKings[0].type === "n")) {
    return true;
  }
  // Rey y alfil contra rey y alfil con alfiles del mismo color de casilla.
  if (
    nonKings.length === 2 &&
    nonKings.every((piece) => piece.type === "b") &&
    nonKings[0].color !== nonKings[1].color
  ) {
    const bishopSquares = board
      .map((piece, sq) => (piece?.type === "b" ? (fileOf(sq) + rankOf(sq)) % 2 : -1))
      .filter((value) => value >= 0);
    return bishopSquares[0] === bishopSquares[1];
  }
  return false;
}

export interface ChessStatus {
  over: boolean;
  result: "checkmate" | "stalemate" | "draw" | null;
  winner: ChessColor | "draw" | null;
  inCheck: boolean;
  reason: string;
}

export function chessStatus(state: ChessState): ChessStatus {
  const inCheck = isInCheck(state, state.turn);
  const moves = legalMoves(state);

  if (moves.length === 0) {
    if (inCheck) {
      const winner = opponent(state.turn);
      return {
        over: true,
        result: "checkmate",
        winner,
        inCheck,
        reason: winner === "w" ? "Jaque mate: ganan las blancas." : "Jaque mate: ganan las negras.",
      };
    }
    return {
      over: true,
      result: "stalemate",
      winner: "draw",
      inCheck,
      reason: "Rey ahogado: tablas.",
    };
  }
  if (hasInsufficientMaterial(state.board)) {
    return { over: true, result: "draw", winner: "draw", inCheck, reason: "Tablas por material insuficiente." };
  }
  if (state.halfmoveClock >= 100) {
    return { over: true, result: "draw", winner: "draw", inCheck, reason: "Tablas por la regla de los 50 movimientos." };
  }
  const currentKey = state.positionKeys[state.positionKeys.length - 1];
  const repetitions = state.positionKeys.filter((key) => key === currentKey).length;
  if (repetitions >= 3) {
    return { over: true, result: "draw", winner: "draw", inCheck, reason: "Tablas por triple repetición." };
  }
  return { over: false, result: null, winner: null, inCheck, reason: inCheck ? "¡Jaque!" : "" };
}

const PIECE_LETTERS_ES: Record<ChessPieceType, string> = {
  p: "",
  n: "C",
  b: "A",
  r: "T",
  q: "D",
  k: "R",
};

/** Notación algebraica en español (C caballo, A alfil, T torre, D dama, R rey). */
export function moveNotation(state: ChessState, move: ChessMove): string {
  if (move.castle) return move.castle === "K" ? "O-O" : "O-O-O";
  const piece = state.board[move.from];
  if (!piece) return squareName(move.to);
  const capture = Boolean(move.capture || state.board[move.to] || move.enPassant);
  let notation: string;
  if (piece.type === "p") {
    notation = capture
      ? `${"abcdefgh"[fileOf(move.from)]}x${squareName(move.to)}`
      : squareName(move.to);
    if (move.promotion) notation += `=${PIECE_LETTERS_ES[move.promotion]}`;
  } else {
    // Desambiguación si otra pieza igual también puede ir a la misma casilla.
    const rivals = legalMoves(state).filter(
      (other) =>
        other.to === move.to &&
        other.from !== move.from &&
        state.board[other.from]?.type === piece.type,
    );
    let disambiguation = "";
    if (rivals.length > 0) {
      disambiguation = rivals.some((other) => fileOf(other.from) === fileOf(move.from))
        ? String(8 - rankOf(move.from))
        : "abcdefgh"[fileOf(move.from)];
    }
    notation = `${PIECE_LETTERS_ES[piece.type]}${disambiguation}${capture ? "x" : ""}${squareName(move.to)}`;
  }
  const next = applyMove(state, move);
  const status = chessStatus(next);
  if (status.result === "checkmate") notation += "#";
  else if (status.inCheck) notation += "+";
  return notation;
}

// --- Máquina: evaluación material + posición, búsqueda alfa-beta ---

const PIECE_VALUES: Record<ChessPieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function evaluate(state: ChessState): number {
  let score = 0;
  for (let sq = 0; sq < 64; sq += 1) {
    const piece = state.board[sq];
    if (!piece) continue;
    const file = fileOf(sq);
    const rank = rankOf(sq);
    let bonus = 0;
    if (piece.type === "p") {
      bonus = (piece.color === "w" ? 6 - rank : rank - 1) * 8;
    } else if (piece.type === "n" || piece.type === "b") {
      bonus = (3.5 - Math.abs(3.5 - file) + (3.5 - Math.abs(3.5 - rank))) * 4;
    } else if (piece.type === "q") {
      bonus = 0;
    }
    const value = PIECE_VALUES[piece.type] + bonus;
    score += piece.color === "w" ? value : -value;
  }
  return score;
}

function orderedMoves(state: ChessState): ChessMove[] {
  return legalMoves(state).sort((a, b) => {
    const scoreOf = (move: ChessMove): number => {
      const target = state.board[move.to];
      let value = target ? PIECE_VALUES[target.type] : 0;
      if (move.promotion) value += PIECE_VALUES[move.promotion];
      return value;
    };
    return scoreOf(b) - scoreOf(a);
  });
}

function search(state: ChessState, depth: number, alpha: number, beta: number): number {
  const status = chessStatus(state);
  if (status.over) {
    if (status.winner === "draw") return 0;
    return status.winner === "w" ? 100000 + depth : -100000 - depth;
  }
  if (depth === 0) return evaluate(state);

  const moves = orderedMoves(state);
  if (state.turn === "w") {
    let best = -Infinity;
    for (const move of moves) {
      best = Math.max(best, search(applyMove(state, move), depth - 1, alpha, beta));
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = Infinity;
  for (const move of moves) {
    best = Math.min(best, search(applyMove(state, move), depth - 1, alpha, beta));
    beta = Math.min(beta, best);
    if (alpha >= beta) break;
  }
  return best;
}

/**
 * Elige la jugada de la máquina. Fácil: mira 1 jugada, comete errores y a
 * veces juega al azar. Difícil: alfa-beta a profundidad 3.
 */
export function chooseAiMove(
  state: ChessState,
  difficulty: ChessDifficulty,
  random: () => number = Math.random,
): ChessMove | null {
  const moves = orderedMoves(state);
  if (moves.length === 0) return null;

  if (difficulty === "easy" && random() < 0.25) {
    return moves[Math.floor(random() * moves.length)];
  }

  const depth = difficulty === "hard" ? 3 : 1;
  const scored = moves.map((move) => ({
    move,
    score: search(applyMove(state, move), depth - 1, -Infinity, Infinity),
  }));
  const bestScore =
    state.turn === "w"
      ? Math.max(...scored.map((entry) => entry.score))
      : Math.min(...scored.map((entry) => entry.score));

  if (difficulty === "easy") {
    // Entre las jugadas razonables (a menos de 1,5 peones de la mejor), al azar.
    const reasonable = scored.filter((entry) =>
      state.turn === "w" ? entry.score >= bestScore - 150 : entry.score <= bestScore + 150,
    );
    return reasonable[Math.floor(random() * reasonable.length)].move;
  }

  const best = scored.filter((entry) => entry.score === bestScore);
  return best[Math.floor(random() * best.length)].move;
}
