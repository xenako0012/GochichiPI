import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { EvolutionCelebrationModal } from "../components/EvolutionModals";
import { MinigameOverlay } from "../components/MinigameOverlay";
import type { LivePlayerScore } from "../components/PartyMinigames";
import { PetSprite } from "../components/PetSprite";
import {
  completeMinigameOnServer,
  fetchMinigameStats,
  fetchPetFromServer,
  fetchPocketFromServer,
  fetchRoomDetail,
  getAuthToken,
  readStoredAuthUser,
  type CompleteMinigameResponse,
  type RoomMemberInfo,
} from "../services/api";
import { getRealtimeSocket } from "../services/socket";
import type { EggId } from "../types/game";
import {
  getMinigameInfo,
  normalizeMinigameId,
  type MinigameId,
  type MinigameResult,
} from "../types/minigames";
import { xpRequiredForLevel, type PetStage } from "../utils/evolution";
import {
  hydrateStarterSelectionFromServer,
  readPocketState,
  readStarterSelection,
  savePocketState,
} from "../utils/gameStorage";
import { ForestSoundFX } from "../utils/retroSound";

type ConsolePhase = "ready" | "countdown" | "playing" | "results";

export function MinigameConsolePage() {
  const navigate = useNavigate();
  const params = useParams<{ gameId: string }>();
  const [searchParams] = useSearchParams();

  const resolvedGameId: MinigameId = normalizeMinigameId(params.gameId) ?? "rhythm";
  const gameInfo = getMinigameInfo(resolvedGameId);
  const roomCode = searchParams.get("room");
  const returnTo = searchParams.get("from") || (roomCode ? "/salones" : "/minijuegos");
  const initialSeed = Number(searchParams.get("seed")) || 12345;

  const [savedSelection, setSavedSelection] = useState(() => readStarterSelection());
  const [currentUser] = useState(() => readStoredAuthUser());
  const currentUserId = currentUser?.id ?? null;

  const eggId: EggId = savedSelection?.eggId ?? "huevo1";
  const petName = savedSelection?.petName ?? "Broti";

  const [petStage, setPetStage] = useState<PetStage>(1);
  const [petLevel, setPetLevel] = useState(1);
  const [petXp, setPetXp] = useState(0);
  const [coins, setCoins] = useState(() => readPocketState(eggId).coins);
  const [energy, setEnergy] = useState(() => readPocketState(eggId).stats.energia);
  const [happiness, setHappiness] = useState(() => readPocketState(eggId).stats.felicidad);

  const [soundEnabled, setSoundEnabled] = useState(
    () => typeof document === "undefined" || document.documentElement.dataset.soundEnabled !== "false",
  );
  const [isDark, setIsDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark-mode"),
  );

  const [phase, setPhase] = useState<ConsolePhase>("ready");
  const [countdownNum, setCountdownNum] = useState(3);
  const [paused, setPaused] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [runKey, setRunKey] = useState(1);
  const [seed, setSeed] = useState(initialSeed);

  const [personalBest, setPersonalBest] = useState<number>(0);
  const [timesPlayed, setTimesPlayed] = useState<number>(0);
  const [roomMembers, setRoomMembers] = useState<RoomMemberInfo[]>([]);
  const [roomScores, setRoomScores] = useState<LivePlayerScore[]>([]);
  const [disconnectNotice, setDisconnectNotice] = useState<string | null>(null);

  const [lastLocalResult, setLastLocalResult] = useState<MinigameResult | null>(null);
  const [validatedOutcome, setValidatedOutcome] = useState<CompleteMinigameResponse | null>(null);
  const [submittingResult, setSubmittingResult] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [evolutionCelebration, setEvolutionCelebration] = useState<{
    fromStage: PetStage;
    toStage: PetStage;
  } | null>(null);

  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    document.documentElement.classList.toggle("dark-mode", isDark);
    document.documentElement.dataset.soundEnabled = String(soundEnabled);
  }, [isDark, soundEnabled]);

  // Exige sesión iniciada para validar y persistir recompensas en MySQL.
  useEffect(() => {
    if (!getAuthToken()) {
      navigate("/?auth=required", { replace: true });
      return;
    }

    let active = true;
    void (async () => {
      try {
        const [petRes, pocketRes, statsRes] = await Promise.all([
          fetchPetFromServer(),
          fetchPocketFromServer(),
          fetchMinigameStats(),
        ]);
        if (!active) return;

        if (petRes.pet) {
          const synced = hydrateStarterSelectionFromServer(petRes.pet);
          setSavedSelection(synced);
          setPetStage((Math.min(3, Math.max(1, petRes.pet.stage ?? 1)) as PetStage));
          setPetLevel(petRes.pet.level ?? 1);
          setPetXp(petRes.pet.xp ?? 0);
          setEnergy(petRes.pet.energy ?? 85);
          setHappiness(petRes.pet.happiness ?? 85);
        } else {
          navigate("/seleccion-huevo", { replace: true });
          return;
        }

        setCoins(pocketRes.coins);
        const gStat = statsRes.byGame[resolvedGameId];
        setPersonalBest(gStat?.bestScore ?? 0);
        setTimesPlayed(gStat?.timesPlayed ?? 0);
      } catch {
        // Conserva caché temporal si la red tarda en responder.
      }
    })();

    return () => {
      active = false;
    };
  }, [navigate, resolvedGameId]);

  // Sincronización de sala de espera, cuenta atrás, marcadores y desconexión en salones Socket.IO.
  useEffect(() => {
    if (!roomCode || !getAuthToken()) return;
    let active = true;

    void fetchRoomDetail(roomCode)
      .then((res) => {
        if (active) setRoomMembers(res.room.members);
      })
      .catch(() => {});

    const socket = getRealtimeSocket();
    if (!socket) return;
    socket.emit("room:subscribe", { code: roomCode });

    const onRoomUpdated = (payload: { room?: { members?: RoomMemberInfo[] } }) => {
      if (payload.room?.members) {
        setRoomMembers(payload.room.members);
      }
    };

    const onScore = (payload: {
      gameId?: string;
      userId?: string;
      username?: string;
      score?: number;
      combo?: number;
      status?: string;
    }) => {
      if (payload.gameId !== resolvedGameId || !payload.userId || !payload.username) return;
      setRoomScores((prev) => {
        const next = prev.filter((item) => item.userId !== payload.userId);
        next.push({
          userId: payload.userId!,
          username: payload.username!,
          score: Number(payload.score ?? 0),
          combo: Number(payload.combo ?? 0),
          status: payload.status,
        });
        return next.sort((a, b) => b.score - a.score);
      });
    };

    const onAction = (payload: {
      gameId?: string;
      action?: string;
      data?: { seed?: number };
    }) => {
      if (payload.gameId === resolvedGameId && payload.action === "start_countdown") {
        if (typeof payload.data?.seed === "number") {
          setSeed(payload.data.seed);
        }
        setCountdownNum(3);
        setPhase((curr) => (curr === "ready" ? "countdown" : curr));
      }
    };

    const onMemberDisconnected = (payload: { userId?: string; username?: string }) => {
      if (!payload.userId || payload.userId === currentUserId) return;
      setDisconnectNotice(
        `${payload.username ?? "Un jugador"} se ha desconectado del salón. Tu partida continúa y tu recompensa quedará guardada.`,
      );
    };

    socket.on("room:updated", onRoomUpdated);
    socket.on("room:game-score", onScore);
    socket.on("room:game-action", onAction);
    socket.on("room:member-disconnected", onMemberDisconnected);

    return () => {
      active = false;
      socket.off("room:updated", onRoomUpdated);
      socket.off("room:game-score", onScore);
      socket.off("room:game-action", onAction);
      socket.off("room:member-disconnected", onMemberDisconnected);
    };
  }, [currentUserId, resolvedGameId, roomCode]);

  // Cuenta atrás 3-2-1 respetando prefers-reduced-motion.
  useEffect(() => {
    if (phase !== "countdown") return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      startedAtRef.current = Date.now();
      const quickTimer = window.setTimeout(() => setPhase("playing"), 80);
      return () => window.clearTimeout(quickTimer);
    }

    const timer = window.setInterval(() => {
      setCountdownNum((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          ForestSoundFX.playJump(soundEnabled);
          startedAtRef.current = Date.now();
          setPhase("playing");
          return 0;
        }
        ForestSoundFX.blip(soundEnabled);
        return prev - 1;
      });
    }, 700);

    return () => window.clearInterval(timer);
  }, [phase, soundEnabled]);

  const startCountdown = () => {
    ForestSoundFX.blip(soundEnabled);
    setPaused(false);
    setDisconnectNotice(null);
    setLastLocalResult(null);
    setValidatedOutcome(null);
    setSubmitError(null);
    setCountdownNum(3);
    setPhase("countdown");

    if (roomCode) {
      getRealtimeSocket()?.emit("room:game-action", {
        code: roomCode,
        gameId: resolvedGameId,
        action: "start_countdown",
        data: { seed },
      });
    }
  };

  const handleRequestExit = () => {
    ForestSoundFX.blip(soundEnabled);
    if (phase === "playing") {
      setPaused(true);
      setConfirmExitOpen(true);
      return;
    }
    navigate(returnTo);
  };

  const handleGameCompleted = async (result: MinigameResult) => {
    const elapsedSec =
      startedAtRef.current > 0
        ? Math.max(2, Math.round((Date.now() - startedAtRef.current) / 1000))
        : 3;
    setLastLocalResult(result);
    setPaused(false);
    setPhase("results");
    setSubmittingResult(true);
    setSubmitError(null);

    try {
      const res = await completeMinigameOnServer({
        gameId: resolvedGameId,
        score: result.score,
        durationSec: elapsedSec,
        roomCode,
      });
      setValidatedOutcome(res);
      setCoins(res.totalCoins);
      setPersonalBest(res.bestScore);
      setTimesPlayed((n) => n + 1);

      if (res.pet) {
        setPetLevel(res.pet.level);
        setPetXp(res.pet.xp);
        const nextStage = Math.min(3, Math.max(1, res.pet.stage)) as PetStage;
        setPetStage(nextStage);
        setEnergy(res.pet.energy);
        setHappiness(res.pet.happiness);

        const cached = readPocketState(eggId);
        savePocketState({
          ...cached,
          coins: res.totalCoins,
          stats: {
            ...cached.stats,
            felicidad: res.pet.happiness,
            energia: res.pet.energy,
            higiene: res.pet.hygiene,
          },
        });

        if (res.evolvedFromStage && res.evolvedFromStage < nextStage) {
          setEvolutionCelebration({
            fromStage: Math.min(3, Math.max(1, res.evolvedFromStage)) as PetStage,
            toStage: nextStage,
          });
        }
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "No se pudo validar la recompensa con el servidor.",
      );
    } finally {
      setSubmittingResult(false);
    }
  };

  const handlePlayAgain = () => {
    setRunKey((k) => k + 1);
    setSeed(Math.floor(10000 + Math.random() * 900000));
    startCountdown();
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col justify-between p-2 sm:p-4 md:p-5"
      style={{ backgroundColor: "var(--bg-page)", color: "var(--text-main)" }}
    >
      {/* CARCASA DE CONSOLA RETRO DORADA RELICPOCKET */}
      <div
        className="w-full max-w-6xl mx-auto flex-1 flex flex-col rounded-3xl border-[3px] p-2.5 sm:p-4 md:p-5 shadow-[6px_6px_0_var(--border-retro)]"
        style={{
          backgroundColor: "var(--accent-secondary)",
          borderColor: "var(--border-retro)",
        }}
      >
        {/* CABECERA PROPIA DE LA CONSOLA */}
        <header
          className="rounded-2xl border-2 px-3 py-2.5 sm:px-4 flex flex-wrap items-center justify-between gap-2.5 mb-2.5 sm:mb-3"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-retro)",
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/LogoJPN.png"
              alt="Logo RelicPocket"
              className="h-8 sm:h-10 w-auto object-contain shrink-0 select-none"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent-primary)] text-[var(--accent-text)] font-pixel-ui text-[9px] font-bold">
                  ● CONSOLA ARCADE · {gameInfo.badge}
                </span>
                {roomCode && (
                  <span className="px-2 py-0.5 rounded border border-[var(--border-retro)] font-pixel-ui text-[9px] font-bold">
                    SALÓN {roomCode}
                  </span>
                )}
              </div>
              <h1 className="font-pixel-title text-xs sm:text-sm md:text-base truncate mt-1">
                {gameInfo.title}
              </h1>
              <p className="text-[11px] sm:text-xs opacity-85 leading-snug line-clamp-2">
                {gameInfo.objective}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
            <span className="px-2.5 py-1.5 rounded-xl border-2 border-[var(--border-retro)] bg-[var(--bg-subtle)] font-pixel-ui text-[10px] font-bold">
              🪙 {coins}
            </span>

            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className="retro-btn px-2.5 py-1.5 font-pixel-ui text-[10px] font-bold"
              aria-label="Cambiar modo claro u oscuro"
            >
              {isDark ? "☀️" : "🌙"}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) ForestSoundFX.blip(true);
              }}
              className="retro-btn px-2.5 py-1.5 font-pixel-ui text-[10px] font-bold"
              aria-label={soundEnabled ? "Silenciar sonido" : "Activar sonido"}
            >
              {soundEnabled ? "🔊 SONIDO" : "🔇 MUDO"}
            </button>

            {phase === "playing" && gameInfo.pausable && !roomCode && (
              <button
                type="button"
                onClick={() => {
                  ForestSoundFX.blip(soundEnabled);
                  setPaused((p) => !p);
                }}
                className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
              >
                {paused ? "▶ REANUDAR" : "⏸ PAUSA"}
              </button>
            )}

            <button
              type="button"
              onClick={handleRequestExit}
              className="retro-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
            >
              ✕ SALIR
            </button>
          </div>
        </header>

        {/* AVISO DE DESCONEXIÓN EN SALÓN MULTIJUGADOR */}
        {disconnectNotice && (
          <div
            className="mb-2.5 px-3 py-2 rounded-xl border-2 border-[var(--border-retro)] bg-amber-100 text-amber-950 text-xs font-semibold flex items-center justify-between gap-2"
            role="status"
          >
            <span>⚠️ {disconnectNotice}</span>
            <button
              type="button"
              onClick={() => setDisconnectNotice(null)}
              className="font-pixel-ui text-[10px] underline"
            >
              OK
            </button>
          </div>
        )}

        {/* PANTALLA LCD PRINCIPAL DE LA CONSOLA */}
        <main
          className="relative flex-1 min-h-[470px] rounded-2xl border-[3px] overflow-hidden flex flex-col justify-center retro-scanlines"
          style={{
            backgroundColor: "var(--lcd-screen)",
            color: "var(--lcd-ink)",
            borderColor: "var(--border-retro)",
          }}
        >
          {/* ESTADO 1: SALA DE PREPARACIÓN / CONTROLES / JUGADORES */}
          {phase === "ready" && (
            <div className="p-4 sm:p-6 max-w-2xl mx-auto w-full flex flex-col items-center text-center gap-4">
              <div
                className="p-3 rounded-2xl border-2 flex items-center gap-3.5"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-main)",
                  borderColor: "var(--border-retro)",
                }}
              >
                <PetSprite
                  eggId={eggId}
                  stage={petStage}
                  mood="happy"
                  className="w-16 h-16 shrink-0"
                  label={petName}
                />
                <div className="text-left">
                  <div className="font-pixel-ui text-[10px] font-bold opacity-75">
                    JUGADOR PREPARADO · NV.{petLevel}
                  </div>
                  <div className="font-pixel-title text-sm">{petName}</div>
                  <div className="text-xs opacity-85 mt-0.5">
                    Récord personal: <strong>{personalBest} pts</strong> ({timesPlayed} partidas)
                  </div>
                </div>
              </div>

              <div
                className="w-full rounded-2xl border-2 p-4 text-left space-y-2.5"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-main)",
                  borderColor: "var(--border-retro)",
                }}
              >
                <div>
                  <span className="font-pixel-ui text-[10px] font-bold uppercase opacity-75">
                    OBJETIVO
                  </span>
                  <p className="text-xs sm:text-sm font-medium mt-0.5">{gameInfo.objective}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                  <div className="p-2.5 rounded-xl border border-[var(--border-retro)] bg-[var(--bg-subtle)]">
                    <strong className="block font-pixel-ui text-[10px]">🎮 CONTROLES</strong>
                    <span className="mt-0.5 block">{gameInfo.controls}</span>
                  </div>
                  <div className="p-2.5 rounded-xl border border-[var(--border-retro)] bg-[var(--bg-subtle)]">
                    <strong className="block font-pixel-ui text-[10px]">🏆 RECOMPENSAS</strong>
                    <span className="mt-0.5 block">
                      {gameInfo.rewardLabel} · Duración: {gameInfo.durationLabel}
                    </span>
                  </div>
                </div>

                {roomCode && (
                  <div className="p-2.5 rounded-xl border-2 border-[var(--border-retro)] bg-[var(--bg-subtle)]">
                    <div className="font-pixel-ui text-[10px] font-bold mb-1.5">
                      👥 SALA DE ESPERA DEL SALÓN {roomCode} ({roomMembers.length} CONECTADOS)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {roomMembers.length > 0 ? (
                        roomMembers.map((m) => (
                          <span
                            key={m.userId}
                            className="px-2.5 py-1 rounded-lg border border-[var(--border-retro)] bg-[var(--bg-surface)] font-pixel-ui text-[10px] font-bold"
                          >
                            {m.username} {m.isHost ? "★" : ""}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs opacity-75">Sincronizando miembros del salón...</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 w-full">
                <button
                  type="button"
                  onClick={startCountdown}
                  className="retro-btn min-h-12 px-7 py-3 font-pixel-title text-xs sm:text-sm"
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-text)",
                  }}
                >
                  ▶ {roomCode ? "INICIAR CUENTA ATRÁS EN SALA" : "¡PREPARADO · EMPEZAR!"}
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/minijuegos")}
                  className="retro-btn min-h-12 px-4 py-3 font-pixel-ui text-xs font-bold"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-main)",
                  }}
                >
                  VER CATÁLOGO
                </button>
              </div>
            </div>
          )}

          {/* ESTADO 2: CUENTA ATRÁS 3 - 2 - 1 */}
          {phase === "countdown" && (
            <div className="p-8 text-center flex flex-col items-center justify-center gap-3">
              <span className="font-pixel-ui text-xs font-bold tracking-widest uppercase">
                {roomCode ? `SALÓN ${roomCode} SINCRONIZADO` : "PREPARANDO CONSOLA LCD"}
              </span>
              <div className="font-pixel-title text-5xl sm:text-6xl animate-bob">
                {countdownNum > 0 ? countdownNum : "¡YA!"}
              </div>
              <p className="text-xs font-medium opacity-85">{gameInfo.controls}</p>
            </div>
          )}

          {/* ESTADO 3: PARTIDA EN JUEGO */}
          {phase === "playing" && (
            <div className="relative w-full h-full flex-1 flex flex-col">
              <MinigameOverlay
                key={`${resolvedGameId}-${runKey}`}
                gameId={resolvedGameId}
                petName={petName}
                eggId={eggId}
                stage={petStage}
                paused={paused}
                embeddedInConsole
                coins={coins}
                energy={energy}
                happiness={happiness}
                soundEnabled={soundEnabled}
                roomCode={roomCode}
                seed={seed}
                onSpendCoins={(amount) => {
                  if (coins < amount) return false;
                  setCoins((c) => Math.max(0, c - amount));
                  return true;
                }}
                onComplete={(res) => {
                  void handleGameCompleted(res);
                }}
                onExit={handleRequestExit}
              />

              {/* CAPA DE PAUSA */}
              {paused && !confirmExitOpen && (
                <div
                  className="absolute inset-0 z-30 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Partida en pausa"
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
                      Tómate un respiro. Tu partida de <strong>{gameInfo.title}</strong> espera por ti.
                    </p>
                    <div className="flex flex-col gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPaused(false)}
                        className="retro-btn min-h-11 py-2.5 font-pixel-ui text-xs font-bold"
                        style={{
                          backgroundColor: "var(--accent-primary)",
                          color: "var(--accent-text)",
                        }}
                      >
                        ▶ REANUDAR PARTIDA
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmExitOpen(true)}
                        className="retro-btn min-h-11 py-2.5 font-pixel-ui text-xs font-bold"
                      >
                        ✕ SALIR DEL MINIJUEGO
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ESTADO 4: PANTALLA DE RESULTADOS VALIDADA EN MYSQL */}
          {phase === "results" && (
            <div className="p-4 sm:p-6 max-w-xl mx-auto w-full flex flex-col items-center text-center gap-4">
              <div
                className="w-full rounded-2xl border-[3px] p-5 space-y-4 shadow-[4px_4px_0_var(--border-retro)]"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-main)",
                  borderColor: "var(--border-retro)",
                }}
              >
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="px-3 py-1 rounded-full border-2 border-[var(--border-retro)] bg-[var(--bg-subtle)] font-pixel-ui text-[10px] font-bold">
                    🏁 PARTIDA FINALIZADA
                  </span>
                  {validatedOutcome?.isNewBest && (
                    <span className="px-3 py-1 rounded-full bg-[#f4b942] text-[#18181b] font-pixel-ui text-[10px] font-bold">
                      ★ ¡NUEVO RÉCORD PERSONAL!
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="font-pixel-title text-2xl sm:text-3xl">
                    {validatedOutcome?.score ?? lastLocalResult?.score ?? 0} PTS
                  </h2>
                  <p className="text-xs sm:text-sm opacity-85 mt-1">
                    {lastLocalResult?.summary ?? `¡Gran sesión de ${gameInfo.title}!`}
                  </p>
                </div>

                {submittingResult && (
                  <div className="p-3 rounded-xl border border-[var(--border-retro)] bg-[var(--bg-subtle)] font-pixel-ui text-xs">
                    Validando y guardando recompensas en MySQL...
                  </div>
                )}

                {submitError && (
                  <div className="p-3 rounded-xl border-2 border-red-600 bg-red-50 text-red-900 text-xs font-semibold">
                    ⚠️ {submitError}
                  </div>
                )}

                {validatedOutcome && (
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl border-2 border-[var(--border-retro)] bg-[var(--bg-subtle)]">
                      <span className="block font-pixel-ui text-[9px] opacity-75">MONEDAS</span>
                      <strong className="font-pixel-title text-sm">
                        +{validatedOutcome.coinsEarned} 🪙
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl border-2 border-[var(--border-retro)] bg-[var(--bg-subtle)]">
                      <span className="block font-pixel-ui text-[9px] opacity-75">EXPERIENCIA</span>
                      <strong className="font-pixel-title text-sm">
                        +{validatedOutcome.xpGained} XP
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl border-2 border-[var(--border-retro)] bg-[var(--bg-subtle)]">
                      <span className="block font-pixel-ui text-[9px] opacity-75">MEJOR MARCA</span>
                      <strong className="font-pixel-title text-sm">
                        {validatedOutcome.bestScore}
                      </strong>
                    </div>
                  </div>
                )}

                {/* Progreso de mascota tras la partida */}
                <div className="p-3 rounded-xl border border-[var(--border-retro)] bg-[var(--bg-subtle)] flex items-center gap-3 text-left">
                  <PetSprite
                    eggId={eggId}
                    stage={petStage}
                    mood="happy"
                    className="w-12 h-12 shrink-0"
                    label={petName}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between font-pixel-ui text-[10px] font-bold">
                      <span>
                        {petName.toUpperCase()} · NV.{petLevel} (ETAPA {petStage}/3)
                      </span>
                      <span>{petXp}/{xpRequiredForLevel(petLevel)} XP</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-black/15 overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-primary)] transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(5, (petXp / xpRequiredForLevel(petLevel)) * 100))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Clasificación compartida si hay salón multijugador */}
                {roomScores.length > 0 && (
                  <div className="p-3 rounded-xl border-2 border-[var(--border-retro)] bg-[var(--bg-subtle)] text-left space-y-1.5">
                    <div className="font-pixel-ui text-[10px] font-bold">
                      🏆 MARCADOR COMPARTIDO DEL SALÓN {roomCode}
                    </div>
                    {roomScores.map((entry, idx) => (
                      <div
                        key={entry.userId}
                        className="flex items-center justify-between text-xs font-semibold"
                      >
                        <span>
                          #{idx + 1} {entry.username}
                        </span>
                        <span className="font-pixel-ui">{entry.score} PTS</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handlePlayAgain}
                    className="retro-btn min-h-12 py-3 font-pixel-ui text-xs font-bold"
                    style={{
                      backgroundColor: "var(--accent-primary)",
                      color: "var(--accent-text)",
                    }}
                  >
                    🔄 JUGAR OTRA VEZ
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(returnTo)}
                    className="retro-btn min-h-12 py-3 font-pixel-ui text-xs font-bold"
                  >
                    ⬅ VOLVER
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* PIE DE CONSOLA RETRO */}
        <footer className="mt-2.5 px-2 flex flex-wrap items-center justify-between gap-2 font-pixel-ui text-[10px] text-[#18181b]">
          <span>RELIC-POCKET HANDHELD SYSTEM · 1996–2026</span>
          <span>CONTROLES: {gameInfo.controls.toUpperCase()}</span>
        </footer>
      </div>

      {/* CONFIRMACIÓN DE SALIDA SI LA PARTIDA ESTÁ EN CURSO */}
      {confirmExitOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
        >
          <div
            className="rounded-2xl border-[3px] p-5 max-w-sm w-full space-y-3 text-center shadow-[5px_5px_0_var(--border-retro)]"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-main)",
              borderColor: "var(--border-retro)",
            }}
          >
            <h2 id="exit-confirm-title" className="font-pixel-title text-sm">
              ¿SALIR DE LA PARTIDA?
            </h2>
            <p className="text-xs opacity-85 leading-relaxed">
              Si sales ahora perderás el progreso y las recompensas de esta ronda en{" "}
              <strong>{gameInfo.title}</strong>.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmExitOpen(false);
                  setPaused(false);
                }}
                className="retro-btn min-h-11 py-2 font-pixel-ui text-[10px] font-bold"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-text)",
                }}
              >
                SEGUIR JUGANDO
              </button>
              <button
                type="button"
                onClick={() => navigate(returnTo)}
                className="retro-btn min-h-11 py-2 font-pixel-ui text-[10px] font-bold"
              >
                SALIR SIN GUARDAR
              </button>
            </div>
          </div>
        </div>
      )}

      <EvolutionCelebrationModal
        celebration={evolutionCelebration}
        eggId={eggId}
        petName={petName}
        level={petLevel}
        onClose={() => setEvolutionCelebration(null)}
      />
    </div>
  );
}

export default MinigameConsolePage;
