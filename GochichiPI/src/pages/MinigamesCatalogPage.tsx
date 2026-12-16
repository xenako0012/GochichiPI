import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MobileNav } from "../components/MobileNav";
import {
  fetchMinigameStats,
  getAuthToken,
  type MinigameStatsResponse,
} from "../services/api";
import {
  PARTY_MINIGAMES,
  PLAYABLE_MINIGAMES,
  type PlayableMinigameInfo,
} from "../types/minigames";

interface ChessCard {
  id: "ajedrez" | "ajedrez-hexagonal";
  title: string;
  badge: string;
  players: string;
  objective: string;
  controls: string;
  rewardLabel: string;
  durationLabel: string;
  icon: string;
}

const CHESS_CARDS: readonly ChessCard[] = [
  {
    id: "ajedrez",
    title: "Ajedrez Relic",
    badge: "CLÁSICO",
    players: "1 JUGADOR · CONTRA LA MÁQUINA",
    objective: "Da jaque mate a la máquina en fácil o difícil; la partida se guarda tras cada jugada.",
    controls: "Toca una pieza para ver sus movimientos legales y toca la casilla destino",
    rewardLabel: "Hasta 45 🪙 + 50 XP",
    durationLabel: "A tu ritmo",
    icon: "♞",
  },
  {
    id: "ajedrez-hexagonal",
    title: "Ajedrez Hexagonal",
    badge: "MODO ESTRELLA",
    players: "6 JUGADORES · SALÓN CON CÓDIGO",
    objective: "Seis ejércitos en un tablero hexagonal: sé el último rey en pie.",
    controls: "Toca tu pieza para ver sus movimientos legales y toca la casilla destino",
    rewardLabel: "Hasta 60 🪙 + 70 XP",
    durationLabel: "Por turnos",
    icon: "⬡",
  },
];

const GAME_ICONS: Record<string, string> = {
  rhythm: "🎵",
  harvest: "🍎",
  lights: "✨",
  spa_clean: "🫧",
  look_away: "👀",
  caldero_boom: "🧪",
  buffet_frenzy: "🍽️",
  espora_golf: "⛳",
};

function RecordLine({ stats, gameId }: { stats: MinigameStatsResponse | null; gameId: string }) {
  const record = stats?.byGame[gameId];
  if (!record || record.timesPlayed === 0) {
    return <span className="catalog-record">Sin partidas todavía · ¡a por tu primer récord!</span>;
  }
  return (
    <span className="catalog-record">
      🏆 {gameId === "ajedrez" ? `${record.bestScore} victorias` : `Récord ${record.bestScore}`} · {record.timesPlayed}{" "}
      {record.timesPlayed === 1 ? "partida" : "partidas"} · {record.totalCoins} 🪙 ganadas
    </span>
  );
}

function GameCard({
  game,
  stats,
  party,
}: {
  game: PlayableMinigameInfo;
  stats: MinigameStatsResponse | null;
  party?: boolean;
}) {
  return (
    <article className="forest-card catalog-card">
      <div className="catalog-card__head">
        <span className="catalog-card__icon" aria-hidden="true">
          {GAME_ICONS[game.id] ?? "🎮"}
        </span>
        <div className="min-w-0">
          <h3 className="font-pixel-ui catalog-card__title">{game.title}</h3>
          <p className="catalog-card__players">{game.players}</p>
        </div>
        <span className="catalog-badge">{game.badge}</span>
      </div>
      <p className="catalog-card__objective">{game.objective}</p>
      <p className="catalog-card__controls">🕹️ {game.controls}</p>
      <div className="catalog-card__meta">
        <span>🎁 {game.rewardLabel}</span>
        <span>⏱️ {game.durationLabel}</span>
      </div>
      <RecordLine stats={stats} gameId={game.id} />
      <div className="catalog-card__actions">
        <Link
          to={`/minijuegos/${game.id}?from=%2Fminijuegos`}
          className="forest-btn forest-btn-primary catalog-play"
        >
          ▶ JUGAR
        </Link>
        {party && (
          <Link to="/salones" className="forest-btn catalog-play catalog-play--ghost">
            👥 En salón
          </Link>
        )}
      </div>
    </article>
  );
}

