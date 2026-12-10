import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserCheck,
  Sun,
  Moon,
  Eye,
  Sparkles,
  Egg,
  ArrowRight,
  Volume2,
  VolumeX,
  ExternalLink,
} from "lucide-react";
import { fetchLandingData, type LandingDataResponse } from "../services/landingService";

type AuthMode = "login" | "signup";
type EggId = "huevo1" | "huevo2" | "huevo3";
type VisionProfile = "est" | "deu" | "pro" | "tri";

interface EggOption {
  id: EggId;
  label: string;
  role: string;
  symbol: string;
}

const EGG_OPTIONS: EggOption[] = [
  { id: "huevo1", label: "HUEVO VERDE", role: "Equilibrado", symbol: "◆" },
  { id: "huevo2", label: "HUEVO ROSA", role: "Social", symbol: "♥" },
  { id: "huevo3", label: "HUEVO AZUL", role: "Explorador", symbol: "★" },
];

const VISION_OPTIONS: { value: VisionProfile; label: string; short: string }[] = [
  { value: "est", label: "Estándar", short: "EST" },
  { value: "deu", label: "Deuteranopia", short: "DEU" },
  { value: "pro", label: "Protanopia", short: "PRO" },
  { value: "tri", label: "Tritanopia", short: "TRI" },
];

const FALLBACK_DATA: LandingDataResponse = {
  activeEvent: {
    id: "fallback-event-1",
    title: "Festival de Cosecha Digital",
    description:
      "Aporta orbes de energía cuidando mascotas y compartiendo visitas para desbloquear recompensas.",
    target_goal: 100000,
    current_progress: 14500,
    reward_coins: 350,
    end_date: "2026-12-24T23:59:59Z",
  },
  showcasePet: {
    id: "fallback-pet-1",
    name: "Chichipón",
    egg_type: "verde",
    stage: 3,
    level: 12,
    hunger: 85,
    happiness: 95,
    energy: 90,
    hygiene: 80,
    owner_username: "BelenRetro",
  },
  totalPlayers: 4,
};

