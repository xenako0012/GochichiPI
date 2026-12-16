import test from "node:test";
import assert from "node:assert/strict";
import "dotenv/config";
import { pool } from "../src/db.js";
import {
  applyMove,
  chessStatus,
  chooseAiMove,
  findLegalMove,
  initialChessState,
  legalMoves,
  moveNotation,
  type ChessState,
} from "../src/utils/chess.js";

const API_BASE = `http://localhost:${process.env.PORT || 3001}/api`;

/** Juega una secuencia en notación de coordenadas: "e2e4 e7e5 g1f3". */
function playSequence(sequence: string, from: ChessState = initialChessState()): ChessState {
  let state = from;
  for (const token of sequence.trim().split(/\s+/)) {
    const file = (ch: string) => ch.charCodeAt(0) - "a".charCodeAt(0);
    const rank = (ch: string) => 8 - Number(ch);
    const fromSq = rank(token[1]) * 8 + file(token[0]);
    const toSq = rank(token[3]) * 8 + file(token[2]);
    const promotion = token[4] as "q" | "r" | "b" | "n" | undefined;
    const move = findLegalMove(state, fromSq, toSq, promotion);
    assert.ok(move, `Jugada ilegal en la secuencia de prueba: ${token}`);
    state = applyMove(state, move);
  }
  return state;
}

test("Ajedrez: posición inicial y movimientos legales básicos", () => {
  const state = initialChessState();
  assert.equal(legalMoves(state).length, 20);
  assert.equal(chessStatus(state).over, false);

  const afterE4 = playSequence("e2e4");
  assert.equal(afterE4.turn, "b");
  assert.equal(legalMoves(afterE4).length, 20);
  // El peón no puede saltar dos casillas dos veces ni retroceder.
  assert.equal(findLegalMove(afterE4, 36, 28), null);
});

test("Ajedrez: mate del pastor y notación en español", () => {
  const beforeMate = playSequence("e2e4 e7e5 f1c4 b8c6 d1h5 g8f6");
  const mateMove = findLegalMove(beforeMate, 31, 13); // Dh5xf7
  assert.ok(mateMove);
  assert.equal(moveNotation(beforeMate, mateMove), "Dxf7#");
  const status = chessStatus(applyMove(beforeMate, mateMove));
  assert.equal(status.result, "checkmate");
  assert.equal(status.winner, "w");
});

test("Ajedrez: enroque legal e ilegal a través de jaque", () => {
  const castled = playSequence("e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1");
  assert.equal(castled.board[62]?.type, "k"); // rey blanco en g1
  assert.equal(castled.board[61]?.type, "r"); // torre en f1

  // Con una torre negra atacando f1 no se puede enrocar corto.
  const state = initialChessState();
  state.board[61] = null; // f1 libre
  state.board[62] = null; // g1 libre
  state.board[5] = { type: "r", color: "b" }; // torre negra en f8 ataca f1
  state.board[53] = null; // sin peón en f2
  state.board[13] = null; // sin peón negro en f7: la torre ataca f1
  const castle = legalMoves(state).find((move) => move.castle === "K");
  assert.equal(castle, undefined);
});

test("Ajedrez: captura al paso y promoción", () => {
  const enPassant = playSequence("e2e4 a7a6 e4e5 d7d5 e5d6");
  assert.equal(enPassant.board[19]?.type, "p"); // peón blanco en d6
  assert.equal(enPassant.board[27], null); // peón negro de d5 capturado

  const promo = playSequence("a2a4 b7b5 a4b5 a7a6 b5a6 c7c6 a6a7 d7d6 a7b8q");
  assert.equal(promo.board[1]?.type, "q"); // dama blanca en b8
  assert.equal(promo.board[1]?.color, "w");
});

test("Ajedrez: rey ahogado y tablas por material insuficiente", () => {
  const stalemate = initialChessState();
  stalemate.board = Array.from({ length: 64 }, () => null);
  stalemate.board[0] = { type: "k", color: "b" }; // rey negro a8
  stalemate.board[17] = { type: "q", color: "w" }; // dama blanca b6
  stalemate.board[42] = { type: "k", color: "w" }; // rey blanco c3
  stalemate.turn = "b";
  stalemate.positionKeys = ["ahogado"];
  const status = chessStatus(stalemate);
  assert.equal(status.result, "stalemate");
  assert.equal(status.winner, "draw");

  const bareKings = initialChessState();
  bareKings.board = Array.from({ length: 64 }, () => null);
  bareKings.board[4] = { type: "k", color: "b" };
  bareKings.board[60] = { type: "k", color: "w" };
  bareKings.positionKeys = ["reyes"];
  assert.equal(chessStatus(bareKings).result, "draw");
});

