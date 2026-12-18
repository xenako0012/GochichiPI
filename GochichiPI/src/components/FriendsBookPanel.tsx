import { useCallback, useEffect, useRef, useState } from "react";
import { PetSprite } from "./PetSprite";
import { useAvisos } from "./avisos-context";
import type { EggId } from "../types/game";
import {
  acceptFriendRequestOnServer,
  fetchFriendClearingOnServer,
  fetchFriendsFromServer,
  getAuthToken,
  rejectFriendRequestOnServer,
  removeFriendOnServer,
  searchPlayersOnServer,
  sendFriendRequestOnServer,
  type FriendClearingInfo,
  type FriendRelation,
  type FriendsResponse,
  type PublicPlayerInfo,
} from "../services/api";
import { ForestSoundFX } from "../utils/retroSound";

interface SelectedPlayer extends PublicPlayerInfo {
  relation: FriendRelation;
  friendshipId: string | null;
}

interface FriendsBookPanelProps {
  coins: number;
  petName: string;
  speciesName: string;
  petEggId: EggId;
  petStage: number;
  soundEnabled: boolean;
}

const FURNITURE_LABELS: Record<string, string> = {
  bed: "Cama",
  sofa: "Sofá",
  piano: "Piano",
  tv: "Tele",
  pc: "Ordenador",
  plant: "Planta",
};

function relationLabel(relation: FriendRelation): string {
  switch (relation) {
    case "accepted":
      return "AMIGO";
    case "pending_sent":
      return "ENVIADA";
    case "pending_received":
      return "TE LA ENVIÓ";
    default:
      return "SIN RELACIÓN";
  }
}

/**
 * Pestaña Amigos del Libro de Bolsillo (V12): amigos reales de MySQL.
 * Buscar cuidadores por nombre, enviar/aceptar/rechazar solicitudes, ver la
 * mascota real de cada amigo (sprite embebido), visitar su claro en solo
 * lectura y eliminar la amistad. Sin amigos inventados: si la lista está
 * vacía, se dice y se explica cómo encontrar gente.
 */
