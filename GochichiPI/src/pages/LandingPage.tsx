// Hooks de React y navegación: permiten manejar estados y cambiar de página.
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
// Iconos utilizados en botones, controles y encabezados de la interfaz.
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
// Componente reutilizable que muestra la consola LCD y el servicio que obtiene datos del servidor.
import { RetroConsole } from "../components/RetroConsole";
import { useAvisos } from "../components/avisos-context";
import { loginAccount, registerAccount, saveAuthSession } from "../services/api";
import { fetchLandingData, type LandingDataResponse } from "../services/landingService";
import type { EggId, EggType, VisionProfile } from "../types/game";
import {
  FIRST_RUN_TUTORIAL_STORAGE_KEY,
  STARTER_SELECTION_STORAGE_KEY,
  hydrateStarterSelectionFromServer,
} from "../utils/gameStorage";

// Modo del formulario que determina la ruta posterior al envío.
type AuthMode = "login" | "signup";

// Convierte el tipo de huevo recibido desde la API al identificador visual correspondiente.
const EGG_COLOR_MAP: Record<EggType, EggId> = {
  verde: "huevo1",
  rosa: "huevo2",
  azul: "huevo3",
};

// Opciones disponibles en el selector de perfiles de visión cromática.
const VISION_OPTIONS: { value: VisionProfile; label: string; short: string }[] = [
  { value: "est", label: "Estándar", short: "EST" },
  { value: "deu", label: "Deuteranopia", short: "DEU" },
  { value: "pro", label: "Protanopia", short: "PRO" },
  { value: "tri", label: "Tritanopia", short: "TRI" },
];

// Datos de respaldo: se muestran si el servidor no está disponible o la API no responde.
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

