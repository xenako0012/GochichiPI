import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomMemberInfo } from "../services/api";
import { getRealtimeSocket } from "../services/socket";
import type { EggId } from "../types/game";
import type { MinigameId, MinigameResult } from "../types/minigames";
import type { PartySessionView } from "../types/partySession";
import { getItemImageSrc } from "../utils/itemSprites";
import { ForestSoundFX } from "../utils/retroSound";
import { PetSprite } from "./PetSprite";

export type PartyMinigameId = Extract<
  MinigameId,
  "spa_clean" | "look_away" | "caldero_boom" | "buffet_frenzy" | "espora_golf"
>;

export interface LivePlayerScore {
  userId: string;
  username: string;
  score: number;
  combo: number;
  status?: string;
}

interface PartyProps {
  gameId: PartyMinigameId;
  petName: string;
  eggId: EggId;
  stage?: number;
  paused?: boolean;
  soundEnabled: boolean;
  roomCode: string | null;
  roomMembers: RoomMemberInfo[];
  currentUserId: string | null;
  seed: number;
  liveScores: LivePlayerScore[];
  partySession?: PartySessionView | null;
  includeBots?: boolean;
  onPartyAction?: (action: string, data?: Record<string, unknown>) => void;
  onPublishScore: (score: number, combo?: number, status?: string) => void;
  onComplete: (result: MinigameResult) => void;
  onExit: () => void;
}

function seededIndex(seed: number, step: number, mod: number): number {
  const n = Math.abs(Math.sin(seed * 0.001 + step * 12.9898) * 43758.5453);
  return Math.floor((n - Math.floor(n)) * mod);
}

/**
 * Temporizador pausable de un solo uso: al pausar se congela el tiempo
 * restante y al reanudar continúa donde estaba, sin saltos. Sustituye a
 * los setTimeout de transición (revelado, turno CPU, animación de tiro…)
 * para que la pausa congele también la lógica, no solo el reloj visible.
 */
function usePausableDelay(paused: boolean): (fn: () => void, ms: number) => void {
  const pendingRef = useRef<{
    fn: () => void;
    remaining: number;
    startedAt: number;
    id: number | null;
  } | null>(null);
  const pausedRef = useRef(paused);

  const arm = useCallback(() => {
    const pending = pendingRef.current;
    if (!pending || pending.id !== null) return;
    pending.startedAt = Date.now();
    pending.id = window.setTimeout(() => {
      pendingRef.current = null;
      pending.fn();
    }, pending.remaining);
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
    const pending = pendingRef.current;
    if (!pending) return;
    if (paused && pending.id !== null) {
      window.clearTimeout(pending.id);
      pending.remaining = Math.max(0, pending.remaining - (Date.now() - pending.startedAt));
      pending.id = null;
    } else if (!paused && pending.id === null) {
      arm();
    }
  }, [arm, paused]);

  useEffect(
    () => () => {
      if (pendingRef.current?.id !== null && pendingRef.current?.id !== undefined) {
        window.clearTimeout(pendingRef.current.id);
      }
      pendingRef.current = null;
    },
    [],
  );

  return useCallback(
    (fn: () => void, ms: number) => {
      if (pendingRef.current?.id !== null && pendingRef.current?.id !== undefined) {
        window.clearTimeout(pendingRef.current.id);
      }
      pendingRef.current = { fn, remaining: ms, startedAt: Date.now(), id: null };
      if (!pausedRef.current) arm();
    },
    [arm],
  );
}

/* ============================================================================
   0. LIMPIEZA Y SPA DEL CLARO (CO-OP RÁPIDO · BURBUJAS INTERACTIVAS)
   ============================================================================ */
interface MudSpot {
  id: number;
  x: number;
  y: number;
  kind: "mud" | "leaf";
  cleaned: boolean;
}

