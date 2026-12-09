import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GitFork as Github, UserCheck, Sparkles, Egg, ArrowRight } from 'lucide-react';

type AuthMode = 'login' | 'signup';
type EggColor = 'verde' | 'rosa' | 'azul';

export default function LandingPage() {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [selectedEgg, setSelectedEgg] = useState<EggColor>('verde');

  // Estados del formulario
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Aquí irá la llamada a la API; por ahora redirige a la vista principal
    navigate('/mascota');
  };

  const handleGuestAccess = () => {
    navigate('/mascota');
  };

  return (
    <div className="min-h-screen bg-lcd-pale text-lcd-dark flex flex-col">
      {/* BARRA DE NAVEGACIÓN SUPERIOR */}
      <header className="bg-lcd-dark text-lcd-pale px-6 py-3 flex items-center justify-between border-b-4 border-lcd-mid">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-lcd-pale text-lcd-dark flex items-center justify-center font-pixel text-2xl font-bold rounded-sm border-2 border-lcd-light">
            G
          </div>
          <div>
            <span className="font-pixel text-2xl tracking-wider uppercase leading-none block">
              GOCHICHI
            </span>
            <span className="text-[10px] text-lcd-light uppercase tracking-widest">
              LCD EDITION // 1996
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="hidden sm:inline-block bg-lcd-mid/40 text-lcd-pale px-3 py-1 rounded-full border border-lcd-light/40">
            ● SERVIDORES ONLINE
          </span>
          <span className="font-pixel text-lg text-lcd-light">v1.0-BETA</span>
        </div>
      </header>

      {/* CONTENEDOR PRINCIPAL (ESTRUCTURA WIREFRAME + ESTILO COZY CARD) */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-8 flex items-center">
        <div className="w-full bg-lcd-mid/25 border-4 border-lcd-dark rounded-2xl p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 shadow-[6px_6px_0px_#0F380F]">
          
          {/* COLUMNA IZQUIERDA (5 columnas en escritorio) */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            
            {/* Botones superiores: GitHub e Invitado */}
            <div className="space-y-3">
              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                className="pixel-btn w-full bg-lcd-mid text-lcd-pale hover:bg-lcd-dark py-3 px-5 rounded-full flex items-center justify-center gap-3 font-bold text-sm uppercase tracking-wide"
              >
                <Github className="w-5 h-5" />
                Repo de GitHub
              </a>

              <button
                type="button"
                onClick={handleGuestAccess}
                className="pixel-btn w-full bg-lcd-mid text-lcd-pale hover:bg-lcd-dark py-3 px-5 rounded-full flex items-center justify-center gap-3 font-bold text-sm uppercase tracking-wide cursor-pointer"
              >
                <UserCheck className="w-5 h-5" />
                Acceder como invitado
              </button>
            </div>

            {/* Tarjeta central: Últimas actualizaciones (inspirada en las tarjetas de Sherwood) */}
            <div className="pixel-card bg-lcd-pale/90 rounded-2xl p-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b-2 border-lcd-dark/20 pb-2 mb-3">
                  <h2 className="font-pixel text-2xl uppercase flex items-center gap-2">
                    <Sparkles className="w-5 h-5" />
                    Últimas actualizaciones
                  </h2>
                  <span className="text-[11px] font-bold bg-lcd-light px-2 py-0.5 rounded">
                    DIC 2026
                  </span>
                </div>

                <ul className="space-y-2.5 text-xs">
                  <li className="bg-lcd-light/40 p-2.5 rounded-lg border border-lcd-dark/30">
                    <span className="font-bold block">🥚 Nuevos huevos iniciales</span>
                    <span className="opacity-85">Elige entre verde, rosa o azul al crear tu mascota.</span>
                  </li>
                  <li className="bg-lcd-light/40 p-2.5 rounded-lg border border-lcd-dark/30">
                    <span className="font-bold block">🤝 Visitas cooperativas en vivo</span>
                    <span className="opacity-85">Cuida y alimenta las mascotas de tus amigos en tiempo real.</span>
                  </li>
                  <li className="bg-lcd-light/40 p-2.5 rounded-lg border border-lcd-dark/30">
                    <span className="font-bold block">🏆 Evento: Fiesta Pixel</span>
                    <span className="opacity-85">Meta comunitaria activa con huevo dorado de premio.</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Botones inferiores: OAuth Apple y Google */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => navigate('/mascota')}
                className="pixel-btn w-full bg-lcd-mid text-lcd-pale hover:bg-lcd-dark py-3 px-5 rounded-full flex items-center justify-center gap-3 font-bold text-sm uppercase tracking-wide cursor-pointer"
              >
                <span className="font-pixel text-xl"></span>
                Iniciar sesión con Apple
              </button>

              <button
                type="button"
                onClick={() => navigate('/mascota')}
                className="pixel-btn w-full bg-lcd-mid text-lcd-pale hover:bg-lcd-dark py-3 px-5 rounded-full flex items-center justify-center gap-3 font-bold text-sm uppercase tracking-wide cursor-pointer"
              >
                <span className="font-bold text-base">G</span>
                Iniciar sesión con Google
              </button>
            </div>
          </div>

          {/* COLUMNA DERECHA: FORMULARIO LOG IN / SIGN UP (7 columnas en escritorio) */}
          <div className="lg:col-span-7 bg-lcd-light border-4 border-lcd-dark rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-[4px_4px_0px_#0F380F]">
            <div>
              {/* Selector de pestañas Log In / Sign Up */}
              <div className="grid grid-cols-2 gap-2 bg-lcd-mid/40 p-1.5 rounded-xl border-2 border-lcd-dark mb-6">
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className={`py-2.5 rounded-lg font-pixel text-2xl uppercase tracking-wider transition cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-lcd-dark text-lcd-pale shadow-sm'
                      : 'text-lcd-dark hover:bg-lcd-pale/40'
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className={`py-2.5 rounded-lg font-pixel text-2xl uppercase tracking-wider transition cursor-pointer ${
                    authMode === 'signup'
                      ? 'bg-lcd-dark text-lcd-pale shadow-sm'
                      : 'text-lcd-dark hover:bg-lcd-pale/40'
                  }`}
                >
                  Crear cuenta
                </button>
              </div>

              {/* Cabecera contextual */}
              <div className="mb-6">
                <h1 className="font-pixel text-4xl uppercase leading-none mb-1">
                  {authMode === 'login' ? '¡Bienvenido de nuevo!' : 'Adopta tu primer Gochichi'}
                </h1>
                <p className="text-xs opacity-90">
                  {authMode === 'login'
                    ? 'Introduce tus datos para volver junto a tu mascota virtual.'
                    : 'Crea tu perfil de cuidador y elige el huevo inicial que te acompañará.'}
                </p>
              </div>

              {/* Formulario */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {authMode === 'signup' && (
                  <div>
                    <label className="block text-xs font-bold uppercase mb-1">
                      Nombre de usuario
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="AlexRetro"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full bg-lcd-pale border-3 border-lcd-dark rounded-xl px-4 py-2.5 text-sm font-bold placeholder:text-lcd-mid/70 focus:outline-none focus:ring-2 focus:ring-lcd-dark"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="jugador@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-lcd-pale border-3 border-lcd-dark rounded-xl px-4 py-2.5 text-sm font-bold placeholder:text-lcd-mid/70 focus:outline-none focus:ring-2 focus:ring-lcd-dark"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">
                    Contraseña
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-lcd-pale border-3 border-lcd-dark rounded-xl px-4 py-2.5 text-sm font-bold placeholder:text-lcd-mid/70 focus:outline-none focus:ring-2 focus:ring-lcd-dark"
                  />
                </div>

                {/* Selector de huevo inicial solo en modo Registro */}
                {authMode === 'signup' && (
                  <div className="pt-1">
                    <label className="block text-xs font-bold uppercase mb-2">
                      Elige tu huevo inicial
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {(['verde', 'rosa', 'azul'] as EggColor[]).map((egg) => (
                        <button
                          key={egg}
                          type="button"
                          onClick={() => setSelectedEgg(egg)}
                          className={`py-3 px-2 rounded-xl border-3 border-lcd-dark flex flex-col items-center gap-1 uppercase text-xs font-bold cursor-pointer transition ${
                            selectedEgg === egg
                              ? 'bg-lcd-dark text-lcd-pale shadow-[3px_3px_0px_#306230]'
                              : 'bg-lcd-pale text-lcd-dark hover:bg-lcd-pale/80'
                          }`}
                        >
                          <Egg className="w-6 h-6" />
                          <span>{egg}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="pixel-btn w-full mt-4 bg-lcd-dark text-lcd-pale hover:bg-lcd-mid py-3.5 px-6 rounded-xl font-pixel text-2xl uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  {authMode === 'login' ? 'Entrar a mi sala' : 'Crear mascota'}
                  <ArrowRight className="w-5 h-5" />
                </button>
              </form>
            </div>

            {/* Pie del formulario para alternar modo rápidamente */}
            <div className="mt-6 pt-4 border-t-2 border-lcd-dark/20 text-center text-xs">
              {authMode === 'login' ? (
                <p>
                  ¿Aún no tienes mascota?{' '}
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className="font-bold underline hover:text-lcd-mid cursor-pointer"
                  >
                    Regístrate aquí
                  </button>
                </p>
              ) : (
                <p>
                  ¿Ya tienes una cuenta creada?{' '}
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className="font-bold underline hover:text-lcd-mid cursor-pointer"
                  >
                    Inicia sesión
                  </button>
                </p>
              )}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}