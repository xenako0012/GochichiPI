import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PetSprite } from "../components/PetSprite";
import { MobileNav } from "../components/MobileNav";
import { useAvisos } from "../components/avisos-context";
import { VillageLifePanel } from "../components/VillageLifePanel";
import { VillageCanvas } from "../components/VillageCanvas";
import { CLOSED_HOUSES, routeToDoor, type ClosedHouse } from "../utils/villageWorld";
import {
  CORE_BUILDINGS,
  FRIEND_PLOTS,
  type RemoteVillageWalker,
  type VillageFriendPlot,
  type VillageRuntime,
  type VillageTargetId,
} from "../types/village";
import {
  buyPocketItemOnServer,
  createMultiplayerRoom,
  fetchMyRooms,
  fetchRoomDetail,
  fetchUserHouse,
  getAuthToken,
  joinMultiplayerRoom,
  readStoredAuthUser,
  saveMyHouseInterior,
  togglePocketDecorationOnServer,
  waterHouseGardenOnServer,
} from "../services/api";
import { getRealtimeSocket } from "../services/socket";
import {
  PET_SPECIES,
  type EggId,
  type ForestDecorations,
  type PocketBookState,
} from "../types/game";
import { PARTY_MINIGAMES, PLAYABLE_MINIGAMES, type MinigameId } from "../types/minigames";
import {
  readPocketState,
  readStarterSelection,
  savePocketState,
} from "../utils/gameStorage";
import { ForestSoundFX } from "../utils/retroSound";
import { KENNEY_CREDIT } from "../assets/kenneyTilesData";

type MapStage = "overworld" | "zoom" | "interior";
type VillageModalKind = "market" | "flowers" | "plaza" | "salones" | "creditos" | "vida" | null;

interface SelectedHouseInfo {
  userId: string;
  ownerName: string;
  petName: string;
  eggId: EggId;
  level: number;
  isMine: boolean;
  roomCode?: string;
  houseImg: string;
}

interface FurnitureItem {
  id: string;
  name: string;
  img: string;
  x: number;
  y: number;
  w: string;
  interactMsg: string;
}

const INTERIOR_STORAGE_KEY = "relicpocket.house-interior";

const FURNITURE_CATALOG: readonly FurnitureItem[] = [
  { id: "bed", name: "Cama Retro", img: "/map/bed.png", x: 16, y: 34, w: "4.8rem", interactMsg: "💤 Descansas un rato en la cama (+10% Energía)." },
  { id: "sofa", name: "Sofá Azul", img: "/map/sofa.png", x: 48, y: 24, w: "7.8rem", interactMsg: "🛋️ Sofá mullido listo para recibir amigos." },
  { id: "piano", name: "Piano Clásico", img: "/map/piano.png", x: 82, y: 25, w: "4.6rem", interactMsg: "🎹 ¡Suena una melodía chiptune de los 90!" },
  { id: "tv", name: "TV Retro CRT", img: "/map/tv.png", x: 48, y: 60, w: "3.4rem", interactMsg: "📺 Canal Retro: retransmitiendo torneos del claro." },
  { id: "pc", name: "PC 90s", img: "/map/pc.png", x: 80, y: 63, w: "4.8rem", interactMsg: "💾 Conectado al BBS del Poblado RelicPocket." },
  { id: "plant", name: "Planta del Claro", img: "/map/plant.png", x: 17, y: 74, w: "4.2rem", interactMsg: "🌿 Sus hojas huelen a rocío fresco." },
];

const FRIEND_PALETTES = [
  { roofMain: "#7658b3", roofLight: "#9e81db", petColor: "#9b7ede", houseImg: "/map/house-purple.png" },
  { roofMain: "#d64f80", roofLight: "#f27ca6", petColor: "#ff758f", houseImg: "/map/house-red.png" },
  { roofMain: "#228394", roofLight: "#4cb5c7", petColor: "#38b2ac", houseImg: "/map/house-blue.png" },
] as const;

const DEFAULT_FURNITURE: Record<string, boolean> = {
  bed: true,
  sofa: true,
  piano: false,
  tv: true,
  pc: false,
  plant: true,
};

function readLocalFurniture(): Record<string, boolean> {
  if (typeof window === "undefined") return { ...DEFAULT_FURNITURE };
  try {
    const raw = window.localStorage.getItem(INTERIOR_STORAGE_KEY);
    return raw ? { ...DEFAULT_FURNITURE, ...(JSON.parse(raw) as Record<string, boolean>) } : { ...DEFAULT_FURNITURE };
  } catch {
    return { ...DEFAULT_FURNITURE };
  }
}

