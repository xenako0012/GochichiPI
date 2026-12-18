import { useCallback, useEffect, useRef, useState } from "react";
import { fetchRoomDetail, readStoredAuthUser, type RoomMemberInfo } from "../services/api";
import { getRealtimeSocket } from "../services/socket";
import type { EggId } from "../types/game";
import type { MinigameId, MinigameResult } from "../types/minigames";
import type { PartySessionView } from "../types/partySession";
import { getItemImageSrc } from "../utils/itemSprites";
import { getPetSpriteSheetSrc, PET_SPRITE_FRAME_COUNT } from "../utils/petSprites";
import { ForestSoundFX } from "../utils/retroSound";
import {
  PartyMinigameRouter,
  type LivePlayerScore,
  type PartyMinigameId,
} from "./PartyMinigames";

interface MinigameOverlayProps {
  gameId: MinigameId;
  petName: string;
  eggId: EggId;
  stage?: number;
  paused?: boolean;
  embeddedInConsole?: boolean;
  coins: number;
  energy: number;
  happiness: number;
  soundEnabled: boolean;
  roomCode?: string | null;
  seed?: number;
  roomMembers?: RoomMemberInfo[];
  currentUserId?: string | null;
  partySession?: PartySessionView | null;
  includeBots?: boolean;
  onPartyAction?: (action: string, data?: Record<string, unknown>) => void;
  onBuyHint: () => Promise<boolean>;
  onComplete: (result: MinigameResult) => void;
  onExit: () => void;
}

// Paleta de las nuevas apariencias: escarabajo verde, conejo-flor rojo y medusa violeta.
const PET_PALETTES: Record<EggId, { body: string; shade: string; accent: string }> = {
  huevo1: { body: "#2e9e5b", shade: "#1c6b3c", accent: "#f0a832" },
  huevo2: { body: "#e2483d", shade: "#a82c26", accent: "#f59e42" },
  huevo3: { body: "#6d5bd0", shade: "#453a8f", accent: "#7fd4f2" },
};

const minigameSheetCache = new Map<string, HTMLImageElement>();

function getMinigamePetSheet(eggId: EggId, stage = 1): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  const src = getPetSpriteSheetSrc(eggId, stage);
  let img = minigameSheetCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    minigameSheetCache.set(src, img);
  }
  return img;
}

// Sin precarga ansiosa: cada hoja se pide al dibujarse por primera vez
// (antes se descargaban las 9 al importar el módulo, se jugaran o no).

const MUSHROOM_NODES = [
  { idx: 0, key: "1", symbol: "✦", label: "Destello", color: "#38bdf8", glow: "rgba(56, 189, 248, 0.55)", freq: 523.25 },
  { idx: 1, key: "2", symbol: "★", label: "Estrella", color: "#facc15", glow: "rgba(250, 204, 21, 0.55)", freq: 587.33 },
  { idx: 2, key: "3", symbol: "✿", label: "Flor", color: "#f472b6", glow: "rgba(244, 114, 182, 0.55)", freq: 659.25 },
  { idx: 3, key: "4", symbol: "☾", label: "Luna", color: "#60a5fa", glow: "rgba(96, 165, 250, 0.55)", freq: 783.99 },
  { idx: 4, key: "5", symbol: "☀", label: "Sol", color: "#fb923c", glow: "rgba(251, 146, 60, 0.55)", freq: 880.0 },
] as const;

function generateMixedPattern(length: number): number[] {
  const pool = [0, 1, 2, 3, 4];
  const result: number[] = [];
  while (result.length < length) {
    // Mezcla Fisher-Yates de los 5 pétalos para variar siempre el orden
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    for (const candidate of pool) {
      if (result.length >= length) break;
      if (result[result.length - 1] !== candidate) {
        result.push(candidate);
      }
    }
  }
  return result;
}

function playTone(freq: number, enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
    osc.onended = () => void ctx.close();
  } catch {
    // Ignora restricciones de audio del navegador.
  }
}

