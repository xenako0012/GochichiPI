import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  createHexMatch,
  fetchActiveHexMatch,
  fetchHexMatch,
  getAuthToken,
  joinHexMatch,
  resignHexMatch,
  sendHexMove,
  startHexMatch,
  type HexMatchView,
} from "../services/api";
import { getRealtimeSocket } from "../services/socket";
import {
  HEX_NEUTRAL_COLOR,
  HEX_PIECE_GLYPHS,
  HEX_PIECE_NAMES,
  boardCells,
  cellKey,
  hexCoordName,
  legalMoves,
  type HexPieceType,
  type HexState,
} from "../utils/hexChess";
import { ForestSoundFX } from "../utils/retroSound";
import { useAvisos } from "../components/avisos-context";

/**
 * Ajedrez Hexagonal Relic: modo estrella multijugador para 6 jugadores.
 * Salón propio con código de 6 caracteres (los salones party de 4 no se
 * tocan), servidor autoritativo, bots que rellenan asientos y sustituyen
 * a quien agota su temporizador, y tablero SVG girado para que tu
 * ejército quede abajo. El ajedrez clásico contra la máquina sigue en
 * /minijuegos/ajedrez.
 */

const CELL_COLORS = ["#F5ECD8", "#BFE3D0", "#F2D492"];
const SQRT3 = Math.sqrt(3);

function cellCenter(q: number, r: number, rotationDeg: number): { x: number; y: number } {
  const x = SQRT3 * (q + r / 2);
  const y = 1.5 * r;
  const rad = (rotationDeg * Math.PI) / 180;
  return {
    x: x * Math.cos(rad) - y * Math.sin(rad),
    y: x * Math.sin(rad) + y * Math.cos(rad),
  };
}

function hexPoints(cx: number, cy: number, rotationDeg: number): string {
  const points: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = ((60 * i - 30 + rotationDeg) * Math.PI) / 180;
    points.push(`${(cx + 0.96 * Math.cos(angle)).toFixed(3)},${(cy + 0.96 * Math.sin(angle)).toFixed(3)}`);
  }
  return points.join(" ");
}