/**
 * Catálogo/hub de minijuegos: todas las ventanas consola alcanzables
 * también desde el teléfono, con récords reales de MySQL.
 */
export function MinigamesCatalogPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<MinigameStatsResponse | null>(null);
  const [statsError, setStatsError] = useState(false);

  useEffect(() => {
    if (!getAuthToken()) {
      navigate("/?auth=required", { replace: true });
      return;
    }
    let active = true;
    fetchMinigameStats()
      .then((res) => {
        if (active) setStats(res);
      })
      .catch(() => {
        if (active) setStatsError(true);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="catalog-screen forest-hud-root">
      <main className="catalog-shell">
        <header className="forest-panel catalog-hero">
          <p className="catalog-eyebrow">RELICPOCKET · VENTANAS CONSOLA</p>
          <h1 className="font-pixel-title catalog-title">Catálogo de minijuegos</h1>
          <p className="catalog-lead">
            Todos los juegos del claro en un solo sitio: individuales, party con tus
            amistades y los dos ajedreces. Toca una tarjeta y a jugar.
          </p>
          <div className="catalog-actions">
            <Link to="/salones" className="forest-btn forest-btn-primary catalog-cta">
              👥 Salones multijugador
            </Link>
            <Link to="/mascota" className="forest-btn catalog-cta">
              🌿 Volver al claro
            </Link>
          </div>
          {statsError && (
            <p className="catalog-note" role="status">
              No se pudieron cargar tus récords ahora mismo; puedes jugar igualmente.
            </p>
          )}
        </header>

        <section aria-labelledby="catalog-solo">
          <h2 id="catalog-solo" className="font-pixel-ui catalog-section">
            🌿 Para jugar a tu ritmo
          </h2>
          <div className="catalog-grid">
            {PLAYABLE_MINIGAMES.map((game) => (
              <GameCard key={game.id} game={game} stats={stats} />
            ))}
          </div>
        </section>

        <section aria-labelledby="catalog-party">
          <h2 id="catalog-party" className="font-pixel-ui catalog-section">
            🎉 Party con amistades
          </h2>
          <p className="catalog-note">
            En salón juegas con personas reales; en solitario la CPU solo entra si tú la aceptas.
          </p>
          <div className="catalog-grid">
            {PARTY_MINIGAMES.map((game) => (
              <GameCard key={game.id} game={game} stats={stats} party />
            ))}
          </div>
        </section>

        <section aria-labelledby="catalog-chess">
          <h2 id="catalog-chess" className="font-pixel-ui catalog-section">
            ♞ Ajedrez
          </h2>
          <div className="catalog-grid">
            {CHESS_CARDS.map((game) => (
              <article key={game.id} className="forest-card catalog-card">
                <div className="catalog-card__head">
                  <span className="catalog-card__icon" aria-hidden="true">
                    {game.icon}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-pixel-ui catalog-card__title">{game.title}</h3>
                    <p className="catalog-card__players">{game.players}</p>
                  </div>
                  <span className="catalog-badge">{game.badge}</span>
                </div>
                <p className="catalog-card__objective">{game.objective}</p>
                <p className="catalog-card__controls">🕹️ {game.controls}</p>
                <div className="catalog-card__meta">
                  <span>🎁 {game.rewardLabel}</span>
                  <span>⏱️ {game.durationLabel}</span>
                </div>
                <RecordLine stats={stats} gameId={game.id} />
                <div className="catalog-card__actions">
                  <Link
                    to={`/minijuegos/${game.id}?from=%2Fminijuegos`}
                    className="forest-btn forest-btn-primary catalog-play"
                  >
                    ▶ JUGAR
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <MobileNav active="juegos" />
    </div>
  );
}