export function FriendsBookPanel({
  coins,
  petName,
  speciesName,
  petEggId,
  petStage,
  soundEnabled,
}: FriendsBookPanelProps) {
  const avisos = useAvisos();
  const [data, setData] = useState<FriendsResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(() =>
    getAuthToken() ? null : "Inicia sesión para ver y añadir amigos reales del poblado.",
  );
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SelectedPlayer[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<SelectedPlayer | null>(null);
  const [clearing, setClearing] = useState<FriendClearingInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const searchTimer = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      const fresh = await fetchFriendsFromServer();
      setData(fresh);
      setLoadError(null);
      return fresh;
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "No se pudo cargar tu lista de amigos.",
      );
      return null;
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

  const runSearch = useCallback(async (value: string) => {
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    try {
      const { players } = await searchPlayersOnServer(trimmed);
      setResults(players);
    } catch (error) {
      avisos.error(
        error instanceof Error ? error.message : "No se pudo buscar cuidadores.",
        "Búsqueda fallida",
      );
      setResults([]);
    } finally {
      setSearching(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (searchTimer.current) window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => void runSearch(value), 350);
  };

  const selectPlayer = (player: SelectedPlayer) => {
    ForestSoundFX.blip(soundEnabled);
    setSelected(player);
    setClearing(null);
  };

  /** Tras cada acción: recarga MySQL y resincroniza la selección. */
  const afterAction = async (message: string, userId: string, titulo: string) => {
    avisos.exito(message, titulo);
    const fresh = await refresh();
    if (query.trim().length >= 2) await runSearch(query);
    if (!fresh) return;
    const friend = fresh.friends.find((f) => f.userId === userId);
    if (friend) {
      setSelected({ ...friend, relation: "accepted" });
      return;
    }
    const incoming = fresh.incomingRequests.find((f) => f.userId === userId);
    if (incoming) {
      setSelected({ ...incoming, relation: "pending_received" });
      return;
    }
    const outgoing = fresh.outgoingRequests.find((f) => f.userId === userId);
    if (outgoing) {
      setSelected({ ...outgoing, relation: "pending_sent" });
      return;
    }
    setSelected((prev) =>
      prev && prev.userId === userId
        ? { ...prev, relation: "none", friendshipId: null }
        : prev,
    );
    setClearing(null);
  };

  const runAction = async (
    action: () => Promise<{ message: string }>,
    userId: string,
    tituloExito = "Amigos",
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      const { message } = await action();
      ForestSoundFX.love(soundEnabled);
      await afterAction(message, userId, tituloExito);
    } catch (error) {
      ForestSoundFX.blip(soundEnabled);
      avisos.error(
        error instanceof Error ? error.message : "Algo salió mal. Inténtalo de nuevo.",
        "No se pudo completar",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVisitClearing = async (player: SelectedPlayer) => {
    if (busy) return;
    setBusy(true);
    try {
      const info = await fetchFriendClearingOnServer(player.userId);
      setClearing(info);
      ForestSoundFX.love(soundEnabled);
      avisos.info(
        `Estás visitando el claro de ${player.username} (solo lectura).`,
        "Visita al claro",
      );
    } catch (error) {
      avisos.error(
        error instanceof Error ? error.message : "No se pudo visitar ese claro.",
        "Visita fallida",
      );
    } finally {
      setBusy(false);
    }
  };

  const renderPlayerRow = (player: SelectedPlayer) => {
    const isSelected = selected?.userId === player.userId;
    return (
      <button
        key={`${player.relation}-${player.userId}`}
        type="button"
        onClick={() => selectPlayer(player)}
        aria-pressed={isSelected}
        className={`friends-row${isSelected ? " is-selected" : ""}`}
      >
        {player.pet ? (
          <PetSprite
            eggId={player.pet.eggId}
            stage={player.pet.stage}
            mood="happy"
            className="w-11 h-11 shrink-0"
            label={`${player.pet.name}, ${player.pet.formName} de ${player.username}`}
          />
        ) : (
          <span className="friends-row__avatar" aria-hidden="true">
            {player.username.slice(0, 2).toUpperCase()}
          </span>
        )}
        <span className="friends-row__main">
          <strong className="font-pixel-ui">{player.username}</strong>
          <small>
            {player.pet
              ? `${player.pet.name} · ${player.pet.formName} · Nivel ${player.pet.level}`
              : "Aún sin mascota"}
          </small>
        </span>
        <span className="book-slot__badge font-pixel-ui">{relationLabel(player.relation)}</span>
      </button>
    );
  };

  const incoming = data?.incomingRequests ?? [];
  const outgoing = data?.outgoingRequests ?? [];
  const friends = data?.friends ?? [];

  return (
    <>
      {/* PÁGINA IZQUIERDA: BUSCAR, SOLICITUDES Y AMIGOS */}
      <section className="book-page book-page--left" aria-label="Amigos y solicitudes">
        <header className="book-page__header">
          <div>
            <span className="book-page__eyebrow font-pixel-ui">LIBRO DE BOLSILLO</span>
            <h1 className="font-pixel-ui">AMIGOS</h1>
          </div>
          <span className="book-coin-pill font-pixel-ui">🪙 {coins}</span>
        </header>

        <form
          className="friends-search"
          onSubmit={(event) => {
            event.preventDefault();
            void runSearch(query);
          }}
        >
          <label htmlFor="friends-search-input" className="font-pixel-ui">
            BUSCAR CUIDADORES
          </label>
          <div className="friends-search__row">
            <input
              id="friends-search-input"
              type="search"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder="Nombre de usuario…"
              autoComplete="off"
              maxLength={32}
            />
            <button
              type="submit"
              className="forest-btn forest-btn-primary font-pixel-ui"
              disabled={searching}
            >
              {searching ? "…" : "BUSCAR"}
            </button>
          </div>
          <p className="friends-search__hint">
            Solo se muestra el nombre de usuario y su mascota, nunca su correo.
          </p>
        </form>

        <div className="friends-lists">
          {loadError && (
            <p className="book-notice font-pixel-ui" role="alert">
              {loadError}
            </p>
          )}

          {results !== null && (
            <div className="friends-group">
              <h2 className="font-pixel-ui">RESULTADOS ({results.length})</h2>
              {results.length === 0 ? (
                <p className="friends-empty">
                  Nadie en el poblado se llama así todavía. Prueba con otro nombre.
                </p>
              ) : (
                results.map(renderPlayerRow)
              )}
            </div>
          )}

          {incoming.length > 0 && (
            <div className="friends-group">
              <h2 className="font-pixel-ui">SOLICITUDES RECIBIDAS ({incoming.length})</h2>
              {incoming.map((request) =>
                renderPlayerRow({ ...request, relation: "pending_received" }),
              )}
            </div>
          )}

          <div className="friends-group">
            <h2 className="font-pixel-ui">TUS AMIGOS ({friends.length})</h2>
            {!data && !loadError ? (
              <p className="friends-empty">Cargando amigos desde MySQL…</p>
            ) : friends.length === 0 ? (
              <p className="friends-empty">
                Aún no tienes amigos en RelicPocket. Busca a alguien por su nombre de
                usuario y envíale una solicitud: cuando la acepte, aparecerá aquí con su
                mascota real.
              </p>
            ) : (
              friends.map((friend) => renderPlayerRow({ ...friend, relation: "accepted" }))
            )}
          </div>

          {outgoing.length > 0 && (
            <div className="friends-group">
              <h2 className="font-pixel-ui">SOLICITUDES ENVIADAS ({outgoing.length})</h2>
              {outgoing.map((request) =>
                renderPlayerRow({ ...request, relation: "pending_sent" }),
              )}
            </div>
          )}
        </div>
      </section>

      <div className="book-spine" aria-hidden="true" />

      {/* PÁGINA DERECHA: DETALLE Y ACCIONES */}
      <section className="book-page book-page--right" aria-label="Detalle del cuidador">
        <div className="book-mini-cards">
          <div className="book-mini-card">
            <span className="font-pixel-ui">MASCOTA</span>
            <strong>{petName}</strong>
          </div>
          <div className="book-mini-card">
            <span className="font-pixel-ui">ESPECIE</span>
            <strong className="flex items-center gap-2">
              <PetSprite
                eggId={petEggId}
                stage={petStage}
                mood="happy"
                className="w-10 h-10 shrink-0"
                label={`${petName}, ${speciesName}`}
              />
              {speciesName}
            </strong>
          </div>
          <div className="book-mini-card">
            <span className="font-pixel-ui">AMIGOS</span>
            <strong>{friends.length}</strong>
          </div>
        </div>

        <div className="book-detail-box">
          {selected ? (
            <>
              <div className="book-detail-box__head">
                {selected.pet ? (
                  <PetSprite
                    eggId={selected.pet.eggId}
                    stage={selected.pet.stage}
                    mood="happy"
                    className="w-16 h-16 shrink-0"
                    label={`${selected.pet.name}, ${selected.pet.formName}`}
                  />
                ) : (
                  <span className="book-detail-box__emoji" aria-hidden="true">
                    {selected.username.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div>
                  <h2 className="font-pixel-ui">{selected.username}</h2>
                  <small>
                    {selected.pet
                      ? `Mascota: ${selected.pet.name} · ${selected.pet.formName} (etapa ${Math.min(3, selected.pet.stage)} de 3) · Nivel ${selected.pet.level}`
                      : "Todavía no ha elegido huevo."}
                  </small>
                </div>
              </div>
              <p className="book-detail-box__copy">
                {selected.relation === "accepted" &&
                  "Ya sois amigos: puedes visitar su claro en solo lectura y ver cómo está su mascota."}
                {selected.relation === "pending_received" &&
                  "Te ha enviado una solicitud de amistad. Si la aceptas, podréis visitaros el claro."}
                {selected.relation === "pending_sent" &&
                  "Tu solicitud está pendiente de que la acepte. Le ha llegado una notificación real a su cuenta."}
                {selected.relation === "none" &&
                  "Aún no sois amigos. Envíale una solicitud y le llegará una notificación a su cuenta."}
              </p>

              {clearing && clearing.userId === selected.userId && (
                <div className="friends-clearing" aria-label={`Claro de ${selected.username}`}>
                  <h3 className="font-pixel-ui">CLARO DE {selected.username.toUpperCase()}</h3>
                  {clearing.petStats && (
                    <ul className="friends-clearing__stats">
                      <li>Hambre {clearing.petStats.hunger}%</li>
                      <li>Felicidad {clearing.petStats.happiness}%</li>
                      <li>Energía {clearing.petStats.energy}%</li>
                      <li>Higiene {clearing.petStats.hygiene}%</li>
                    </ul>
                  )}
                  <p>
                    Decoraciones colocadas:{" "}
                    {clearing.decorations.length > 0
                      ? clearing.decorations.map((d) => `${d.icon} ${d.name}`).join(" · ")
                      : "ninguna todavía"}
                    .
                  </p>
                  <p>
                    En su casa:{" "}
                    {Object.entries(clearing.furniture)
                      .filter(([, placed]) => placed)
                      .map(([key]) => FURNITURE_LABELS[key] ?? key)
                      .join(" · ") || "sin muebles colocados"}
                    .
                  </p>
                  <p className="friends-clearing__readonly">
                    Visita de solo lectura: no puedes tocar nada de su claro.
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="book-detail-box__head">
                <span className="book-detail-box__emoji" aria-hidden="true">
                  👥
                </span>
                <div>
                  <h2 className="font-pixel-ui">Grupo de amigos</h2>
                  <small>Amistades reales guardadas en MySQL</small>
                </div>
              </div>
              <p className="book-detail-box__copy">
                Busca cuidadores por su nombre de usuario o toca a un amigo de la lista
                para ver su mascota real, visitar su claro o gestionar la amistad. Las
                solicitudes que recibas aparecerán aquí y como notificación en el claro.
              </p>
            </>
          )}
        </div>

        <div className="book-action-box">
          {selected?.relation === "none" && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => sendFriendRequestOnServer(selected.userId),
                  selected.userId,
                  "Solicitud enviada",
                )
              }
              className="forest-btn forest-btn-primary w-full py-2.5 font-pixel-ui text-xs font-bold disabled:opacity-45"
            >
              ENVIAR SOLICITUD DE AMISTAD
            </button>
          )}

          {selected?.relation === "pending_received" && selected.friendshipId && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    () => acceptFriendRequestOnServer(selected.friendshipId as string),
                    selected.userId,
                    "¡Nuevo amigo!",
                  )
                }
                className="forest-btn forest-btn-primary py-2.5 px-2 font-pixel-ui text-[10px] font-bold disabled:opacity-45"
              >
                ACEPTAR
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    () => rejectFriendRequestOnServer(selected.friendshipId as string),
                    selected.userId,
                    "Solicitud rechazada",
                  )
                }
                className="forest-btn py-2.5 px-2 font-pixel-ui text-[10px] font-bold disabled:opacity-45"
              >
                RECHAZAR
              </button>
            </div>
          )}

          {selected?.relation === "pending_sent" && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => removeFriendOnServer(selected.userId),
                  selected.userId,
                  "Solicitud cancelada",
                )
              }
              className="forest-btn w-full py-2.5 font-pixel-ui text-xs font-bold disabled:opacity-45"
            >
              CANCELAR SOLICITUD ENVIADA
            </button>
          )}

          {selected?.relation === "accepted" && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleVisitClearing(selected)}
                className="forest-btn forest-btn-primary py-2.5 px-2 font-pixel-ui text-[10px] font-bold disabled:opacity-45"
              >
                VISITAR SU CLARO
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    () => removeFriendOnServer(selected.userId),
                    selected.userId,
                    "Amigo eliminado",
                  )
                }
                className="forest-btn py-2.5 px-2 font-pixel-ui text-[10px] font-bold disabled:opacity-45"
              >
                ELIMINAR AMIGO
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export default FriendsBookPanel;