function SpaCleanGame({
  petName,
  eggId,
  stage = 1,
  paused = false,
  soundEnabled,
  roomCode,
  liveScores,
  partySession,
  onPartyAction,
  onPublishScore,
  onComplete,
  onExit,
}: PartyProps) {
  const [timeLeft, setTimeLeft] = useState(15);
  const [spots, setSpots] = useState<MudSpot[]>(() =>
    Array.from({ length: 12 }, (_, idx) => ({
      id: idx,
      x: 16 + ((idx * 23) % 68),
      y: 18 + ((idx * 29) % 62),
      kind: idx % 3 === 0 ? "leaf" : "mud",
      cleaned: false,
    })),
  );
  const [bubbles, setBubbles] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const [cleanedByMe, setCleanedByMe] = useState(0);
  const bubbleIdRef = useRef(1);
  const finishedRef = useRef(false);
  const scheduleDelay = usePausableDelay(paused);

  const effectiveSpots = partySession
    ? spots.map((spot) => ({ ...spot, cleaned: partySession.gameState.cleanedSpotIds.includes(spot.id) }))
    : spots;
  const cleanedCount = effectiveSpots.filter((s) => s.cleaned).length;
  const percent = Math.round((cleanedCount / spots.length) * 100);

  // Recibe limpieza cooperativa de otros jugadores del salón en vivo.
  useEffect(() => {
    if (!roomCode) return;
    const socket = getRealtimeSocket();
    if (!socket) return;
    const onAction = (payload: {
      gameId?: string;
      action?: string;
      data?: { spotId?: number };
    }) => {
      if (payload.gameId !== "spa_clean" || payload.action !== "scrub") return;
      const spotId = payload.data?.spotId;
      if (typeof spotId !== "number") return;
      setSpots((prev) => prev.map((s) => (s.id === spotId ? { ...s, cleaned: true } : s)));
    };
    socket.on("room:game-action", onAction);
    return () => {
      socket.off("room:game-action", onAction);
    };
  }, [roomCode]);

  const scrubSpot = useCallback(
    (spot: MudSpot) => {
      if (spot.cleaned || finishedRef.current || paused) return;
    ForestSoundFX.clean(soundEnabled);
    setSpots((prev) => prev.map((s) => (s.id === spot.id ? { ...s, cleaned: true } : s)));
    const nextMe = cleanedByMe + 1;
    setCleanedByMe(nextMe);
    onPublishScore(nextMe * 60, nextMe, `${nextMe} manchas`);

    if (partySession && onPartyAction) {
      onPartyAction("scrub", { spotId: spot.id });
    } else if (roomCode) {
      getRealtimeSocket()?.emit("room:game-action", {
        code: roomCode,
        gameId: "spa_clean",
        action: "scrub",
        data: { spotId: spot.id },
      });
    }

      const bid = bubbleIdRef.current++;
      setBubbles((prev) => [...prev.slice(-10), { id: bid, x: spot.x, y: spot.y }]);
      window.setTimeout(() => {
        setBubbles((prev) => prev.filter((b) => b.id !== bid));
      }, 650);
    },
    [cleanedByMe, onPartyAction, onPublishScore, partySession, paused, roomCode, soundEnabled],
  );

  // Tecla ESPACIO anunciada en el catálogo: limpia la primera mancha visible.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || paused) return;
      event.preventDefault();
      const next = effectiveSpots.find((spot) => !spot.cleaned);
      if (next) scrubSpot(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (partySession || paused) return;
    if (percent >= 100 && !finishedRef.current) {
      finishedRef.current = true;
      const pts = 400 + timeLeft * 30;
      scheduleDelay(() => {
        onComplete({
          gameId: "spa_clean",
          score: pts,
          coinsEarned: 32,
          happinessDelta: 20,
          energyDelta: 4,
          summary: `¡Spa completado al 100%! ${petName} brilla con rocío del bosque.`,
          details: { cleanedSpots: spots.length },
        });
      }, 450);
    }
  }, [onComplete, partySession, paused, percent, petName, scheduleDelay, spots.length, timeLeft]);

  useEffect(() => {
    if (paused) return;
    if (partySession?.endsAt) {
      const update = () => {
        setTimeLeft(Math.max(0, Math.ceil((new Date(partySession.endsAt!).getTime() - Date.now()) / 1000)));
      };
      update();
      const t = window.setInterval(update, 500);
      return () => window.clearInterval(t);
    }
    // Un segundo real por tick (antes bajaba cada 500 ms: el Spa duraba la mitad).
    const t = window.setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [paused, partySession?.endsAt]);

  useEffect(() => {
    if (partySession || paused || timeLeft > 0 || finishedRef.current) return;
    finishedRef.current = true;
    const pts = cleanedCount * 40;
    onComplete({
      gameId: "spa_clean",
      score: pts,
      coinsEarned: cleanedCount === 0 ? 0 : Math.min(32, cleanedCount * 2),
      happinessDelta: 12,
      energyDelta: 0,
      summary:
        cleanedCount === 0
          ? "No se limpió ninguna mancha: la higiene no sube y no hay recompensa."
          : `Limpieza al ${percent}% (${cleanedCount}/${spots.length} manchas): la higiene sube en proporción.`,
      details: { cleanedSpots: cleanedCount },
    });
  }, [cleanedCount, onComplete, partySession, paused, percent, petName, spots.length, timeLeft]);

  return (
    <div className="minigame-stage">
      <div className="minigame-top-row">
        <div className="forest-card px-3.5 py-2">
          <div className="font-pixel-ui text-[10px] font-bold">
            LIMPIEZA Y SPA · 00:{String(timeLeft).padStart(2, "0")}
          </div>
          <div className="text-[11px] opacity-80">
            {roomCode ? `Salón ${roomCode} (Co-op en vivo)` : "Modo Solitario"} · Limpieza {percent}%
          </div>
        </div>
        {liveScores.length > 0 && (
          <div className="forest-card px-3 py-1.5 flex gap-2 font-pixel-ui text-[9px]">
            {liveScores.map((ls) => (
              <span key={ls.userId} className="forest-pill">
                {ls.username}: {ls.score}
              </span>
            ))}
          </div>
        )}
        <button type="button" onClick={onExit} className="forest-btn px-3 py-2 font-pixel-ui text-[10px] font-bold">
          SALIR
        </button>
      </div>

      <div className="minigame-center-banner font-pixel-ui text-xs">
        ¡PASA EL RATÓN, PULSA SOBRE EL BARRO O USA ESPACIO PARA HACER BURBUJAS! ({cleanedCount}/{effectiveSpots.length})
      </div>

      <div className="spa-board forest-panel relative flex-1 overflow-hidden flex items-center justify-center">
        <div className="pointer-events-none flex flex-col items-center gap-2">
          <PetSprite eggId={eggId} stage={stage} mood={percent > 60 ? "happy" : "idle"} className="w-32 h-32 sm:w-40 sm:h-40 animate-bob" label={petName} />
          <span className="forest-pill font-pixel-ui text-[10px]">
            HIGIENE EN PROGRESO: {percent}%
          </span>
        </div>

        {effectiveSpots.map(
          (spot) =>
            !spot.cleaned && (
              <button
                key={spot.id}
                type="button"
                onMouseEnter={() => scrubSpot(spot)}
                onClick={() => scrubSpot(spot)}
                className="spa-spot-btn"
                style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                aria-label="Limpiar mancha"
              >
                {spot.kind === "leaf" ? "🍂" : "🟤"}
              </button>
            ),
        )}

        {bubbles.map((b) => (
          <span
            key={b.id}
            className="spa-bubble-pop"
            style={{ left: `${b.x}%`, top: `${b.y}%` }}
            aria-hidden="true"
          >
            🫧✨
          </span>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
   1. ¡MIRA FUERA! (1 vs 3 · ANIMACIÓN DE GIRO + MULTIJUGADOR EN SALA)
   ============================================================================ */
type LookDir = "up" | "down" | "left" | "right";
const DIR_META: Record<LookDir, { arrow: string; label: string; transform: string }> = {
  up: { arrow: "⬆️", label: "ARRIBA", transform: "translateY(-10px) scale(1.06)" },
  down: { arrow: "⬇️", label: "ABAJO", transform: "translateY(10px) scale(0.95)" },
  left: { arrow: "⬅️", label: "IZQUIERDA", transform: "translateX(-12px) rotate(-14deg)" },
  right: { arrow: "➡️", label: "DERECHA", transform: "translateX(12px) rotate(14deg)" },
};
const ALL_DIRS: readonly LookDir[] = ["up", "down", "left", "right"];

function LookAwayGame({
  petName,
  eggId,
  stage = 1,
  paused = false,
  soundEnabled,
  roomCode,
  roomMembers,
  currentUserId,
  seed,
  partySession,
  includeBots = false,
  onPartyAction,
  onPublishScore,
  onComplete,
  onExit,
}: PartyProps) {
  const isLiveRoom = Boolean(partySession || (roomCode && roomMembers.length > 1));
  const [round, setRound] = useState(1);
  const [playerDir, setPlayerDir] = useState<LookDir>("up");
  const [rivalDir, setRivalDir] = useState<LookDir | null>(null);
  const [phase, setPhase] = useState<"choose" | "reveal">("choose");
  const [countdown, setCountdown] = useState(4);
  const remoteDirsRef = useRef<Record<string, LookDir>>({});

  const [members, setMembers] = useState(() => {
    if (isLiveRoom) {
      return roomMembers.map((m) => ({
        id: m.userId,
        name: m.pet?.name ?? m.username,
        username: m.username,
        egg: (m.pet?.eggId ?? "huevo1") as EggId,
        stage: m.pet?.stage ?? 1,
        isYou: m.userId === currentUserId,
        alive: true,
        dir: "up" as LookDir,
      }));
    }
    return [
      { id: "you", name: petName, username: "Tú", egg: eggId, stage: stage ?? 1, isYou: true, alive: true, dir: "up" as LookDir },
      ...(includeBots
        ? [
            { id: "luna", name: "LunaPixel", username: "CPU", egg: "huevo2" as EggId, stage: 1, isYou: false, alive: true, dir: "left" as LookDir },
            { id: "kiko", name: "Kiko", username: "CPU", egg: "huevo3" as EggId, stage: 1, isYou: false, alive: true, dir: "right" as LookDir },
          ]
        : []),
    ];
  });
  const scheduleDelay = usePausableDelay(paused);
  const [banner, setBanner] = useState(
    isLiveRoom
      ? `¡Salón ${roomCode} en vivo! Elige dirección antes de que gire el rival.`
      : "¡Elige hacia dónde mirar antes de que acabe el tiempo!",
  );

  // Recibe la dirección elegida por otros jugadores humanos en el mismo salón.
  useEffect(() => {
    if (!roomCode) return;
    const socket = getRealtimeSocket();
    if (!socket) return;
    const onAction = (payload: {
      gameId?: string;
      action?: string;
      userId?: string;
      data?: { dir?: LookDir };
    }) => {
      if (payload.gameId !== "look_away" || payload.action !== "pick" || !payload.userId) return;
      const d = payload.data?.dir;
      if (d && ALL_DIRS.includes(d)) {
        remoteDirsRef.current[payload.userId] = d;
      }
    };
    socket.on("room:game-action", onAction);
    return () => {
      socket.off("room:game-action", onAction);
    };
  }, [roomCode]);

  const sendDirection = useCallback(
    (dir: LookDir) => {
      setPlayerDir(dir);
      if (partySession && onPartyAction) {
        onPartyAction("pick", { dir });
      } else if (roomCode) {
        getRealtimeSocket()?.emit("room:game-action", {
          code: roomCode,
          gameId: "look_away",
          action: "pick",
          data: { dir },
        });
      }
    },
    [onPartyAction, partySession, roomCode],
  );

  const resolveRound = useCallback(
    (chosen: LookDir) => {
      if (phase !== "choose") return;
      const rival = ALL_DIRS[seededIndex(seed, round, ALL_DIRS.length)];
      setRivalDir(rival);
      setPhase("reveal");

      const updated = members.map((m) => {
        if (!m.alive) return m;
        const dir = m.isYou
          ? chosen
          : remoteDirsRef.current[m.id] ?? ALL_DIRS[seededIndex(seed + m.id.length, round, 4)];
        return { ...m, dir, alive: dir !== rival };
      });
      setMembers(updated);

      const me = updated.find((m) => m.isYou);
      const aliveCount = updated.filter((m) => m.alive).length;
      if (!me?.alive) {
        ForestSoundFX.blip(soundEnabled);
        setBanner(`¡Coincidiste con el rival (${DIR_META[rival].label})! Eliminado en ronda ${round}.`);
        const pts = (round - 1) * 140;
        onPublishScore(pts, round - 1, "Eliminado");
        scheduleDelay(() => {
          onComplete({
            gameId: "look_away",
            score: pts,
            coinsEarned: Math.min(36, Math.round(pts / 26)),
            happinessDelta: 12,
            energyDelta: -6,
            summary: `¡Mira Fuera! Sobreviviste hasta la ronda ${round}/5.`,
          });
        }, 1250);
        return;
      }

      ForestSoundFX.playJump(soundEnabled);
      onPublishScore(round * 150, round, `Ronda ${round} superada`);

      if (round >= 5) {
        setBanner("🎉 ¡VICTORIA! Sobreviviste las 5 rondas.");
        scheduleDelay(() => {
          onComplete({
            gameId: "look_away",
            score: 650 + aliveCount * 100,
            coinsEarned: 36,
            happinessDelta: 22,
            energyDelta: -8,
            summary: `¡Victoria en ¡Mira Fuera!! ${petName} esquivó las 5 miradas.`,
          });
        }, 1250);
        return;
      }

      setBanner(`✨ ¡Salvado! El rival miró ${DIR_META[rival].label}. Siguiente ronda...`);
      scheduleDelay(() => {
        remoteDirsRef.current = {};
        setRound((r) => r + 1);
        setRivalDir(null);
        setCountdown(4);
        setPhase("choose");
        setBanner("¡Rápido! Elige nueva dirección.");
      }, 1250);
    },
    [members, onComplete, onPublishScore, petName, phase, round, scheduleDelay, seed, soundEnabled],
  );

  useEffect(() => {
    if (paused) return;
    if (partySession?.gameState.deadlineAt) {
      const update = () => {
        setCountdown(Math.max(0, Math.ceil((new Date(partySession.gameState.deadlineAt!).getTime() - Date.now()) / 1000)));
      };
      update();
      const t = window.setInterval(update, 500);
      return () => window.clearInterval(t);
    }
    if (phase !== "choose") return;
    // Un segundo real por tick (antes la cuenta bajaba el doble de rápido).
    const t = window.setInterval(() => {
      setCountdown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [partySession?.gameState.deadlineAt, paused, phase]);

  useEffect(() => {
    if (!partySession && phase === "choose" && countdown === 0 && !paused) {
      const t = window.setTimeout(() => resolveRound(playerDir), 0);
      return () => window.clearTimeout(t);
    }
  }, [countdown, partySession, paused, phase, playerDir, resolveRound]);

  const keyboardPhase = partySession
    ? partySession.gameState.phase === "reveal"
      ? "reveal"
      : "choose"
    : phase;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (keyboardPhase !== "choose" || paused) return;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") sendDirection("up");
      else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") sendDirection("down");
      else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") sendDirection("left");
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") sendDirection("right");
      else if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        if (!isLiveRoom) resolveRound(playerDir);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isLiveRoom, keyboardPhase, paused, playerDir, resolveRound, sendDirection]);

  const effectiveRound = partySession?.gameState.round ?? round;
  const effectivePhase = partySession
    ? partySession.gameState.phase === "reveal"
      ? "reveal"
      : "choose"
    : phase;
  const effectiveRivalDir = partySession?.gameState.rivalDir ?? rivalDir;
  const effectiveMembers = partySession
    ? partySession.players
        .filter((player) => player.entered || player.isBot)
        .map((player) => ({
          id: player.key,
          name: player.petName,
          username: player.isBot ? "CPU" : player.username,
          egg: player.eggId,
          stage: player.stage ?? 1,
          isYou: player.userId === currentUserId,
          alive: player.alive,
          dir: partySession.gameState.revealedPicks[player.key] ?? ("up" as LookDir),
          connected: player.connected,
          status: player.status,
          score: player.score,
        }))
    : members.map((member) => ({ ...member, connected: true, status: "", score: 0 }));
  const effectiveBanner = partySession?.gameState.message ?? banner;

  return (
    <div className="minigame-stage">
      <div className="minigame-top-row">
        <div className="forest-card px-3.5 py-2">
          <div className="font-pixel-ui text-[10px] font-bold">
            ¡MIRA FUERA! · RONDA {effectiveRound}/5 {isLiveRoom ? `· SALÓN ${roomCode}` : ""}
          </div>
          <div className="text-[11px] opacity-80">Cuenta atrás: {countdown}s</div>
        </div>
        <div
          className={`forest-card px-4 py-2 font-pixel-ui text-[10px] transition-transform duration-300 ${
            effectivePhase === "reveal" ? "scale-110 ring-2 ring-amber-400" : ""
          }`}
        >
          RIVAL SEÑALA: {effectiveRivalDir ? `${DIR_META[effectiveRivalDir].arrow} ${DIR_META[effectiveRivalDir].label}` : "👀 PENSANDO..."}
        </div>
        <button type="button" onClick={onExit} className="forest-btn px-3 py-2 font-pixel-ui text-[10px] font-bold">
          SALIR
        </button>
      </div>

      <div className="minigame-center-banner font-pixel-ui text-xs">{effectiveBanner}</div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-auto">
        {effectiveMembers.map((m) => {
          const activeTransform =
            effectivePhase === "reveal"
              ? DIR_META[m.dir].transform
              : m.isYou
                ? DIR_META[playerDir].transform
                : undefined;
          return (
            <div
              key={m.id}
              className={`forest-panel p-4 flex flex-col items-center gap-2 text-center transition-all duration-300 ${
                !m.alive ? "opacity-40 grayscale scale-95" : ""
              }`}
            >
              <div
                className="transition-transform duration-300"
                style={{ transform: activeTransform }}
              >
                <PetSprite eggId={m.egg} stage={m.isYou ? stage : m.stage} mood={m.alive ? "happy" : "sleep"} className="w-20 h-20 sm:w-24 sm:h-24" label={m.name} />
              </div>
              <strong className="font-pixel-ui text-xs">
                {m.name} <span className="opacity-65 text-[9px]">({m.username})</span>
              </strong>
              <span className="forest-pill font-pixel-ui text-[10px]">
                {!m.connected
                  ? "DESCONECTADA"
                  : !m.alive
                    ? "💥 ELIMINADO"
                    : effectivePhase === "reveal"
                    ? `${DIR_META[m.dir].arrow} ${DIR_META[m.dir].label}`
                    : m.isYou
                      ? `MIRANDO: ${DIR_META[playerDir].arrow}`
                      : "ELIGIENDO..."}
              </span>
            </div>
          );
        })}
      </div>

      <div className="minigame-bottom-row">
        <div className="flex flex-wrap gap-2">
          {ALL_DIRS.map((d) => (
            <button
              key={d}
              type="button"
              disabled={effectivePhase !== "choose" || paused}
              onClick={() => {
                sendDirection(d);
                if (!partySession && !isLiveRoom) resolveRound(d);
              }}
              className={`forest-btn px-3 py-2 font-pixel-ui text-[10px] font-bold ${
                playerDir === d ? "forest-btn-primary" : ""
              }`}
            >
              {DIR_META[d].arrow} {DIR_META[d].label}
            </button>
          ))}
        </div>
        <div className="forest-card px-3.5 py-2 font-pixel-ui text-[10px]">
          {isLiveRoom ? "MODO MULTIJUGADOR EN VIVO: TODOS REVELAN A LA VEZ" : "FLECHAS O CLIC DIRECTO"}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   2. CALDERO HUMEANTE (TURNOS REALES MULTIJUGADOR + TENSIÓN ALQUÍMICA)
   ============================================================================ */
function CalderoBoomGame({
  petName,
  paused = false,
  soundEnabled,
  roomCode,
  roomMembers,
  currentUserId,
  seed,
  partySession,
  includeBots = false,
  onPartyAction,
  onComplete,
  onExit,
}: PartyProps) {
  const isLiveRoom = Boolean(partySession || (roomCode && roomMembers.length > 1));
  const [round, setRound] = useState(1);
  const bombIdx = seededIndex(seed, round * 7, 5);
  const [pressedBtns, setPressedBtns] = useState<number[]>([]);
  const [players, setPlayers] = useState(() => {
    if (isLiveRoom) {
      return roomMembers.map((m) => ({
        id: m.userId,
        name: m.username,
        alive: true,
        isYou: m.userId === currentUserId,
      }));
    }
    return [
      { id: "you", name: petName, alive: true, isYou: true },
      ...(includeBots
        ? [
            { id: "luna", name: "CPU · LunaPixel", alive: true, isYou: false },
            { id: "momo", name: "CPU · Momo", alive: true, isYou: false },
            { id: "kiko", name: "CPU · Kiko", alive: true, isYou: false },
          ]
        : []),
    ];
  });
  const [turnIdx, setTurnIdx] = useState(0);
  const [status, setStatus] = useState("¡Tensión en el claro! 4 válvulas sueltan bruma y 1 desborda el caldero.");
  const [exploded, setExploded] = useState(false);
  const scheduleDelay = usePausableDelay(paused);

  const applyButtonPress = useCallback(
    (btnIdx: number) => {
      if (exploded || pressedBtns.includes(btnIdx)) return;
      const current = players[turnIdx];
      if (!current?.alive) return;

      const nextPressed = [...pressedBtns, btnIdx];
      setPressedBtns(nextPressed);

      if (btnIdx === bombIdx) {
        setExploded(true);
        ForestSoundFX.blip(soundEnabled);
        const updated = players.map((p, idx) => (idx === turnIdx ? { ...p, alive: false } : p));
        setPlayers(updated);

        if (current.isYou) {
          setStatus("💥 ¡PUF! La válvula desbordó espuma alquímica del caldero.");
          scheduleDelay(() => {
            const pts = (round - 1) * 150;
            onComplete({
              gameId: "caldero_boom",
              score: pts,
              coinsEarned: Math.min(38, Math.round(pts / 24)),
              happinessDelta: 12,
              energyDelta: -6,
              summary: `Caldero Humeante: aguantaste ${round - 1} rondas de alquimia.`,
            });
          }, 1250);
          return;
        }

        const aliveAfter = updated.filter((p) => p.alive);
        if (aliveAfter.length <= 1) {
          setStatus(`🏆 ¡${current.name} desbordó el caldero! ¡${petName} es el último superviviente!`);
          scheduleDelay(() => {
            onComplete({
              gameId: "caldero_boom",
              score: 800,
              coinsEarned: 38,
              happinessDelta: 24,
              energyDelta: -8,
              summary: `¡Campeón! ${petName} ganó Caldero Humeante.`,
            });
          }, 1300);
          return;
        }

        setStatus(`💥 ¡${current.name} desbordó el caldero! Nueva ronda con 5 válvulas.`);
        scheduleDelay(() => {
          setRound((r) => r + 1);
          setPressedBtns([]);
          setExploded(false);
          const nextAlive = updated.findIndex((p) => p.alive);
          setTurnIdx(nextAlive >= 0 ? nextAlive : 0);
          setStatus(`Ronda ${round + 1}: turno de ${updated[nextAlive]?.name ?? petName}.`);
        }, 1250);
        return;
      }

      ForestSoundFX.eat(soundEnabled);
      let nextTurn = (turnIdx + 1) % players.length;
      while (!players[nextTurn].alive) {
        nextTurn = (nextTurn + 1) % players.length;
      }
      setTurnIdx(nextTurn);
      setStatus(`💨 ¡Solo humo! Ahora le toca a ${players[nextTurn].name}.`);
    },
    [bombIdx, exploded, onComplete, petName, players, pressedBtns, round, scheduleDelay, soundEnabled, turnIdx],
  );

  // Recibe pulsaciones reales de los demás miembros del salón vía Socket.IO.
  useEffect(() => {
    if (!isLiveRoom || !roomCode) return;
    const socket = getRealtimeSocket();
    if (!socket) return;
    const onAction = (payload: {
      gameId?: string;
      action?: string;
      data?: { btnIdx?: number };
    }) => {
      if (payload.gameId !== "caldero_boom" || payload.action !== "press") return;
      if (typeof payload.data?.btnIdx === "number") {
        applyButtonPress(payload.data.btnIdx);
      }
    };
    socket.on("room:game-action", onAction);
    return () => {
      socket.off("room:game-action", onAction);
    };
  }, [applyButtonPress, isLiveRoom, roomCode]);

  // Turno automático solo en modo solitario (cuando no hay sala real).
  useEffect(() => {
    if (partySession || isLiveRoom || paused) return;
    const current = players[turnIdx];
    if (exploded || !current || current.isYou || !current.alive) return;
    const available = [0, 1, 2, 3, 4].filter((i) => !pressedBtns.includes(i));
    if (available.length === 0) return;
    // El turno CPU también se congela con la pausa y sigue donde estaba.
    scheduleDelay(() => {
      const pick = available[Math.floor(Math.random() * available.length)];
      applyButtonPress(pick);
    }, 900);
  }, [applyButtonPress, exploded, isLiveRoom, partySession, paused, players, pressedBtns, scheduleDelay, turnIdx]);

  const handleMyPress = (idx: number) => {
    if (paused) return;
    if (partySession && onPartyAction) {
      onPartyAction("press", { button: idx });
    } else if (isLiveRoom && roomCode) {
      getRealtimeSocket()?.emit("room:game-action", {
        code: roomCode,
        gameId: "caldero_boom",
        action: "press",
        data: { btnIdx: idx },
      });
    } else {
      applyButtonPress(idx);
    }
  };

  const effectivePlayers = partySession
    ? partySession.players
        .filter((player) => player.entered || player.isBot)
        .map((player) => ({
          id: player.key,
          name: player.isBot ? player.username : player.username,
          alive: player.alive,
          isYou: player.userId === currentUserId,
          connected: player.connected,
          score: player.score,
          status: player.status,
        }))
    : players.map((player) => ({ ...player, connected: true, score: 0, status: "" }));
  const effectiveTurnIdx = partySession
    ? Math.max(0, effectivePlayers.findIndex((player) => player.id === partySession.gameState.turnPlayerKey))
    : turnIdx;
  const effectivePressed = partySession?.gameState.pressedButtons ?? pressedBtns;
  const effectiveExploded = partySession
    ? partySession.gameState.explodedButton !== null
    : exploded;
  const effectiveRound = partySession?.gameState.round ?? round;
  const effectiveStatus = partySession?.gameState.message ?? status;
  const isYourTurn = effectivePlayers[effectiveTurnIdx]?.isYou && !effectiveExploded;

  // Teclas 1–5 anunciadas en el catálogo para pulsar válvulas.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (paused || !isYourTurn) return;
      const n = Number(event.key);
      if (n >= 1 && n <= 5 && !effectivePressed.includes(n - 1)) {
        handleMyPress(n - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const tensionScale = 1 + effectivePressed.length * 0.1;

  return (
    <div className="minigame-stage">
      <div className="minigame-top-row">
        <div className="forest-card px-3.5 py-2">
          <div className="font-pixel-ui text-[10px] font-bold">
            CALDERO HUMEANTE · RONDA {effectiveRound} {isLiveRoom ? `· SALÓN ${roomCode}` : ""}
          </div>
          <div className="text-[11px] opacity-80">
            Quedan {5 - effectivePressed.length} válvulas · Riesgo: {Math.round(100 / Math.max(1, 5 - effectivePressed.length))}%
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {effectivePlayers.map((p, idx) => (
            <span
              key={p.id}
              className={`forest-pill font-pixel-ui text-[9px] ${
                !p.alive || !p.connected ? "opacity-40 line-through" : idx === effectiveTurnIdx ? "ring-2 ring-amber-400" : ""
              }`}
            >
              {p.name} · {p.score}{!p.connected ? " · desconectada" : ""}
            </span>
          ))}
        </div>
        <button type="button" onClick={onExit} className="forest-btn px-3 py-2 font-pixel-ui text-[10px] font-bold">
          SALIR
        </button>
      </div>

      <div className="minigame-center-banner font-pixel-ui text-xs">{effectiveStatus}</div>

      <div
        className={`forest-panel p-5 sm:p-6 max-w-2xl w-full mx-auto my-auto text-center space-y-5 transition-all duration-300 ${
          effectiveExploded ? "caldero-shake ring-4 ring-red-500" : ""
        }`}
      >
        <div
          className="text-5xl transition-transform duration-300 inline-block"
          style={{ transform: `scale(${effectiveExploded ? 1.45 : tensionScale})` }}
        >
          {effectiveExploded ? "🧪💥🫧" : effectivePressed.length >= 3 ? "⚗️💨💨" : "🍯💨"}
        </div>
        <div className="grid grid-cols-5 gap-3">
          {[0, 1, 2, 3, 4].map((idx) => {
            const used = effectivePressed.includes(idx);
            const isBomb = partySession ? idx === partySession.gameState.explodedButton : used && idx === bombIdx;
            return (
              <button
                key={idx}
                type="button"
                disabled={!isYourTurn || used}
                onClick={() => handleMyPress(idx)}
                className={`forest-btn py-5 font-pixel-ui text-sm font-bold flex flex-col items-center gap-1 ${
                  isBomb
                    ? "bg-red-600 text-white"
                    : used
                      ? "opacity-45"
                      : "forest-btn-primary"
                }`}
              >
                <span className="text-xl">{isBomb ? "💥" : used ? "💨" : "🔴"}</span>
                <span>[{idx + 1}]</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="minigame-bottom-row">
        <div className="forest-card px-3.5 py-2 font-pixel-ui text-[10px]">
          {isYourTurn ? "¡ES TU TURNO! PULSA UN BOTÓN" : `TURNO EN VIVO DE ${effectivePlayers[effectiveTurnIdx]?.name.toUpperCase()}...`}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. BUFÉ FRENÉTICO (COCINA CON MODO FIEBRE ×2 + MARCADOR DE SALÓN EN VIVO)
   ============================================================================ */
const BUFFET_STATIONS = [
  { id: "baya_roja", name: "Baya del Claro", icon: getItemImageSrc("baya_roja"), x: 0, y: 0 },
  { id: "manzana_claro", name: "Manzana", icon: "/items/manzana_claro.png", x: 3, y: 0 },
  { id: "platano_dulce", name: "Plátano", icon: "/items/platano_dulce.png", x: 0, y: 2 },
  { id: "burger_estrella", name: "Burger", icon: "/items/burger_estrella.png", x: 3, y: 2 },
] as const;

const BUFFET_SERVE_POS = { x: 2, y: 0 };

function BuffetFrenzyGame({
  petName,
  eggId,
  stage = 1,
  paused = false,
  soundEnabled,
  roomCode,
  seed,
  liveScores,
  partySession,
  includeBots = false,
  onPublishScore,
  onComplete,
  onExit,
}: PartyProps) {
  const [timeLeft, setTimeLeft] = useState(35);
  const [playerDishes, setPlayerDishes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [rivalDishes, setRivalDishes] = useState(0);
  const [holding, setHolding] = useState<string | null>(null);
  const [playerPos, setPlayerPos] = useState({ x: 1, y: 1 });
  const [helperPos, setHelperPos] = useState({ x: 2, y: 1 });
  const [order, setOrder] = useState({ id: "baya_roja", name: "Baya del Claro", icon: getItemImageSrc("baya_roja") });
  const [banner, setBanner] = useState("¡Recoge el ingrediente pedido y llévalo al MOSTRADOR!");

  const feverActive = streak >= 2;

  const movePlayer = useCallback(
    (dx: number, dy: number) => {
      if (paused) return;
      setPlayerPos((prev) => {
        const nx = Math.max(0, Math.min(3, prev.x + dx));
        const ny = Math.max(0, Math.min(2, prev.y + dy));
        if (nx === helperPos.x && ny === helperPos.y) {
          ForestSoundFX.blip(soundEnabled);
          setStreak(0);
          setBanner("¡Tropezaste con el Duende Seta ayudante! Racha reiniciada.");
          return prev;
        }
        const station = BUFFET_STATIONS.find((s) => s.x === nx && s.y === ny);
        if (station) {
          setHolding(station.id);
          ForestSoundFX.blip(soundEnabled);
          setBanner(`Llevas ${station.name}. ¡Entrega en el Mostrador!`);
        } else if (nx === BUFFET_SERVE_POS.x && ny === BUFFET_SERVE_POS.y && holding) {
          if (holding === order.id) {
            const nextStreak = streak + 1;
            const gained = nextStreak >= 2 ? 2 : 1;
            const nextTotal = playerDishes + gained;
            setStreak(nextStreak);
            setPlayerDishes(nextTotal);
            onPublishScore(nextTotal * 120, nextStreak, `${nextTotal} platillos`);
            ForestSoundFX.eat(soundEnabled);
            const nextOrder = BUFFET_STATIONS[seededIndex(seed, nextTotal + streak + 1, BUFFET_STATIONS.length)];
            setOrder({ id: nextOrder.id, name: nextOrder.name, icon: nextOrder.icon });
            setBanner(
              nextStreak >= 2
                ? `🔥 ¡FIEBRE ×2! +2 platillos. Siguiente: ${nextOrder.name}.`
                : `¡Platillo entregado! Siguiente pedido: ${nextOrder.name}.`,
            );
          } else {
            ForestSoundFX.blip(soundEnabled);
            setStreak(0);
            setBanner(`Pedido incorrecto: necesitaban ${order.name}.`);
          }
          setHolding(null);
        }
        return { x: nx, y: ny };
      });
    },
    [helperPos.x, helperPos.y, holding, onPublishScore, order.id, order.name, paused, playerDishes, seed, soundEnabled, streak],
  );

  useEffect(() => {
    if (paused) return;
    const t = window.setInterval(() => {
      if (partySession?.endsAt) {
        setTimeLeft(Math.max(0, Math.ceil((new Date(partySession.endsAt).getTime() - Date.now()) / 1000)));
      } else {
        setTimeLeft((prev) => Math.max(0, prev - 1));
      }
      setHelperPos((p) => ({ x: p.x === 2 ? 1 : 2, y: seededIndex(seed, timeLeft, 3) }));
      if (!roomCode && includeBots && Math.random() < 0.25) setRivalDishes((r) => r + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [includeBots, partySession?.endsAt, paused, roomCode, seed, timeLeft]);

  useEffect(() => {
    if (timeLeft > 0 || paused) return;
    const pts = playerDishes * 120;
    onComplete({
      gameId: "buffet_frenzy",
      score: pts,
      coinsEarned: playerDishes === 0 ? 0 : Math.min(38, Math.round(pts / 45)),
      happinessDelta: 18,
      energyDelta: -10,
      summary: `Bufé Frenético: ${petName} entregó ${playerDishes} platillos.`,
    });
  }, [onComplete, paused, petName, playerDishes, timeLeft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        movePlayer(0, -1);
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        movePlayer(0, 1);
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        movePlayer(-1, 0);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        movePlayer(1, 0);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [movePlayer]);

  const carriedStation = BUFFET_STATIONS.find((s) => s.id === holding);

  return (
    <div className="minigame-stage">
      <div className="minigame-top-row">
        <div className="forest-card px-3.5 py-2">
          <div className="font-pixel-ui text-[10px] font-bold">
            BUFÉ FRENÉTICO · 00:{String(timeLeft).padStart(2, "0")} {feverActive ? "🔥 FIEBRE ×2" : ""}
          </div>
          <div className="text-[11px] opacity-80">
            {petName}: {playerDishes} platillos {!roomCode && includeBots ? `· Rival CPU: ${rivalDishes}` : ""}
          </div>
        </div>
        <div className="forest-card px-4 py-2 font-pixel-ui text-[10px] flex items-center gap-2">
          <span>PEDIDO:</span>
          <img src={order.icon} alt={order.name} className="w-5 h-5 object-contain" />
          <strong>{order.name}</strong>
        </div>
        <button type="button" onClick={onExit} className="forest-btn px-3 py-2 font-pixel-ui text-[10px] font-bold">
          SALIR
        </button>
      </div>

      <div className="minigame-center-banner font-pixel-ui text-xs">{banner}</div>

      <div className={`forest-panel p-4 max-w-2xl w-full mx-auto my-auto ${feverActive ? "ring-4 ring-amber-400" : ""}`}>
        <div className="grid grid-cols-4 gap-2.5">
          {Array.from({ length: 12 }, (_, idx) => {
            const x = idx % 4;
            const y = Math.floor(idx / 4);
            const station = BUFFET_STATIONS.find((s) => s.x === x && s.y === y);
            const isServe = x === BUFFET_SERVE_POS.x && y === BUFFET_SERVE_POS.y;
            const isPlayer = x === playerPos.x && y === playerPos.y;
            const isHelper = x === helperPos.x && y === helperPos.y;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => movePlayer(Math.sign(x - playerPos.x), Math.sign(y - playerPos.y))}
                className={`forest-card h-20 sm:h-24 flex flex-col items-center justify-center gap-1 relative ${
                  isServe ? "bg-amber-100" : isPlayer ? "ring-2 ring-[var(--hud-accent)]" : ""
                }`}
              >
                {station && <img src={station.icon} alt={station.name} className="w-8 h-8 sm:w-9 sm:h-9 object-contain" />}
                {isServe && <span className="font-pixel-ui text-[8px] sm:text-[9px] font-bold">🍽️ MOSTRADOR</span>}
                {isPlayer && (
                  <div className="flex items-center gap-1">
                    <PetSprite eggId={eggId} stage={stage} mood="happy" className="w-8 h-8 sm:w-9 sm:h-9" label={petName} />
                    {carriedStation && (
                      <img src={carriedStation.icon} alt={carriedStation.name} className="w-5 h-5 sm:w-6 sm:h-6 object-contain animate-bob" />
                    )}
                  </div>
                )}
                {isHelper && !isPlayer && <span className="text-xl animate-bob" title="Duende Seta ayudante">🍄</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="minigame-bottom-row">
        <div
          className="grid grid-cols-3 gap-1 w-36 shrink-0"
          role="group"
          aria-label="Cruceta táctil del Bufé"
        >
          <span />
          <button type="button" disabled={paused} onClick={() => movePlayer(0, -1)} className="forest-btn min-h-11 font-pixel-ui text-xs font-bold" aria-label="Mover arriba">▲</button>
          <span />
          <button type="button" disabled={paused} onClick={() => movePlayer(-1, 0)} className="forest-btn min-h-11 font-pixel-ui text-xs font-bold" aria-label="Mover a la izquierda">◀</button>
          <button type="button" disabled={paused} onClick={() => movePlayer(0, 1)} className="forest-btn min-h-11 font-pixel-ui text-xs font-bold" aria-label="Mover abajo">▼</button>
          <button type="button" disabled={paused} onClick={() => movePlayer(1, 0)} className="forest-btn min-h-11 font-pixel-ui text-xs font-bold" aria-label="Mover a la derecha">▶</button>
        </div>
        <div className="forest-card px-3.5 py-2 font-pixel-ui text-[10px]">
          FLECHAS / WASD, CLIC O CRUCETA TÁCTIL · 2 ENTREGAS SEGUIDAS = FIEBRE ×2
        </div>
        {liveScores.length > 0 && (
          <div className="forest-card px-3 py-1.5 flex gap-2 font-pixel-ui text-[9px]">
            {liveScores.map((ls) => (
              <span key={ls.userId} className="forest-pill">
                {ls.username}: {ls.score}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   4. GOLF ESPORA-BOMBA (ANIMACIÓN DE TIRO + ZONA DORADA + MULTIJUGADOR)
   ============================================================================ */
function EsporaGolfGame({
  petName,
  paused = false,
  soundEnabled,
  roomCode,
  seed,
  liveScores,
  partySession,
  onPublishScore,
  onComplete,
  onExit,
}: PartyProps) {
  const [ballIndex, setBallIndex] = useState(1);
  const [score, setScore] = useState(0);
  const [power, setPower] = useState(50);
  const [shotAnim, setShotAnim] = useState<"idle" | "fly" | "boom">("idle");
  const [banner, setBanner] = useState("¡Busca la zona dorada (82–96%) para HOYO EN UNO y esquiva las Esporas-Bomba!");
  const dirRef = useRef(1);
  const scheduleDelay = usePausableDelay(paused);

  const isSporeBomb = ballIndex > 1 && seededIndex(seed, ballIndex * 13, 10) < 3;

  useEffect(() => {
    if (paused) return;
    const t = window.setInterval(() => {
      setPower((p) => {
        if (p >= 98) dirRef.current = -1;
        else if (p <= 4) dirRef.current = 1;
        return p + dirRef.current * 4;
      });
    }, 32);
    return () => window.clearInterval(t);
  }, [paused]);

  const advanceBall = useCallback(
    (nextScore: number) => {
      onPublishScore(nextScore, ballIndex, `Tiro ${ballIndex}/10`);
      scheduleDelay(() => {
        setShotAnim("idle");
        if (ballIndex >= 10) {
          onComplete({
            gameId: "espora_golf",
            score: Math.max(0, nextScore),
            coinsEarned: Math.min(36, Math.round(Math.max(0, nextScore) / 65)),
            happinessDelta: 18,
            energyDelta: -8,
            summary: `Golf Espora-Bomba: ${petName} logró ${Math.max(0, nextScore)} puntos.`,
          });
          return;
        }
        setBallIndex((i) => i + 1);
      }, 420);
    },
    [ballIndex, onComplete, onPublishScore, petName, scheduleDelay],
  );

  const handleSwing = useCallback(() => {
    if (shotAnim !== "idle" || paused) return;
    if (isSporeBomb) {
      setShotAnim("boom");
      ForestSoundFX.blip(soundEnabled);
      const next = Math.max(0, score - 120);
      setScore(next);
      setBanner("🌵💥 ¡GOLPEASTE UNA ESPORA-BOMBA! -120 puntos.");
      advanceBall(next);
      return;
    }
    setShotAnim("fly");
    ForestSoundFX.playJump(soundEnabled);
    const isSweetSpot = power >= 82 && power <= 96;
    const pts = isSweetSpot ? 300 : 80 + Math.round(power * 1.6);
    const next = score + pts;
    setScore(next);
    setBanner(
      isSweetSpot
        ? `🌟 ¡HOYO EN UNO (${power}%)! +300 PTS.`
        : `⛳ ¡Buen golpe al ${power}%! +${pts} pts.`,
    );
    advanceBall(next);
  }, [advanceBall, isSporeBomb, paused, power, score, shotAnim, soundEnabled]);

  const handleSkip = useCallback(() => {
    if (shotAnim !== "idle" || paused) return;
    ForestSoundFX.blip(soundEnabled);
    if (isSporeBomb) {
      const next = score + 80;
      setScore(next);
      setBanner("🛡️ ¡Esquivaste la Espora-Bomba! +80 pts de reflejos.");
      advanceBall(next);
    } else {
      setBanner("Dejaste pasar una bellota normal (+0 pts).");
      advanceBall(score);
    }
  }, [advanceBall, isSporeBomb, paused, score, shotAnim, soundEnabled]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        handleSwing();
      } else if (e.key === "Shift" || e.key === "ArrowDown") {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSkip, handleSwing]);

  return (
    <div className="minigame-stage">
      <div className="minigame-top-row">
        <div className="forest-card px-3.5 py-2">
          <div className="font-pixel-ui text-[10px] font-bold">
            GOLF ESPORA-BOMBA {roomCode ? `· SALÓN ${roomCode}` : ""}
          </div>
          <div className="text-[11px] opacity-80">Lanzamiento {ballIndex}/10{partySession ? ` · ${partySession.players.filter((player) => player.entered || player.isBot).length} jugadoras` : ""}</div>
        </div>
        <div className="forest-card px-4 py-2 font-pixel-ui text-xs font-bold">{score} PTS</div>
        <button type="button" onClick={onExit} className="forest-btn px-3 py-2 font-pixel-ui text-[10px] font-bold">
          SALIR
        </button>
      </div>

      <div className="minigame-center-banner font-pixel-ui text-xs">{banner}</div>

      <div className={`forest-panel p-5 max-w-xl w-full mx-auto my-auto text-center space-y-4 ${shotAnim === "boom" ? "caldero-shake ring-4 ring-red-500" : ""}`}>
        {/* Campo animado con bandera y trayectoria */}
        <div className="golf-fairway relative h-28 rounded-xl border-2 border-[var(--hud-border)] overflow-hidden flex items-end justify-between px-6 pb-3">
          <span
            className={`text-4xl transition-all duration-300 ${
              shotAnim === "fly" ? "translate-x-52 -translate-y-12 scale-75 opacity-30" : ""
            }`}
          >
            {shotAnim === "boom" ? "💥" : isSporeBomb ? "🌵" : "🌰"}
          </span>
          <span className="text-4xl">🚩</span>
        </div>

        <div className="space-y-1.5 text-left">
          <div className="flex justify-between font-pixel-ui text-[10px]">
            <span>FUERZA (ZONA DORADA 82–96%)</span>
            <strong>{power}%</strong>
          </div>
          <div className="relative h-5 rounded-full border-2 border-[var(--hud-border)] bg-slate-800 overflow-hidden">
            <div
              className="absolute top-0 bottom-0 bg-amber-400/35 border-x-2 border-amber-300"
              style={{ left: "82%", width: "14%" }}
            />
            <div
              className="h-full transition-none"
              style={{
                width: `${power}%`,
                backgroundColor: power >= 82 && power <= 96 ? "#facc15" : "#4ade80",
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleSwing}
            className="forest-btn forest-btn-primary py-3 font-pixel-ui text-xs font-bold"
          >
            🏌️ GOLPEAR (ESPACIO)
          </button>
          <button
            type="button"
            onClick={handleSkip}
            className="forest-btn py-3 font-pixel-ui text-xs font-bold"
          >
            🛡️ DEJAR PASAR
          </button>
        </div>
      </div>

      <div className="minigame-bottom-row">
        <div className="forest-card px-3.5 py-2 font-pixel-ui text-[10px]">
          ESPACIO: GOLPEAR · SHIFT / ↓: ESQUIVAR ESPORA-BOMBA
        </div>
        {liveScores.length > 0 && (
          <div className="forest-card px-3 py-1.5 flex gap-2 font-pixel-ui text-[9px]">
            {liveScores.map((ls) => (
              <span key={ls.userId} className="forest-pill">
                {ls.username}: {ls.score}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PartyMinigameRouter(props: PartyProps) {
  switch (props.gameId) {
    case "spa_clean":
      return <SpaCleanGame {...props} />;
    case "look_away":
      return <LookAwayGame {...props} />;
    case "caldero_boom":
      return <CalderoBoomGame {...props} />;
    case "buffet_frenzy":
      return <BuffetFrenzyGame {...props} />;
    case "espora_golf":
      return <EsporaGolfGame {...props} />;
  }
}