export function VillageMapPage() {
  const avisos = useAvisos();
  const navigate = useNavigate();
  const [savedSelection] = useState(() => readStarterSelection());
  const [currentUser] = useState(() => readStoredAuthUser());
  const currentUserId = currentUser?.id ?? null;
  const currentUsername = currentUser?.username ?? null;

  const myEggId: EggId = savedSelection?.eggId ?? "huevo1";
  const myPetName = savedSelection?.petName ?? "Broti";

  const [nightMode, setNightMode] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark-mode"),
  );
  const [soundEnabled, setSoundEnabled] = useState(
    () => typeof document === "undefined" || document.documentElement.dataset.soundEnabled !== "false",
  );
  const [pocket, setPocket] = useState<PocketBookState>(() => readPocketState(myEggId));

  const [stage, setStage] = useState<MapStage>("overworld");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [openModal, setOpenModal] = useState<VillageModalKind>(null);
  const [toast, setToast] = useState<{ icon: string; text: string }>({
    icon: "🌱",
    text: `Haz clic o usa WASD / Flechas para pasear con ${myPetName} por el poblado.`,
  });

  const [friends, setFriends] = useState<VillageFriendPlot[]>([]);
  const [primaryRoomCode, setPrimaryRoomCode] = useState<string | null>(null);
  const [joinInput, setJoinInput] = useState("");
  const [newRoomInput, setNewRoomInput] = useState("");
  const [remoteWalkers, setRemoteWalkers] = useState<RemoteVillageWalker[]>([]);

  const [activeHouse, setActiveHouse] = useState<SelectedHouseInfo>(() => ({
    userId: currentUser?.id ?? "me",
    ownerName: currentUser?.username ?? "Tú",
    petName: myPetName,
    eggId: myEggId,
    level: 1,
    isMine: true,
    houseImg: "/map/house-green.png",
  }));

  // Posición caminable dentro de Fase 2 (Jardín Exterior) y Fase 3 (Interior)
  const [localPos, setLocalPos] = useState({ x: 50, y: 74 });
  const [myFurniture, setMyFurniture] = useState<Record<string, boolean>>(() => readLocalFurniture());
  const [friendFurniture, setFriendFurniture] = useState<Record<string, boolean>>({ ...DEFAULT_FURNITURE });
  const [gardenWatered, setGardenWatered] = useState(false);

  const runtimeRef = useRef<VillageRuntime>({
    x: 0.25,
    y: 0.45,
    targetX: 0.25,
    targetY: 0.45,
    waypoints: [],
    pendingAction: null,
  });

  useEffect(() => {
    savePocketState(pocket);
  }, [pocket]);

  const loadVillageRooms = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const { rooms } = await fetchMyRooms();
      setPrimaryRoomCode(rooms[0]?.code ?? null);

      const details = await Promise.all(rooms.map((r) => fetchRoomDetail(r.code)));
      const seen = new Set<string>();
      const plots: VillageFriendPlot[] = [];

      for (const d of details) {
        for (const m of d.room.members) {
          if (m.userId === currentUserId || seen.has(m.userId)) continue;
          seen.add(m.userId);
          const pal = FRIEND_PALETTES[plots.length % FRIEND_PALETTES.length];
          plots.push({
            userId: m.userId,
            username: m.username,
            petName: m.pet?.name ?? m.username,
            eggId: (m.pet?.eggId ?? "huevo2") as EggId,
            level: m.pet?.level ?? 1,
            roomCode: d.room.code,
            roofMain: pal.roofMain,
            roofLight: pal.roofLight,
            petColor: pal.petColor,
          });
          if (plots.length >= 3) break;
        }
        if (plots.length >= 3) break;
      }
      setFriends(plots);

      if (currentUserId) {
        const myHouseRes = await fetchUserHouse(currentUserId);
        setMyFurniture(myHouseRes.furniture);
      }
    } catch {
      // Mantiene estado local si el backend está desconectado.
    }
  }, [currentUserId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadVillageRooms();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadVillageRooms]);

  // Sincronización en tiempo real de amigos caminando por el poblado (Socket.IO).
  useEffect(() => {
    if (!getAuthToken() || !primaryRoomCode) return;
    const socket = getRealtimeSocket();
    if (!socket) return;

    socket.emit("room:subscribe", { code: primaryRoomCode });

    const onMove = (payload: {
      userId?: string;
      username?: string;
      petName?: string;
      eggId?: EggId;
      stage?: string;
      x?: number;
      y?: number;
    }) => {
      if (!payload.userId || payload.userId === currentUserId) return;
      if (payload.stage !== "overworld") return;
      setRemoteWalkers((prev) => {
        const others = prev.filter((w) => w.userId !== payload.userId);
        others.push({
          userId: payload.userId!,
          username: payload.username ?? "Amigo",
          petName: payload.petName ?? "Mascota",
          eggId: payload.eggId ?? "huevo2",
          x: Number(payload.x ?? 0.5),
          y: Number(payload.y ?? 0.5),
        });
        return others;
      });
    };

    const onRoomUpdated = () => {
      void loadVillageRooms();
    };

    socket.on("room:village-move", onMove);
    socket.on("room:updated", onRoomUpdated);
    return () => {
      socket.off("room:village-move", onMove);
      socket.off("room:updated", onRoomUpdated);
    };
  }, [currentUserId, loadVillageRooms, primaryRoomCode]);

  // Movimiento WASD / Flechas dentro de Fase 2 (Jardín Exterior) y Fase 3 (Interior)
  useEffect(() => {
    if (stage === "overworld") return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      let dx = 0;
      let dy = 0;
      if (k === "a" || k === "arrowleft") dx = -6;
      else if (k === "d" || k === "arrowright") dx = 6;
      else if (k === "w" || k === "arrowup") dy = -6;
      else if (k === "s" || k === "arrowdown") dy = 6;
      else if ((k === "enter" || e.code === "Space") && stage === "zoom") {
        e.preventDefault();
        ForestSoundFX.bookOpen(soundEnabled);
        setLocalPos({ x: 50, y: 78 });
        setStage("interior");
        return;
      } else {
        return;
      }

      e.preventDefault();
      setLocalPos((prev) => {
        const nx = Math.max(14, Math.min(88, prev.x + dx));
        const ny = Math.max(26, Math.min(86, prev.y + dy));
        // Si en Fase 2 caminas hasta la puerta de la cabaña, entras automáticamente.
        if (stage === "zoom" && ny <= 44 && Math.abs(nx - 54) < 14) {
          ForestSoundFX.bookOpen(soundEnabled);
          window.setTimeout(() => {
            setLocalPos({ x: 50, y: 78 });
            setStage("interior");
          }, 60);
        }
        return { x: nx, y: ny };
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [soundEnabled, stage]);

  const handleBroadcastMove = useCallback(
    (x: number, y: number) => {
      if (!primaryRoomCode) return;
      getRealtimeSocket()?.emit("room:village-move", {
        code: primaryRoomCode,
        stage: "overworld",
        x,
        y,
        eggId: myEggId,
        petName: myPetName,
      });
    },
    [myEggId, myPetName, primaryRoomCode],
  );

  const openHouseZoom = useCallback(
    (house: SelectedHouseInfo) => {
      setActiveHouse(house);
      setGardenWatered(false);
      setLocalPos({ x: 52, y: 74 });
      setStage("zoom");
      setToast({
        icon: "🏡",
        text: house.isMine
          ? `Jardín de ${house.petName}: muévete con WASD/clic hacia la puerta para entrar.`
          : `Visitando la parcela de ${house.ownerName}. ¡Riega su huerto o entra a su casa!`,
      });
      if (!house.isMine && getAuthToken()) {
        void fetchUserHouse(house.userId)
          .then((res) => setFriendFurniture(res.furniture))
          .catch(() => setFriendFurniture({ ...DEFAULT_FURNITURE }));
      }
    },
    [],
  );

  const handleReachTarget = useCallback(
    (targetId: VillageTargetId) => {
      ForestSoundFX.playJump(soundEnabled);
      if (targetId === "home") {
        openHouseZoom({
          userId: currentUserId ?? "me",
          ownerName: currentUsername ?? "Tú",
          petName: myPetName,
          eggId: myEggId,
          level: 1,
          isMine: true,
          roomCode: primaryRoomCode ?? undefined,
          houseImg: "/map/house-green.png",
        });
        return;
      }
      if (targetId === "market") {
        setOpenModal("market");
        return;
      }
      if (targetId === "flowers") {
        setOpenModal("flowers");
        return;
      }
      if (targetId === "plaza") {
        setOpenModal("plaza");
        return;
      }
      if (targetId.startsWith("friend_")) {
        const idx = Number(targetId.split("_")[1]);
        const f = friends[idx];
        if (!f) return;
        const pal = FRIEND_PALETTES[idx % FRIEND_PALETTES.length];
        openHouseZoom({
          userId: f.userId,
          ownerName: f.username,
          petName: f.petName,
          eggId: f.eggId,
          level: f.level,
          isMine: false,
          roomCode: f.roomCode,
          houseImg: pal.houseImg,
        });
      }
    },
    [currentUserId, currentUsername, friends, myEggId, myPetName, openHouseZoom, primaryRoomCode, soundEnabled],
  );

  const commandWalkTo = (targetId: VillageTargetId, label: string) => {
    ForestSoundFX.blip(soundEnabled);
    const core = CORE_BUILDINGS.find((b) => b.id === targetId);
    const plot = FRIEND_PLOTS[Number(targetId.split("_")[1])];
    const door = core
      ? { x: core.doorX, y: core.doorY }
      : plot
        ? { x: plot.doorX, y: plot.doorY }
        : { x: 0.41, y: 0.55 };

    const route = routeToDoor(runtimeRef.current, door);
    runtimeRef.current.waypoints = route.slice(1);
    runtimeRef.current.targetX = route[0]?.x ?? door.x;
    runtimeRef.current.targetY = route[0]?.y ?? door.y;
    runtimeRef.current.pendingAction = targetId;
    setToast({ icon: "🐾", text: `${myPetName} camina por el sendero hacia ${label}...` });
  };

  // Casas nuevas aún cerradas (v8): aviso amable con los avisos de colores.
  const handleClosedHouse = useCallback(
    (house: ClosedHouse) => {
      ForestSoundFX.blip(soundEnabled);
      avisos.info(house.message, `${house.name} · aún cerrada`);
      setToast({ icon: "🏠", text: `${house.name}: todavía no se puede entrar.` });
    },
    [avisos, soundEnabled],
  );

  const commandWalkToClosedHouse = (house: ClosedHouse) => {
    ForestSoundFX.blip(soundEnabled);
    const route = routeToDoor(runtimeRef.current, { x: house.doorX, y: house.doorY });
    runtimeRef.current.waypoints = route.slice(1);
    runtimeRef.current.targetX = route[0]?.x ?? house.doorX;
    runtimeRef.current.targetY = route[0]?.y ?? house.doorY;
    runtimeRef.current.pendingAction = null;
    runtimeRef.current.pendingClosedHouseId = house.id;
    setToast({ icon: "🐾", text: `${myPetName} camina hacia la ${house.name}...` });
  };

  const handleToggleFurniture = (id: string, name: string) => {
    ForestSoundFX.blip(soundEnabled);
    setMyFurniture((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(INTERIOR_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignora errores de almacenamiento local.
      }
      if (getAuthToken()) {
        void saveMyHouseInterior(next).catch(() => {});
      }
      setToast({
        icon: "🪑",
        text: next[id] ? `${name} colocada y guardada en tu casa.` : `${name} guardada en el almacén.`,
      });
      return next;
    });
  };

  const handleWaterGarden = async () => {
    if (gardenWatered) return;
    setGardenWatered(true);
    ForestSoundFX.clean(soundEnabled);
    let reward = 0;
    let message = "";
    if (getAuthToken()) {
      const res = await waterHouseGardenOnServer(activeHouse.userId).catch(() => null);
      if (res) {
        reward = res.reward;
        message = res.message ?? "";
        setPocket((prev) => ({ ...prev, coins: res.coins }));
      }
    }
    if (reward > 0) {
      avisos.exito(
        `¡Has regado el huerto de ${activeHouse.ownerName}! (+${reward} monedas)`,
        "Huerto regado",
      );
    } else {
      avisos.info(message || `¡Has regado el huerto de ${activeHouse.ownerName}!`, "Huerto regado");
    }
  };

  const handleBuyMarketSnack = (snackId: string) => {
    const snack = pocket.snacks.find((s) => s.id === snackId);
    if (!snack) return;
    if (pocket.coins < snack.price) {
      ForestSoundFX.blip(soundEnabled);
      avisos.aviso(
        `No tienes suficientes monedas para ${snack.name}: cuesta ${snack.price} 🪙 y tienes ${pocket.coins} 🪙.`,
        "Te faltan monedas",
      );
      return;
    }
    ForestSoundFX.eat(soundEnabled);
    setPocket((prev) => ({
      ...prev,
      coins: prev.coins - snack.price,
      snacks: prev.snacks.map((s) => (s.id === snackId ? { ...s, count: s.count + 1 } : s)),
    }));
    if (getAuthToken()) {
      void buyPocketItemOnServer(snackId, 1).catch(() => {});
    }
    avisos.exito(`Compraste +1 ${snack.name} en el Mercado Comida.`, "Compra realizada");
  };

  const handleToggleOutdoorDecor = (key: keyof ForestDecorations, label: string) => {
    ForestSoundFX.blip(soundEnabled);
    const nextVal = !pocket.decorations[key];
    setPocket((prev) => ({
      ...prev,
      decorations: { ...prev.decorations, [key]: nextVal },
    }));
    if (getAuthToken()) {
      void togglePocketDecorationOnServer(key, nextVal).catch(() => {});
    }
    setToast({
      icon: "🌸",
      text: nextVal ? `${label} colocado en tu claro.` : `${label} guardado.`,
    });
  };

  const handleQuickCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!getAuthToken()) {
      navigate("/salones");
      return;
    }
    try {
      const res = await createMultiplayerRoom(newRoomInput.trim() || `Poblado de ${myPetName}`);
      setNewRoomInput("");
      setPrimaryRoomCode(res.room.code);
      ForestSoundFX.love(soundEnabled);
      avisos.exito(`Salón creado con código ${res.room.code}. ¡Compártelo!`, "Salón creado");
      await loadVillageRooms();
    } catch (error) {
      avisos.error(
        error instanceof Error ? error.message : "No se pudo crear el salón.",
        "Salón no creado",
      );
    }
  };

  const handleQuickJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinInput.trim()) {
      avisos.aviso("Escribe el código del salón al que quieres unirte.", "Falta el código");
      return;
    }
    if (!getAuthToken()) {
      navigate("/salones");
      return;
    }
    try {
      const res = await joinMultiplayerRoom(joinInput);
      setJoinInput("");
      setPrimaryRoomCode(res.room.code);
      ForestSoundFX.love(soundEnabled);
      avisos.exito(
        `¡Te uniste al salón ${res.room.code}! Sus casas aparecen en el mapa.`,
        "¡Ya estás dentro!",
      );
      await loadVillageRooms();
      setOpenModal(null);
    } catch (error) {
      avisos.error(
        error instanceof Error
          ? error.message
          : "Ese código no corresponde a ningún salón. Revisa que esté bien escrito.",
        "Código no válido",
      );
    }
  };

  const visibleFurniture = FURNITURE_CATALOG.filter((f) =>
    activeHouse.isMine ? myFurniture[f.id] : friendFurniture[f.id],
  );

  return (
    <div
      className={`village-neo-root w-screen h-screen overflow-hidden p-2 sm:p-3.5 flex flex-col gap-2.5${
        nightMode ? " night-mode" : ""
      }`}
    >
      {/* CABECERA SUPERIOR NEO-BRUTALISTA */}
      <header className="village-neo-panel shrink-0 px-3 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border-[2.5px] border-[#18181b] bg-[#f2c94c] flex items-center justify-center shadow-[2px_2px_0_#18181b] shrink-0">
            <img
              src="/map/compass-icon.png"
              alt="Brújula"
              className="w-6 h-6 object-contain"
              style={{ imageRendering: "pixelated" }}
            />
          </div>
          <div>
            <div className="text-[9px] font-bold tracking-widest uppercase opacity-75">
              {stage === "overworld"
                ? "1. MAPA DEL POBLADO RELICPOCKET"
                : stage === "zoom"
                  ? `2. PARCELA EXTERIOR · ${activeHouse.ownerName.toUpperCase()}`
                  : `3. INTERIOR DECORADO · ${activeHouse.ownerName.toUpperCase()}`}
            </div>
            <h1 className="font-pixel-title text-[11px] sm:text-sm md:text-base tracking-wide mt-0.5">
              {stage === "overworld"
                ? "POBLADO DE TU GRUPO DE AMIGOS"
                : `HOGAR DE ${activeHouse.petName.toUpperCase()}`}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {stage !== "overworld" && (
            <button
              type="button"
              onClick={() => {
                ForestSoundFX.blip(soundEnabled);
                setStage(stage === "interior" ? "zoom" : "overworld");
              }}
              className="village-neo-btn px-2.5 py-1.5 text-[10px] sm:text-[11px]"
            >
              {stage === "interior" ? "← SALIR AL JARDÍN" : "← MAPA DEL POBLADO"}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !nightMode;
              setNightMode(next);
              ForestSoundFX.blip(soundEnabled);
              setToast({
                icon: next ? "✨" : "☀️",
                text: next
                  ? "Modo Noche: se iluminan las ventanas de las casas y las luciérnagas."
                  : "Modo Día: el sol ilumina los senderos del poblado.",
              });
            }}
            className="village-neo-btn px-2.5 py-1.5 text-[10px] sm:text-[11px] flex items-center gap-1.5"
          >
            <span>{nightMode ? "☀️" : "🌙"}</span>
            <span className="hidden sm:inline">DÍA / NOCHE</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              document.documentElement.dataset.soundEnabled = String(next);
            }}
            className="village-neo-btn px-2.5 py-1.5 text-[10px] sm:text-[11px]"
            title="Sonido 8-bit"
          >
            {soundEnabled ? "🔊" : "🔇"}
          </button>

          <button
            type="button"
            onClick={() => setOpenModal("salones")}
            className="village-neo-btn px-3 py-1.5 text-[10px] sm:text-[11px] tracking-wider"
          >
            SALONES ({friends.length} AMIGOS)
          </button>

          <button type="button" onClick={() => setOpenModal("vida")} className="village-neo-btn px-3 py-1.5 text-[10px] sm:text-[11px] tracking-wider">VIDA ALDEA</button>
          <button
            type="button"
            onClick={() => setOpenModal("creditos")}
            className="village-neo-btn px-3 py-1.5 text-[10px] sm:text-[11px] tracking-wider"
          >
            CRÉDITOS
          </button>

          <button
            type="button"
            onClick={() => navigate("/mascota")}
            className="village-neo-btn village-neo-btn-teal px-3 py-1.5 text-[10px] sm:text-[11px] tracking-wider"
          >
            VOLVER AL CLARO
          </button>
        </div>
      </header>

      {/* ESCENARIO PRINCIPAL */}
      {stage === "overworld" && (
        <main className="village-stage-box village-stage--letterbox flex-1 min-h-0 relative">
          {/* Mundo 480×270 (16:9) sin estirar: caja con su aspecto real y
              bandas de papel crema; las etiquetas van dentro de la caja
              para seguir alineadas con los edificios en cualquier tamaño. */}
          <div className="village-letterbox">
          <VillageCanvas
            eggId={myEggId}
            nightMode={nightMode}
            soundEnabled={soundEnabled}
            friends={friends}
            remoteWalkers={remoteWalkers}
            hoveredId={hoveredId}
            runtimeRef={runtimeRef}
            onHoverChange={setHoveredId}
            onReachTarget={handleReachTarget}
            onClosedHouse={handleClosedHouse}
            onPetTap={() => {
              ForestSoundFX.love(soundEnabled);
              setToast({ icon: "💚", text: `Acaricias a ${myPetName}. ¡Se sonroja feliz!` });
            }}
            onBroadcastMove={handleBroadcastMove}
          />

          {/* Etiquetas flotantes sobre los edificios y parcelas */}
          <div className="absolute inset-0 z-[5] pointer-events-none overflow-hidden">
            <button
              type="button"
              onMouseEnter={() => setHoveredId("home")}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => commandWalkTo("home", `TU CASA (${myPetName.toUpperCase()})`)}
              className={`village-map-label home-badge${hoveredId === "home" ? " hovered" : ""}`}
              style={{ left: "23.5%", top: "45%" }}
            >
              TU CASA ({myPetName.toUpperCase()})
            </button>

            <button
              type="button"
              onMouseEnter={() => setHoveredId("market")}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => commandWalkTo("market", "MERCADO COMIDA")}
              className={`village-map-label${hoveredId === "market" ? " hovered" : ""}`}
              style={{ left: "49%", top: "39.5%" }}
            >
              MERCADO COMIDA
            </button>

            <button
              type="button"
              onMouseEnter={() => setHoveredId("flowers")}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => commandWalkTo("flowers", "FLORES Y OBJETOS")}
              className={`village-map-label${hoveredId === "flowers" ? " hovered" : ""}`}
              style={{ left: "48.5%", top: "79.5%" }}
            >
              FLORES Y OBJETOS
            </button>

            <button
              type="button"
              onMouseEnter={() => setHoveredId("plaza")}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => commandWalkTo("plaza", "PLAZA SALONES")}
              className={`village-map-label${hoveredId === "plaza" ? " hovered" : ""}`}
              style={{ left: "83.5%", top: "62.5%" }}
            >
              PLAZA SALONES
            </button>

            {CLOSED_HOUSES.map((house) => (
              <button
                key={house.id}
                type="button"
                onMouseEnter={() => setHoveredId(house.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => commandWalkToClosedHouse(house)}
                className={`village-map-label${hoveredId === house.id ? " hovered" : ""}`}
                style={{ left: `${(house.x - (house.id === "casa-azul" ? 0.018 : 0)) * 100}%`, top: `${(house.y + 0.085) * 100}%` }}
                aria-label={`${house.name}, aún cerrada`}
              >
                {house.name.toUpperCase()} 🔒
              </button>
            ))}

            {FRIEND_PLOTS.map((plot, idx) => {
              const friend = friends[idx];
              const targetKey = `friend_${idx}` as VillageTargetId;
              return friend ? (
                <button
                  key={plot.slot}
                  type="button"
                  onMouseEnter={() => setHoveredId(targetKey)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => commandWalkTo(targetKey, `CASA DE ${friend.username.toUpperCase()}`)}
                  className={`village-map-label friend-badge${hoveredId === targetKey ? " hovered" : ""}`}
                  style={{ left: `${plot.x * 100}%`, top: `${(plot.y + 0.055) * 100}%` }}
                >
                  CASA DE {friend.username.toUpperCase()}
                </button>
              ) : (
                <button
                  key={plot.slot}
                  type="button"
                  onClick={() => setOpenModal("salones")}
                  className="village-map-label empty-plot-badge"
                  style={{ left: `${plot.x * 100}%`, top: `${(plot.y + 0.04) * 100}%` }}
                >
                  + PARCELA LIBRE
                </button>
              );
            })}
          </div>

          </div>

          {/* HUD INFERIOR DENTRO DEL MAPA */}
          <div className="absolute inset-x-3 bottom-3 z-10 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-2.5 pointer-events-none">
            <div className="village-neo-panel pointer-events-auto px-3 py-2 text-xs flex items-center gap-2 max-w-md">
              <span>{toast.icon}</span>
              <span>{toast.text}</span>
            </div>

            <aside className="village-neo-panel pointer-events-auto w-full sm:w-72 md:w-80 p-3 flex flex-col gap-1.5 shrink-0">
              <div className="font-pixel-ui font-bold text-[10px] tracking-wider text-center uppercase">
                SÓLO APARECEN AMIGOS DE TU GRUPO
              </div>
              <p className="text-[10.5px] text-center leading-snug opacity-85">
                {primaryRoomCode
                  ? `Salón activo: ${primaryRoomCode} (${friends.length}/3 parcelas ocupadas).`
                  : "Crea o únete a un salón con código para construir las casas de tus amigos en las parcelas."}
              </p>
              <button
                type="button"
                onClick={() => navigate("/salones")}
                className="village-neo-btn village-neo-btn-teal w-full py-2 px-3 text-[10px] tracking-wider flex items-center justify-center gap-2 mt-0.5"
              >
                <span>IR A SALONES CON CÓDIGO</span>
                <span>→</span>
              </button>
            </aside>
          </div>
        </main>
      )}

      {/* FASE 2: PARCELA EXTERIOR CON ZOOM Y MOVIMIENTO LIBRE */}
      {stage === "zoom" && (
        <main
          className="village-stage-box village-zoom-stage flex-1 min-h-0 relative animate-map-zoom cursor-pointer"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
            const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
            setLocalPos({
              x: Math.max(16, Math.min(88, nx)),
              y: Math.max(36, Math.min(86, ny)),
            });
          }}
        >
          <div className="village-zoom-river" aria-hidden="true" />
          <div className="village-zoom-bridge" aria-hidden="true" />

          {/* Cabaña ampliada */}
          <div className="absolute left-[54%] top-[34%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <img
              src={activeHouse.houseImg}
              alt={`Casa de ${activeHouse.ownerName}`}
              className="w-52 sm:w-64 h-auto object-contain drop-shadow-[0_8px_0_rgba(0,0,0,0.3)]"
            />
          </div>

          {/* Huerto interactivo a la derecha */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void handleWaterGarden();
            }}
            className="village-garden-patch"
            style={{ left: "78%", top: "64%" }}
          >
            <span className="font-pixel-ui text-[9px] font-bold px-2 py-0.5 rounded bg-[#f5f3eb] text-[#18181b] border-2 border-[#18181b]">
              {gardenWatered ? "✨ HUERTO REGADO" : "🌱 REGAR HUERTO (+10🪙)"}
            </span>
          </button>

          {/* Mascota del dueño si visitas a un amigo */}
          {!activeHouse.isMine && (
            <div className="absolute left-[44%] top-[56%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none">
              <PetSprite
                eggId={activeHouse.eggId}
                mood="happy"
                className="w-16 h-16 animate-bob"
                label={activeHouse.petName}
              />
              <span className="village-map-label friend-badge static transform-none mt-1">
                {activeHouse.petName}
              </span>
            </div>
          )}

          {/* Tu mascota caminable con WASD / Flechas o clic */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-150 pointer-events-none z-10 flex flex-col items-center"
            style={{ left: `${localPos.x}%`, top: `${localPos.y}%` }}
          >
            <PetSprite eggId={myEggId} mood="happy" className="w-16 h-16 animate-bob" label={myPetName} />
            <span className="village-map-label home-badge static transform-none mt-0.5">
              {myPetName} (TÚ)
            </span>
          </div>

          {/* Controles inferiores de la parcela */}
          <div
            className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="village-neo-panel px-3 py-2 text-xs flex items-center gap-2">
              <span>{toast.icon}</span>
              <span>{toast.text}</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {!activeHouse.isMine && activeHouse.roomCode && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/mascota?minigame=spa_clean&room=${encodeURIComponent(activeHouse.roomCode!)}`)
                  }
                  className="village-neo-btn px-4 py-2 text-[10px]"
                >
                  🫧 SPA COOPERATIVO
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  ForestSoundFX.bookOpen(soundEnabled);
                  setLocalPos({ x: 50, y: 78 });
                  setStage("interior");
                }}
                className="village-neo-btn village-neo-btn-teal px-5 py-2 text-[11px]"
              >
                🚪 ENTRAR DENTRO
              </button>
            </div>
          </div>
        </main>
      )}

      {/* FASE 3: INTERIOR DECORADO Y CAMINABLE (PERSISTIDO EN MYSQL) */}
      {stage === "interior" && (
        <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 animate-map-zoom">
          <div
            className="lg:col-span-8 village-stage-box village-interior relative overflow-hidden cursor-pointer"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
              const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
              setLocalPos({
                x: Math.max(14, Math.min(86, nx)),
                y: Math.max(26, Math.min(86, ny)),
              });
            }}
          >
            <div className="village-interior__wall" aria-hidden="true">
              <span className="font-pixel-ui text-[10px] tracking-widest text-amber-100">
                INTERIOR DE {activeHouse.ownerName.toUpperCase()} · {PET_SPECIES[activeHouse.eggId].name.toUpperCase()}
              </span>
            </div>

            {/* Muebles colocados e interactivos al hacer clic */}
            {visibleFurniture.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  ForestSoundFX.playJump(soundEnabled);
                  setLocalPos({ x: item.x, y: Math.min(84, item.y + 12) });
                  setToast({ icon: "✨", text: item.interactMsg });
                }}
                className="village-furniture-btn"
                style={{ left: `${item.x}%`, top: `${item.y}%`, width: item.w }}
                title={`Interactuar con ${item.name}`}
              >
                <img src={item.img} alt={item.name} className="w-full h-auto block" />
              </button>
            ))}

            {/* Mascota anfitriona si visitas a un amigo */}
            {!activeHouse.isMine && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  ForestSoundFX.love(soundEnabled);
                  setToast({
                    icon: "💚",
                    text: `¡Saludaste a ${activeHouse.petName} dentro de la casa de ${activeHouse.ownerName}!`,
                  });
                }}
                className="absolute left-[42%] top-[52%] -translate-x-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer z-10"
              >
                <PetSprite
                  eggId={activeHouse.eggId}
                  mood="happy"
                  className="w-20 h-20 animate-bob"
                  label={activeHouse.petName}
                />
              </button>
            )}

            {/* Tu mascota caminable dentro de la habitación */}
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-150 pointer-events-none z-20 flex flex-col items-center"
              style={{ left: `${localPos.x}%`, top: `${localPos.y}%` }}
            >
              <PetSprite eggId={myEggId} mood="happy" className="w-20 h-20 animate-bob" label={myPetName} />
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                ForestSoundFX.blip(soundEnabled);
                setStage("zoom");
              }}
              className="village-interior__mat font-pixel-ui text-[9px] cursor-pointer"
              title="Salir al jardín"
            >
              HELLO · SALIR
            </button>
          </div>

          <aside className="lg:col-span-4 village-neo-panel p-4 flex flex-col justify-between gap-3 overflow-y-auto">
            <div className="space-y-3">
              <div className="font-pixel-ui text-xs font-bold">
                {activeHouse.isMine
                  ? "DECORAR TU CASA (GUARDADO EN BD)"
                  : `CASA DE ${activeHouse.ownerName.toUpperCase()}`}
              </div>
              <p className="text-xs opacity-80">
                {activeHouse.isMine
                  ? "Camina con WASD/clic, toca los muebles para usarlos o activa/guarda decoración (tus amigos la verán al visitarte)."
                  : `Estás viendo la decoración real guardada por ${activeHouse.ownerName}. ¡Camina por su sala o toca los muebles!`}
              </p>

              {activeHouse.isMine ? (
                <div className="grid grid-cols-2 gap-2">
                  {FURNITURE_CATALOG.map((item) => {
                    const placed = Boolean(myFurniture[item.id]);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleToggleFurniture(item.id, item.name)}
                        className={`village-neo-card p-2 flex flex-col items-center gap-1.5 text-center cursor-pointer ${
                          placed ? "ring-2 ring-[#1c6b74]" : "opacity-60"
                        }`}
                      >
                        <img src={item.img} alt={item.name} className="w-10 h-10 object-contain" />
                        <span className="font-pixel-ui text-[9px] font-bold">{item.name}</span>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-[#f2c94c] text-[#18181b]">
                          {placed ? "PUESTO ✓" : "GUARDADO"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="village-neo-card p-3 space-y-2 text-xs">
                  <div>
                    <strong>Vecino:</strong> {activeHouse.ownerName}
                  </div>
                  <div>
                    <strong>Mascota:</strong> {activeHouse.petName} (Nv.{activeHouse.level})
                  </div>
                  <div>
                    <strong>Muebles colocados:</strong> {visibleFurniture.length} / {FURNITURE_CATALOG.length}
                  </div>
                </div>
              )}

              <div className="village-neo-card p-2.5 text-xs flex items-center gap-2">
                <span>{toast.icon}</span>
                <span>{toast.text}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStage("overworld")}
              className="village-neo-btn village-neo-btn-teal w-full py-2.5 text-[10px]"
            >
              VOLVER AL MAPA DEL POBLADO
            </button>
          </aside>
        </main>
      )}

      {/* MODALES DE EDIFICIOS DEL POBLADO Y SALONES */}
      {openModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenModal(null);
          }}
          className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className={`village-neo-panel w-full ${openModal === "vida" ? "max-w-3xl" : "max-w-lg"} p-4 sm:p-5 flex flex-col gap-3 max-h-[85vh] overflow-y-auto`}>
            <div className="flex items-start justify-between gap-3 border-b-[2.5px] border-[#18181b] pb-2">
              <div>
                <div className="text-[9px] font-bold tracking-widest uppercase text-[#1c6b74]">
                  {openModal === "market"
                    ? "PROVISIONES DEL POBLADO"
                    : openModal === "flowers"
                      ? "JARDINERÍA Y DISEÑO"
                      : openModal === "plaza"
                        ? "MOLINO DEL RÍO · ACTIVIDADES"
                        : openModal === "vida"
                          ? "CULTIVO, PESCA, INTERIOR, EVENTOS Y NPC"
                          : openModal === "creditos"
                            ? "MATERIAL EXTERNO DEL POBLADO"
                          : "MULTIJUGADOR CON CÓDIGO"}
                </div>
                <h2 className="font-pixel-ui font-bold text-sm sm:text-base mt-0.5">
                  {openModal === "market"
                    ? "MERCADO COMIDA"
                    : openModal === "flowers"
                      ? "FLORES Y OBJETOS"
                      : openModal === "plaza"
                        ? "PLAZA SALONES Y MINIJUEGOS"
                        : openModal === "vida"
                          ? "VIDA DE LA ALDEA"
                          : openModal === "creditos"
                            ? "CRÉDITOS"
                          : "TUS SALONES Y PARCELAS"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(null)}
                className="village-neo-btn w-8 h-8 flex items-center justify-center text-xs shrink-0"
              >
                ✕
              </button>
            </div>

            {openModal === "vida" && <VillageLifePanel friends={friends} />}
            {openModal === "market" && (
              <div className="flex flex-col gap-2.5 text-xs">
                <div className="village-neo-card px-3 py-2 flex justify-between items-center">
                  <span>Monedero de bolsillo:</span>
                  <strong className="font-pixel-ui text-sm">{pocket.coins} monedas</strong>
                </div>
                {pocket.snacks.slice(0, 5).map((s) => (
                  <div key={s.id} className="village-neo-card p-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {s.imageSrc && <img src={s.imageSrc} alt={s.name} className="w-8 h-8 object-contain" />}
                      <div>
                        <div className="font-bold">{s.name} (x{s.count})</div>
                        <div className="text-[11px] opacity-75">+{s.hunger}% Hambre · +{s.happy}% Felicidad</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBuyMarketSnack(s.id)}
                      className="village-neo-btn village-neo-btn-gold px-3 py-1.5 text-[10px]"
                    >
                      COMPRAR ({s.price})
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => navigate("/libro?tab=comida")}
                  className="village-neo-btn village-neo-btn-teal w-full py-2 text-[10px]"
                >
                  VER CATÁLOGO COMPLETO EN EL LIBRO →
                </button>
              </div>
            )}

            {openModal === "flowers" && (
              <div className="flex flex-col gap-2.5 text-xs">
                {(
                  [
                    { key: "lantern", name: "Farolillo de Bosque", img: "/items/lantern.png", desc: "Ilumina el claro por la noche" },
                    { key: "picnic", name: "Manta de Picnic", img: "/items/picnic.png", desc: "Ideal para merendar con amigos" },
                    { key: "apple_basket", name: "Cesta de Manzanas", img: "/items/apple_basket.png", desc: "Atrae una abejita al jardín" },
                    { key: "honey_jar", name: "Tarro de Miel", img: "/items/honey_jar.png", desc: "Rincón dulce del bosque" },
                  ] as const
                ).map((d) => (
                  <div key={d.key} className="village-neo-card p-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <img src={d.img} alt={d.name} className="w-8 h-8 object-contain" />
                      <div>
                        <div className="font-bold">{d.name}</div>
                        <div className="text-[11px] opacity-75">{d.desc}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleOutdoorDecor(d.key, d.name)}
                      className={`village-neo-btn px-3 py-1.5 text-[10px] ${
                        pocket.decorations[d.key] ? "village-neo-btn-teal" : ""
                      }`}
                    >
                      {pocket.decorations[d.key] ? "COLOCADO ✓" : "COLOCAR"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {openModal === "plaza" && (
              <div className="flex flex-col gap-2 text-xs">
                {[...PLAYABLE_MINIGAMES, ...PARTY_MINIGAMES].map((mg) => (
                  <div key={mg.id} className="village-neo-card p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold">{mg.title}</div>
                      <div className="text-[11px] opacity-75">{mg.players}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const qs = new URLSearchParams({ from: "/mapa" });
                        if (primaryRoomCode) qs.set("room", primaryRoomCode);
                        navigate(`/minijuegos/${mg.id as MinigameId}?${qs.toString()}`);
                      }}
                      className="village-neo-btn village-neo-btn-teal px-3 py-1.5 text-[10px]"
                    >
                      JUGAR
                    </button>
                  </div>
                ))}
              </div>
            )}

            {openModal === "creditos" && (
              <div className="flex flex-col gap-2.5 text-xs">
                <p>
                  Casi todo RelicPocket es dibujo y código propios. Cuando se usa
                  algo externo, se explica aquí qué es, de quién es, su licencia
                  y dónde se usa.
                </p>
                <div className="village-neo-card p-3 flex flex-col gap-1.5">
                  <div className="font-bold">{KENNEY_CREDIT.title}</div>
                  <div>
                    <strong>Licencia:</strong> {KENNEY_CREDIT.license}
                  </div>
                  <div>
                    <strong>Fuente:</strong> {KENNEY_CREDIT.source}
                  </div>
                  <div>
                    <strong>Dónde se usa:</strong> {KENNEY_CREDIT.usage}
                  </div>
                  <div className="font-bold pt-2">Base de vida de la aldea: Aldea Bruma, mini web de prueba hecha con Gemini</div>
                  <div>
                    <strong>Dónde se usa:</strong> como base adaptada del panel Vida Aldea
                    (cultivo, pesca, interior, eventos y diálogo de NPC). El código del juego
                    es propio y no se usa ningún vídeo de transición: solo las animaciones
                    necesarias dentro del juego.
                  </div>
                </div>
              </div>
            )}

            {openModal === "salones" && (
              <div className="flex flex-col gap-3 text-xs">
                {primaryRoomCode ? (
                  <div className="village-neo-card p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold uppercase opacity-70">CÓDIGO DE TU SALÓN ACTIVO</div>
                      <div className="font-pixel-title text-sm text-[#1c6b74] mt-1">{primaryRoomCode}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(primaryRoomCode);
                        avisos.exito(`Código ${primaryRoomCode} copiado.`, "Código copiado");
                      }}
                      className="village-neo-btn px-3 py-1.5 text-[10px]"
                    >
                      COPIAR
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleQuickCreateRoom} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Nombre de tu nuevo salón..."
                      value={newRoomInput}
                      onChange={(e) => setNewRoomInput(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-lg border-2 border-[#18181b] bg-white text-[#18181b] text-xs"
                    />
                    <button type="submit" className="village-neo-btn village-neo-btn-gold px-3 py-2 text-[10px]">
                      CREAR CÓDIGO
                    </button>
                  </form>
                )}

                <form onSubmit={handleQuickJoinRoom} className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Código de amigo (6 letras)"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                    className="flex-1 px-3 py-2 rounded-lg border-2 border-[#18181b] bg-white text-[#18181b] font-pixel-ui text-xs uppercase"
                  />
                  <button type="submit" className="village-neo-btn village-neo-btn-teal px-4 py-2 text-[10px]">
                    UNIRSE
                  </button>
                </form>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase opacity-75">
                    VECINOS CON CASA EN TU POBLADO ({friends.length}/3):
                  </div>
                  {friends.length === 0 ? (
                    <p className="opacity-75">
                      Cuando un amigo se una a tu código de salón, su cabaña se construirá automáticamente en una parcela libre.
                    </p>
                  ) : (
                    friends.map((f, i) => (
                      <div key={f.userId} className="village-neo-card p-2 flex items-center justify-between">
                        <span>
                          <strong>{f.username}</strong> ({f.petName} · Nv.{f.level})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenModal(null);
                            commandWalkTo(`friend_${i}` as VillageTargetId, `CASA DE ${f.username.toUpperCase()}`);
                          }}
                          className="village-neo-btn village-neo-btn-gold px-2.5 py-1 text-[9px]"
                        >
                          VISITAR CASA
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => navigate("/salones")}
                  className="village-neo-btn w-full py-2 text-[10px]"
                >
                  ABRIR LOBBY COMPLETO Y CHAT EN VIVO (/SALONES) →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      <MobileNav active="mapa" />
    </div>
  );
}

export default VillageMapPage;
