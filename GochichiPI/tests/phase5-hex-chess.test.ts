import test from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import { io, type Socket } from "socket.io-client";
import { pool } from "../src/db.js";
import {
  HEX_SEAT_COLORS,
  applyHexMove,
  boardCells,
  chooseHexBotMove,
  findLegalMove,
  initialHexState,
  isKingInCheck,
  legalMoves,
  pawnForward,
  resignHexSeat,
  rotate60,
  type HexPiece,
  type HexPieceType,
  type HexState,
} from "../src/utils/hexChess.js";

const API_BASE = `http://localhost:${process.env.PORT || 3001}/api`;
const SOCKET_BASE = `http://localhost:${process.env.PORT || 3001}`;

/** Estado artificial con solo los asientos vivos indicados. */
function makeState(
  specs: { type: HexPieceType; seat: number; q: number; r: number; neutral?: boolean; moved?: boolean }[],
  aliveSeats: number[],
  turnSeat: number,
): HexState {
  const pieces: HexPiece[] = specs.map((spec, index) => ({
    id: `test-${index}`,
    type: spec.type,
    seat: spec.seat,
    q: spec.q,
    r: spec.r,
    neutral: spec.neutral ?? false,
    moved: spec.moved ?? true,
  }));
  return {
    pieces,
    turnSeat,
    alive: Array.from({ length: 6 }, (_, seat) => aliveSeats.includes(seat)),
    scores: Array.from({ length: 6 }, () => 0),
    winnerSeat: null,
    eliminationOrder: [],
    lastMoverSeat: null,
    lastMove: null,
    lastEliminations: [],
    moveCount: 0,
  };
}

function movesFrom(state: HexState, seat: number, q: number, r: number) {
  return legalMoves(state, seat).filter((move) => move.from.q === q && move.from.r === r);
}

test("Hexagonal: tablero de 127 casillas y ejércitos simétricos sin colisiones", () => {
  assert.equal(boardCells().length, 127);
  const state = initialHexState();
  assert.equal(state.pieces.length, 60);
  const occupied = new Set(state.pieces.map((piece) => `${piece.q},${piece.r}`));
  assert.equal(occupied.size, 60, "ninguna casilla compartida entre ejércitos");

  for (let seat = 0; seat < 6; seat += 1) {
    const army = state.pieces.filter((piece) => piece.seat === seat);
    assert.equal(army.length, 10);
    assert.equal(army.filter((piece) => piece.type === "p").length, 5);
    for (const type of ["r", "n", "k", "q", "b"] as const) {
      assert.equal(army.filter((piece) => piece.type === type).length, 1);
    }
    // Simetría total: rotar el ejército 0 da el ejército de cada asiento.
    const rotated = state.pieces
      .filter((piece) => piece.seat === 0)
      .map((piece) => {
        const pos = rotate60(piece, seat);
        return `${piece.type}@${pos.q},${pos.r}`;
      })
      .sort();
    const actual = army.map((piece) => `${piece.type}@${piece.q},${piece.r}`).sort();
    assert.deepEqual(actual, rotated);
    // Nadie empieza en jaque y todos tienen jugadas.
    assert.equal(isKingInCheck(state, seat), false);
    assert.ok(legalMoves(state, seat).length > 0);
    // Ninguna dama nace capturable: la captura inicial más valiosa es la torre.
    const initialCaptures = legalMoves(state, seat).filter((move) => move.captureType);
    assert.ok(initialCaptures.every((move) => move.captureType !== "q"));
  }
  assert.equal(HEX_SEAT_COLORS.length, 6);
});

test("Hexagonal: movimientos de torre, alfil, dama, rey y caballo en tablero vacío", () => {
  // Reyes fuera de las líneas ortogonales/diagonales del centro.
  const kings: { type: HexPieceType; seat: number; q: number; r: number }[] = [
    { type: "k", seat: 0, q: -6, r: 2 },
    { type: "k", seat: 1, q: 6, r: -2 },
  ];
  const cases: { type: HexPieceType; expected: number }[] = [
    { type: "r", expected: 36 }, // 6 direcciones ortogonales × 6 pasos
    { type: "b", expected: 18 }, // 6 diagonales × 3 pasos hasta el borde
    { type: "q", expected: 54 },
    { type: "k", expected: 12 },
    { type: "n", expected: 12 },
  ];
  for (const { type, expected } of cases) {
    const specs =
      type === "k"
        ? [{ type, seat: 0, q: 0, r: 0 }, kings[1]]
        : [...kings, { type, seat: 0, q: 0, r: 0 }];
    const state = makeState(specs, [0, 1], 0);
    assert.equal(
      movesFrom(state, 0, 0, 0).length,
      expected,
      `${type} en el centro debe tener ${expected} destinos`,
    );
  }
});

