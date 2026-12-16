import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { ForestDecorations } from "../components/ForestCanvas";
import { PetSprite } from "../components/PetSprite";
import {
  PET_SPECIES,
  STARTER_EGGS,
  type PocketBookState,
  type PocketBookTab,
  type VisionProfile,
} from "../types/game";
import {
  buyPocketItemOnServer,
  fetchPetFromServer,
  fetchPocketFromServer,
  getAuthToken,
  togglePocketDecorationOnServer,
  consumePocketSnackOnServer,
} from "../services/api";
import {
  PENDING_SNACK_ANIM_KEY,
  readPocketState,
  readStarterSelection,
  savePocketState,
} from "../utils/gameStorage";
import { ForestSoundFX } from "../utils/retroSound";
import { MobileNav } from "../components/MobileNav";

type RibbonFilter = "all" | "active" | "featured";

interface DecorCatalogItem {
  key: keyof ForestDecorations;
  name: string;
  icon: string;
  imageSrc?: string;
  price: number;
  desc: string;
  featured?: boolean;
}

interface FriendEntry {
  id: string;
  name: string;
  room: string;
  initials: string;
  online: boolean;
  petName: string;
  desc: string;
  featured?: boolean;
}

const DECOR_CATALOG: readonly DecorCatalogItem[] = [
  {
    key: "lantern",
    name: "Farolillo de Bosque",
    icon: "🏮",
    imageSrc: "/items/lantern.png",
    price: 0,
    desc: "Ilumina el claro con una luz cálida de luciérnagas.",
    featured: true,
  },
  {
    key: "picnic",
    name: "Manta de Picnic",
    icon: "🧺",
    imageSrc: "/items/picnic.png",
    price: 45,
    desc: "Manta a cuadros rojos con tetera tibia sobre el césped.",
    featured: true,
  },
  {
    key: "signpost",
    name: "Cartel de Madera",
    icon: "🪧",
    imageSrc: "/items/signpost.png",
    price: 25,
    desc: "Señal rústica tallada junto al sendero del claro.",
  },
  {
    key: "apple_basket",
    name: "Cesta de Manzanas",
    icon: "🍏",
    imageSrc: "/items/apple_basket.png",
    price: 55,
    desc: "Decoración del claro: cesta rústica con manzanas frescas y una abejita animada.",
    featured: true,
  },
  {
    key: "cheese_table",
    name: "Tabla de Quesos",
    icon: "🧀",
    imageSrc: "/items/cheese_table.png",
    price: 65,
    desc: "Decoración gourmet: rueda de queso dorado sobre tabla de madera junto al picnic.",
  },
  {
    key: "honey_jar",
    name: "Tarro de Miel",
    icon: "🍯",
    imageSrc: "/items/honey_jar.png",
    price: 50,
    desc: "Decoración dulce: tarrito de cristal con miel tibia y lazo de tela.",
    featured: true,
  },
];

const FRIENDS_DIRECTORY: readonly FriendEntry[] = [
  {
    id: "luna",
    name: "LunaPixel",
    room: "Claro de Musgo",
    initials: "LP",
    online: true,
    petName: "Musguito",
    desc: "Conectada ahora en su claro. Le encanta compartir bayas.",
    featured: true,
  },
  {
    id: "momo",
    name: "MomoBit",
    room: "Pradera Pixel",
    initials: "MB",
    online: false,
    petName: "Nube8",
    desc: "Desconectado por ahora. Su mascota descansa bajo el roble.",
  },
  {
    id: "kiko",
    name: "Kiko.exe",
    room: "Bosque Binario",
    initials: "K!",
    online: true,
    petName: "Sparky",
    desc: "Conectado ahora. Listo para enviar estrellas y visitar tu claro.",
    featured: true,
  },
];

const TOP_TABS: ReadonlyArray<{ id: PocketBookTab; icon: string; label: string }> = [
  { id: "objetos", icon: "🏕️", label: "Objetos" },
  { id: "comida", icon: "🍓", label: "Comida" },
  { id: "inventario", icon: "🎒", label: "Inventario" },
  { id: "amigos", icon: "👥", label: "Amigos" },
];

