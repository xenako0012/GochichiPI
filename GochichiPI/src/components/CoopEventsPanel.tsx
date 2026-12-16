import { useCallback, useEffect, useState } from "react";
import {
  claimCoopEventRewardOnServer,
  fetchCoopEventsFromServer,
  getAuthToken,
  type CoopActionKind,
  type CoopEventInfo,
} from "../services/api";
import { ForestSoundFX } from "../utils/retroSound";

const ACTION_HELP: Record<CoopActionKind, { icon: string; label: string; how: string }> = {
  regar: {
    icon: "💧",
    label: "REGAR",
    how: "Riega huertos en el mapa del poblado: cada riego recompensado suma 3 puntos.",
  },
  jugar: {
    icon: "🕹️",
    label: "JUGAR",
    how: "Completa minijuegos con puntos: cada partida validada suma 5 puntos.",
  },
  cuidar: {
    icon: "💗",
    label: "CUIDAR",
    how: "Cubre necesidades reales de tu mascota (comer, jugar, asearse): cada cuidado recompensado suma 2 puntos.",
  },
};

interface CoopEventsPanelProps {
  soundEnabled: boolean;
  /** Avisa al claro del nuevo saldo tras reclamar una recompensa. */
  onCoinsChange?: (coins: number) => void;
}

/**
 * Eventos cooperativos reales (V12) dentro del Salón de Eventos: objetivo
 * común, progreso compartido que solo crece con acciones validadas en
 * servidor, tu aportación registrada en MySQL y recompensa reclamable una
 * sola vez al completar. Sin progreso sembrado.
 */
export function CoopEventsPanel({ soundEnabled, onCoinsChange }: CoopEventsPanelProps) {
  const [events, setEvents] = useState<CoopEventInfo[] | null>(null);
  const [error, setError] = useState<string | null>(() =>
    getAuthToken() ? null : "Inicia sesión para aportar a los eventos cooperativos del poblado.",
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const { events: fresh } = await fetchCoopEventsFromServer();
      setEvents(fresh);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron cargar los eventos cooperativos.",
      );
    }
  }, []);

  useEffect(() => {
    if (!getAuthToken()) return;
    let active = true;
    (async () => {
      if (active) await refresh();
    })();
    return () => {
      active = false;
    };
  }, [refresh]);

  const handleClaim = async (event: CoopEventInfo) => {
    if (claimingId) return;
    setClaimingId(event.id);
    try {
      const result = await claimCoopEventRewardOnServer(event.id);
      ForestSoundFX.love(soundEnabled);
      setNotice(result.message);
      onCoinsChange?.(result.coins);
      await refresh();
    } catch (err) {
      ForestSoundFX.blip(soundEnabled);
      setNotice(err instanceof Error ? err.message : "No se pudo reclamar la recompensa.");
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--hud-accent)]">
        EVENTOS COOPERATIVOS DEL POBLADO
      </div>

      {error && (
        <div className="forest-card p-3" role="alert">
          {error}
        </div>
      )}
      {!events && !error && <div className="forest-card p-3">Cargando eventos desde MySQL…</div>}
      {events && events.length === 0 && (
        <div className="forest-card p-3">
          Ahora mismo no hay eventos cooperativos activos en el poblado.
        </div>
      )}

      {events?.map((event) => {
        const help = ACTION_HELP[event.actionKind];
        const percent = Math.min(100, Math.round((event.progress / event.target) * 100));
        return (
          <article key={event.id} className="forest-card p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel-ui font-bold text-xs text-[var(--hud-accent)]">
                {help.icon} {event.title}
              </span>
              <span className="forest-pill text-[9px]">
                {event.completed ? "COMPLETADO" : help.label}
              </span>
            </div>
            <p className="opacity-85 leading-snug m-0">{event.description}</p>
            <div
              className="coop-progress"
              role="progressbar"
              aria-label={`Progreso de ${event.title}`}
              aria-valuemin={0}
              aria-valuemax={event.target}
              aria-valuenow={Math.min(event.progress, event.target)}
            >
              <div className="coop-progress__fill" style={{ width: `${percent}%` }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
              <span>
                Progreso común: {Math.min(event.progress, event.target)}/{event.target} (
                {percent}%)
              </span>
              <span>
                Tu aportación: {event.myPoints} pts · {event.contributors}{" "}
                {event.contributors === 1 ? "persona" : "personas"}
              </span>
            </div>
            <p className="text-[11px] opacity-75 leading-snug m-0">
              {help.how} Recompensa al completar: {event.rewardCoins} 🪙 para quien haya
              aportado.
            </p>
            {event.canClaim && (
              <button
                type="button"
                disabled={claimingId === event.id}
                onClick={() => void handleClaim(event)}
                className="forest-btn forest-btn-primary w-full py-2 font-pixel-ui text-[10px] font-bold disabled:opacity-45"
              >
                {claimingId === event.id
                  ? "RECLAMANDO…"
                  : `RECLAMAR RECOMPENSA (+${event.rewardCoins} 🪙)`}
              </button>
            )}
            {event.completed && event.rewardClaimed && (
              <p className="text-[11px] font-bold m-0">✓ Recompensa ya reclamada.</p>
            )}
            {event.completed && !event.rewardClaimed && event.myPoints === 0 && (
              <p className="text-[11px] opacity-75 m-0">
                Evento completado por la comunidad. La recompensa era para quienes
                aportaron puntos.
              </p>
            )}
          </article>
        );
      })}

      {notice && (
        <p className="forest-card p-2.5 font-pixel-ui text-[10px]" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}

export default CoopEventsPanel;