test("Hexagonal: peón avanza, doble paso inicial, captura diagonal y promoción", () => {
  const state = initialHexState();
  // Peón central del asiento 0 en (-3,5): avanza hacia el centro (0,-1).
  const forward = pawnForward(0);
  assert.deepEqual(forward, { q: 0, r: -1 });
  const pawnMoves = movesFrom(state, 0, -3, 5);
  assert.ok(pawnMoves.some((move) => move.to.q === -3 && move.to.r === 4));
  assert.ok(
    pawnMoves.some((move) => move.to.q === -3 && move.to.r === 3),
    "doble paso inicial",
  );

  // Tras mover, ya no hay doble paso.
  const afterDouble = applyHexMove(
    state,
    findLegalMove(state, 0, { q: -3, r: 5 }, { q: -3, r: 3 })!,
  );
  const movedPawn = afterDouble.pieces.find((piece) => piece.q === -3 && piece.r === 3);
  assert.equal(movedPawn?.moved, true);

  // Captura solo en las 2 diagonales delanteras, nunca de frente.
  const captureState = makeState(
    [
      { type: "k", seat: 0, q: -6, r: 6 },
      { type: "k", seat: 1, q: 6, r: -6 },
      { type: "p", seat: 0, q: 0, r: 2, moved: true },
      { type: "p", seat: 1, q: 1, r: 0 }, // diagonal delantera (1,-2)
      { type: "p", seat: 1, q: -1, r: 1 }, // diagonal delantera (-1,-1)
      { type: "p", seat: 1, q: 0, r: 1 }, // de frente: bloquea, no se captura
    ],
    [0, 1],
    0,
  );
  const captures = movesFrom(captureState, 0, 0, 2).filter((move) => move.capturePieceId);
  assert.equal(captures.length, 2);
  assert.equal(
    movesFrom(captureState, 0, 0, 2).some((move) => move.to.q === 0 && move.to.r === 1),
    false,
  );

  // Promoción automática a dama al llegar a la proyección del borde opuesto.
  const promoState = makeState(
    [
      { type: "k", seat: 0, q: -6, r: 6 },
      { type: "k", seat: 1, q: 6, r: -6 },
      { type: "p", seat: 0, q: -3, r: -1, moved: true },
    ],
    [0, 1],
    0,
  );
  const promoMove = findLegalMove(promoState, 0, { q: -3, r: -1 }, { q: -3, r: -2 });
  assert.ok(promoMove);
  assert.equal(promoMove.promotion, true);
  const promoted = applyHexMove(promoState, promoMove);
  assert.equal(
    promoted.pieces.find((piece) => piece.q === -3 && piece.r === -2)?.type,
    "q",
  );
});

test("Hexagonal: jaque y jugada ilegal que expone al rey (pieza clavada)", () => {
  // Torre del asiento 0 clavada delante de su rey por una torre rival.
  const state = makeState(
    [
      { type: "k", seat: 0, q: 0, r: 6 },
      { type: "r", seat: 0, q: 0, r: 5 },
      { type: "k", seat: 1, q: 6, r: -6 },
      { type: "r", seat: 1, q: 0, r: 0 },
    ],
    [0, 1],
    0,
  );
  assert.equal(isKingInCheck(state, 0), false);
  const rookMoves = movesFrom(state, 0, 0, 5);
  assert.ok(rookMoves.length > 0);
  assert.ok(
    rookMoves.every((move) => move.to.q === 0),
    "la torre clavada solo puede moverse por la columna que protege al rey",
  );
  assert.ok(
    rookMoves.some((move) => move.to.q === 0 && move.to.r === 0 && move.captureType === "r"),
    "puede capturar a la torre que la clava",
  );

  // Sin la torre defensora, el rey estaría en jaque.
  const exposed = makeState(
    [
      { type: "k", seat: 0, q: 0, r: 6 },
      { type: "k", seat: 1, q: 6, r: -6 },
      { type: "r", seat: 1, q: 0, r: 0 },
    ],
    [0, 1],
    0,
  );
  assert.equal(isKingInCheck(exposed, 0), true);

  // Prohibido capturar reyes.
  const kingHunt = makeState(
    [
      { type: "k", seat: 0, q: -6, r: 6 },
      { type: "q", seat: 0, q: 0, r: 0 },
      { type: "k", seat: 1, q: 0, r: -3 },
    ],
    [0, 1],
    0,
  );
  assert.equal(
    movesFrom(kingHunt, 0, 0, 0).some((move) => move.to.q === 0 && move.to.r === -3),
    false,
  );
});