export function MinigameOverlay({
  gameId,
  petName,
  eggId,
  stage = 1,
  paused = false,
  embeddedInConsole = false,
  coins,
  energy,
  happiness,
  soundEnabled,
  roomCode = null,
  seed = 12345,
  roomMembers: providedRoomMembers,
  currentUserId: providedCurrentUserId,
  partySession = null,
  includeBots = false,
  onPartyAction,
  onBuyHint,
  onComplete,
  onExit,
}: MinigameOverlayProps) {
  const palette = PET_PALETTES[eggId];
  const [finishedResult, setFinishedResult] = useState<MinigameResult | null>(null);
  const [fetchedRoomMembers, setFetchedRoomMembers] = useState<RoomMemberInfo[]>([]);
  const roomMembers = providedRoomMembers ?? fetchedRoomMembers;
  const [liveScores, setLiveScores] = useState<LivePlayerScore[]>([]);
  const [currentUser] = useState(() => readStoredAuthUser());
  const pausedRef = useRef(paused);
  // Etapa en ref: los bucles de canvas la leen sin reiniciar la partida
  // si la mascota evoluciona (antes faltaba en dependencias: aviso lint
  // y sprite de la etapa anterior hasta remontar).
  const stageRef = useRef(stage);
  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // Si el minijuego se abrió desde un salón (/salones), sincroniza miembros y puntuaciones en vivo.
  useEffect(() => {
    if (!roomCode) return;
    let active = true;
    void fetchRoomDetail(roomCode)
      .then((res) => {
        if (active) setFetchedRoomMembers(res.room.members);
      })
      .catch(() => {});

    const socket = getRealtimeSocket();
    if (!socket) return;
    socket.emit("room:subscribe", { code: roomCode });

    const onScore = (payload: {
      gameId?: string;
      userId?: string;
      username?: string;
      score?: number;
      combo?: number;
      status?: string;
    }) => {
      if (payload.gameId !== gameId || !payload.userId || !payload.username) return;
      setLiveScores((prev) => {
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

    socket.on("room:game-score", onScore);
    return () => {
      active = false;
      socket.off("room:game-score", onScore);
    };
  }, [gameId, roomCode]);

  const effectiveLiveScores: LivePlayerScore[] = partySession
    ? partySession.players
        .filter((player) => player.entered || player.isBot)
        .map((player) => ({
          userId: player.key,
          username: player.username,
          score: player.score,
          combo: player.combo,
          status: player.connected ? player.status : "Desconectada",
        }))
        .sort((a, b) => b.score - a.score)
    : liveScores;

  const publishScore = useCallback(
    (score: number, combo = 0, status = "") => {
      if (partySession && onPartyAction) {
        onPartyAction("score", { score, combo, status });
        return;
      }
      if (!roomCode) return;
      getRealtimeSocket()?.emit("room:game-score", {
        code: roomCode,
        gameId,
        score,
        combo,
        status,
      });
    },
    [gameId, onPartyAction, partySession, roomCode],
  );

  const finishGame = useCallback(
    (result: MinigameResult) => {
      if (partySession && onPartyAction) {
        onPartyAction("finish", { score: result.score });
        ForestSoundFX.love(soundEnabled);
        return;
      }
      publishScore(result.score, 0, "Terminado");
      ForestSoundFX.love(soundEnabled);
      if (embeddedInConsole) {
        onComplete(result);
      } else {
        setFinishedResult(result);
      }
    },
    [embeddedInConsole, onComplete, onPartyAction, partySession, publishScore, soundEnabled],
  );

  /* =========================================================================
     MINIJUEGO A: SALTO RÍTMICO EN EL CLARO
     ========================================================================= */
  const rhythmCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rhythmTime, setRhythmTime] = useState(40);
  const [rhythmScore, setRhythmScore] = useState(0);
  const [rhythmCombo, setRhythmCombo] = useState(0);
  const [rhythmMaxCombo, setRhythmMaxCombo] = useState(0);
  const [rhythmHearts, setRhythmHearts] = useState(3);
  const [rhythmFeedback, setRhythmFeedback] = useState<string>("¡PULSA ESPACIO O CLIC!");
  const [rhythmGhostScore, setRhythmGhostScore] = useState(0);

  const rhythmRef = useRef({
    petY: 0,
    petVy: 0,
    spinTimer: 0,
    invulnTimer: 0,
    runPhase: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    hearts: 3,
    timeLeft: 40,
    ended: false,
    obstacles: [] as Array<{
      id: number;
      x: number;
      kind: "log" | "shroom";
      color: string;
      bounced: boolean;
      hit: boolean;
      scored: boolean;
      squash: number;
    }>,
    dust: [] as Array<{ x: number; y: number; life: number; r: number }>,
    popups: [] as Array<{ x: number; y: number; text: string; color: string; life: number }>,
    nextSpawn: 0.65,
    idSeq: 1,
  });

  const triggerJump = useCallback(() => {
    if (gameId !== "rhythm" || finishedResult || pausedRef.current) return;
    const state = rhythmRef.current;
    if (state.petY >= -3) {
      state.petVy = -410;
      ForestSoundFX.playJump(soundEnabled);
      state.dust.push(
        { x: 0.22, y: 0.72, life: 0.35, r: 6 },
        { x: 0.25, y: 0.72, life: 0.3, r: 4 },
      );
    }
  }, [finishedResult, gameId, soundEnabled]);

  const isFinished = finishedResult !== null;

  useEffect(() => {
    if (gameId !== "rhythm" || isFinished) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === "ArrowUp") {
        e.preventDefault();
        triggerJump();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    let rafId = 0;
    let last = performance.now();
    let timerAcc = 0;

    const awardComboPoints = (pts: number, label: string, color: string, px: number, py: number) => {
      const st = rhythmRef.current;
      const nextCombo = st.combo + 1;
      st.combo = nextCombo;
      st.maxCombo = Math.max(st.maxCombo, nextCombo);
      const mult = happiness >= 95 ? 2 : 1;
      const totalPts = pts + nextCombo * 10 * mult;
      st.score += totalPts;
      st.popups.push({ x: px, y: py, text: `${label} +${totalPts}`, color, life: 0.75 });
      setRhythmScore(st.score);
      setRhythmCombo(nextCombo);
      setRhythmMaxCombo(st.maxCombo);
      setRhythmFeedback(`${label} +${totalPts}`);
    };

    const handleObstacleHit = (label: string, px: number, py: number) => {
      const st = rhythmRef.current;
      if (st.invulnTimer > 0) return false;
      st.invulnTimer = 1.05;
      st.combo = 0;
      st.petVy = -210;
      st.hearts = Math.max(0, st.hearts - 1);
      st.popups.push({ x: px, y: py, text: label, color: "#ef4444", life: 0.8 });
      setRhythmCombo(0);
      setRhythmHearts(st.hearts);
      setRhythmFeedback(label);
      ForestSoundFX.blip(soundEnabled);
      if (st.hearts <= 0) {
        st.ended = true;
        const coinsEarned = Math.min(38, Math.round(st.score / 85));
        finishGame({
          gameId: "rhythm",
          score: st.score,
          coinsEarned,
          happinessDelta: 12,
          energyDelta: -10,
          summary: `¡Buen intento! ${petName} sumó ${st.score} puntos en el claro.`,
        });
        return true;
      }
      return false;
    };

    const loop = (now: number) => {
      if (pausedRef.current) {
        last = now;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = rhythmRef.current;
      if (st.ended) return;

      timerAcc += dt;
      if (timerAcc >= 1) {
        timerAcc -= 1;
        st.timeLeft = Math.max(0, st.timeLeft - 1);
        setRhythmTime(st.timeLeft);
        if (includeBots) setRhythmGhostScore((g) => g + 48 + Math.floor(Math.random() * 38));
        if (st.timeLeft <= 0) {
          st.ended = true;
          const coinsEarned = Math.min(38, Math.round(st.score / 85));
          finishGame({
            gameId: "rhythm",
            score: st.score,
            coinsEarned,
            happinessDelta: 18,
            energyDelta: -10,
            summary: `¡${petName} alcanzó ${st.score} pts con combo máximo ×${st.maxCombo}!`,
          });
          return;
        }
      }

      const canvas = rhythmCanvasRef.current;
      const ctx = canvas?.getContext("2d");
      const W = canvas?.width ?? 920;
      const H = canvas?.height ?? 400;
      const groundY = Math.round(H * 0.74);
      const petX = Math.round(W * 0.24);

      const prevPetY = st.petY;
      // Física parabólica del salto y zancada en carrera
      st.petVy += 1050 * dt;
      st.petY += st.petVy * dt;
      if (st.petY > 0) {
        st.petY = 0;
        st.petVy = 0;
      }
      if (st.spinTimer > 0) st.spinTimer = Math.max(0, st.spinTimer - dt);
      if (st.invulnTimer > 0) st.invulnTimer = Math.max(0, st.invulnTimer - dt);

      if (st.petY >= -1) {
        st.runPhase += dt * 16;
        if (Math.random() < dt * 9) {
          st.dust.push({ x: 0.21, y: 0.74, life: 0.28, r: 4 });
        }
      }

      // Spawn troncos y setas musicales
      st.nextSpawn -= dt;
      if (st.nextSpawn <= 0) {
        const isLog = st.idSeq % 3 === 0;
        const colors = ["#f472b6", "#38bdf8", "#a78bfa", "#facc15"];
        st.obstacles.push({
          id: st.idSeq++,
          x: 1.06,
          kind: isLog ? "log" : "shroom",
          color: colors[st.idSeq % colors.length],
          bounced: false,
          hit: false,
          scored: false,
          squash: 0,
        });
        st.nextSpawn = 1.0 + Math.random() * 0.45;
      }

      // Físicas reales AABB para troncos y setas
      const petHalfW = 19;
      const petH = 38;
      const petLeft = petX - petHalfW;
      const petRight = petX + petHalfW;
      const petBottom = groundY + st.petY;
      const prevPetBottom = groundY + prevPetY;
      const petTop = petBottom - petH;

      for (const obs of st.obstacles) {
        obs.x -= dt * 0.36;
        if (obs.squash > 0) obs.squash = Math.max(0, obs.squash - dt * 4);

        const ox = Math.round(obs.x * W);
        const obsW = obs.kind === "log" ? 56 : 48;
        const obsH = obs.kind === "log" ? 30 : 42;
        const obsLeft = ox - obsW / 2;
        const obsRight = ox + obsW / 2;
        const obsTop = groundY - obsH;

        const overlapX = petRight > obsLeft && petLeft < obsRight;
        const overlapY = petBottom > obsTop && petTop < groundY;

        if (overlapX && overlapY && !obs.hit) {
          if (obs.kind === "shroom") {
            const landedFromTop = prevPetBottom <= obsTop + 16 && st.petVy >= 0;
            if (landedFromTop && !obs.bounced) {
              obs.bounced = true;
              obs.scored = true;
              obs.squash = 1;
              st.petY = obsTop - groundY;
              st.petVy = -450;
              st.spinTimer = 0.56;
              const perfectBonus = energy < 20 ? 110 : 150;
              awardComboPoints(perfectBonus, "¡PERFECT!", "#facc15", ox, obsTop - 16);
              playTone(880, soundEnabled);
            } else if (!obs.bounced) {
              obs.hit = true;
              if (handleObstacleHit("¡BLOQUEADO!", ox, obsTop - 14)) return;
            }
          } else {
            const landedOnLog = prevPetBottom <= obsTop + 10 && st.petVy >= 0;
            if (landedOnLog) {
              st.petY = obsTop - groundY;
              st.petVy = -260;
              if (!obs.scored) {
                obs.scored = true;
                awardComboPoints(80, "¡SALTO!", "#4ade80", ox, obsTop - 14);
                playTone(659.25, soundEnabled);
              }
            } else {
              obs.hit = true;
              if (handleObstacleHit("¡TROPIEZO!", ox, obsTop - 14)) return;
            }
          }
        } else if (!obs.scored && !obs.hit && obsRight < petLeft) {
          obs.scored = true;
          awardComboPoints(60, "¡ESQUIVE!", "#38bdf8", petX, petTop - 10);
          playTone(587.33, soundEnabled);
        }
      }
      st.obstacles = st.obstacles.filter((o) => o.x > -0.1);
      st.dust = st.dust
        .map((d) => ({ ...d, x: d.x - dt * 0.25, life: d.life - dt }))
        .filter((d) => d.life > 0);
      st.popups = st.popups
        .map((p) => ({ ...p, y: p.y - dt * 42, life: p.life - dt }))
        .filter((p) => p.life > 0);

      if (canvas && ctx) {
        ctx.clearRect(0, 0, W, H);

        // Pista de hierba retro con borde pixelado
        ctx.fillStyle = "rgba(18, 46, 30, 0.52)";
        ctx.fillRect(0, groundY, W, H - groundY);
        ctx.fillStyle = "#4fa857";
        ctx.fillRect(0, groundY - 4, W, 10);
        ctx.fillStyle = "#111827";
        ctx.fillRect(0, groundY - 6, W, 3);

        // Marcas de césped desplazándose para reforzar sensación de velocidad
        const scrollOffset = Math.floor((now / 1000) * 330) % 64;
        ctx.fillStyle = "#74c67a";
        for (let gx = -scrollOffset; gx < W; gx += 64) {
          ctx.fillRect(gx, groundY + 14, 16, 4);
          ctx.fillRect(gx + 34, groundY + 28, 10, 4);
        }

        // Partículas de polvo al correr
        for (const d of st.dust) {
          ctx.fillStyle = `rgba(244, 244, 240, ${Math.min(1, d.life * 2.5)})`;
          ctx.beginPath();
          ctx.arc(d.x * W, groundY - 2, d.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Troncos musgosos y setas musicales con contorno
        for (const obs of st.obstacles) {
          const ox = Math.round(obs.x * W);
          if (obs.kind === "log") {
            ctx.fillStyle = "#111827";
            ctx.fillRect(ox - 30, groundY - 32, 60, 32);
            ctx.fillStyle = "#7c4a32";
            ctx.fillRect(ox - 27, groundY - 28, 54, 26);
            ctx.fillStyle = "#4fa857";
            ctx.fillRect(ox - 27, groundY - 30, 54, 8);
            ctx.fillStyle = "#facc15";
            ctx.fillRect(ox - 12, groundY - 29, 4, 4);
            ctx.fillRect(ox + 10, groundY - 28, 4, 4);
          } else {
            const sq = Math.round(obs.squash * 8);
            const capTop = groundY - 42 + sq;
            ctx.fillStyle = "#111827";
            ctx.fillRect(ox - 12, groundY - 22 + sq, 24, 22 - sq);
            ctx.fillStyle = "#fff6e6";
            ctx.fillRect(ox - 9, groundY - 20 + sq, 18, 19 - sq);

            ctx.fillStyle = "#111827";
            ctx.fillRect(ox - 26, capTop - 2, 52, 24);
            ctx.fillStyle = obs.color;
            ctx.fillRect(ox - 23, capTop + 1, 46, 18);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(ox - 14, capTop + 5, 8, 7);
            ctx.fillRect(ox + 5, capTop + 6, 7, 7);
          }
        }

        // Mascota con animación de carrera de bolsillo + voltereta aérea
        const isAirborne = st.petY < -2;
        const stride = isAirborne ? 0.85 : Math.sin(st.runPhase);
        const bob = isAirborne ? 0 : Math.abs(Math.cos(st.runPhase)) * 4;
        const py = Math.round(groundY - 22 + st.petY - bob);

        // Sombra en el suelo
        const shadowScale = Math.max(0.45, 1 + st.petY / 180);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.fillRect(
          Math.round(petX - 20 * shadowScale),
          groundY - 2,
          Math.round(40 * shadowScale),
          6,
        );

        const blinkHide = st.invulnTimer > 0 && Math.floor(st.invulnTimer * 18) % 2 === 0;
        if (!blinkHide) {
          const sheetImg = getMinigamePetSheet(eggId, stageRef.current);
          const hasSheet = Boolean(
            sheetImg &&
              sheetImg.complete &&
              sheetImg.naturalWidth > 0 &&
              sheetImg.naturalWidth % PET_SPRITE_FRAME_COUNT === 0,
          );

          ctx.save();
          if (hasSheet && sheetImg) {
            const frameW = sheetImg.naturalWidth / PET_SPRITE_FRAME_COUNT;
            const frameH = sheetImg.naturalHeight;
            const frameIdx = isAirborne
              ? 2
              : Math.floor(Math.abs(st.runPhase * 1.15)) % PET_SPRITE_FRAME_COUNT;
            const drawH = stageRef.current >= 3 ? 74 : stageRef.current === 2 ? 66 : 60;
            const drawW = Math.round(drawH * (frameW / frameH));
            const footY = Math.round(groundY + st.petY - bob);

            ctx.translate(petX, Math.round(footY - drawH * 0.45));
            if (st.spinTimer > 0) {
              ctx.rotate(((0.56 - st.spinTimer) / 0.56) * Math.PI * 2);
            } else if (isAirborne) {
              ctx.rotate(-0.08);
            }
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(
              sheetImg,
              frameIdx * frameW,
              0,
              frameW,
              frameH,
              -Math.round(drawW / 2),
              -Math.round(drawH * 0.55),
              drawW,
              drawH,
            );
          } else {
            ctx.translate(petX, py);
            if (st.spinTimer > 0) {
              ctx.rotate(((0.56 - st.spinTimer) / 0.56) * Math.PI * 2);
            } else if (!isAirborne) {
              ctx.rotate(0.08 + Math.sin(st.runPhase) * 0.05);
            } else {
              ctx.rotate(-0.12);
            }

            ctx.fillStyle = "#111827";
            ctx.fillRect(Math.round(-14 - stride * 9), 11, 13, 10);
            ctx.fillStyle = palette.shade;
            ctx.fillRect(Math.round(-12 - stride * 9), 13, 9, 6);

            ctx.fillStyle = "#111827";
            ctx.fillRect(-21, -18, 42, 34);
            ctx.fillStyle = palette.body;
            ctx.fillRect(-18, -15, 36, 28);

            ctx.fillStyle = "#111827";
            ctx.fillRect(Math.round(2 + stride * 10), 11, 14, 10);
            ctx.fillStyle = palette.accent;
            ctx.fillRect(Math.round(4 + stride * 10), 13, 10, 6);
          }

          ctx.restore();
        }

        // Popups flotantes de puntuación / golpes
        ctx.font = "bold 15px monospace";
        ctx.textAlign = "center";
        for (const p of st.popups) {
          ctx.fillStyle = "#111827";
          ctx.fillText(p.text, p.x + 2, p.y + 2);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [eggId, energy, finishGame, gameId, happiness, includeBots, isFinished, palette, petName, soundEnabled, triggerJump]);

  /* =========================================================================
     MINIJUEGO B: RECOLECCIÓN COOPERATIVA
     ========================================================================= */
  const harvestCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [harvestTime, setHarvestTime] = useState(35);
  const [harvestScore, setHarvestScore] = useState(0);
  const [harvestMult, setHarvestMult] = useState(1);
  const [recipeCounts, setRecipeCounts] = useState({ berries: 0, drops: 0, acorns: 0 });
  const [harvestPopup, setHarvestPopup] = useState<string>("¡Mueve con ratón o ← →!");

  const harvestRef = useRef({
    p1x: 0.35,
    p2x: 0.65,
    prevP1x: 0.35,
    prevP2x: 0.65,
    phase1: 0,
    phase2: 0,
    score: 0,
    mult: 1,
    berries: 0,
    drops: 0,
    acorns: 0,
    timeLeft: 35,
    ended: false,
    dropsList: [] as Array<{
      id: number;
      x: number;
      y: number;
      vy: number;
      sway: number;
      kind: "berries" | "drops" | "acorns";
    }>,
    popups: [] as Array<{ x: number; y: number; text: string; color: string; life: number }>,
    nextDrop: 0.35,
    idSeq: 1,
  });

  useEffect(() => {
    if (gameId !== "harvest" || isFinished) return;

    const loadImg = (src: string) => {
      const img = new Image();
      img.src = src;
      return img;
    };
    const spriteMap = {
      berries: loadImg(getItemImageSrc("baya_roja")),
      drops: loadImg("/items/manzana_claro.png"),
      acorns: loadImg("/items/platano_dulce.png"),
    };

    const onKey = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      const st = harvestRef.current;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        st.p1x = Math.max(0.08, st.p1x - 0.055);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        st.p1x = Math.min(0.92, st.p1x + 0.055);
      }
    };
    window.addEventListener("keydown", onKey);

    let rafId = 0;
    let last = performance.now();
    let timerAcc = 0;

    const loop = (now: number) => {
      if (pausedRef.current) {
        last = now;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const st = harvestRef.current;
      if (st.ended) return;

      timerAcc += dt;
      if (timerAcc >= 1) {
        timerAcc -= 1;
        st.timeLeft = Math.max(0, st.timeLeft - 1);
        setHarvestTime(st.timeLeft);
        if (st.timeLeft <= 0) {
          st.ended = true;
          const coinsEarned = Math.min(36, Math.round(st.score / 55));
          finishGame({
            gameId: "harvest",
            score: st.score,
            coinsEarned,
            happinessDelta: 15,
            energyDelta: -8,
            summary: `Receta cooperativa: ${st.berries} fresas, ${st.drops} manzanas y ${st.acorns} plátanos.`,
            details: {
              harvestCounts: { berries: st.berries, drops: st.drops, acorns: st.acorns },
            },
          });
          return;
        }
      }

      // IA co-op de Momo buscando la fruta más cercana en la mitad derecha
      const targetForMomo = includeBots ? (st.dropsList.find((d) => d.x > 0.48) ?? st.dropsList[0]) : undefined;
      if (targetForMomo) {
        const diff = targetForMomo.x - st.p2x;
        st.p2x += Math.sign(diff) * Math.min(Math.abs(diff), dt * 0.44);
      }

      if (Math.abs(st.p1x - st.prevP1x) > 0.001) st.phase1 += dt * 16;
      if (Math.abs(st.p2x - st.prevP2x) > 0.001) st.phase2 += dt * 14;
      st.prevP1x = st.p1x;
      st.prevP2x = st.p2x;

      st.nextDrop -= dt;
      if (st.nextDrop <= 0) {
        const r = Math.random();
        const kind: "berries" | "drops" | "acorns" =
          r < 0.42 ? "berries" : r < 0.76 ? "drops" : "acorns";
        st.dropsList.push({
          id: st.idSeq++,
          x: 0.1 + Math.random() * 0.8,
          y: 0.04,
          vy: 0.27 + Math.random() * 0.14,
          sway: Math.random() * Math.PI * 2,
          kind,
        });
        st.nextDrop = 0.5;
      }

      const canvas = harvestCanvasRef.current;
      const ctx = canvas?.getContext("2d");
      const W = canvas?.width ?? 920;
      const H = canvas?.height ?? 420;
      const groundY = Math.round(H * 0.8);

      const remaining: typeof st.dropsList = [];
      for (const item of st.dropsList) {
        item.y += item.vy * dt;
        const caughtP1 = item.y > 0.67 && item.y < 0.82 && Math.abs(item.x - st.p1x) < 0.085;
        const caughtP2 = item.y > 0.67 && item.y < 0.82 && Math.abs(item.x - st.p2x) < 0.08;

        if (caughtP1 || caughtP2) {
          // Exceder la receta penaliza: -40 pts y multiplicador a ×1.
          const recipeTarget = item.kind === "berries" ? 8 : item.kind === "drops" ? 5 : 3;
          const alreadyHave =
            item.kind === "berries" ? st.berries : item.kind === "drops" ? st.drops : st.acorns;
          const isExcess = alreadyHave >= recipeTarget;
          const pts = isExcess
            ? -40
            : (item.kind === "acorns" ? 200 : item.kind === "drops" ? 100 : 50) * st.mult;
          st.score = Math.max(0, st.score + pts);
          if (item.kind === "berries") st.berries += 1;
          else if (item.kind === "drops") st.drops += 1;
          else st.acorns += 1;
          st.mult = isExcess
            ? 1
            : Math.min(4, 1 + Math.floor((st.berries + st.drops + st.acorns) / 5));
          st.popups.push({
            x: item.x * W,
            y: groundY - 46,
            text: `+${pts}`,
            color: item.kind === "acorns" ? "#facc15" : "#4ade80",
            life: 0.65,
          });
          setHarvestScore(st.score);
          setHarvestMult(st.mult);
          setRecipeCounts({ berries: st.berries, drops: st.drops, acorns: st.acorns });
          setHarvestPopup(
            isExcess
              ? "¡Ya tienes suficientes de ese ingrediente! -40 pts y multiplicador ×1"
              : item.kind === "acorns"
                ? `¡PLÁTANO DORADO! +${pts}`
                : `+${pts} pts (${caughtP1 ? petName : "CPU · Momo"})`,
          );
          playTone(item.kind === "acorns" ? 987.77 : 659.25, soundEnabled);
          continue;
        }
        if (item.y < 0.94) remaining.push(item);
      }
      st.dropsList = remaining;
      st.popups = st.popups
        .map((p) => ({ ...p, y: p.y - dt * 40, life: p.life - dt }))
        .filter((p) => p.life > 0);

      if (canvas && ctx) {
        ctx.clearRect(0, 0, W, H);

        // Pradera inferior estilizada
        ctx.fillStyle = "rgba(18, 46, 30, 0.45)";
        ctx.fillRect(0, groundY, W, H - groundY);
        ctx.fillStyle = "#4fa857";
        ctx.fillRect(0, groundY - 4, W, 8);
        ctx.fillStyle = "#111827";
        ctx.fillRect(0, groundY - 6, W, 3);

        // Frutas reales cayendo con balanceo y destello
        for (const item of st.dropsList) {
          const ix = Math.round(item.x * W + Math.sin(t * 4 + item.sway) * 5);
          const iy = Math.round(item.y * H);
          const sprite = spriteMap[item.kind];

          ctx.fillStyle = "rgba(255, 248, 200, 0.35)";
          ctx.beginPath();
          ctx.arc(ix, iy, 22, 0, Math.PI * 2);
          ctx.fill();

          if (sprite.complete && sprite.naturalWidth > 0) {
            ctx.save();
            ctx.translate(ix, iy);
            ctx.rotate(Math.sin(t * 3 + item.sway) * 0.16);
            // Proporción natural dentro de 40x40 (contain): forzar el
            // cuadrado estiraba la manzana (95x106) y el plátano (98x93).
            const escala = Math.min(40 / sprite.naturalWidth, 40 / sprite.naturalHeight);
            const ancho = sprite.naturalWidth * escala;
            const alto = sprite.naturalHeight * escala;
            ctx.drawImage(sprite, -ancho / 2, -alto / 2, ancho, alto);
            ctx.restore();
          } else {
            ctx.fillStyle = item.kind === "acorns" ? "#facc15" : "#e63946";
            ctx.fillRect(ix - 12, iy - 12, 24, 24);
          }
        }

        // Mascotas en pixel art 16-bit animadas por fotogramas con cesta tejida delante
        const drawCollector = (
          nx: number,
          phase: number,
          body: string,
          shade: string,
          accent: string,
          species: EggId,
          collectorStage: number,
        ) => {
          const cx = Math.round(nx * W);
          const cy = Math.round(groundY - 22);
          const stride = Math.sin(phase);
          ctx.fillStyle = "rgba(0,0,0,0.25)";
          ctx.fillRect(cx - 20, groundY - 2, 40, 6);

          const sheetImg = getMinigamePetSheet(species, collectorStage);
          const hasSheet = Boolean(
            sheetImg &&
              sheetImg.complete &&
              sheetImg.naturalWidth > 0 &&
              sheetImg.naturalWidth % PET_SPRITE_FRAME_COUNT === 0,
          );

          if (hasSheet && sheetImg) {
            const frameW = sheetImg.naturalWidth / PET_SPRITE_FRAME_COUNT;
            const frameH = sheetImg.naturalHeight;
            const frameIdx = Math.floor(Math.abs(phase * 1.1) + t * 4.2) % PET_SPRITE_FRAME_COUNT;
            const drawH = collectorStage >= 3 ? 70 : collectorStage === 2 ? 64 : 58;
            const drawW = Math.round(drawH * (frameW / frameH));
            const bobY = Math.round(Math.abs(stride) * 2);
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(
              sheetImg,
              frameIdx * frameW,
              0,
              frameW,
              frameH,
              cx - Math.round(drawW / 2),
              groundY - drawH - bobY + 2,
              drawW,
              drawH,
            );
            ctx.restore();
          } else {
            ctx.fillStyle = "#111827";
            ctx.fillRect(Math.round(cx - 14 - stride * 6), cy + 12, 12, 9);
            ctx.fillRect(Math.round(cx + 2 + stride * 6), cy + 12, 12, 9);
            ctx.fillStyle = shade;
            ctx.fillRect(Math.round(cx - 12 - stride * 6), cy + 14, 8, 5);
            ctx.fillStyle = accent;
            ctx.fillRect(Math.round(cx + 4 + stride * 6), cy + 14, 8, 5);

            ctx.fillStyle = "#111827";
            ctx.fillRect(cx - 21, cy - 18, 42, 34);
            ctx.fillStyle = body;
            ctx.fillRect(cx - 18, cy - 15, 36, 28);
          }

          // Cesta tejida pixel art delante de las manitas
          ctx.fillStyle = "#111827";
          ctx.fillRect(cx - 20, cy + 2, 40, 16);
          ctx.fillStyle = "#b87a4b";
          ctx.fillRect(cx - 17, cy + 5, 34, 11);
          ctx.fillStyle = "#754c29";
          ctx.fillRect(cx - 17, cy + 5, 34, 4);
        };

        drawCollector(st.p1x, st.phase1, palette.body, palette.shade, palette.accent, eggId, stageRef.current);
        drawCollector(st.p2x, st.phase2, "#e2483d", "#a82c26", "#f59e42", "huevo2", Math.min(3, stageRef.current));

        ctx.font = "bold 16px monospace";
        ctx.textAlign = "center";
        for (const p of st.popups) {
          ctx.fillStyle = "#111827";
          ctx.fillText(p.text, p.x + 2, p.y + 2);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
    };
  }, [eggId, finishGame, gameId, includeBots, isFinished, palette, petName, soundEnabled]);

  /* =========================================================================
     MINIJUEGO C: SECUENCIA DE LUCES · MEMORIA
     ========================================================================= */
  const [lightsRound, setLightsRound] = useState(1);
  const [lightsSequence, setLightsSequence] = useState<number[]>(() => generateMixedPattern(3));
  const [lightsUserStep, setLightsUserStep] = useState(0);
  const [lightsPlayingDemo, setLightsPlayingDemo] = useState(true);
  const [litMushroom, setLitMushroom] = useState<number | null>(null);
  const [lightsCombo, setLightsCombo] = useState(0);
  const [lightsTurn, setLightsTurn] = useState<"player" | "friend">("player");
  const [lightsStatus, setLightsStatus] = useState("Observa la secuencia luminosa...");
  const pressFlashTimerRef = useRef<number | null>(null);
  const demoCleanupRef = useRef<(() => void) | null>(null);
  const demoInterruptedRef = useRef(false);
  const hintBusyRef = useRef(false);

  const playLightsDemo = useCallback(
    (seq: number[]) => {
      const timers: number[] = [];
      const initTimer = window.setTimeout(() => {
        setLightsPlayingDemo(true);
        setLightsStatus("Observa la secuencia luminosa...");
      }, 0);
      timers.push(initTimer);

      seq.forEach((nodeIdx, i) => {
        const t1 = window.setTimeout(() => {
          setLitMushroom(nodeIdx);
          playTone(MUSHROOM_NODES[nodeIdx].freq, soundEnabled);
        }, i * 560 + 250);
        const t2 = window.setTimeout(() => {
          setLitMushroom(null);
        }, i * 560 + 620);
        timers.push(t1, t2);
      });
      const endTimer = window.setTimeout(() => {
        setLightsPlayingDemo(false);
        setLightsUserStep(0);
        setLightsTurn("player");
        setLightsStatus(`¡Tu turno, ${petName}! Repite los ${seq.length} pasos.`);
      }, seq.length * 560 + 700);
      timers.push(endTimer);
      return () => timers.forEach((id) => window.clearTimeout(id));
    },
    [petName, soundEnabled],
  );

  useEffect(() => {
    if (gameId !== "lights" || finishedResult) return;
    const cleanup = playLightsDemo(lightsSequence);
    demoCleanupRef.current = cleanup;
    return () => {
      cleanup();
      if (demoCleanupRef.current === cleanup) demoCleanupRef.current = null;
    };
  }, [finishedResult, gameId, lightsSequence, playLightsDemo]);

  // Pausa real en Luces: si pausas durante la demostración, los temporizadores
  // se cancelan y la secuencia se repite entera al reanudar (sin saltos ni
  // destellos perdidos). Fuera de la demo, la entrada queda congelada.
  useEffect(() => {
    if (gameId !== "lights") return;
    if (paused) {
      if (pressFlashTimerRef.current !== null) {
        window.clearTimeout(pressFlashTimerRef.current);
        pressFlashTimerRef.current = null;
        setLitMushroom(null);
      }
      if (lightsPlayingDemo && demoCleanupRef.current) {
        demoCleanupRef.current();
        demoCleanupRef.current = null;
        demoInterruptedRef.current = true;
        setLitMushroom(null);
        setLightsStatus("Pausa: la secuencia se repetirá entera al reanudar.");
      }
    } else if (demoInterruptedRef.current) {
      demoInterruptedRef.current = false;
      const cleanup = playLightsDemo(lightsSequence);
      demoCleanupRef.current = cleanup;
    }
  }, [gameId, lightsPlayingDemo, lightsSequence, paused, playLightsDemo]);

  const handlePressMushroom = useCallback(
    (idx: number) => {
      if (gameId !== "lights" || lightsPlayingDemo || finishedResult || pausedRef.current) return;
      if (pressFlashTimerRef.current !== null) {
        window.clearTimeout(pressFlashTimerRef.current);
      }
      setLitMushroom(idx);
      playTone(MUSHROOM_NODES[idx].freq, soundEnabled);
      pressFlashTimerRef.current = window.setTimeout(() => {
        setLitMushroom(null);
        pressFlashTimerRef.current = null;
      }, 240);

      const expected = lightsSequence[lightsUserStep];
      if (idx !== expected) {
        const finalScore = (lightsRound - 1) * 150 + lightsCombo * 30;
        finishGame({
          gameId: "lights",
          score: finalScore,
          coinsEarned: Math.min(40, Math.round(finalScore / 32)),
          happinessDelta: 14,
          energyDelta: 8,
          summary: includeBots ? `¡${petName} y CPU · LunaPixel completaron ${lightsRound - 1} rondas luminosas!` : `¡${petName} completó ${lightsRound - 1} rondas luminosas!`,
        });
        return;
      }

      const nextStep = lightsUserStep + 1;
      const nextCombo = lightsCombo + 1;
      setLightsCombo(nextCombo);

      if (nextStep >= lightsSequence.length) {
        if (lightsRound >= 5) {
          const finalScore = 900 + nextCombo * 35;
          finishGame({
            gameId: "lights",
            score: finalScore,
            coinsEarned: 40,
            happinessDelta: 22,
            energyDelta: 12,
            summary: "¡Secuencia perfecta! La Secuencia de Luces iluminó todo el claro.",
          });
          return;
        }
        const nextRound = lightsRound + 1;
        setLightsRound(nextRound);
        setLightsSequence(generateMixedPattern(2 + nextRound));
      } else {
        setLightsUserStep(nextStep);
        setLightsTurn(nextStep % 2 === 1 ? "friend" : "player");
        setLightsStatus(
          nextStep % 2 === 1
            ? `Paso ${nextStep + 1}/${lightsSequence.length} · ${includeBots ? "Cooperativo con CPU · LunaPixel" : "Modo solitario"}`
            : `Paso ${nextStep + 1}/${lightsSequence.length} · ¡Tu turno, ${petName}!`,
        );
      }
    },
    [
      finishGame,
      finishedResult,
      gameId,
      includeBots,
      lightsCombo,
      lightsPlayingDemo,
      lightsRound,
      lightsSequence,
      lightsUserStep,
      petName,
      soundEnabled,
    ],
  );

  useEffect(() => {
    if (gameId !== "lights" || finishedResult) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 5) {
        handlePressMushroom(n - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finishedResult, gameId, handlePressMushroom]);

  const handleLightsHint = async () => {
    if (lightsPlayingDemo || pausedRef.current || hintBusyRef.current) return;
    if (coins < 10) {
      ForestSoundFX.blip(soundEnabled);
      setLightsStatus("Necesitas 10 monedas para iluminar una pista.");
      return;
    }
    hintBusyRef.current = true;
    try {
      // El cobro es real en servidor (saldo comprobado en MySQL); solo si
      // se cobra se ilumina la pista.
      const charged = await onBuyHint();
      if (!charged) {
        ForestSoundFX.blip(soundEnabled);
        setLightsStatus("No se pudo cobrar la pista en el servidor (saldo o sesión).");
        return;
      }
      const hintIdx = lightsSequence[lightsUserStep];
      setLitMushroom(hintIdx);
      playTone(MUSHROOM_NODES[hintIdx].freq, soundEnabled);
      setLightsStatus(
        `Pista iluminada (−10 🪙 cobradas en servidor): seta ${hintIdx + 1} (${MUSHROOM_NODES[hintIdx].label}).`,
      );
      window.setTimeout(() => setLitMushroom(null), 500);
    } finally {
      hintBusyRef.current = false;
    }
  };

  return (
    <div
      className={
        embeddedInConsole
          ? `w-full h-full flex flex-col justify-between p-1.5 sm:p-3 ${gameId === "lights" ? "bg-[#0d1b2a] text-white rounded-xl" : ""}`
          : `minigame-overlay${gameId === "lights" ? " minigame-overlay--night" : ""}`
      }
      role={embeddedInConsole ? "region" : "dialog"}
      aria-modal={embeddedInConsole ? undefined : "true"}
      aria-label="Área activa del minijuego RelicPocket"
    >
      {/* SALTO RÍTMICO */}
      {gameId === "rhythm" && !finishedResult && (
        <div
          className="minigame-stage"
          onClick={triggerJump}
          role="presentation"
        >
          <div className="minigame-top-row" onClick={(e) => e.stopPropagation()}>
            <div className="forest-card px-3.5 py-2">
              <div className="font-pixel-ui text-[10px] font-bold">
                RELICPOCKET · SALTO RÍTMICO
              </div>
              <div className="mt-1 flex gap-1 text-sm" aria-label={`Vidas: ${rhythmHearts}`}>
                {Array.from({ length: 3 }, (_, i) => (
                  <span key={i}>{i < rhythmHearts ? "❤️" : "🤍"}</span>
                ))}
              </div>
            </div>

            <div className="forest-card px-4 py-2 flex items-center gap-4">
              <div>
                <span className="block font-pixel-ui text-[8px] opacity-75">TIEMPO</span>
                <strong className="font-pixel-ui text-xs">00:{String(rhythmTime).padStart(2, "0")}</strong>
              </div>
              <div className="minigame-beat-track" aria-hidden="true">
                <div className="minigame-beat-line" />
                {[18, 42, 68, 90].map((pos, idx) => (
                  <span
                    key={idx}
                    className="minigame-beat-note"
                    style={{ left: `${pos}%` }}
                  >
                    ♪
                  </span>
                ))}
              </div>
              <div>
                <span className="block font-pixel-ui text-[8px] opacity-75">PUNTOS</span>
                <strong className="font-pixel-ui text-xs">{rhythmScore}</strong>
              </div>
            </div>

            <div className="forest-card px-3.5 py-2 flex items-center gap-2.5">
              <div>
                <div className="font-pixel-ui text-[9px] font-bold">{includeBots ? "CPU · LunaPixel (fantasma)" : "Sin rival CPU"}</div>
                <div className="font-pixel-ui text-[11px]">{rhythmGhostScore} pts</div>
              </div>
              <button
                type="button"
                onClick={onExit}
                className="forest-btn px-2.5 py-1.5 font-pixel-ui text-[9px] font-bold"
              >
                SALIR
              </button>
            </div>
          </div>

          <div className="minigame-center-banner font-pixel-ui text-xs">
            {rhythmFeedback} · COMBO ×{rhythmCombo}
          </div>

          <div className="minigame-canvas-frame">
            <canvas
              ref={rhythmCanvasRef}
              width={920}
              height={420}
              className="minigame-canvas"
            />
          </div>

          <div className="minigame-bottom-row" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={triggerJump}
              className="forest-btn forest-btn-primary min-h-12 px-5 py-2.5 font-pixel-ui text-xs font-bold"
            >
              ⬆️ SALTAR (ESPACIO / TOQUE)
            </button>
            <div className="forest-card px-3.5 py-2 font-pixel-ui text-[10px]">
              COMBO MÁX ×{rhythmMaxCombo} · ENERGÍA {Math.round(energy)}%
            </div>
          </div>
        </div>
      )}

      {/* RECOLECCIÓN COOPERATIVA */}
      {gameId === "harvest" && !finishedResult && (
        <div
          className="minigame-stage"
          onMouseMove={(e) => {
            if (pausedRef.current) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
            harvestRef.current.p1x = Math.max(0.08, Math.min(0.92, nx));
          }}
          onTouchMove={(e) => {
            if (pausedRef.current || !e.touches[0]) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = (e.touches[0].clientX - rect.left) / Math.max(1, rect.width);
            harvestRef.current.p1x = Math.max(0.08, Math.min(0.92, nx));
          }}
        >
          <div className="minigame-top-row">
            <div className="forest-card px-3.5 py-2">
              <div className="font-pixel-ui text-[10px] font-bold">
                RECOLECCIÓN COOPERATIVA
              </div>
              <div className="text-[11px] opacity-80">
                Tiempo: 00:{String(harvestTime).padStart(2, "0")} · Multi ×{harvestMult}
              </div>
            </div>

            <div className="forest-card px-4 py-2 font-pixel-ui text-[10px] flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <img src={getItemImageSrc("baya_roja")} alt="Fresas" className="w-4 h-4 object-contain" />
                {recipeCounts.berries}/8
              </span>
              <span className="inline-flex items-center gap-1">
                <img src="/items/manzana_claro.png" alt="Manzanas" className="w-4 h-4 object-contain" />
                {recipeCounts.drops}/5
              </span>
              <span className="inline-flex items-center gap-1">
                <img src="/items/platano_dulce.png" alt="Plátanos" className="w-4 h-4 object-contain" />
                {recipeCounts.acorns}/3
              </span>
            </div>

            <div className="forest-card px-3.5 py-2 flex items-center gap-2.5">
              <strong className="font-pixel-ui text-xs">{harvestScore} PTS</strong>
              <button
                type="button"
                onClick={onExit}
                className="forest-btn px-2.5 py-1.5 font-pixel-ui text-[9px] font-bold"
              >
                SALIR
              </button>
            </div>
          </div>

          <div className="minigame-center-banner font-pixel-ui text-xs">
            {harvestPopup}
          </div>

          <div className="minigame-canvas-frame">
            <canvas
              ref={harvestCanvasRef}
              width={920}
              height={420}
              className="minigame-canvas"
            />
          </div>

          <div className="minigame-bottom-row">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (pausedRef.current) return;
                  harvestRef.current.p1x = Math.max(0.08, harvestRef.current.p1x - 0.1);
                }}
                className="forest-btn forest-btn-primary min-h-12 px-4 py-2 font-pixel-ui text-xs font-bold"
                aria-label="Mover cesta a la izquierda"
              >
                ◀ IZQUIERDA
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pausedRef.current) return;
                  harvestRef.current.p1x = Math.min(0.92, harvestRef.current.p1x + 0.1);
                }}
                className="forest-btn forest-btn-primary min-h-12 px-4 py-2 font-pixel-ui text-xs font-bold"
                aria-label="Mover cesta a la derecha"
              >
                DERECHA ▶
              </button>
            </div>
            <div className="forest-card px-3.5 py-2 font-pixel-ui text-[10px]">
              P1: {petName.toUpperCase()} · {includeBots ? "P2: CPU · MOMO (CO-OP)" : "SIN CPU"}
            </div>
          </div>
        </div>
      )}

      {/* SECUENCIA DE LUCES · MEMORIA */}
      {gameId === "lights" && !finishedResult && (
        <div className="minigame-stage">
          <div className="minigame-top-row">
            <div className="forest-card px-3.5 py-2">
              <div className="font-pixel-ui text-[10px] font-bold">
                SECUENCIA DE LUCES · RONDA {lightsRound}/5
              </div>
              <div className="text-[11px] opacity-80">
                {lightsTurn === "player" || !includeBots ? `¡Tu turno! (${petName})` : "Turno compartido: CPU · LunaPixel"}
              </div>
            </div>

            <div className="forest-card px-4 py-2 font-pixel-ui text-[10px]">
              COMBO ×{lightsCombo} · PREMIO: HASTA 40🪙 + 36 XP
            </div>

            <button
              type="button"
              onClick={onExit}
              className="forest-btn px-3 py-2 font-pixel-ui text-[10px] font-bold"
            >
              SALIR
            </button>
          </div>

          <div className="minigame-center-banner font-pixel-ui text-xs">
            {lightsStatus}
          </div>

          {/* Aparato circular propio RelicPocket con 5 pétalos luminosos */}
          <div className="luces-board-wrap">
            <div className="luces-console">
              <svg
                viewBox="0 0 360 360"
                className="luces-svg"
                role="group"
                aria-label="Consola Secuencia de Luces de 5 colores"
              >
                <circle cx="180" cy="180" r="172" fill="#1e293b" stroke="#0f172a" strokeWidth="8" />
                {MUSHROOM_NODES.map((node, i) => {
                  const isLit = litMushroom === node.idx;
                  const stepAngle = (Math.PI * 2) / 5;
                  const start = -Math.PI / 2 + i * stepAngle + 0.045;
                  const end = -Math.PI / 2 + (i + 1) * stepAngle - 0.045;
                  const rIn = 68;
                  const rOut = 158;
                  const x1 = 180 + Math.cos(start) * rOut;
                  const y1 = 180 + Math.sin(start) * rOut;
                  const x2 = 180 + Math.cos(end) * rOut;
                  const y2 = 180 + Math.sin(end) * rOut;
                  const x3 = 180 + Math.cos(end) * rIn;
                  const y3 = 180 + Math.sin(end) * rIn;
                  const x4 = 180 + Math.cos(start) * rIn;
                  const y4 = 180 + Math.sin(start) * rIn;
                  const mid = (start + end) / 2;
                  const lx = 180 + Math.cos(mid) * 114;
                  const ly = 180 + Math.sin(mid) * 114;
                  const d = [
                    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
                    `A ${rOut} ${rOut} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`,
                    `L ${x3.toFixed(1)} ${y3.toFixed(1)}`,
                    `A ${rIn} ${rIn} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)}`,
                    "Z",
                  ].join(" ");

                  return (
                    <g
                      key={node.idx}
                      onClick={() => handlePressMushroom(node.idx)}
                      style={{
                        cursor: lightsPlayingDemo ? "not-allowed" : "pointer",
                        filter: isLit ? `drop-shadow(0 0 14px ${node.color})` : "none",
                      }}
                    >
                      <path
                        d={d}
                        fill={node.color}
                        fillOpacity={isLit ? 1 : 0.42}
                        stroke="#0f172a"
                        strokeWidth="5"
                      />
                      <text
                        x={lx}
                        y={ly - 4}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="22"
                        fontWeight="bold"
                      >
                        {node.symbol}
                      </text>
                      <text
                        x={lx}
                        y={ly + 16}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="11"
                        fontWeight="bold"
                      >
                        [{node.key}]
                      </text>
                    </g>
                  );
                })}
                <circle cx="180" cy="180" r="60" fill="#0f172a" stroke="#334155" strokeWidth="5" />
                <text
                  x="180"
                  y="168"
                  textAnchor="middle"
                  fill="#facc15"
                  fontSize="12"
                  fontWeight="bold"
                >
                  SECUENCIA DE LUCES
                </text>
                <text
                  x="180"
                  y="188"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="15"
                  fontWeight="bold"
                >
                  RONDA {lightsRound}/5
                </text>
                <text
                  x="180"
                  y="206"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="10"
                  fontWeight="bold"
                >
                  {lightsPlayingDemo ? "ESCUCHA..." : lightsTurn === "player" ? petName.toUpperCase() : "LUNAPIXEL"}
                </text>
              </svg>
            </div>
          </div>

          <div className="minigame-bottom-row">
            <div className="flex gap-2">
              <button
                type="button"
                disabled={lightsPlayingDemo}
                onClick={() => {
                  if (pausedRef.current) return;
                  demoCleanupRef.current?.();
                  demoCleanupRef.current = playLightsDemo(lightsSequence);
                }}
                className="forest-btn px-3 py-2 font-pixel-ui text-[10px] font-bold disabled:opacity-50"
              >
                ↻ REPETIR
              </button>
              <button
                type="button"
                disabled={lightsPlayingDemo}
                onClick={() => void handleLightsHint()}
                className="forest-btn px-3 py-2 font-pixel-ui text-[10px] font-bold disabled:opacity-50"
              >
                ? AYUDA (-10🪙)
              </button>
            </div>
            <div className="forest-card px-3.5 py-2 font-pixel-ui text-[10px]">
              PULSA 1–5 O HAZ CLIC EN LAS SETAS
            </div>
          </div>
        </div>
      )}

      {/* MINIJUEGOS PARTY MULTIJUGADOR Y SPA */}
      {(gameId === "spa_clean" ||
        gameId === "look_away" ||
        gameId === "caldero_boom" ||
        gameId === "buffet_frenzy" ||
        gameId === "espora_golf") &&
        !finishedResult && (
          <PartyMinigameRouter
            gameId={gameId as PartyMinigameId}
            petName={petName}
            eggId={eggId}
            stage={stage}
            paused={paused}
            soundEnabled={soundEnabled}
            roomCode={roomCode}
            roomMembers={roomMembers}
            currentUserId={providedCurrentUserId ?? currentUser?.id ?? null}
            seed={partySession?.seed ?? seed}
            liveScores={effectiveLiveScores}
            partySession={partySession}
            includeBots={includeBots}
            onPartyAction={onPartyAction}
            onPublishScore={publishScore}
            onComplete={finishGame}
            onExit={onExit}
          />
        )}

      {/* RESULTADO FINAL DEL MINIJUEGO */}
      {finishedResult && (
        <div className="forest-card p-6 max-w-md w-full text-center space-y-4">
          <span className="forest-pill font-pixel-ui">MINIJUEGO COMPLETADO</span>
          <h2 className="font-pixel-title text-base">
            {finishedResult.score} PUNTOS
          </h2>
          <p className="text-sm leading-relaxed">{finishedResult.summary}</p>
          <div className="flex flex-wrap justify-center gap-2 font-pixel-ui text-[10px]">
            <span className="forest-pill">+{finishedResult.coinsEarned} MONEDAS</span>
            <span className="forest-pill">+{finishedResult.happinessDelta}% FELICIDAD</span>
          </div>
          <button
            type="button"
            onClick={() => onComplete(finishedResult)}
            className="forest-btn forest-btn-primary w-full py-3 font-pixel-ui text-xs font-bold"
          >
            RECOGER RECOMPENSA Y VOLVER AL CLARO
          </button>
        </div>
      )}
    </div>
  );
}
