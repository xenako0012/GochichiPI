import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PetSprite } from "../components/PetSprite";
import { MobileNav } from "../components/MobileNav";
import { useAvisos } from "../components/avisos-context";
import {
  clearAuthSession,
  createMultiplayerRoom,
  fetchDirectoryPlayers,
  fetchMyRooms,
  fetchRoomDetail,
  getAuthToken,
  joinMultiplayerRoom,
  leaveMultiplayerRoom,
  readStoredAuthUser,
  type DirectoryPlayerInfo,
  type MyRoomSummary,
  type RoomDetailInfo,
} from "../services/api";
import { disconnectRealtimeSocket, getRealtimeSocket } from "../services/socket";
import { PET_SPECIES } from "../types/game";
import { PARTY_MINIGAMES, PLAYABLE_MINIGAMES, type MinigameId } from "../types/minigames";
import { ForestSoundFX } from "../utils/retroSound";

interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  text: string;
  sentAt: string;
}

export function MultiplayerLobbyPage() {
  const navigate = useNavigate();
  const avisos = useAvisos();
  const [token] = useState(() => getAuthToken());
  const [currentUser] = useState(() => readStoredAuthUser());
  const [isDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark-mode"),
  );
  const [soundEnabled] = useState(
    () => typeof document === "undefined" || document.documentElement.dataset.soundEnabled !== "false",
  );

  const [myRooms, setMyRooms] = useState<MyRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomDetailInfo | null>(null);
  const [players, setPlayers] = useState<DirectoryPlayerInfo[]>([]);
  const [newRoomName, setNewRoomName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);

  const loadLobbyData = useCallback(
    async (preferredCode?: string) => {
      if (!getAuthToken()) return;
      try {
        const [roomsRes, playersRes] = await Promise.all([
          fetchMyRooms(),
          fetchDirectoryPlayers(),
        ]);
        setMyRooms(roomsRes.rooms);
        setPlayers(playersRes.players);

        const targetCode = preferredCode ?? roomsRes.rooms[0]?.code;
        if (targetCode) {
          const detailRes = await fetchRoomDetail(targetCode);
          setActiveRoom(detailRes.room);
        } else {
          setActiveRoom(null);
        }
      } catch (error) {
        avisos.error(
          error instanceof Error ? error.message : "No se pudieron cargar los salones.",
          "Salones no cargados",
        );
      }
    },
    [avisos],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLobbyData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadLobbyData]);

  // Conecta Socket.IO para recibir entradas/salidas, presencia y chat en directo.
  useEffect(() => {
    if (!token) return;
    const socket = getRealtimeSocket();
    if (!socket) return;

    const handleRoomUpdated = (payload: { room?: RoomDetailInfo }) => {
      if (payload.room) {
        setActiveRoom(payload.room);
        void fetchMyRooms().then((r) => setMyRooms(r.rooms)).catch(() => {});
      }
    };

    const handlePresence = (payload: { userId?: string; isOnline?: boolean }) => {
      if (!payload.userId) return;
      setPlayers((prev) =>
        prev.map((p) =>
          p.userId === payload.userId ? { ...p, isOnline: Boolean(payload.isOnline) } : p,
        ),
      );
    };

    const handleChat = (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-24), msg]);
    };

    const handleLaunchMinigame = (payload: {
      code?: string;
      gameId?: MinigameId;
      seed?: number;
      sessionId?: string | null;
      byUsername?: string;
    }) => {
      if (!payload.gameId) return;
      const qs = new URLSearchParams();
      if (payload.code) qs.set("room", payload.code);
      if (payload.seed) qs.set("seed", String(payload.seed));
      if (payload.sessionId) qs.set("session", payload.sessionId);
      qs.set("from", "/salones");
      avisos.info(
        `${payload.byUsername ?? "El anfitrión"} lanzó el minijuego. Abriendo consola retro...`,
        "¡A jugar!",
      );
      window.setTimeout(() => {
        navigate(`/minijuegos/${payload.gameId}?${qs.toString()}`);
      }, 300);
    };

    socket.on("room:updated", handleRoomUpdated);
    socket.on("players:presence", handlePresence);
    socket.on("room:chat", handleChat);
    socket.on("room:launch-minigame", handleLaunchMinigame);

    return () => {
      socket.off("room:updated", handleRoomUpdated);
      socket.off("players:presence", handlePresence);
      socket.off("room:chat", handleChat);
      socket.off("room:launch-minigame", handleLaunchMinigame);
    };
  }, [avisos, navigate, token]);

  // Suscribe el socket al salón activo para recibir eventos solo de ese grupo.
  useEffect(() => {
    if (!token || !activeRoom?.code) return;
    const socket = getRealtimeSocket();
    if (!socket) return;
    socket.emit("room:subscribe", { code: activeRoom.code });
    return () => {
      socket.emit("room:unsubscribe", { code: activeRoom.code });
    };
  }, [activeRoom?.code, token]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) {
      avisos.aviso("Pon un nombre a tu salón para poder crearlo.", "Falta el nombre");
      return;
    }
    setBusy(true);
    try {
      const res = await createMultiplayerRoom(newRoomName.trim());
      ForestSoundFX.love(soundEnabled);
      setNewRoomName("");
      setChatMessages([]);
      setActiveRoom(res.room);
      avisos.exito(
        `Salón creado. Comparte el código ${res.room.code} con tus amigos.`,
        "Salón creado",
      );
      await loadLobbyData(res.room.code);
    } catch (error) {
      avisos.error(
        error instanceof Error ? error.message : "No se pudo crear el salón.",
        "Salón no creado",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) {
      avisos.aviso("Escribe el código del salón al que quieres unirte.", "Falta el código");
      return;
    }
    if (joinCode.trim().length < 6) {
      avisos.aviso(
        "El código del salón tiene 6 caracteres: revisa que lo has escrito entero.",
        "Código incompleto",
      );
      return;
    }
    setBusy(true);
    try {
      const res = await joinMultiplayerRoom(joinCode);
      ForestSoundFX.playJump(soundEnabled);
      setJoinCode("");
      setChatMessages([]);
      setActiveRoom(res.room);
      avisos.exito(`Te uniste al salón ${res.room.name} (${res.room.code}).`, "¡Ya estás dentro!");
      await loadLobbyData(res.room.code);
    } catch (error) {
      avisos.error(
        error instanceof Error
          ? error.message
          : "Ese código no corresponde a ningún salón. Revisa que esté bien escrito.",
        "Código no válido",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (!activeRoom) return;
    setBusy(true);
    try {
      await leaveMultiplayerRoom(activeRoom.code);
      ForestSoundFX.blip(soundEnabled);
      setChatMessages([]);
      avisos.info(`Saliste del salón ${activeRoom.code}.`, "Salón");
      setActiveRoom(null);
      await loadLobbyData();
    } catch (error) {
      avisos.error(
        error instanceof Error ? error.message : "No se pudo salir del salón.",
        "No se pudo salir",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!activeRoom) return;
    try {
      await navigator.clipboard.writeText(activeRoom.code);
      ForestSoundFX.blip(soundEnabled);
      avisos.exito(`Código ${activeRoom.code} copiado al portapapeles.`, "Código copiado");
    } catch {
      avisos.info(`Comparte este código: ${activeRoom.code}`, "Código del salón");
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const socket = getRealtimeSocket();
    if (!chatInput.trim()) {
      avisos.aviso("Escribe algo antes de enviar el mensaje.", "Mensaje vacío");
      return;
    }
    if (!socket || !activeRoom) return;
    socket.emit("room:chat", { code: activeRoom.code, text: chatInput.trim() });
    setChatInput("");
  };

  const handleLaunchGroupMinigame = (gameId: MinigameId) => {
    if (!activeRoom) return;
    const socket = getRealtimeSocket();
    if (socket && activeRoom.hostUserId === currentUser?.id) {
      socket.emit("room:launch-minigame", { code: activeRoom.code, gameId });
    } else {
      navigate(`/minijuegos/${gameId}?room=${encodeURIComponent(activeRoom.code)}&from=%2Fsalones`);
    }
  };

  const handleSwitchAccount = () => {
    disconnectRealtimeSocket();
    clearAuthSession();
    navigate("/");
  };

  return (
    <div
      className={`forest-hud-root min-h-screen p-3 sm:p-5${isDark ? " dark-hud" : ""}`}
      style={{ backgroundColor: "var(--bg-page)", color: "var(--text-main)" }}
    >
      <div className="max-w-6xl mx-auto flex flex-col gap-4">
        {/* Cabecera */}
        <header className="forest-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/LogoJPN.png"
              alt="Logo de RelicPocket"
              className="h-10 w-auto object-contain"
            />
            <div>
              <div className="font-pixel-ui text-[10px] tracking-widest uppercase text-[var(--hud-accent)]">
                MULTIJUGADOR EN TIEMPO REAL
              </div>
              <h1 className="font-pixel-title text-sm sm:text-base">
                SALONES DE AMIGOS Y JUGADORES
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentUser && (
              <span className="forest-pill font-pixel-ui text-[10px]">
                CUENTA: {currentUser.username}
              </span>
            )}
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="forest-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
            >
              CAMBIAR CUENTA
            </button>
            <button
              type="button"
              onClick={() => navigate("/mascota")}
              className="forest-btn forest-btn-primary px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
            >
              VOLVER AL CLARO
            </button>
          </div>
        </header>

        {!token ? (
          <div className="forest-panel p-6 text-center space-y-3">
            <h2 className="font-pixel-ui text-sm font-bold">
              INICIA SESIÓN PARA CREAR O UNIRTE A UN SALÓN
            </h2>
            <p className="text-xs opacity-80 max-w-md mx-auto">
              Los grupos con código y la lista de cuentas en vivo requieren una sesión activa en MySQL.
            </p>
            <button
              type="button"
              onClick={() => navigate("/")}
              className="forest-btn forest-btn-primary px-5 py-2.5 font-pixel-ui text-xs font-bold"
            >
              IR A INICIAR SESIÓN / CREAR CUENTA
            </button>
          </div>
        ) : (
          <>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Columna izquierda: Crear salón, Unirse por código, Mis salones */}
              <div className="lg:col-span-4 flex flex-col gap-4">
                <form onSubmit={handleCreateRoom} className="forest-panel p-4 space-y-3" noValidate>
                  <div className="font-pixel-ui text-xs font-bold text-[var(--hud-accent)]">
                    1. CREAR NUEVO GRUPO
                  </div>
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Nombre del salón (ej. Claro de Broti)"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border-2 border-[var(--hud-border)] bg-[var(--hud-card)] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="forest-btn forest-btn-primary w-full py-2.5 font-pixel-ui text-[10px] font-bold disabled:opacity-50"
                  >
                    GENERAR CÓDIGO Y CREAR SALÓN
                  </button>
                </form>

                <form onSubmit={handleJoinRoom} className="forest-panel p-4 space-y-3" noValidate>
                  <div className="font-pixel-ui text-xs font-bold text-[var(--hud-accent)]">
                    2. UNIRSE CON CÓDIGO
                  </div>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="EJ. K7P4M9"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-xl border-2 border-[var(--hud-border)] bg-[var(--hud-card)] font-pixel-ui text-sm tracking-widest uppercase"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="forest-btn w-full py-2.5 font-pixel-ui text-[10px] font-bold disabled:opacity-50"
                  >
                    ENTRAR AL SALÓN
                  </button>
                </form>

                <div className="forest-panel p-4 space-y-2.5">
                  <div className="font-pixel-ui text-xs font-bold">
                    TUS SALONES ACTIVOS ({myRooms.length})
                  </div>
                  {myRooms.length === 0 ? (
                    <p className="text-xs opacity-75">
                      Todavía no estás en ningún salón. Crea uno o introduce un código.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {myRooms.map((room) => (
                        <button
                          key={room.code}
                          type="button"
                          onClick={() => void loadLobbyData(room.code)}
                          className={`forest-card p-2.5 text-left flex items-center justify-between gap-2${
                            activeRoom?.code === room.code ? " ring-2 ring-[var(--hud-accent)]" : ""
                          }`}
                        >
                          <div>
                            <div className="font-pixel-ui text-[10px] font-bold">{room.name}</div>
                            <div className="text-[10px] opacity-75">
                              Código: <strong>{room.code}</strong> · {room.memberCount}/4
                            </div>
                          </div>
                          {room.isHost && (
                            <span className="forest-pill text-[9px]">ANFITRIÓN</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Columna derecha: Salón activo + Miembros + Chat + Otras cuentas */}
              <div className="lg:col-span-8 flex flex-col gap-4">
                {activeRoom ? (
                  <div className="forest-panel p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--hud-border)] pb-3">
                      <div>
                        <span className="text-[9px] font-bold tracking-widest uppercase text-[var(--hud-accent)]">
                          SALÓN ACTIVO ({activeRoom.members.length}/{activeRoom.maxMembers})
                        </span>
                        <h2 className="font-pixel-title text-sm sm:text-base mt-0.5">
                          {activeRoom.name}
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="forest-card px-3 py-1.5 font-pixel-ui text-sm font-bold tracking-widest">
                          {activeRoom.code}
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="forest-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                        >
                          COPIAR CÓDIGO
                        </button>
                        <button
                          type="button"
                          onClick={handleLeaveRoom}
                          disabled={busy}
                          className="forest-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                        >
                          SALIR
                        </button>
                      </div>
                    </div>

                    {/* Miembros conectados al salón */}
                    <div>
                      <div className="font-pixel-ui text-[10px] font-bold mb-2">
                        MIEMBROS DEL GRUPO
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {activeRoom.members.map((member) => {
                          const species = member.pet ? PET_SPECIES[member.pet.eggId as keyof typeof PET_SPECIES] : null;
                          return (
                            <div key={member.userId} className="forest-card p-3 flex items-center gap-3">
                              {member.pet ? (
                                <PetSprite
                                  eggId={member.pet.eggId as "huevo1" | "huevo2" | "huevo3"}
                                  stage={member.pet.stage}
                                  mood="happy"
                                  className="w-12 h-12 shrink-0"
                                  label={member.pet.name}
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-xl border-2 border-[var(--hud-border)] flex items-center justify-center font-pixel-ui text-xs">
                                  ?
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <strong className="font-pixel-ui text-xs truncate">
                                    {member.username}
                                  </strong>
                                  {member.isHost && (
                                    <span className="forest-pill text-[8px]">HOST</span>
                                  )}
                                </div>
                                <div className="text-[11px] opacity-80 truncate">
                                  {member.pet
                                    ? `${member.pet.name} (${species?.name ?? member.pet.eggType}) · Nv.${member.pet.level}`
                                    : "Sin mascota asignada todavía"}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Lanzar minijuego grupal */}
                    <div>
                      <div className="font-pixel-ui text-[10px] font-bold mb-2">
                        INICIAR ACTIVIDAD DEL SALÓN
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {[...PLAYABLE_MINIGAMES, ...PARTY_MINIGAMES].map((mg) => (
                          <button
                            key={mg.id}
                            type="button"
                            onClick={() => handleLaunchGroupMinigame(mg.id)}
                            className="forest-btn forest-btn-primary px-3 py-2 font-pixel-ui text-[10px] font-bold"
                          >
                            {mg.title.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Chat en tiempo real */}
                    <div className="forest-card p-3 space-y-2">
                      <div className="font-pixel-ui text-[10px] font-bold">
                        CHAT DEL SALÓN EN DIRECTO
                      </div>
                      <div className="max-h-32 overflow-y-auto space-y-1 text-xs">
                        {chatMessages.length === 0 ? (
                          <p className="opacity-65">Sin mensajes aún. ¡Saluda a tu grupo!</p>
                        ) : (
                          chatMessages.map((msg) => (
                            <div key={msg.id}>
                              <strong>{msg.username}:</strong> {msg.text}
                            </div>
                          ))
                        )}
                      </div>
                      <form onSubmit={handleSendChat} className="flex gap-2">
                        <input
                          type="text"
                          maxLength={180}
                          placeholder="Escribe al grupo..."
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg border-2 border-[var(--hud-border)] bg-[var(--hud-bg)] text-xs"
                        />
                        <button
                          type="submit"
                          className="forest-btn px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                        >
                          ENVIAR
                        </button>
                      </form>
                    </div>
                  </div>
                ) : (
                  <div className="forest-panel p-6 text-center space-y-2">
                    <h2 className="font-pixel-ui text-xs font-bold">
                      NINGÚN SALÓN SELECCIONADO
                    </h2>
                    <p className="text-xs opacity-75">
                      Crea un grupo a la izquierda para generar un código o únete con el de un amigo.
                    </p>
                  </div>
                )}

                {/* Directorio de otras cuentas de jugadores */}
                <div className="forest-panel p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="font-pixel-ui text-xs font-bold text-[var(--hud-accent)]">
                      CUENTAS DE JUGADORES ({players.length})
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadLobbyData(activeRoom?.code)}
                      className="forest-btn px-2.5 py-1 font-pixel-ui text-[9px] font-bold"
                    >
                      ACTUALIZAR
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {players.map((player) => (
                      <div key={player.userId} className="forest-card p-2.5 flex items-center gap-2.5">
                        {player.pet ? (
                          <PetSprite
                            eggId={player.pet.eggId as "huevo1" | "huevo2" | "huevo3"}
                            stage={player.pet.stage}
                            mood="idle"
                            className="w-10 h-10 shrink-0"
                            label={player.pet.name}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg border-2 border-[var(--hud-border)] flex items-center justify-center font-pixel-ui text-[10px]">
                            🥚
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                player.isOnline ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                            <strong className="font-pixel-ui text-[10px] truncate">
                              {player.username}
                              {player.isSelf ? " (Tú)" : ""}
                            </strong>
                          </div>
                          <div className="text-[10px] opacity-75 truncate">
                            {player.pet
                              ? `${player.pet.name} · Nv.${player.pet.level}`
                              : "Eligiendo huevo"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
      <MobileNav active="salones" />
    </div>
  );
}

export default MultiplayerLobbyPage;