export function LandingPage() {
  const navigate = useNavigate();

  const [isDark, setIsDark] = useState(false);
  const [vision, setVision] = useState<VisionProfile>("est");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [selectedEgg, setSelectedEgg] = useState<EggId>("huevo1");

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [data, setData] = useState<LandingDataResponse>(FALLBACK_DATA);
  const [loading, setLoading] = useState<boolean>(true);
  const [offlineMode, setOfflineMode] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark-mode");
    } else {
      root.classList.remove("dark-mode");
    }
    root.setAttribute("data-vision", vision);
  }, [isDark, vision]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadLanding() {
      try {
        setLoading(true);
        const apiData = await fetchLandingData(controller.signal);
        setData({
          activeEvent: apiData.activeEvent ?? FALLBACK_DATA.activeEvent,
          showcasePet: apiData.showcasePet ?? FALLBACK_DATA.showcasePet,
          totalPlayers: apiData.totalPlayers ?? FALLBACK_DATA.totalPlayers,
        });
        setOfflineMode(false);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setData(FALLBACK_DATA);
          setOfflineMode(true);
        }
      } finally {
        setLoading(false);
      }
    }

    loadLanding();
    return () => controller.abort();
  }, []);

  const getEggColorVar = (eggId: EggId) => {
    const modePrefix = isDark ? "mo" : "mc";
    return `var(--${eggId}_${modePrefix}_${vision})`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate("/mascota");
  };

  const currentEggOption =
    EGG_OPTIONS.find((item) => item.id === selectedEgg) ?? EGG_OPTIONS[0];

  const eventProgressPercent =
    data.activeEvent && data.activeEvent.target_goal > 0
      ? Math.min(
          100,
          Math.round((data.activeEvent.current_progress / data.activeEvent.target_goal) * 100)
        )
      : 0;

  return (
    <div
      className="min-h-screen flex flex-col justify-between"
      style={{ backgroundColor: "var(--bg-page)", color: "var(--text-main)" }}
    >
      {/* BARRA SUPERIOR */}
      <header
        className="w-full px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b-2"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-retro)",
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center font-pixel-title text-sm border-2"
            style={{
              backgroundColor: "var(--lcd-screen)",
              color: "var(--lcd-ink)",
              borderColor: "var(--border-retro)",
            }}
          >
            G
          </div>
          <div>
            <span className="font-pixel-title text-base sm:text-lg tracking-wider block">
              GOCHICHI
            </span>
            <span
              className="font-pixel-ui text-xs uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              MASCOTAS VIRTUALES · RETRO COZY
            </span>
          </div>
        </div>

        {/* Controles de accesibilidad */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            className="retro-btn px-3.5 py-2 rounded-lg font-pixel-ui text-xs flex items-center gap-2 cursor-pointer"
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-main)",
            }}
            aria-label="Cambiar entre modo claro y modo oscuro"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{isDark ? "MODO CLARO" : "MODO OSCURO"}</span>
          </button>

          <label
            className="retro-btn px-3 py-2 rounded-lg font-pixel-ui text-xs flex items-center gap-2"
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-main)",
            }}
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">VISIÓN:</span>
            <select
              value={vision}
              onChange={(e) => setVision(e.target.value as VisionProfile)}
              className="bg-transparent font-bold uppercase focus:outline-none cursor-pointer"
              aria-label="Seleccionar perfil de color para daltonismo"
            >
              {VISION_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-main)",
                  }}
                >
                  {opt.label} ({opt.short})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            className="retro-btn p-2 rounded-lg cursor-pointer"
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-main)",
            }}
            aria-label={soundEnabled ? "Silenciar sonido retro" : "Activar sonido retro"}
            title={soundEnabled ? "Sonido activado" : "Sonido silenciado"}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* CUERPO PRINCIPAL A PANTALLA COMPLETA */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* COLUMNA IZQUIERDA: ACCESOS RÁPIDOS Y NOVEDADES */}
        <section className="lg:col-span-4 flex flex-col justify-between gap-6">
          <div className="retro-card rounded-2xl p-5 space-y-3">
            <p
              className="font-pixel-ui text-xs uppercase tracking-wider mb-2"
              style={{ color: "var(--text-muted)" }}
            >
              ACCESO RÁPIDO Y RECURSOS
            </p>

            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="retro-btn w-full py-3 px-4 rounded-xl font-pixel-ui text-xs sm:text-sm flex items-center justify-center gap-2.5"
              style={{
                backgroundColor: "var(--bg-subtle)",
                color: "var(--text-main)",
              }}
            >
              <ExternalLink className="w-4 h-4" />
              REPO DE GITHUB
            </a>

            <button
              type="button"
              onClick={() => navigate("/mascota")}
              className="retro-btn w-full py-3 px-4 rounded-xl font-pixel-ui text-xs sm:text-sm flex items-center justify-center gap-2.5 cursor-pointer"
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "#FAF8F5",
              }}
            >
              <UserCheck className="w-4 h-4" />
              ACCEDER COMO INVITADO
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate("/mascota")}
                className="retro-btn py-2.5 px-3 rounded-xl font-pixel-ui text-xs cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-main)",
                }}
              >
                INICIAR CON APPLE
              </button>
              <button
                type="button"
                onClick={() => navigate("/mascota")}
                className="retro-btn py-2.5 px-3 rounded-xl font-pixel-ui text-xs cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-main)",
                }}
              >
                INICIAR CON GOOGLE
              </button>
            </div>
          </div>

          {/* Tarjeta de novedades + evento cooperativo */}
          <div className="retro-card rounded-2xl p-5 flex-1 flex flex-col justify-between">
            <div>
              <div
                className="flex items-center justify-between border-b pb-3 mb-4"
                style={{ borderColor: "var(--border-retro)" }}
              >
                <h2 className="font-pixel-ui text-sm sm:text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  NOVEDADES Y EVENTO
                </h2>
                <span
                  className="font-pixel-ui text-[11px] px-2.5 py-1 rounded-md border"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-retro)",
                  }}
                >
                  {data.totalPlayers} JUGADORES
                </span>
              </div>

              {data.activeEvent && (
                <div
                  className="p-3.5 rounded-xl border-2 mb-4 space-y-1.5"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-retro)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm">{data.activeEvent.title}</p>
                    <span className="font-pixel-ui text-xs">{eventProgressPercent}%</span>
                  </div>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {data.activeEvent.description}
                  </p>
                  <p className="font-pixel-ui text-[11px]">
                    {data.activeEvent.current_progress.toLocaleString()} /{" "}
                    {data.activeEvent.target_goal.toLocaleString()} PTS
                  </p>
                </div>
              )}

              <ul className="space-y-2.5 text-xs">
                <li
                  className="p-2.5 rounded-xl border"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-retro)",
                  }}
                >
                  <p className="font-semibold">Salas de amigos en tiempo real</p>
                  <p style={{ color: "var(--text-muted)" }}>
                    Visita habitaciones compartidas, chatea y ayuda a cuidar mascotas.
                  </p>
                </li>
                <li
                  className="p-2.5 rounded-xl border"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-retro)",
                  }}
                >
                  <p className="font-semibold">Accesibilidad cromática adaptativa</p>
                  <p style={{ color: "var(--text-muted)" }}>
                    Perfiles para deuteranopia, protanopia y tritanopia en todo el sitio.
                  </p>
                </li>
              </ul>
            </div>

            <p
              className="font-pixel-ui text-xs mt-5 pt-3 border-t text-center"
              style={{
                color: "var(--text-muted)",
                borderColor: "var(--border-retro)",
              }}
            >
              CRIANZA TRANQUILA · SIN PRESIONES
            </p>
          </div>
        </section>

        {/* ÁREA PRINCIPAL DERECHA: FORMULARIO + VISOR LCD */}
        <section className="lg:col-span-8 retro-card rounded-2xl p-6 sm:p-8 grid grid-cols-1 xl:grid-cols-12 gap-8 items-center">
          {/* Formulario Login / Registro */}
          <div className="xl:col-span-7 flex flex-col justify-between h-full">
            <div>
              <div
                className="grid grid-cols-2 gap-2 p-1.5 rounded-xl border-2 mb-6"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-retro)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setAuthMode("login")}
                  className="py-2.5 rounded-lg font-pixel-ui text-xs sm:text-sm cursor-pointer transition"
                  style={{
                    backgroundColor:
                      authMode === "login" ? "var(--accent-primary)" : "transparent",
                    color: authMode === "login" ? "#FAF8F5" : "var(--text-main)",
                  }}
                >
                  INICIAR SESIÓN
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("signup")}
                  className="py-2.5 rounded-lg font-pixel-ui text-xs sm:text-sm cursor-pointer transition"
                  style={{
                    backgroundColor:
                      authMode === "signup" ? "var(--accent-primary)" : "transparent",
                    color: authMode === "signup" ? "#FAF8F5" : "var(--text-main)",
                  }}
                >
                  CREAR CUENTA
                </button>
              </div>

              <h1 className="font-pixel-title text-lg sm:text-xl leading-snug mb-2">
                {authMode === "login"
                  ? "TE DAMOS LA BIENVENIDA"
                  : "ADOPTA TU PRIMER GOCHICHI"}
              </h1>
              <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>
                {authMode === "login"
                  ? "Entra con tu cuenta para cuidar a tu mascota y visitar a tus amigos."
                  : "Crea tu perfil y elige el huevo inicial que acompañará tu aventura."}
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                {authMode === "signup" && (
                  <div>
                    <label className="block font-pixel-ui text-xs mb-1.5">
                      NOMBRE DE USUARIO
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="BelenRetro"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border-2 text-sm focus:outline-none"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border-retro)",
                        color: "var(--text-main)",
                      }}
                    />
                  </div>
                )}

                <div>
                  <label className="block font-pixel-ui text-xs mb-1.5">
                    CORREO ELECTRÓNICO
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="jugador@gochichi.app"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border-2 text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-retro)",
                      color: "var(--text-main)",
                    }}
                  />
                </div>

                <div>
                  <label className="block font-pixel-ui text-xs mb-1.5">
                    CONTRASEÑA
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border-2 text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-retro)",
                      color: "var(--text-main)",
                    }}
                  />
                </div>

                {/* Selector de los 3 huevos con variables CSS de accesibilidad */}
                <div className="pt-1">
                  <label className="block font-pixel-ui text-xs mb-2">
                    HUEVO INICIAL · VISTA PREVIA
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {EGG_OPTIONS.map((egg) => {
                      const active = selectedEgg === egg.id;
                      const eggColor = getEggColorVar(egg.id);
                      return (
                        <button
                          key={egg.id}
                          type="button"
                          onClick={() => setSelectedEgg(egg.id)}
                          className="p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 cursor-pointer transition"
                          style={{
                            backgroundColor: active
                              ? "var(--bg-subtle)"
                              : "var(--bg-surface)",
                            borderColor: active ? eggColor : "var(--border-retro)",
                            outline: active ? `2px solid ${eggColor}` : "none",
                          }}
                        >
                          <span
                            className="w-9 h-9 rounded-full flex items-center justify-center border-2"
                            style={{
                              backgroundColor: eggColor,
                              borderColor: "var(--lcd-ink)",
                              color: "#FAF8F5",
                            }}
                          >
                            <Egg className="w-4 h-4" />
                          </span>
                          <span className="font-pixel-ui text-[11px] font-bold">
                            {egg.symbol} {egg.label}
                          </span>
                          <span
                            className="text-[11px]"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {egg.role}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  className="retro-btn w-full mt-4 py-3.5 px-6 rounded-xl font-pixel-ui text-sm flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    color: "#FAF8F5",
                  }}
                >
                  <span>
                    {authMode === "login" ? "ENTRAR A GOCHICHI" : "CREAR MI GOCHICHI"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Visor LCD lateral */}
          <div className="xl:col-span-5 flex flex-col items-center justify-center">
            <div
              className="w-full max-w-[340px] rounded-2xl p-4 border-4"
              style={{
                backgroundColor: "var(--accent-secondary)",
                borderColor: "var(--lcd-ink)",
              }}
            >
              <div
                className="rounded-xl p-5 border-2 flex flex-col justify-between min-h-[320px]"
                style={{
                  backgroundColor: "var(--lcd-screen)",
                  borderColor: "var(--lcd-ink)",
                  color: "var(--lcd-ink)",
                }}
              >
                <div className="flex items-center justify-between font-pixel-ui text-xs border-b border-[#0F380F]/30 pb-2">
                  <span>
                    {data.showcasePet
                      ? `${data.showcasePet.name.toUpperCase()} · NV.${data.showcasePet.level}`
                      : "GOCHICHI · NV.1"}
                  </span>
                  <span>
                    {currentEggOption.symbol} {currentEggOption.role.toUpperCase()}
                  </span>
                </div>

                <div className="my-5 flex flex-col items-center justify-center gap-3">
                  <div
                    className="w-24 h-28 rounded-full border-4 flex items-center justify-center"
                    style={{
                      backgroundColor: getEggColorVar(selectedEgg),
                      borderColor: "var(--lcd-ink)",
                    }}
                  >
                    <Egg className="w-12 h-12 text-[#FAF8F5]" />
                  </div>
                  <span className="font-pixel-ui text-xs tracking-wider">
                    {currentEggOption.label}
                  </span>
                  {data.showcasePet && (
                    <span className="font-pixel-ui text-[10px] opacity-80">
                      CUIDADOR: @{data.showcasePet.owner_username}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 border-t border-[#0F380F]/30 pt-3 font-pixel-ui text-[11px]">
                  {data.showcasePet ? (
                    <>
                      <div className="flex justify-between">
                        <span>HAMBRE: {data.showcasePet.hunger}%</span>
                        <span>FELICIDAD: {data.showcasePet.happiness}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span>ENERGÍA: {data.showcasePet.energy}%</span>
                        <span>HIGIENE: {data.showcasePet.hygiene}%</span>
                      </div>
                    </>
                  ) : (
                    <p className="text-center">¡HOLA! ELIGE TU HUEVO</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* PIE DE PÁGINA */}
      <footer
        className="w-full px-6 py-3.5 border-t-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-retro)",
          color: "var(--text-muted)",
        }}
      >
        <span className="font-pixel-ui">
          GOCHICHI ·{" "}
          {loading
            ? "SINCRONIZANDO CON MYSQL..."
            : offlineMode
              ? "MODO VISTA LOCAL (BACKEND APAGADO)"
              : "CONECTADO A MYSQL (GOCHICHI)"}
        </span>
        <span>
          Perfil activo: <strong>{isDark ? "Oscuro" : "Claro"}</strong> ·{" "}
          <strong>{VISION_OPTIONS.find((v) => v.value === vision)?.label}</strong>
        </span>
      </footer>
    </div>
  );
}

export default LandingPage;