test("Hexagonal: jaque mate elimina, piezas neutrales, bonus y ganador", () => {
  // Dama a (0,-4) da mate al rey de (0,-6): escapes cubiertos por
  // torre (-2,-3) y alfil (-3,-5); el peón de la esquina no puede mover.
  const state = makeState(
    [
      { type: "k", seat: 0, q: 0, r: 6 },
      { type: "q", seat: 0, q: 1, r: -3 },
      { type: "r", seat: 0, q: -2, r: -3 },
      { type: "b", seat: 0, q: -3, r: -5 },
      { type: "k", seat: 1, q: 0, r: -6 },
      { type: "p", seat: 1, q: 6, r: -6 },
      { type: "p", seat: 2, q: 5, r: -6, neutral: true },
    ],
    [0, 1],
    0,
  );
  const mateMove = findLegalMove(state, 0, { q: 1, r: -3 }, { q: 0, r: -4 });
  assert.ok(mateMove);
  const after = applyHexMove(state, mateMove);
  assert.equal(after.alive[1], false);
  assert.equal(after.winnerSeat, 0);
  assert.deepEqual(after.eliminationOrder, [1]);
  assert.equal(after.scores[0], 10, "bonus de eliminación por mate");
  assert.equal(after.lastEliminations[0]?.reason, "mate");
  assert.equal(after.lastEliminations[0]?.bonusSeat, 0);
  // El rey eliminado se retira; su peón queda neutral y capturable.
  assert.equal(after.pieces.some((piece) => piece.seat === 1 && piece.type === "k"), false);
  const neutralPawn = after.pieces.find((piece) => piece.seat === 1 && piece.type === "p");
  assert.equal(neutralPawn?.neutral, true);
});

test("Hexagonal: ahogado elimina sin bonus y la rotación salta eliminados", () => {
  // Rey de (0,-6) sin jugadas pero sin jaque tras D(2,-4)->(1,-4).
  const state = makeState(
    [
      { type: "k", seat: 0, q: 0, r: 6 },
      { type: "q", seat: 0, q: 2, r: -4 },
      { type: "r", seat: 0, q: -2, r: -3 },
      { type: "b", seat: 0, q: -3, r: -5 },
      { type: "n", seat: 0, q: 2, r: -6 },
      { type: "k", seat: 1, q: 0, r: -6 },
      { type: "p", seat: 1, q: 6, r: -6 },
      { type: "p", seat: 2, q: 5, r: -6, neutral: true },
      { type: "k", seat: 2, q: -6, r: 0 },
    ],
    [0, 1, 2],
    0,
  );
  const move = findLegalMove(state, 0, { q: 2, r: -4 }, { q: 1, r: -4 });
  assert.ok(move);
  const after = applyHexMove(state, move);
  assert.equal(after.alive[1], false);
  assert.equal(after.lastEliminations[0]?.reason, "ahogado");
  assert.equal(after.scores[0], 0, "ahogado no da bonus de eliminación");
  assert.equal(after.winnerSeat, null);
  assert.equal(after.turnSeat, 2, "el turno salta al eliminado y pasa al asiento 2");

  // Rendición: eliminación voluntaria con piezas neutrales.
  const resigned = resignHexSeat(after, 2);
  assert.equal(resigned.alive[2], false);
  assert.equal(resigned.winnerSeat, 0);
  assert.equal(
    resigned.pieces.find((piece) => piece.seat === 2 && piece.type === "k"),
    undefined,
  );
});