test("Ajedrez: la máquina responde con jugadas legales en ambas dificultades", () => {
  for (const difficulty of ["easy", "hard"] as const) {
    let state = playSequence("e2e4");
    const aiMove = chooseAiMove(state, difficulty, () => 0.5);
    assert.ok(aiMove, `La máquina (${difficulty}) debe mover`);
    state = applyMove(state, aiMove);
    assert.equal(state.turn, "w");
    assert.equal(chessStatus(state).over, false);
  }

  // En difícil, la máquina captura una dama gratis.
  const hanging = initialChessState();
  hanging.board[19] = { type: "q", color: "w" }; // dama blanca en d6, atacada por peones
  hanging.board[51] = null; // sin peón blanco en d2
  hanging.turn = "b";
  hanging.positionKeys = ["dama-colgando"];
  const capture = chooseAiMove(hanging, "hard", () => 0.5);
  assert.ok(capture);
  assert.equal(capture.to, 19);
});

test("Integración API + MySQL: partida contra la máquina, jugada ilegal rechazada y rendición con recompensa", async () => {
  const suffix = Date.now().toString(36);
  const username = `TestChess_${suffix}`;
  const email = `testchess_${suffix}@relicpocket.local`;
  const password = "PasswordSegura123";
  let createdUserId: string | null = null;

  try {
    const registerRes = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
    });
    assert.equal(registerRes.status, 201);
    const registerBody = (await registerRes.json()) as {
      token: string;
      user: { id: string; coins: number };
    };
    createdUserId = registerBody.user.id;
    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${registerBody.token}`,
    };

    const selectRes = await fetch(`${API_BASE}/pet/select`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ eggId: "huevo3", petName: "Ajedrecín" }),
    });
    assert.equal(selectRes.status, 201);

    const startRes = await fetch(`${API_BASE}/chess/start`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ difficulty: "easy" }),
    });
    assert.equal(startRes.status, 201);
    const startBody = (await startRes.json()) as {
      match: { id: string; status: string; moves: string[] };
    };
    assert.equal(startBody.match.status, "active");
    const matchId = startBody.match.id;

    // Jugada ilegal: el servidor la rechaza y la partida no cambia.
    const illegalRes = await fetch(`${API_BASE}/chess/${matchId}/move`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ from: "e2", to: "e5" }),
    });
    assert.equal(illegalRes.status, 400);

    // Jugada legal e2-e4: la máquina responde y quedan 2 jugadas registradas.
    const moveRes = await fetch(`${API_BASE}/chess/${matchId}/move`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ from: "e2", to: "e4" }),
    });
    assert.equal(moveRes.status, 200);
    const moveBody = (await moveRes.json()) as {
      match: { status: string; moves: string[]; turn: string };
    };
    assert.equal(moveBody.match.moves.length, 2);
    assert.equal(moveBody.match.moves[0], "e4");
    assert.equal(moveBody.match.turn, "w");

    // La partida activa se puede retomar (persistida en MySQL).
    const activeRes = await fetch(`${API_BASE}/chess/active`, { headers: authHeaders });
    assert.equal(activeRes.status, 200);
    const activeBody = (await activeRes.json()) as { match: { id: string } | null };
    assert.equal(activeBody.match?.id, matchId);

    // Rendición: resultado y recompensa de consolación una sola vez.
    const resignRes = await fetch(`${API_BASE}/chess/${matchId}/resign`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({}),
    });
    assert.equal(resignRes.status, 200);
    const resignBody = (await resignRes.json()) as {
      match: { status: string; winner: string; coinsAwarded: number };
      reward: { coins: number; xp: number } | null;
    };
    assert.equal(resignBody.match.status, "resigned");
    assert.equal(resignBody.match.winner, "black");
    assert.ok((resignBody.reward?.coins ?? 0) > 0);

    const resignAgainRes = await fetch(`${API_BASE}/chess/${matchId}/resign`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({}),
    });
    assert.equal(resignAgainRes.status, 409);

    // La partida quedó guardada en chess_matches con sus jugadas.
    const [rows] = await pool.query(
      `SELECT status, winner, coins_awarded, moves_json FROM chess_matches WHERE id = ?`,
      [matchId],
    );
    const row = (rows as Array<Record<string, unknown>>)[0];
    assert.equal(row.status, "resigned");
    assert.equal(row.winner, "black");
    assert.ok(Number(row.coins_awarded) > 0);
    assert.equal((JSON.parse(String(row.moves_json)) as string[]).length, 2);
  } finally {
    if (createdUserId) {
      await pool.query(`DELETE FROM chess_matches WHERE white_user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pet_care_events WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pets WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pet_upgrades WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM user_settings WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM pocket_inventory WHERE user_id = ?`, [createdUserId]);
      await pool.query(`DELETE FROM users WHERE id = ?`, [createdUserId]);
    }
    await pool.end();
  }
});