const FILTER_PILLS: ReadonlyArray<{
  id: RibbonFilter;
  label: string;
}> = [
  { id: "all", label: "Todo" },
  { id: "active", label: "Activos" },
  { id: "featured", label: "Destacados" },
];

const VALID_TABS: readonly PocketBookTab[] = ["objetos", "comida", "inventario", "amigos"];

function parseTab(param: string | null): PocketBookTab {
  return VALID_TABS.includes(param as PocketBookTab) ? (param as PocketBookTab) : "objetos";
}

function readVisionClass(): string {
  if (typeof document === "undefined") return "";
  const v = (document.documentElement.getAttribute("data-vision") ?? "est") as VisionProfile;
  if (v === "pro") return "vision-protanopia";
  if (v === "deu") return "vision-deuteranopia";
  if (v === "tri") return "vision-tritanopia";
  return "";
}

/**
 * Libro de Bolsillo (/libro): reúne Tienda de Objetos, Tienda de Comida,
 * Inventario y Grupo de Amigos con estética de diario pixel-art abierto.
 */
export function BookPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [savedSelection] = useState(() => readStarterSelection());

  const [activeTab, setActiveTab] = useState<PocketBookTab>(() => parseTab(searchParams.get("tab")));
  const [ribbonFilter, setRibbonFilter] = useState<RibbonFilter>("all");
  const [selectedSlotId, setSelectedSlotId] = useState<string>("lantern");
  const [bookNotice, setBookNotice] = useState<string | null>(null);
  const [petStage, setPetStage] = useState(1);

  const [pocket, setPocket] = useState<PocketBookState>(() =>
    readPocketState(savedSelection?.eggId ?? "huevo1"),
  );

  const [isDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark-mode"),
  );
  const [soundEnabled] = useState(
    () => typeof document === "undefined" || document.documentElement.dataset.soundEnabled !== "false",
  );
  const [visionClass] = useState(() => readVisionClass());

  useEffect(() => {
    if (!savedSelection) {
      navigate("/seleccion-huevo", { replace: true });
    }
  }, [navigate, savedSelection]);

  useEffect(() => {
    savePocketState(pocket);
  }, [pocket]);

  // Hidrata monedero, inventario y estadísticas desde MySQL si hay sesión iniciada.
  useEffect(() => {
    if (!getAuthToken()) return;
    let active = true;

    async function syncBookFromServer() {
      try {
        const [petRes, pocketRes] = await Promise.all([
          fetchPetFromServer(),
          fetchPocketFromServer(),
        ]);
        if (!active) return;
        if (petRes.pet?.stage) setPetStage(petRes.pet.stage);

        setPocket((prev) => {
          const invMap = new Map(pocketRes.inventory.map((i) => [i.item_id, i]));
          const foodCatalog = pocketRes.catalog.filter((c) => c.category === "food");
          return {
            coins: pocketRes.coins,
            decorations: {
              lantern: invMap.get("lantern")?.is_placed ?? prev.decorations.lantern,
              picnic: invMap.get("picnic")?.is_placed ?? prev.decorations.picnic,
              signpost: invMap.get("signpost")?.is_placed ?? prev.decorations.signpost,
              apple_basket: invMap.get("apple_basket")?.is_placed ?? prev.decorations.apple_basket,
              cheese_table: invMap.get("cheese_table")?.is_placed ?? prev.decorations.cheese_table,
              honey_jar: invMap.get("honey_jar")?.is_placed ?? prev.decorations.honey_jar,
            },
            snacks:
              foodCatalog.length > 0
                ? foodCatalog.map((item) => ({
                    id: item.id,
                    name: item.name,
                    icon: item.icon,
                    count: invMap.get(item.id)?.quantity ?? 0,
                    price: item.price,
                    hunger: item.hunger_boost,
                    happy: item.happy_boost,
                    description: item.description,
                  }))
                : prev.snacks,
            stats: petRes.pet
              ? {
                  hambre: petRes.pet.hunger ?? prev.stats.hambre,
                  felicidad: petRes.pet.happiness ?? prev.stats.felicidad,
                  energia: petRes.pet.energy ?? prev.stats.energia,
                  higiene: petRes.pet.hygiene ?? prev.stats.higiene,
                }
              : prev.stats,
          };
        });
      } catch {
        // Conserva el estado local si el servidor no está disponible.
      }
    }

    syncBookFromServer();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!bookNotice) return;
    const t = window.setTimeout(() => setBookNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [bookNotice]);

  if (!savedSelection) return null;

  const selectedEgg =
    STARTER_EGGS.find((egg) => egg.id === savedSelection.eggId) ?? STARTER_EGGS[0];
  const species = PET_SPECIES[selectedEgg.id];
  const petName = savedSelection.petName;

  const switchTab = (tab: PocketBookTab) => {
    setActiveTab(tab);
    setRibbonFilter("all");
    setSearchParams({ tab }, { replace: true });
    ForestSoundFX.pageTurn(soundEnabled);

    if (tab === "objetos") setSelectedSlotId("lantern");
    else if (tab === "comida" || tab === "inventario") setSelectedSlotId(pocket.snacks[0]?.id ?? "shell");
    else setSelectedSlotId("luna");
  };

  const handleCloseBook = () => {
    ForestSoundFX.bookClose(soundEnabled);
    navigate("/mascota");
  };

  const handleFilterClick = (id: RibbonFilter) => {
    ForestSoundFX.pageTurn(soundEnabled);
    setRibbonFilter(id);
  };

  // Prepara las entradas visibles en la cuadrícula izquierda (máximo 12 ranuras 4x3)
  interface GridEntry {
    id: string;
    icon: string;
    imageSrc?: string;
    label: string;
    badge?: string;
    description: string;
  }

  let entries: GridEntry[] = [];

  if (activeTab === "objetos") {
    entries = DECOR_CATALOG.filter((d) => {
      if (ribbonFilter === "active") return pocket.decorations[d.key];
      if (ribbonFilter === "featured") return Boolean(d.featured);
      return true;
    }).map((d) => ({
      id: d.key,
      icon: d.icon,
      imageSrc: d.imageSrc,
      label: d.name,
      badge: pocket.decorations[d.key] ? "ON" : d.price > 0 ? `${d.price}🪙` : "FREE",
      description: d.desc,
    }));
  } else if (activeTab === "comida") {
    entries = pocket.snacks
      .filter((s) => (ribbonFilter === "active" ? s.count > 0 : true))
      .map((s) => ({
        id: s.id,
        icon: s.icon,
        imageSrc: s.imageSrc,
        label: s.name,
        badge: `${s.price}🪙`,
        description: s.description,
      }));
  } else if (activeTab === "inventario") {
    const souvenirs: GridEntry[] = [
      {
        id: "shell",
        icon: "🥚",
        imageSrc: "/items/shell.png",
        label: `Cáscara ${selectedEgg.title}`,
        badge: "FIJA",
        description: `Recuerdo del huevo inicial con el que nació ${petName}.`,
      },
      {
        id: "compass",
        icon: "🌿",
        imageSrc: "/items/compass.png",
        label: "Hoja Brújula",
        badge: "90s",
        description: "Guía del claro del bosque entregada al iniciar tu aventura.",
      },
    ];
    const snackItems: GridEntry[] = pocket.snacks
      .filter((s) => (ribbonFilter === "active" ? s.count > 0 : true))
      .map((s) => ({
        id: s.id,
        icon: s.icon,
        imageSrc: s.imageSrc,
        label: s.name,
        badge: `x${s.count}`,
        description: s.description,
      }));
    entries = ribbonFilter === "featured" ? souvenirs : [...souvenirs, ...snackItems];
  } else {
    entries = FRIENDS_DIRECTORY.filter((f) => {
      if (ribbonFilter === "active") return f.online;
      if (ribbonFilter === "featured") return Boolean(f.featured);
      return true;
    }).map((f) => ({
      id: f.id,
      icon: f.online ? "🟢" : "⚪",
      label: f.name,
      badge: f.online ? "ON" : "OFF",
      description: f.desc,
    }));
  }

  const activeEntry = entries.find((e) => e.id === selectedSlotId) ?? entries[0] ?? null;

  const handleToggleDecor = (key: keyof ForestDecorations) => {
    ForestSoundFX.blip(soundEnabled);
    const nextPlaced = !pocket.decorations[key];
    setBookNotice(
      nextPlaced
        ? "Decoración colocada en el claro de " + petName + "."
        : "Decoración guardada en tu mochila.",
    );
    setPocket((prev) => ({
      ...prev,
      decorations: { ...prev.decorations, [key]: nextPlaced },
    }));
    if (getAuthToken()) {
      void togglePocketDecorationOnServer(key, nextPlaced).catch(() => {});
    }
  };

  const handleBuySnack = (snackId: string) => {
    const snack = pocket.snacks.find((s) => s.id === snackId);
    if (!snack) return;
    if (pocket.coins < snack.price) {
      ForestSoundFX.blip(soundEnabled);
      setBookNotice("No tienes suficientes monedas para comprar este snack.");
      return;
    }
    ForestSoundFX.eat(soundEnabled);
    setPocket((prev) => ({
      ...prev,
      coins: prev.coins - snack.price,
      snacks: prev.snacks.map((s) =>
        s.id === snackId ? { ...s, count: s.count + 1 } : s,
      ),
    }));
    setBookNotice(`Compraste +1 ${snack.name}.`);
    if (getAuthToken()) {
      void buyPocketItemOnServer(snackId, 1).catch(() => {});
    }
  };

  const handleFeedSnack = (snackId: string) => {
    const snack = pocket.snacks.find((s) => s.id === snackId);
    if (!snack || snack.count <= 0) return;

    ForestSoundFX.eat(soundEnabled);
    setPocket((prev) => ({
      ...prev,
      snacks: prev.snacks.map((s) =>
        s.id === snackId ? { ...s, count: Math.max(0, s.count - 1) } : s,
      ),
      stats: {
        ...prev.stats,
        hambre: Math.min(100, prev.stats.hambre + snack.hunger),
        felicidad: Math.min(100, prev.stats.felicidad + snack.happy),
        energia: Math.min(100, prev.stats.energia + (snack.energy ?? 0)),
      },
    }));
    try {
      window.localStorage.setItem(
        PENDING_SNACK_ANIM_KEY,
        JSON.stringify({ id: snack.id, name: snack.name, icon: snack.icon }),
      );
    } catch {
      // Ignora restricciones de almacenamiento.
    }
    setBookNotice(`¡${petName} se ha comido un ${snack.name}! Vuelve al claro para ver su animación.`);
    if (getAuthToken()) {
      void consumePocketSnackOnServer(snackId).catch(() => {});
    }
  };

  const handleVisitFriend = (friend: FriendEntry) => {
    if (!friend.online) {
      ForestSoundFX.blip(soundEnabled);
      setBookNotice(`${friend.name} está desconectado en este momento.`);
      return;
    }
    ForestSoundFX.love(soundEnabled);
    setPocket((prev) => ({
      ...prev,
      stats: {
        ...prev.stats,
        felicidad: Math.min(100, prev.stats.felicidad + 5),
      },
    }));
    setBookNotice(`¡Visitaste a ${friend.name} en ${friend.room}! (+5% Felicidad)`);
  };

  const selectedDecor =
    activeTab === "objetos"
      ? DECOR_CATALOG.find((d) => d.key === activeEntry?.id) ?? null
      : null;
  const selectedSnack =
    activeTab === "comida" || activeTab === "inventario"
      ? pocket.snacks.find((s) => s.id === activeEntry?.id) ?? null
      : null;
  const selectedFriend =
    activeTab === "amigos"
      ? FRIENDS_DIRECTORY.find((f) => f.id === activeEntry?.id) ?? null
      : null;

  return (
    <div className={`book-screen forest-hud-root${isDark ? " dark-hud" : ""} ${visionClass}`}>
      <main className="book-stage" aria-label="Libro de Bolsillo abierto">
        <div className="book-wrapper animate-book-enter">
          {/* Pestañas superiores del libro */}
          <div className="book-top-tabs" role="tablist" aria-label="Secciones del libro">
            {TOP_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => switchTab(tab.id)}
                  className={`book-top-tab font-pixel-ui${isSelected ? " is-active" : ""}`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Botón X rojo para cerrar el libro y volver a /mascota */}
          <button
            type="button"
            onClick={handleCloseBook}
            className="book-close-x font-pixel-ui"
            aria-label="Cerrar libro y volver con tu mascota"
            title="Cerrar libro"
          >
            ✕
          </button>

          {/* Cubierta de cuero y doble página de pergamino */}
          <div className="book-cover">
            <div className="book-spread">
              {/* PÁGINA IZQUIERDA: CUADRÍCULA 4x3 + DESCRIPCIÓN */}
              <section className="book-page book-page--left" aria-label="Listado del capítulo">
                <header className="book-page__header">
                  <div>
                    <span className="book-page__eyebrow font-pixel-ui">LIBRO DE BOLSILLO</span>
                    <h1 className="font-pixel-ui">
                      {TOP_TABS.find((t) => t.id === activeTab)?.label.toUpperCase()}
                    </h1>
                  </div>
                  <span className="book-coin-pill font-pixel-ui">🪙 {pocket.coins}</span>
                </header>

                {/* Filtros rápidos integrados dentro de la página */}
                <div className="book-filter-pills" role="group" aria-label="Filtros del capítulo">
                  {FILTER_PILLS.map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => handleFilterClick(pill.id)}
                      className={`book-filter-pill font-pixel-ui${
                        ribbonFilter === pill.id ? " is-active" : ""
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="book-slots-grid" role="grid" aria-label="Ranuras disponibles">
                  {Array.from({ length: 12 }, (_, idx) => {
                    const entry = entries[idx];
                    if (!entry) {
                      return <div key={`empty-${idx}`} className="book-slot book-slot--empty" aria-hidden="true" />;
                    }
                    const isSelected = activeEntry?.id === entry.id;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setSelectedSlotId(entry.id);
                          ForestSoundFX.blip(soundEnabled);
                        }}
                        className={`book-slot${isSelected ? " is-selected" : ""}`}
                        aria-pressed={isSelected}
                        title={entry.label}
                      >
                        {entry.imageSrc ? (
                          <img
                            src={entry.imageSrc}
                            alt={entry.label}
                            className="book-slot__img"
                          />
                        ) : (
                          <span className="book-slot__icon">{entry.icon}</span>
                        )}
                        <span className="book-slot__name font-pixel-ui">{entry.label}</span>
                        {entry.badge && (
                          <span className="book-slot__badge font-pixel-ui">{entry.badge}</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="book-lore-box">
                  <span className="book-lore-box__title font-pixel-ui">
                    {activeEntry ? activeEntry.label.toUpperCase() : "SIN ELEMENTOS"}
                  </span>
                  <p>
                    {activeEntry
                      ? activeEntry.description
                      : "No hay elementos que coincidan con este filtro."}
                  </p>
                </div>
              </section>

              {/* Lomo central del libro */}
              <div className="book-spine" aria-hidden="true" />

              {/* PÁGINA DERECHA: RESUMEN, DETALLE Y ACCIONES */}
              <section className="book-page book-page--right" aria-label="Detalles y acciones">
                <div className="book-mini-cards">
                  <div className="book-mini-card">
                    <span className="font-pixel-ui">MASCOTA</span>
                    <strong>{petName}</strong>
                  </div>
                  <div className="book-mini-card">
                    <span className="font-pixel-ui">ESPECIE</span>
                    <strong className="flex items-center gap-2">
                      <PetSprite
                        eggId={selectedEgg.id}
                        stage={petStage}
                        mood="happy"
                        className="w-10 h-10 shrink-0"
                        label={`${petName}, ${species.name}`}
                      />
                      {species.name}
                    </strong>
                  </div>
                  <div className="book-mini-card">
                    <span className="font-pixel-ui">HAMBRE</span>
                    <strong>{Math.round(pocket.stats.hambre)}%</strong>
                  </div>
                </div>

                <div className="book-detail-box">
                  {selectedDecor && (
                    <>
                      <div className="book-detail-box__head">
                        {selectedDecor.imageSrc ? (
                          <img
                            src={selectedDecor.imageSrc}
                            alt={selectedDecor.name}
                            className="book-detail-box__img"
                          />
                        ) : (
                          <span className="book-detail-box__emoji">{selectedDecor.icon}</span>
                        )}
                        <div>
                          <h2 className="font-pixel-ui">{selectedDecor.name}</h2>
                          <small>
                            Estado:{" "}
                            {pocket.decorations[selectedDecor.key]
                              ? "Colocado en el claro"
                              : "Guardado"}
                          </small>
                        </div>
                      </div>
                      <p className="book-detail-box__copy">{selectedDecor.desc}</p>
                    </>
                  )}

                  {selectedSnack && (
                    <>
                      <div className="book-detail-box__head">
                        {selectedSnack.imageSrc ? (
                          <img
                            src={selectedSnack.imageSrc}
                            alt={selectedSnack.name}
                            className="book-detail-box__img"
                          />
                        ) : (
                          <span className="book-detail-box__emoji">{selectedSnack.icon}</span>
                        )}
                        <div>
                          <h2 className="font-pixel-ui">{selectedSnack.name}</h2>
                          <small>
                            En mochila: x{selectedSnack.count} · Precio: {selectedSnack.price} 🪙
                          </small>
                        </div>
                      </div>
                      <p className="book-detail-box__copy">
                        Efecto: +{selectedSnack.hunger}% Hambre · +{selectedSnack.happy}% Felicidad.
                      </p>
                    </>
                  )}

                  {activeTab === "inventario" && !selectedSnack && activeEntry && (
                    <>
                      <div className="book-detail-box__head">
                        {activeEntry.imageSrc ? (
                          <img
                            src={activeEntry.imageSrc}
                            alt={activeEntry.label}
                            className="book-detail-box__img"
                          />
                        ) : (
                          <span className="book-detail-box__emoji">{activeEntry.icon}</span>
                        )}
                        <div>
                          <h2 className="font-pixel-ui">{activeEntry.label}</h2>
                          <small>Objeto especial del vínculo</small>
                        </div>
                      </div>
                      <p className="book-detail-box__copy">{activeEntry.description}</p>
                    </>
                  )}

                  {selectedFriend && (
                    <>
                      <div className="book-detail-box__head">
                        <span className="book-detail-box__emoji">{selectedFriend.initials}</span>
                        <div>
                          <h2 className="font-pixel-ui">{selectedFriend.name}</h2>
                          <small>
                            {selectedFriend.room} · Mascota: {selectedFriend.petName}
                          </small>
                        </div>
                      </div>
                      <p className="book-detail-box__copy">
                        {selectedFriend.online
                          ? "Disponible ahora para visitar su claro."
                          : "Desconectado temporalmente."}
                      </p>
                    </>
                  )}
                </div>

                <div className="book-action-box">
                  {selectedDecor && (
                    <button
                      type="button"
                      onClick={() => handleToggleDecor(selectedDecor.key)}
                      className="forest-btn forest-btn-primary w-full py-2.5 font-pixel-ui text-xs font-bold"
                    >
                      {pocket.decorations[selectedDecor.key]
                        ? "QUITAR DEL CLARO"
                        : "COLOCAR EN EL CLARO"}
                    </button>
                  )}

                  {selectedSnack && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleBuySnack(selectedSnack.id)}
                        className="forest-btn py-2.5 px-2 font-pixel-ui text-[10px] font-bold"
                      >
                        COMPRAR ({selectedSnack.price}🪙)
                      </button>
                      <button
                        type="button"
                        disabled={selectedSnack.count <= 0}
                        onClick={() => handleFeedSnack(selectedSnack.id)}
                        className="forest-btn forest-btn-primary py-2.5 px-2 font-pixel-ui text-[10px] font-bold disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        DAR A {petName.toUpperCase()}
                      </button>
                    </div>
                  )}

                  {selectedFriend && (
                    <button
                      type="button"
                      onClick={() => handleVisitFriend(selectedFriend)}
                      className="forest-btn forest-btn-primary w-full py-2.5 font-pixel-ui text-xs font-bold"
                    >
                      {selectedFriend.online ? "VISITAR CLARO" : "DESCONECTADO"}
                    </button>
                  )}

                  {bookNotice && (
                    <p className="book-notice font-pixel-ui" role="status">
                      {bookNotice}
                    </p>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>
      <MobileNav active="libro" />
    </div>
  );
}

export default BookPage;