export function HexChessPage() {
  const avisos = useAvisos();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const backTo = searchParams.get("from") || "/mascota";
  const codeParam = searchParams.get("code") || "";
  const hasSession = Boolean(getAuthToken());

  const [match, setMatch] = useState<HexMatchView | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(hasSession);
  const [selected, setSelected] = useState<string | null>(null);
  const [fillBots, setFillBots] = useState(true);
  const [turnSeconds, setTurnSeconds] = useState(60);
  const [joinCode, setJoinCode] = useState(codeParam.toUpperCase());
  const [confirmResign, setConfirmResign] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const matchCodeRef = useRef<string | null>(null);

  const applyMatch = useCallback((next: HexMatchView) => {
    setMatch((prev) => {
      if (prev && prev.code === next.code && next.mySeat === null) {
        return { ...next, mySeat: prev.mySeat, isHost: prev.isHost };
      }
      return next;
    });
    setSelected(null);
  }, [setMatch, setSelected]);

  // Al entrar: retoma tu salón/partida o únete con el código del enlace.
  useEffect(() => {
    if (!hasSession) return;
    let cancelled = false;
    const load = async () => {
      try {
        if (codeParam) {
          try {
            const res = await fetchHexMatch(codeParam);
            if (!cancelled) applyMatch(res.match);
            return;
          } catch {
            const res = await joinHexMatch(codeParam);
            if (!cancelled) applyMatch(res.match);
            return;
          }
        }
        const res = await fetchActiveHexMatch();
        if (!cancelled && res.match) applyMatch(res.match);
      } catch {
        // Sin salón previo: se muestra la pantalla de crear/unirse.
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [hasSession, codeParam, applyMatch]);

  // Tiempo real: el servidor difunde el estado completo tras cada cambio.
  const matchCode = match?.code ?? null;
  useEffect(() => {
    matchCodeRef.current = matchCode;
  }, [matchCode]);
  useEffect(() => {
    if (!matchCode) return;
    const socket = getRealtimeSocket();
    if (!socket) return;
    const onUpdated = (payload: { match?: HexMatchView }) => {
      if (payload.match && payload.match.code === matchCodeRef.current) {
        applyMatch(payload.match);
      }
    };
    socket.on("hex:updated", onUpdated);
    socket.emit("hex:subscribe", { code: matchCode });
    return () => {
      socket.off("hex:updated", onUpdated);
      socket.emit("hex:unsubscribe", { code: matchCode });
    };
  }, [matchCode, applyMatch]);

  // Respaldo por sondeo (y resuelve temporizadores vencidos en servidor).
  const matchStatus = match?.status ?? null;
  useEffect(() => {
    if (!matchCode || matchStatus === "finished") return;
    const interval = window.setInterval(() => {
      fetchHexMatch(matchCode)
        .then((res) => applyMatch(res.match))
        .catch(() => {});
    }, 5000);
    return () => window.clearInterval(interval);
  }, [matchCode, matchStatus, applyMatch]);

  // Cuenta atrás del turno.
  useEffect(() => {
    if (matchStatus !== "active") return;
    const interval = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(interval);
  }, [matchStatus]);

  const mySeat = match?.mySeat ?? null;
  const isMyTurn =
    match?.status === "active" && mySeat !== null && match.turnSeat === mySeat;

  const myLegalMoves = useMemo(() => {
    if (!match || !isMyTurn || mySeat === null) return [];
    const state: HexState = {
      pieces: match.pieces.map((piece) => ({
        ...piece,
        type: piece.type as HexPieceType,
      })),
      turnSeat: match.turnSeat,
      alive: match.alive,
      scores: match.scores,
      winnerSeat: match.winnerSeat,
      eliminationOrder: match.eliminationOrder,
      lastMoverSeat: null,
      lastMove: null,
      lastEliminations: [],
      moveCount: match.moves.length,
    };
    return legalMoves(state, mySeat);
  }, [match, isMyTurn, mySeat]);

  const legalTargets = useMemo(() => {
    const targets = new Map<string, { capture: boolean }>();
    if (!selected) return targets;
    for (const move of myLegalMoves) {
      if (cellKey(move.from.q, move.from.r) === selected) {
        targets.set(cellKey(move.to.q, move.to.r), {
          capture: Boolean(move.capturePieceId),
        });
      }
    }
    return targets;
  }, [myLegalMoves, selected]);

  const pieceByCell = useMemo(() => {
    const map = new Map<string, HexMatchView["pieces"][number]>();
    for (const piece of match?.pieces ?? []) map.set(cellKey(piece.q, piece.r), piece);
    return map;
  }, [match]);

  const run = useCallback(
    async (action: () => Promise<{ match: HexMatchView }>) => {
      setBusy(true);
      try {
        const res = await action();
        applyMatch(res.match);
        ForestSoundFX.blip(true);
      } catch (err) {
        avisos.error(
          err instanceof Error ? err.message : "Algo salió mal en el salón hexagonal.",
          "Ajedrez hexagonal",
        );
      } finally {
        setBusy(false);
      }
    },
    [applyMatch, avisos, setBusy],
  );

  const handleCell = (q: number, r: number) => {
    if (!match || busy || !isMyTurn) return;
    const key = cellKey(q, r);
    if (selected && legalTargets.has(key)) {
      const [fromQ, fromR] = selected.split(",").map(Number);
      setSelected(null);
      void run(() => sendHexMove(match.code, { q: fromQ, r: fromR }, { q, r }));
      return;
    }
    const piece = pieceByCell.get(key);
    if (piece && piece.seat === mySeat && !piece.neutral) {
      setSelected(key === selected ? null : key);
    } else {
      setSelected(null);
    }
  };

  const rotation = (mySeat ?? 0) * 60;
  const secondsLeft =
    match?.status === "active" && match.turnDeadline
      ? Math.max(0, Math.ceil((new Date(match.turnDeadline).getTime() - now) / 1000))
      : null;
  const turnPlayer = match?.players[match.turnSeat] ?? null;
  const finished = match?.status === "finished";

  return (
    <div
      className="min-h-screen w-full flex flex-col justify-between p-2 sm:p-4 md:p-5"
      style={{ backgroundColor: "var(--bg-page)", color: "var(--text-main)" }}
    >
      <div
        className="w-full max-w-6xl mx-auto flex-1 flex flex-col rounded-3xl border-[3px] p-2.5 sm:p-4 md:p-5 shadow-[6px_6px_0_var(--border-retro)]"
        style={{
          backgroundColor: "var(--accent-secondary)",
          borderColor: "var(--border-retro)",
        }}
      >
        <header
          className="rounded-2xl border-2 px-3 py-2.5 sm:px-4 flex flex-wrap items-center justify-between gap-2.5 mb-2.5 sm:mb-3"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-retro)" }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/LogoJPN.png"
              alt="Logo de RelicPocket"
              className="h-8 sm:h-10 w-auto object-contain shrink-0 select-none"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent-primary)] text-[var(--accent-text)] font-pixel-ui text-[9px] font-bold">
                  ⬡ AJEDREZ HEXAGONAL
                </span>
                <span className="px-2 py-0.5 rounded border border-[var(--border-retro)] font-pixel-ui text-[9px] font-bold">
                  6 JUGADORES · MULTIJUGADOR
                </span>
                {match && (
                  <span className="px-2 py-0.5 rounded border border-[var(--border-retro)] font-pixel-ui text-[9px] font-bold">
                    SALÓN {match.code}
                  </span>
                )}
              </div>
              <h1 className="font-pixel-title text-xs sm:text-sm md:text-base truncate mt-1">
                Ajedrez Hexagonal Relic
              </h1>
              <p className="text-[11px] sm:text-xs opacity-85 leading-snug">
                Seis ejércitos en un tablero hexagonal de 127 casillas. Elimina a tus rivales
                con jaque mate y sé el último en pie. Toca tu pieza para ver sus movimientos.
              </p>
            </div>
          </div>
          {confirmExit ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate(backTo)}
                className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
              >
                SÍ, SALIR (TU ASIENTO SE GUARDA)
              </button>
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
              >
                SEGUIR AQUÍ
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                match?.status === "active" ? setConfirmExit(true) : navigate(backTo)
              }
              className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
            >
              ✕ SALIR
            </button>
          )}
        </header>

        <main
          className="relative flex-1 rounded-2xl border-[3px] overflow-hidden retro-scanlines p-3 sm:p-5"
          style={{
            backgroundColor: "var(--lcd-screen)",
            color: "var(--lcd-ink)",
            borderColor: "var(--border-retro)",
          }}
        >
          {!hasSession ? (
            <div className="max-w-md mx-auto text-center space-y-3 py-10">
              <p className="font-pixel-title text-sm">Necesitas una cuenta</p>
              <p className="text-sm">
                El Ajedrez Hexagonal guarda la partida y tus recompensas en MySQL y se juega
                contra otras personas, así que hace falta iniciar sesión.
              </p>
              <button
                type="button"
                onClick={() => navigate("/")}
                className="retro-btn px-4 py-2 font-pixel-ui text-[11px] font-bold"
              >
                IR A INICIAR SESIÓN
              </button>
            </div>
          ) : loading ? (
            <p className="text-center py-10 font-pixel-ui text-xs">Cargando tu salón…</p>
          ) : !match ? (
            <div className="max-w-2xl mx-auto space-y-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <section
                  className="rounded-2xl border-2 p-4 space-y-3"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-main)",
                    borderColor: "var(--border-retro)",
                  }}
                >
                  <h2 className="font-pixel-title text-xs">Crear salón de 6</h2>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={fillBots}
                      onChange={(event) => setFillBots(event.target.checked)}
                    />
                    Rellenar asientos vacíos con bots al empezar
                  </label>
                  <label className="block text-sm">
                    Tiempo por turno
                    <select
                      value={turnSeconds}
                      onChange={(event) => setTurnSeconds(Number(event.target.value))}
                      className="block mt-1 w-full rounded border-2 px-2 py-1.5"
                      style={{ borderColor: "var(--border-retro)" }}
                    >
                      {[15, 30, 60, 90, 120].map((seconds) => (
                        <option key={seconds} value={seconds}>
                          {seconds} segundos
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="text-xs opacity-80">
                    Si se agota tu tiempo, un bot juega por ti: nadie queda eliminado por
                    desconectarse y tu asiento se conserva al volver.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => createHexMatch({ fillBots, turnSeconds }))}
                    className="retro-btn px-4 py-2 font-pixel-ui text-[11px] font-bold w-full"
                  >
                    CREAR SALÓN
                  </button>
                </section>

                <section
                  className="rounded-2xl border-2 p-4 space-y-3"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-main)",
                    borderColor: "var(--border-retro)",
                  }}
                >
                  <h2 className="font-pixel-title text-xs">Unirse con código</h2>
                  <label className="block text-sm">
                    Código de 6 caracteres
                    <input
                      value={joinCode}
                      onChange={(event) =>
                        setJoinCode(event.target.value.toUpperCase().slice(0, 6))
                      }
                      placeholder="ABC123"
                      className="block mt-1 w-full rounded border-2 px-2 py-1.5 font-pixel-ui tracking-widest uppercase"
                      style={{ borderColor: "var(--border-retro)" }}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (joinCode.trim().length !== 6) {
                        avisos.aviso(
                          "El código del salón hexagonal tiene 6 caracteres: revisa que lo has escrito entero.",
                          "Código incompleto",
                        );
                        return;
                      }
                      void run(() => joinHexMatch(joinCode.trim()));
                    }}
                    className="retro-btn px-4 py-2 font-pixel-ui text-[11px] font-bold w-full"
                  >
                    UNIRME AL SALÓN
                  </button>
                  <p className="text-xs opacity-80">
                    Comparte el código con hasta 5 amistades. El anfitrión empieza la partida
                    cuando quiera.
                  </p>
                </section>
              </div>

              <section
                className="rounded-2xl border-2 p-4 text-sm space-y-1.5"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-main)",
                  borderColor: "var(--border-retro)",
                }}
              >
                <h2 className="font-pixel-title text-xs">Cómo se juega</h2>
                <p>
                  Cada ejército tiene torre, caballo, rey, dama, alfil y 5 peones. La torre se
                  mueve en las 6 direcciones ortogonales, el alfil en las 6 diagonales, la dama
                  en las 12, el rey un paso en las 12 y el caballo salta. El peón avanza hacia
                  el centro, captura en diagonal, puede dar doble paso inicial y promociona a
                  dama al llegar al borde opuesto. Sin enroque.
                </p>
                <p>
                  No puedes dejar a tu rey en jaque ni capturar reyes. Si al empezar tu turno no
                  tienes jugadas, quedas eliminado (mate o ahogado) y tus piezas quedan
                  neutrales. Puntos por capturas y +10 por eliminación por mate. Ganar da 60
                  monedas y 70 XP; caer eliminado también recompensa según tus puntos.
                </p>
              </section>
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center">
              <div className="hex-board-wrap">
                <div className="flex items-center justify-between text-xs font-bold mb-1.5 gap-2">
                  <span>
                    {match.status === "lobby"
                      ? `Sala de espera · código ${match.code}`
                      : finished
                        ? "Partida terminada"
                        : isMyTurn
                          ? "¡Tu turno!"
                          : `Turno de ${turnPlayer?.displayName ?? "—"} (${turnPlayer?.colorName ?? ""})`}
                  </span>
                  {secondsLeft !== null && (
                    <span aria-label="Segundos restantes del turno">
                      ⏱ {secondsLeft}s
                    </span>
                  )}
                  {match.status === "active" && (
                    <span
                      className="font-pixel-ui text-[9px] opacity-75"
                      title="Los turnos están sincronizados en el servidor para las 6 jugadoras: pausar rompería la sincronización."
                    >
                      ⏸ Sin pausa: turnos sincronizados en servidor
                    </span>
                  )}
                </div>
                <svg
                  viewBox="-12.2 -11.2 24.4 22.4"
                  className="w-full h-auto rounded-xl border-[3px]"
                  style={{
                    borderColor: "var(--border-retro)",
                    backgroundColor: "#EAF6EE",
                    aspectRatio: "24.4 / 22.4",
                  }}
                  role="grid"
                  aria-label="Tablero hexagonal de 6 jugadores"
                >
                  {boardCells().map((cell) => {
                    const key = cellKey(cell.q, cell.r);
                    const piece = pieceByCell.get(key);
                    const center = cellCenter(cell.q, cell.r, rotation);
                    const target = legalTargets.get(key);
                    const isSelected = selected === key;
                    const isLastMove =
                      match.lastMove &&
                      ((match.lastMove.from.q === cell.q && match.lastMove.from.r === cell.r) ||
                        (match.lastMove.to.q === cell.q && match.lastMove.to.r === cell.r));
                    const kingInCheck =
                      piece?.type === "k" &&
                      !piece.neutral &&
                      match.inCheckSeats.includes(piece.seat);
                    const colorIndex = (((cell.q - cell.r) % 3) + 3) % 3;
                    const player = piece ? match.players[piece.seat] : null;
                    return (
                      <g key={key}>
                        <polygon
                          points={hexPoints(center.x, center.y, rotation)}
                          fill={
                            kingInCheck
                              ? "#E86A92"
                              : isSelected
                                ? "#F2C14E"
                                : CELL_COLORS[colorIndex]
                          }
                          stroke={isLastMove ? "#C74322" : "#2D1E16"}
                          strokeWidth={isLastMove ? 0.09 : 0.035}
                          onClick={() => handleCell(cell.q, cell.r)}
                          style={{
                            cursor: isMyTurn && !busy ? "pointer" : "default",
                          }}
                          role="gridcell"
                          aria-label={`${hexCoordName(cell)}${
                            piece
                              ? `, ${HEX_PIECE_NAMES[piece.type as HexPieceType]} ${
                                  piece.neutral ? "neutral" : (player?.colorName ?? "")
                                }`
                              : ""
                          }${target ? ", movimiento legal" : ""}`}
                        >
                          <title>
                            {hexCoordName(cell)}
                            {piece
                              ? ` · ${HEX_PIECE_NAMES[piece.type as HexPieceType]} ${
                                  piece.neutral ? "neutral" : (player?.displayName ?? "")
                                }`
                              : ""}
                          </title>
                        </polygon>
                        {target && (
                          <circle
                            cx={center.x}
                            cy={center.y}
                            r={target.capture ? 0.78 : 0.24}
                            fill={target.capture ? "none" : "rgba(199,67,34,0.55)"}
                            stroke={target.capture ? "#C74322" : "none"}
                            strokeWidth={target.capture ? 0.09 : 0}
                            pointerEvents="none"
                          />
                        )}
                        {piece && (
                          <text
                            x={center.x}
                            y={center.y}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="1.25"
                            fill={piece.neutral ? HEX_NEUTRAL_COLOR : (player?.color ?? "#2D1E16")}
                            stroke="#2D1E16"
                            strokeWidth="0.045"
                            style={{ paintOrder: "stroke", pointerEvents: "none" }}
                            opacity={piece.neutral ? 0.75 : 1}
                          >
                            {HEX_PIECE_GLYPHS[piece.type as HexPieceType]}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
                <p className="text-[11px] mt-1.5 opacity-85">
                  Tu ejército ({mySeat !== null ? match.players[mySeat].colorName : "—"}) queda
                  abajo. Las piezas grises son neutrales: se pueden capturar, pero no atacan.
                </p>
              </div>

              <aside className="w-full max-w-[min(94vw,560px)] lg:max-w-xs space-y-3">
                <section
                  className="rounded-2xl border-2 p-3"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-main)",
                    borderColor: "var(--border-retro)",
                  }}
                >
                  <p className="font-pixel-ui text-[10px] font-bold mb-2">
                    JUGADORES · SALÓN {match.code}
                  </p>
                  <ul className="space-y-1.5 text-sm">
                    {match.players.map((player) => (
                      <li
                        key={player.seat}
                        className="flex items-center justify-between gap-2 rounded px-2 py-1"
                        style={{
                          backgroundColor:
                            match.status === "active" && match.turnSeat === player.seat
                              ? "rgba(242,193,78,0.45)"
                              : "transparent",
                          opacity: player.empty || !player.alive ? 0.65 : 1,
                        }}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            aria-hidden="true"
                            className="inline-block w-3.5 h-3.5 rounded-full border border-black/40 shrink-0"
                            style={{ backgroundColor: player.color }}
                          />
                          <span className="truncate font-semibold">
                            {player.empty
                              ? `Asiento ${player.colorName} libre`
                              : player.displayName}
                            {player.seat === mySeat ? " (tú)" : ""}
                            {player.isHost ? " 👑" : ""}
                            {player.isBot ? " 🤖" : ""}
                          </span>
                        </span>
                        <span className="text-xs font-bold shrink-0">
                          {player.empty
                            ? "—"
                            : match.status === "lobby"
                              ? "esperando"
                              : player.alive
                                ? `${player.score} pts`
                                : `💀 ${player.score} pts`}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {match.status === "lobby" && (
                    <div className="space-y-2 pt-2">
                      <p className="text-xs">
                        Comparte el código <strong>{match.code}</strong> para que se unan hasta
                        5 personas más.
                        {match.fillBots
                          ? " Los asientos vacíos los ocuparán bots al empezar."
                          : " Este salón no rellena con bots: hacen falta 6 personas."}
                      </p>
                      {match.isHost ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void run(() => startHexMatch(match.code))}
                          className="retro-btn px-4 py-2 font-pixel-ui text-[11px] font-bold w-full"
                        >
                          EMPEZAR PARTIDA
                        </button>
                      ) : (
                        <p className="text-xs font-semibold">
                          Esperando a que el anfitrión empiece…
                        </p>
                      )}
                    </div>
                  )}

                  {match.status === "active" && (
                    <div className="space-y-2 pt-2">
                      <p className="text-xs">
                        {isMyTurn
                          ? match.inCheckSeats.includes(mySeat ?? -1)
                            ? "¡Estás en jaque! Defiende a tu rey."
                            : "Toca una de tus piezas y luego la casilla destino."
                          : `Esperando a ${turnPlayer?.displayName ?? "—"}. Si se agota su tiempo (${match.turnSeconds}s), un bot juega por ese asiento.`}
                      </p>
                      {mySeat !== null && match.alive[mySeat] ? (
                        confirmResign ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setConfirmResign(false);
                                void run(() => resignHexMatch(match.code));
                              }}
                              className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                            >
                              SÍ, RENDIRME
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmResign(false)}
                              className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                            >
                              SEGUIR JUGANDO
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmResign(true)}
                            className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                          >
                            🏳️ RENDIRSE
                          </button>
                        )
                      ) : (
                        <p className="text-xs font-semibold">
                          Estás eliminado: puedes seguir mirando la partida. Tu recompensa ya
                          se entregó según tus puntos.
                        </p>
                      )}
                    </div>
                  )}

                  {finished && match.ranking && (
                    <div className="space-y-2 pt-2" role="status">
                      <p className="font-pixel-title text-xs text-center">
                        🏆 Gana {match.players[match.winnerSeat ?? 0]?.displayName}
                      </p>
                      <ol className="text-sm space-y-1">
                        {match.ranking.map((seat, index) => {
                          const player = match.players[seat];
                          return (
                            <li key={seat} className="flex justify-between gap-2">
                              <span>
                                {index + 1}.{" "}
                                <span style={{ color: player.color }}>⬡</span>{" "}
                                {player.displayName}
                                {seat === mySeat ? " (tú)" : ""}
                              </span>
                              <span className="font-bold">
                                {player.score} pts
                                {!player.isBot && player.coinsAwarded > 0
                                  ? ` · +${player.coinsAwarded} 🪙 +${player.xpAwarded} XP`
                                  : ""}
                              </span>
                            </li>
                          );
                        })}
                      </ol>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setMatch(null)}
                          className="retro-btn px-4 py-2 font-pixel-ui text-[10px] font-bold"
                        >
                          OTRO SALÓN
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(backTo)}
                          className="retro-btn px-4 py-2 font-pixel-ui text-[10px] font-bold"
                        >
                          VOLVER
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                <section
                  className="rounded-2xl border-2 p-3"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-main)",
                    borderColor: "var(--border-retro)",
                  }}
                >
                  <p className="font-pixel-ui text-[10px] font-bold mb-1.5">
                    HISTORIAL DE JUGADAS
                  </p>
                  {match.moves.length === 0 ? (
                    <p className="text-xs opacity-80">
                      Aún no hay jugadas. Mueve primero el asiento Terracota.
                    </p>
                  ) : (
                    <ol className="text-xs space-y-0.5 max-h-52 overflow-y-auto">
                      {match.moves.map((move, index) => (
                        <li key={index}>{move}</li>
                      ))}
                    </ol>
                  )}
                </section>
              </aside>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default HexChessPage;
