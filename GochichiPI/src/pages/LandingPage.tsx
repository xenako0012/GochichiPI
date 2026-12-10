import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserCheck,
  Sun,
  Moon,
  Eye,
  Sparkles,
  ArrowRight,
  Volume2,
  VolumeX,
  ExternalLink,
} from "lucide-react";
import { RetroConsole } from "../components/RetroConsole";
import { fetchLandingData, type LandingDataResponse } from "../services/landingService";

type AuthMode = "login" | "signup";
type EggId = "huevo1" | "huevo2" | "huevo3";
type VisionProfile = "est" | "deu" | "pro" | "tri";

const EGG_COLOR_MAP: Record<"verde" | "rosa" | "azul", EggId> = {
  verde: "huevo1",
  rosa: "huevo2",
  azul: "huevo3",
};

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

  const showcaseEggId: EggId = data.showcasePet
    ? EGG_COLOR_MAP[data.showcasePet.egg_type] ?? "huevo1"
    : "huevo1";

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
        <div className="flex items-center gap-3.5">
          <img
            src="/LogoJPN.png"
            alt="Logo de RelicPocket"
            className="h-12 sm:h-14 w-auto object-contain select-none"
          />
          <div>
            <span className="font-pixel-title text-base sm:text-lg tracking-wider block">
              RELICPOCKET
            </span>
            <span
              className="font-pixel-ui text-xs uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              MASCOTAS DE BOLSILLO · RETRO 90s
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
                color: "var(--accent-text)",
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
              CRIANZA PIXEL · SIN PRESIONES
            </p>
          </div>
        </section>

        {/* ÁREA PRINCIPAL DERECHA: FORMULARIO + VISOR LCD */}
        <section className="lg:col-span-8 retro-card rounded-2xl p-6 sm:p-8 grid grid-cols-1 xl:grid-cols-12 gap-8 items-center">
          {/* Formulario Login / Crear cuenta (sin selector de huevo aún) */}
          <div className="xl:col-span-7 flex flex-col justify-center h-full">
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
                    color: authMode === "login" ? "var(--accent-text)" : "var(--text-main)",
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
                    color: authMode === "signup" ? "var(--accent-text)" : "var(--text-main)",
                  }}
                >
                  CREAR CUENTA
                </button>
              </div>

              <h1 className="font-pixel-title text-lg sm:text-xl leading-snug mb-2">
                {authMode === "login"
                  ? "TE DAMOS LA BIENVENIDA"
                  : "CREA TU CUENTA EN RELICPOCKET"}
              </h1>
              <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>
                {authMode === "login"
                  ? "Entra con tu cuenta para cuidar a tu mascota y visitar a tus amigos."
                  : "Regístrate para empezar tu aventura retro en RelicPocket y conectar con tus amigos."}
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
                      className="w-full px-4 py-3 rounded-xl border-2 text-sm focus:outline-none focus:ring-2"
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
                    placeholder="jugador@relicpocket.app"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border-2 text-sm focus:outline-none focus:ring-2"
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
                    className="w-full px-4 py-3 rounded-xl border-2 text-sm focus:outline-none focus:ring-2"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-retro)",
                      color: "var(--text-main)",
                    }}
                  />
                </div>

                <button
                  type="submit"
                  className="retro-btn w-full mt-4 py-3.5 px-6 rounded-xl font-pixel-ui text-sm flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-text)",
                  }}
                >
                  <span>
                    {authMode === "login" ? "ENTRAR A RELICPOCKET" : "CREAR MI CUENTA"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Consola Retro LCD lateral animada */}
          <RetroConsole
            pet={data.showcasePet}
            eggColor={getEggColorVar(showcaseEggId)}
            soundEnabled={soundEnabled}
          />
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
          RELICPOCKET ·{" "}
          {loading
            ? "SINCRONIZANDO CON MYSQL..."
            : offlineMode
              ? "MODO VISTA LOCAL (BACKEND APAGADO)"
              : "CONECTADO A MYSQL (RELICPOCKET)"}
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