test("Hexagonal: el bot devuelve jugadas legales y captura material", () => {
  let state = initialHexState();
  for (let i = 0; i < 24; i += 1) {
    const move = chooseHexBotMove(state, state.turnSeat, () => 0.5);
    assert.ok(move, `el bot del asiento ${state.turnSeat} debe mover`);
    assert.ok(
      findLegalMove(state, state.turnSeat, move.from, move.to),
      "la jugada del bot debe ser legal",
    );
    state = applyHexMove(state, move);
    if (state.winnerSeat !== null) break;
  }

  // Dama gratis delante: el bot la captura.
  const hanging = makeState(
    [
      { type: "k", seat: 0, q: -6, r: 6 },
      { type: "r", seat: 0, q: 0, r: 3 },
      { type: "k", seat: 1, q: 6, r: -6 },
      { type: "q", seat: 1, q: 0, r: 0 },
    ],
    [0, 1],
    0,
  );
  const capture = chooseHexBotMove(hanging, 0, () => 0.5);
  assert.ok(capture);
  assert.equal(capture.captureType, "q");
});

interface RegisteredUser {
  token: string;
  id: string;
  headers: Record<string, string>;
}

async function registerTestUser(label: string): Promise<RegisteredUser> {
  const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: `${label}_${suffix}`,
      email: `${label.toLowerCase()}_${suffix}@relicpocket.local`,
      password: "PasswordSegura123",
    }),
  });
  assert.equal(res.status, 201, `registro de ${label}`);
  const body = (await res.json()) as { token: string; user: { id: string } };
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${body.token}`,
  };
  const petRes = await fetch(`${API_BASE}/pet/select`, {
    method: "POST",
    headers,
    body: JSON.stringify({ eggId: "huevo1", petName: "Hexi" }),
  });
  assert.equal(petRes.status, 201);
  return { token: body.token, id: body.user.id, headers };
}

async function cleanupUser(userId: string): Promise<void> {
  const [matches] = await pool.query(
    `SELECT match_id FROM hex_chess_players WHERE user_id = ?`,
    [userId],
  );
  for (const row of matches as { match_id: string }[]) {
    await pool.query(`DELETE FROM hex_chess_matches WHERE id = ?`, [row.match_id]);
  }
  await pool.query(`DELETE FROM pet_care_events WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM pets WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM pet_upgrades WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM user_settings WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM pocket_inventory WHERE user_id = ?`, [userId]);
  await pool.query(`DELETE FROM users WHERE id = ?`, [userId]);
}

test("Integración API + MySQL + Socket.IO: salón de 6, dos humanos, bots y recompensa única", async () => {
  const host = await registerTestUser("TestHexHost");
  const guest = await registerTestUser("TestHexGuest");
  let socket: Socket | null = null;

  try {
    // Crear salón: código de 6, anfitrión en el asiento 0.
    const createRes = await fetch(`${API_BASE}/hex-chess/create`, {
      method: "POST",
      headers: host.headers,
      body: JSON.stringify({ fillBots: true, turnSeconds: 60 }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as {
      match: { code: string; status: string; mySeat: number; players: unknown[] };
    };
    const code = created.match.code;
    assert.equal(code.length, 6);
    assert.equal(created.match.status, "lobby");
    assert.equal(created.match.mySeat, 0);

    // Unirse por código: asiento 1.
    const joinRes = await fetch(`${API_BASE}/hex-chess/join`, {
      method: "POST",
      headers: guest.headers,
      body: JSON.stringify({ code }),
    });
    assert.equal(joinRes.status, 200);
    const joined = (await joinRes.json()) as { match: { mySeat: number } };
    assert.equal(joined.match.mySeat, 1);

    // Solo el anfitrión puede empezar.
    const guestStartRes = await fetch(`${API_BASE}/hex-chess/${code}/start`, {
      method: "POST",
      headers: guest.headers,
      body: JSON.stringify({}),
    });
    assert.equal(guestStartRes.status, 403);

    // Socket del invitado suscrito al salón antes de empezar.
    socket = io(SOCKET_BASE, { auth: { token: guest.token } });
    const socketUpdates: { status: string; moves: string[] }[] = [];
    socket.on("hex:updated", (payload: { match: { status: string; moves: string[] } }) => {
      socketUpdates.push(payload.match);
    });
    await new Promise<void>((resolve, reject) => {
      socket!.on("connect", () => resolve());
      socket!.on("connect_error", reject);
      setTimeout(() => reject(new Error("timeout conectando socket")), 5000);
    });
    socket.emit("hex:subscribe", { code });
    await new Promise((resolve) => setTimeout(resolve, 400));

    // Empezar: asientos 2-5 rellenados con bots.
    const startRes = await fetch(`${API_BASE}/hex-chess/${code}/start`, {
      method: "POST",
      headers: host.headers,
      body: JSON.stringify({}),
    });
    assert.equal(startRes.status, 200);
    const started = (await startRes.json()) as {
      match: {
        status: string;
        turnSeat: number;
        pieces: unknown[];
        players: { isBot: boolean; empty: boolean }[];
        legalMoves: { from: { q: number; r: number }; to: { q: number; r: number } }[];
      };
    };
    assert.equal(started.match.status, "active");
    assert.equal(started.match.turnSeat, 0);
    assert.equal(started.match.pieces.length, 60);
    assert.equal(started.match.players.filter((player) => player.isBot).length, 4);
    assert.ok(started.match.legalMoves.length > 0);

    // Jugada ilegal rechazada (el rey no puede saltar al centro).
    const illegalRes = await fetch(`${API_BASE}/hex-chess/${code}/move`, {
      method: "POST",
      headers: host.headers,
      body: JSON.stringify({ from: { q: -3, r: 6 }, to: { q: 0, r: 0 } }),
    });
    assert.equal(illegalRes.status, 400);

    // Fuera de turno: el invitado no puede mover todavía.
    const outOfTurnRes = await fetch(`${API_BASE}/hex-chess/${code}/move`, {
      method: "POST",
      headers: guest.headers,
      body: JSON.stringify({ from: { q: 2, r: 3 }, to: { q: 1, r: 3 } }),
    });
    assert.equal(outOfTurnRes.status, 409);

    // Jugada legal del anfitrión (primera de las legales que da el servidor).
    const firstMove = started.match.legalMoves[0];
    const moveRes = await fetch(`${API_BASE}/hex-chess/${code}/move`, {
      method: "POST",
      headers: host.headers,
      body: JSON.stringify({ from: firstMove.from, to: firstMove.to }),
    });
    assert.equal(moveRes.status, 200);
    const afterHost = (await moveRes.json()) as {
      match: { turnSeat: number; moves: string[] };
    };
    assert.equal(afterHost.match.turnSeat, 1);

    // Ambos humanos ven el mismo estado persistido.
    const hostViewRes = await fetch(`${API_BASE}/hex-chess/${code}`, {
      headers: host.headers,
    });
    const guestViewRes = await fetch(`${API_BASE}/hex-chess/${code}`, {
      headers: guest.headers,
    });
    const hostView = (await hostViewRes.json()) as {
      match: { moves: string[]; pieces: unknown[]; mySeat: number };
    };
    const guestView = (await guestViewRes.json()) as {
      match: {
        moves: string[];
        pieces: unknown[];
        mySeat: number;
        legalMoves: { from: { q: number; r: number }; to: { q: number; r: number } }[];
      };
    };
    assert.deepEqual(guestView.match.moves, hostView.match.moves);
    assert.deepEqual(guestView.match.pieces, hostView.match.pieces);
    assert.equal(guestView.match.mySeat, 1);
    assert.ok(guestView.match.legalMoves.length > 0);

    // El socket recibió difusiones del salón.
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.ok(socketUpdates.length >= 2, "hex:updated debe difundir el estado");
    assert.ok(socketUpdates.some((update) => update.status === "active"));

    // Jugada del invitado; después los 4 bots juegan en cadena y el
    // turno vuelve al anfitrión con 6 jugadas de la ronda registradas.
    const guestMove = guestView.match.legalMoves[0];
    const guestMoveRes = await fetch(`${API_BASE}/hex-chess/${code}/move`, {
      method: "POST",
      headers: guest.headers,
      body: JSON.stringify({ from: guestMove.from, to: guestMove.to }),
    });
    assert.equal(guestMoveRes.status, 200);

    let roundView: { turnSeat: number; moves: string[]; status: string } | null = null;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const res = await fetch(`${API_BASE}/hex-chess/${code}`, { headers: host.headers });
      const body = (await res.json()) as {
        match: { turnSeat: number; moves: string[]; status: string };
      };
      roundView = body.match;
      if (roundView.turnSeat === 0 && roundView.moves.length >= 7) break;
    }
    assert.ok(roundView);
    assert.equal(roundView.turnSeat, 0, "tras los bots vuelve el turno al anfitrión");
    assert.ok(roundView.moves.length >= 7, "1 aviso inicial + 6 jugadas de la ronda");

    // Temporizador vencido: al consultar, un bot juega por el humano.
    await pool.query(
      `UPDATE hex_chess_matches SET turn_deadline = NOW() - INTERVAL 5 SECOND WHERE code = ?`,
      [code],
    );
    const timeoutRes = await fetch(`${API_BASE}/hex-chess/${code}`, {
      headers: host.headers,
    });
    const timeoutView = (await timeoutRes.json()) as {
      match: { turnSeat: number; moves: string[] };
    };
    assert.notEqual(timeoutView.match.turnSeat, 0, "el turno vencido se resolvió");
    assert.ok(
      timeoutView.match.moves.some((move) => move.includes("bot por tiempo")),
      "queda registrado que el bot jugó por tiempo",
    );

    // Final forzado en BD (solo quedan los dos humanos vivos) para probar
    // la recompensa una sola vez: el invitado se rinde y gana el anfitrión.
    const [matchRows] = await pool.query(
      `SELECT id, state_json FROM hex_chess_matches WHERE code = ?`,
      [code],
    );
    const matchRow = (matchRows as { id: string; state_json: string }[])[0];
    const forcedState = JSON.parse(matchRow.state_json) as HexState;
    forcedState.alive = [true, true, false, false, false, false];
    forcedState.eliminationOrder = [2, 3, 4, 5];
    forcedState.turnSeat = 1;
    forcedState.winnerSeat = null;
    forcedState.scores = [12, 5, 0, 0, 0, 0];
    await pool.query(
      `UPDATE hex_chess_matches
       SET state_json = ?, turn_seat = 1, turn_deadline = NOW() + INTERVAL 120 SECOND
       WHERE id = ?`,
      [JSON.stringify(forcedState), matchRow.id],
    );

    const [coinsBefore] = await pool.query(`SELECT id, coins FROM users WHERE id IN (?, ?)`, [
      host.id,
      guest.id,
    ]);
    const coinsMap = new Map(
      (coinsBefore as { id: string; coins: number }[]).map((row) => [row.id, row.coins]),
    );

    const resignRes = await fetch(`${API_BASE}/hex-chess/${code}/resign`, {
      method: "POST",
      headers: guest.headers,
      body: JSON.stringify({}),
    });
    assert.equal(resignRes.status, 200);
    const finished = (await resignRes.json()) as {
      match: {
        status: string;
        winnerSeat: number;
        ranking: number[];
        players: { coinsAwarded: number; xpAwarded: number }[];
      };
    };
    assert.equal(finished.match.status, "finished");
    assert.equal(finished.match.winnerSeat, 0);
    assert.deepEqual(finished.match.ranking.slice(0, 2), [0, 1]);
    assert.equal(finished.match.players[0].coinsAwarded, 60);
    assert.equal(finished.match.players[0].xpAwarded, 70);
    assert.equal(finished.match.players[1].coinsAwarded, 13); // 8 + 5 puntos
    assert.ok(finished.match.players[1].xpAwarded > 0);

    // Reconsultar no vuelve a entregar recompensas.
    await fetch(`${API_BASE}/hex-chess/${code}`, { headers: host.headers });
    await fetch(`${API_BASE}/hex-chess/${code}`, { headers: guest.headers });
    const [coinsAfter] = await pool.query(`SELECT id, coins FROM users WHERE id IN (?, ?)`, [
      host.id,
      guest.id,
    ]);
    for (const row of coinsAfter as { id: string; coins: number }[]) {
      const expected = (coinsMap.get(row.id) ?? 0) + (row.id === host.id ? 60 : 13);
      assert.equal(row.coins, expected, "recompensa entregada exactamente una vez");
    }

    // Rendirse otra vez ya no es posible.
    const resignAgainRes = await fetch(`${API_BASE}/hex-chess/${code}/resign`, {
      method: "POST",
      headers: guest.headers,
      body: JSON.stringify({}),
    });
    assert.equal(resignAgainRes.status, 409);
  } finally {
    socket?.disconnect();
    await cleanupUser(host.id);
    await cleanupUser(guest.id);
    await pool.end();
  }
});
