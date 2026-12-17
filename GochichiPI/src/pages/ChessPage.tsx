import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  fetchActiveChessMatch,
  getAuthToken,
  resignChessMatch,
  sendChessMove,
  startChessMatch,
  type ChessMatchView,
  type ChessReward,
} from "../services/api";
import { ForestSoundFX } from "../utils/retroSound";
import { useAvisos } from "../components/avisos-context";

/**
 * Ajedrez Relic: ventana consola propia dentro de la aplicación.
 * Juegas con blancas contra la máquina (fácil o difícil); el servidor valida
 * cada jugada, responde por la máquina y guarda la partida en MySQL, así que
 * puedes salir y retomarla donde la dejaste.
 */

const GLYPHS: Record<string, { w: string; b: string; name: string }> = {
  k: { w: "♔", b: "♚", name: "rey" },
  q: { w: "♕", b: "♛", name: "dama" },
  r: { w: "♖", b: "♜", name: "torre" },
  b: { w: "♗", b: "♝", name: "alfil" },
  n: { w: "♘", b: "♞", name: "caballo" },
  p: { w: "♙", b: "♟", name: "peón" },
};

const squareName = (index: number): string =>
  `${"abcdefgh"[index % 8]}${8 - Math.floor(index / 8)}`;

export function ChessPage() {
  const avisos = useAvisos();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const backTo = searchParams.get("from") || "/mascota";
  const hasSession = Boolean(getAuthToken());

  const [match, setMatch] = useState<ChessMatchView | null>(null);
  const [difficulty, setDifficulty] = useState<"easy" | "hard">("easy");
  const [selected, setSelected] = useState<string | null>(null);
  const [promotionChoice, setPromotionChoice] = useState<{ from: string; to: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(hasSession);
  const [reward, setReward] = useState<ChessReward | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!hasSession) return;
    let cancelled = false;
    fetchActiveChessMatch()
      .then((res) => {
        if (!cancelled && res.match) {
          setMatch(res.match);
          setDifficulty(res.match.difficulty);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasSession]);

  const legalTargets = useMemo(() => {
    if (!match || !selected) return new Map<string, { capture: boolean; promotion: boolean }>();
    const targets = new Map<string, { capture: boolean; promotion: boolean }>();
    for (const move of match.legalMoves) {
      if (move.from === selected) {
        targets.set(move.to, { capture: move.capture, promotion: Boolean(move.promotion) });
      }
    }
    return targets;
  }, [match, selected]);

  const capturedByWhite = useMemo(() => {
    if (!match) return [];
    const initial: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const remaining: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    for (const piece of match.board) {
      if (piece?.color === "b" && piece.type !== "k") remaining[piece.type] += 1;
    }
    return Object.keys(initial).flatMap((type) =>
      Array.from({ length: Math.max(0, initial[type] - remaining[type]) }, () => type),
    );
  }, [match]);

  const startNew = useCallback(
    async (level: "easy" | "hard") => {
      setBusy(true);
      setReward(null);
      setSelected(null);
      setConfirmResign(false);
      try {
        const res = await startChessMatch(level);
        setMatch(res.match);
        setDifficulty(level);
        ForestSoundFX.playJump(true);
      } catch (err) {
        avisos.error(err instanceof Error ? err.message : "No se pudo crear la partida.", "Ajedrez Relic");
      } finally {
        setBusy(false);
      }
    },
    [avisos],
  );

  const doMove = useCallback(
    async (from: string, to: string, promotion?: string) => {
      if (!match || busy) return;
      setBusy(true);
      setSelected(null);
      setPromotionChoice(null);
      try {
        const res = await sendChessMove(match.id, from, to, promotion);
        setMatch(res.match);
        if (res.reward) {
          setReward(res.reward);
          avisos.exito(
            `Partida terminada: +${res.reward.coins} 🪙 y +${res.reward.xp} XP para tu mascota.`,
            "Recompensa de ajedrez",
          );
        }
        ForestSoundFX.blip(true);
      } catch (err) {
        avisos.error(err instanceof Error ? err.message : "No se pudo registrar la jugada.", "Jugada no registrada");
      } finally {
        setBusy(false);
      }
    },
    [avisos, match, busy],
  );

  const handleSquare = (index: number) => {
    if (!match || busy || paused || match.status !== "active" || match.turn !== "w") return;
    const name = squareName(index);
    const piece = match.board[index];

    if (selected && legalTargets.has(name)) {
      if (legalTargets.get(name)?.promotion) {
        setPromotionChoice({ from: selected, to: name });
      } else {
        void doMove(selected, name);
      }
      return;
    }
    if (piece?.color === "w") {
      setSelected(name === selected ? null : name);
    } else {
      setSelected(null);
    }
  };

  const handleResign = async () => {
    if (!match || busy) return;
    setBusy(true);
    try {
      const res = await resignChessMatch(match.id);
      setMatch(res.match);
      if (res.reward) {
        setReward(res.reward);
        avisos.info(
          `Partida cerrada: +${res.reward.coins} 🪙 y +${res.reward.xp} XP para tu mascota.`,
          "Ajedrez Relic",
        );
      }
      setConfirmResign(false);
    } catch (err) {
      avisos.error(err instanceof Error ? err.message : "No se pudo cerrar la partida.", "Ajedrez Relic");
    } finally {
      setBusy(false);
    }
  };

  const finished = match !== null && match.status !== "active";

  // Pausa (botón o Esc/P): congela la entrada; la partida contra la máquina
  // no tiene reloj y ya se guarda tras cada jugada en MySQL.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key.toLowerCase() !== "p") return;
      if (!match || match.status !== "active") return;
      event.preventDefault();
      setPaused((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [match]);
  const resultTitle = !match
    ? ""
    : match.winner === "white"
      ? "🏆 ¡Has ganado!"
      : match.winner === "draw"
        ? "🤝 Tablas"
        : match.status === "resigned"
          ? "🏳️ Te has rendido"
          : "♚ Gana la máquina";

  const movePairs: Array<[string, string]> = [];
  if (match) {
    for (let i = 0; i < match.moves.length; i += 2) {
      movePairs.push([match.moves[i], match.moves[i + 1] ?? ""]);
    }
  }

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
                  ♞ AJEDREZ
                </span>
                <span className="px-2 py-0.5 rounded border border-[var(--border-retro)] font-pixel-ui text-[9px] font-bold">
                  CONTRA LA MÁQUINA · {difficulty === "hard" ? "DIFÍCIL" : "FÁCIL"}
                </span>
              </div>
              <h1 className="font-pixel-title text-xs sm:text-sm md:text-base truncate mt-1">
                Ajedrez Relic
              </h1>
              <p className="text-[11px] sm:text-xs opacity-85 leading-snug">
                Da jaque mate a la máquina. La partida se guarda en tu cuenta: puedes salir y
                retomarla cuando vuelvas.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {match?.status === "active" && (
              <button
                type="button"
                onClick={() => setPaused((value) => !value)}
                className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                aria-label={paused ? "Reanudar partida (Esc o P)" : "Pausar partida (Esc o P)"}
              >
                {paused ? "▶ REANUDAR" : "⏸ PAUSA (ESC/P)"}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(backTo)}
              className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
            >
              ✕ SALIR
            </button>
          </div>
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
                El Ajedrez Relic guarda tu partida y tus recompensas en MySQL, así que hace falta
                iniciar sesión para jugar.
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
            <p className="text-center py-10 font-pixel-ui text-xs">Cargando tu partida…</p>
          ) : !match ? (
            <div className="max-w-lg mx-auto text-center space-y-4 py-6">
              <p className="font-pixel-title text-sm sm:text-base">Elige dificultad</p>
              <p className="text-sm">
                Juegas con las piezas blancas. Toca una pieza para ver sus movimientos legales y
                toca la casilla destino para mover. Ganar en difícil da 45 monedas y 50 XP; en
                fácil, 25 monedas y 30 XP.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void startNew("easy")}
                  className="retro-btn px-5 py-3 font-pixel-ui text-[11px] font-bold"
                >
                  🌱 FÁCIL
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void startNew("hard")}
                  className="retro-btn px-5 py-3 font-pixel-ui text-[11px] font-bold"
                >
                  🔥 DIFÍCIL
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start justify-center">
              <div className="chess-board-wrap">
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span>♚ Máquina ({difficulty === "hard" ? "difícil" : "fácil"})</span>
                  <span aria-label="Piezas capturadas por ti" className="text-base leading-none">
                    {capturedByWhite.map((type, i) => (
                      <span key={i}>{GLYPHS[type].b}</span>
                    ))}
                  </span>
                </div>
                <div
                  className="grid grid-cols-8 rounded-xl overflow-hidden border-[3px]"
                  style={{ borderColor: "var(--border-retro)" }}
                  role="grid"
                  aria-label="Tablero de ajedrez"
                >
                  {match.board.map((piece, index) => {
                    const name = squareName(index);
                    const isLight = (index % 8 + Math.floor(index / 8)) % 2 === 0;
                    const isSelected = selected === name;
                    const target = legalTargets.get(name);
                    const kingInCheck =
                      match.inCheck && piece?.type === "k" && piece.color === match.turn;
                    return (
                      <button
                        key={index}
                        type="button"
                        role="gridcell"
                        aria-label={`${name}${piece ? `, ${GLYPHS[piece.type].name} ${piece.color === "w" ? "blanco" : "negro"}` : ""}${target ? ", movimiento legal" : ""}`}
                        onClick={() => handleSquare(index)}
                        className="relative aspect-square flex items-center justify-center text-[clamp(22px,7vw,42px)] leading-none select-none"
                        style={{
                          backgroundColor: kingInCheck
                            ? "#E86A92"
                            : isSelected
                              ? "#F2C14E"
                              : isLight
                                ? "#F5ECD8"
                                : "#8FB8A8",
                          color: piece?.color === "w" ? "#FFF9EE" : "#2D1E16",
                          textShadow:
                            piece?.color === "w"
                              ? "0 1px 2px #2D1E16, 0 0 3px #2D1E16"
                              : "0 1px 1px rgba(245,236,216,0.7)",
                          cursor:
                            match.status === "active" && !busy ? "pointer" : "default",
                        }}
                      >
                        {piece ? GLYPHS[piece.type][piece.color] : ""}
                        {target && (
                          <span
                            aria-hidden="true"
                            className="absolute rounded-full pointer-events-none"
                            style={
                              target.capture
                                ? {
                                    inset: "4%",
                                    border: "3px solid #C74322",
                                    borderRadius: "9999px",
                                  }
                                : {
                                    width: "26%",
                                    height: "26%",
                                    backgroundColor: "rgba(199,67,34,0.55)",
                                  }
                            }
                          />
                        )}
                        {index % 8 === 0 && (
                          <span className="absolute top-0.5 left-1 text-[9px] font-bold opacity-60">
                            {8 - Math.floor(index / 8)}
                          </span>
                        )}
                        {index >= 56 && (
                          <span className="absolute bottom-0.5 right-1 text-[9px] font-bold opacity-60">
                            {"abcdefgh"[index % 8]}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-xs font-bold mt-1.5">
                  <span>♔ Tú (blancas)</span>
                  <span>
                    {finished
                      ? resultTitle
                      : busy
                        ? "La máquina está pensando…"
                        : match.inCheck
                          ? "¡Jaque! Defiende tu rey"
                          : "Tu turno"}
                  </span>
                </div>
              </div>

              <aside className="w-full max-w-[min(92vw,520px)] lg:max-w-xs space-y-3">
                {finished ? (
                  <div
                    className="rounded-2xl border-2 p-4 text-center space-y-2"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-main)",
                      borderColor: "var(--border-retro)",
                    }}
                    role="status"
                  >
                    <p className="font-pixel-title text-sm">{resultTitle}</p>
                    <p className="text-sm">{match.statusReason}</p>
                    {reward ? (
                      <p className="text-sm font-bold">
                        Recompensa: +{reward.coins} 🪙 · +{reward.xp} XP para tu mascota
                      </p>
                    ) : (
                      <p className="text-sm">Recompensa ya entregada: {match.coinsAwarded} 🪙</p>
                    )}
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void startNew(difficulty)}
                        className="retro-btn px-4 py-2 font-pixel-ui text-[10px] font-bold"
                      >
                        JUGAR OTRA VEZ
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
                ) : (
                  <div
                    className="rounded-2xl border-2 p-3 space-y-2"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-main)",
                      borderColor: "var(--border-retro)",
                    }}
                  >
                    <p className="text-xs">
                      Toca una pieza blanca para ver sus movimientos legales. La partida se guarda
                      sola en MySQL tras cada jugada.
                    </p>
                    {confirmResign ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResign()}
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
                    )}
                  </div>
                )}

                <div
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
                  {movePairs.length === 0 ? (
                    <p className="text-xs opacity-80">Aún no hay jugadas. ¡Mueven blancas!</p>
                  ) : (
                    <ol className="text-xs grid grid-cols-2 gap-x-3 gap-y-0.5 max-h-48 overflow-y-auto">
                      {movePairs.map(([white, black], i) => (
                        <li key={i} className="flex gap-1.5">
                          <span className="opacity-60 font-bold">{i + 1}.</span>
                          <span className="font-semibold">{white}</span>
                          <span>{black}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </aside>
            </div>
          )}

          {promotionChoice && (
            <div
              className="absolute inset-0 flex items-center justify-center p-4"
              style={{ backgroundColor: "rgba(45,30,22,0.55)" }}
              role="dialog"
              aria-label="Elige pieza de promoción"
            >
              <div
                className="rounded-2xl border-[3px] p-4 text-center space-y-3"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-main)",
                  borderColor: "var(--border-retro)",
                }}
              >
                <p className="font-pixel-title text-xs">Promociona tu peón</p>
                <div className="flex gap-2">
                  {(["q", "r", "b", "n"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      aria-label={`Promocionar a ${GLYPHS[type].name}`}
                      onClick={() =>
                        void doMove(promotionChoice.from, promotionChoice.to, type)
                      }
                      className="retro-btn w-14 h-14 text-4xl leading-none"
                    >
                      {GLYPHS[type].w}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setPromotionChoice(null)}
                  className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                >
                  CANCELAR
                </button>
              </div>
            </div>
          )}
          {paused && match?.status === "active" && (
            <div
              className="absolute inset-0 z-30 bg-black/70 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-label="Partida de ajedrez en pausa"
            >
              <div
                className="rounded-2xl border-[3px] p-5 max-w-sm w-full text-center space-y-3"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-main)",
                  borderColor: "var(--border-retro)",
                }}
              >
                <div className="font-pixel-title text-base">⏸ JUEGO EN PAUSA</div>
                <p className="text-xs opacity-85">
                  El tablero está congelado y tu partida guardada en MySQL. Reanuda cuando quieras
                  (Esc o P).
                </p>
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="retro-btn min-h-11 w-full py-2.5 font-pixel-ui text-xs font-bold"
                  style={{ backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }}
                >
                  ▶ REANUDAR PARTIDA
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default ChessPage;