// Componente principal de la página de inicio.
export function LandingPage() {
  // Permite navegar a otra ruta de la aplicación sin recargar el navegador.
  const navigate = useNavigate();
  const avisos = useAvisos();
  const [searchParams] = useSearchParams();
  const authRequiredNotice = searchParams.get("auth") === "required";

  // Las preferencias se leen del documento para conservarlas al navegar entre páginas.
  const [isDark, setIsDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark-mode"),
  );
  const [vision, setVision] = useState<VisionProfile>(() => {
    const currentVision =
      typeof document === "undefined" ? null : document.documentElement.getAttribute("data-vision");
    return VISION_OPTIONS.some((option) => option.value === currentVision)
      ? (currentVision as VisionProfile)
      : "est";
  });
  const [soundEnabled, setSoundEnabled] = useState(
    () => typeof document === "undefined" || document.documentElement.dataset.soundEnabled !== "false",
  );
  const [authMode, setAuthMode] = useState<AuthMode>("login");

  // Estados controlados para los campos del formulario de inicio de sesión o registro.
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);

  // Datos remotos para eventos y mascota mostrada; incluyen estados de carga y conexión.
  const [data, setData] = useState<LandingDataResponse>(FALLBACK_DATA);
  const [loading, setLoading] = useState<boolean>(true);
  const [offlineMode, setOfflineMode] = useState<boolean>(false);

  // Si llegas aquí porque una pantalla exigía sesión, se explica en azul.
  useEffect(() => {
    if (authRequiredNotice) {
      avisos.info(
        "Inicia sesión o crea tu cuenta para guardar tu mascota y todo tu progreso en MySQL.",
        "Necesitas una cuenta",
      );
    }
    // Solo al montar: el aviso no se repite en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Aplica tema, visión cromática y sonido al elemento raíz para compartirlos entre rutas.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark-mode", isDark);
    root.setAttribute("data-vision", vision);
    root.dataset.soundEnabled = String(soundEnabled);
  }, [isDark, vision, soundEnabled]);

  // Obtiene los datos de la página al cargar el componente y permite cancelar la petición al salir.
  useEffect(() => {
    const controller = new AbortController();

    // Solicita evento, mascota destacada y número de jugadores al servicio del backend.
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
        // Si la petición falla, conserva datos locales y activa el indicador de modo fuera de línea.
        if ((err as Error).name !== "AbortError") {
          setData(FALLBACK_DATA);
          setOfflineMode(true);
          avisos.info(
            "No se pudo contactar con el servidor: ves la vista local y tu progreso no se guardará hasta que vuelva la conexión.",
            "Modo vista local",
          );
        }
      } finally {
        setLoading(false);
      }
    }

    loadLanding();
    // Cancela la consulta si el componente se desmonta antes de recibir una respuesta.
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // La mascota usa tintas propias por tipo de huevo para destacar sobre cualquier pantalla LCD.
  const getMascotColorVar = (eggId: EggId) => `var(--mascota-${eggId})`;

  // Autentica o registra al jugador en el backend y sincroniza su mascota/tutorial.
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Campos mal rellenados: aviso amarillo que dice qué falta, sin enviar.
    if (authMode === "signup" && !username.trim()) {
      avisos.aviso("Pon un nombre de usuario para crear tu cuenta.", "Falta tu nombre");
      return;
    }
    if (!email.trim()) {
      avisos.aviso("Escribe tu correo electrónico para continuar.", "Falta el correo");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      avisos.aviso("Ese correo no parece válido: revisa que lleve @ y un dominio.", "Correo no válido");
      return;
    }
    if (!password) {
      avisos.aviso("Escribe tu contraseña para continuar.", "Falta la contraseña");
      return;
    }

    setAuthSubmitting(true);

    try {
      const response =
        authMode === "signup"
          ? await registerAccount({ username, email, password })
          : await loginAccount({ identifier: email, password });

      saveAuthSession(response.token, response.user);
      avisos.exito(
        authMode === "signup"
          ? `¡Cuenta creada! Bienvenida a RelicPocket, ${response.user.username}.`
          : `¡Hola de nuevo, ${response.user.username}! Tu mascota te esperaba.`,
        authMode === "signup" ? "Cuenta creada" : "Sesión iniciada",
      );

      if (response.user.tutorialSeen) {
        window.localStorage.setItem(FIRST_RUN_TUTORIAL_STORAGE_KEY, "true");
      } else {
        window.localStorage.removeItem(FIRST_RUN_TUTORIAL_STORAGE_KEY);
      }

      if (response.pet) {
        hydrateStarterSelectionFromServer(
          response.pet as unknown as {
            name: string;
            eggId?: string | null;
            eggType?: string | null;
            egg_id?: string | null;
            egg_type?: string | null;
          },
        );
        navigate("/mascota");
      } else {
        window.localStorage.removeItem(STARTER_SELECTION_STORAGE_KEY);
        navigate("/seleccion-huevo");
      }
    } catch (error) {
      // Credenciales incorrectas o servidor caído: error rojo que persiste
      // hasta cerrarlo, para que dé tiempo a leer qué ha pasado.
      avisos.error(
        error instanceof Error ? error.message : "No se pudo conectar con el servidor.",
        authMode === "signup" ? "No se pudo crear la cuenta" : "No se pudo iniciar sesión",
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  // Traduce el color de huevo recibido a su identificador usado por las variables CSS.
  const showcaseEggId: EggId = data.showcasePet
    ? EGG_COLOR_MAP[data.showcasePet.egg_type] ?? "huevo1"
    : "huevo1";

  // Calcula el porcentaje del evento sin superar el 100 % y evita una división entre cero.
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
      {/* Contenedor principal: distribuye encabezado, contenido central y pie de página. */}
      {/* BARRA SUPERIOR: muestra la identidad del juego y los controles de accesibilidad. */}
      <header
        className="w-full px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b-2"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-retro)",
        }}
      >
        {/* Identidad visual: logotipo y nombre de la aplicación. */}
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

        {/* Controles de accesibilidad: tema, visión cromática y sonido. */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Alterna el tema claro y oscuro actualizando el estado isDark. */}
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

          {/* Selector que guarda el perfil cromático elegido para todo el documento. */}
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

          {/* Botón que activa o silencia los efectos de la consola retro. */}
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

      {/* CUERPO PRINCIPAL: columnas de recursos, novedades, autenticación y consola. */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* COLUMNA IZQUIERDA: accesos rápidos externos, alternativas de acceso y novedades. */}
        <section className="lg:col-span-4 flex flex-col justify-between gap-6">
          {/* Tarjeta con enlaces externos y acciones de entrada a la aplicación. */}
          <div className="retro-card rounded-2xl p-5 space-y-3">
            <p
              className="font-pixel-ui text-xs uppercase tracking-wider mb-2"
              style={{ color: "var(--text-muted)" }}
            >
              ACCESO RÁPIDO Y RECURSOS
            </p>

            {/* Enlace externo: abre el repositorio en una pestaña nueva. */}
            <a
              href="https://github.com/xenako0012/GochichiPI"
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

            {/* Acceso directo sin autenticación: navega a la vista de mascota. */}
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

            {/* Acciones visuales de inicio con proveedores externos; actualmente llevan a la vista de mascota. */}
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

              {/* Muestra el evento cooperativo activo y el progreso obtenido por los jugadores. */}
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

              {/* Lista de características destacadas de la plataforma. */}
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

        {/* ÁREA PRINCIPAL DERECHA: selección de autenticación, formulario y visor LCD. */}
        <section className="lg:col-span-8 retro-card rounded-2xl p-6 sm:p-8 grid grid-cols-1 xl:grid-cols-12 gap-8 items-center">
          {/* Columna izquierda: alternador de modo y formulario Login / Crear cuenta. */}
          <div className="xl:col-span-7 flex flex-col justify-center h-full">
            <div>
              {/* Tabs controlados: cambian el estado authMode entre inicio de sesión y registro. */}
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

              {/* El título y texto explicativo cambian según el modo de autenticación activo. */}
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

              {/* Formulario controlado: valida campos obligatorios y ejecuta handleSubmit al enviar. */}
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {/* El nombre de usuario solo se solicita cuando el usuario quiere crear una cuenta. */}
                {authMode === "signup" && (
                  <div>
                    <label className="block font-pixel-ui text-xs mb-1.5">
                      NOMBRE DE USUARIO
                    </label>
                    <input
                      type="text"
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

                {/* Campo de correo controlado por el estado email. */}
                <div>
                  <label className="block font-pixel-ui text-xs mb-1.5">
                    CORREO ELECTRÓNICO
                  </label>
                  <input
                    type="email"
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

                {/* Campo de contraseña controlado por el estado password y ocultado visualmente. */}
                <div>
                  <label className="block font-pixel-ui text-xs mb-1.5">
                    CONTRASEÑA
                  </label>
                  <input
                    type="password"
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


                {/* Botón principal: su texto cambia según si se inicia sesión o se crea una cuenta. */}
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="retro-btn w-full mt-4 py-3.5 px-6 rounded-xl font-pixel-ui text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-text)",
                  }}
                >
                  <span>
                    {authSubmitting
                      ? "CONECTANDO..."
                      : authMode === "login"
                        ? "ENTRAR A RELICPOCKET"
                        : "CREAR MI CUENTA"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Consola Retro LCD lateral animada */}
          <RetroConsole
            pet={data.showcasePet}
            eggColor={getMascotColorVar(showcaseEggId)}
            soundEnabled={soundEnabled}
          />
        </section>
      </main>

      {/* PIE DE PÁGINA: muestra conexión del backend y preferencias visuales activas. */}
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