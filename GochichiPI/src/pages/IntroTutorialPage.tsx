import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Coins,
  Gift,
  Heart,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
  Utensils,
  X,
} from "lucide-react";
import { STARTER_EGGS, type StarterEgg } from "../types/game";
import {
  hasSeenFirstRunTutorial,
  markFirstRunTutorialSeen,
  readStarterSelection,
} from "../utils/gameStorage";

type TutorialSceneKind = "needs" | "care" | "shop" | "friends" | "events";

interface TutorialStep {
  id: TutorialSceneKind;
  eyebrow: string;
  title: string;
  description: string;
  tip: string;
  scene: TutorialSceneKind;
  upcoming?: boolean;
}

// Cada escena se anima sola, pero el jugador decide cuándo avanzar.
const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "needs",
    eyebrow: "01 · CONOCE SU ESTADO",
    title: "Mira sus medidores",
    description:
      "Hambre, felicidad, energía e higiene te cuentan qué necesita tu mascota. Un vistazo rápido te ayudará a decidir cómo cuidarla.",
    tip: "Consejo: atiende primero el medidor que esté más bajo.",
    scene: "needs",
  },
  {
    id: "care",
    eyebrow: "02 · CUIDADO DIARIO",
    title: "Usa los botones A, B y C",
    description:
      "A sirve para mimar, B para ofrecer un snack y C para alternar el descanso y la luz. La pantalla LCD reacciona a cada acción.",
    tip: "Cada acción cambia el estado de tu mascota; prueba una y observa su reacción.",
    scene: "care",
  },
  {
    id: "shop",
    eyebrow: "03 · PREPARA SU MOCHILA",
    title: "Visita la tienda",
    description:
      "Usa tus monedas para conseguir comida, objetos y nuevos huevos con los que ampliar tu colección.",
    tip: "La tienda y la economía forman parte de la aventura prevista para RelicPocket.",
    scene: "shop",
    upcoming: true,
  },
  {
    id: "friends",
    eyebrow: "04 · COMPARTE LA AVENTURA",
    title: "Visita a tus amistades",
    description:
      "Podrás entrar en sus habitaciones, charlar y echar una mano con el cuidado de sus mascotas.",
    tip: "Las visitas convertirán el cuidado en una experiencia compartida.",
    scene: "friends",
    upcoming: true,
  },
  {
    id: "events",
    eyebrow: "05 · META EN EQUIPO",
    title: "Coopera en eventos",
    description:
      "Aporta energía a objetivos comunes, suma el esfuerzo de la comunidad y desbloquea recompensas para todos.",
    tip: "Cada pequeña aportación ayuda a acercar a toda la comunidad a la meta.",
    scene: "events",
    upcoming: true,
  },
];

function TutorialScene({
  scene,
  egg,
  petName,
}: {
  scene: TutorialSceneKind;
  egg: StarterEgg;
  petName: string;
}) {
  if (scene === "needs") {
    const meters = [
      { label: "HAMBRE", value: egg.baseStats.hunger },
      { label: "FELICIDAD", value: egg.baseStats.happiness },
      { label: "ENERGÍA", value: egg.baseStats.energy },
      { label: "HIGIENE", value: egg.baseStats.hygiene },
    ];

    return (
      <div className="tutorial-scene tutorial-scene--needs">
        <div className="tutorial-lcd">
          <div className="tutorial-lcd__header">
            <span>RELICPOCKET · NV. 1</span>
            <span className="tutorial-lcd__led" aria-label="Mascota conectada" />
          </div>
          <div className="tutorial-lcd__pet-row">
            <img src={egg.imageSrc} alt={`Huevo ${egg.eggType} elegido`} className="tutorial-mini-egg" />
            <div className="tutorial-lcd__pet-name">
              <span>HOLA, SOY</span>
              <strong>{petName || egg.defaultPetName}</strong>
              <span>¡CUIDA DE MÍ!</span>
            </div>
          </div>
          <div className="tutorial-lcd__meters">
            {meters.map((meter, index) => (
              <div className="tutorial-meter" key={meter.label}>
                <div className="tutorial-meter__label">
                  <span>{meter.label}</span>
                  <span>{meter.value}%</span>
                </div>
                <div className="tutorial-meter__track">
                  <span
                    className="tutorial-meter__fill"
                    style={{ width: `${meter.value}%`, animationDelay: `${index * 160}ms` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="tutorial-lcd__footer">ESTADO: ESTABLE · DÍA 01</div>
        </div>
        <span className="tutorial-scene__spark tutorial-scene__spark--one" aria-hidden="true">✦</span>
        <span className="tutorial-scene__spark tutorial-scene__spark--two" aria-hidden="true">♥</span>
      </div>
    );
  }

  if (scene === "care") {
    return (
      <div className="tutorial-scene tutorial-scene--care">
        <div className="tutorial-care-console">
          <div className="tutorial-care-console__screen">
            <img src={egg.imageSrc} alt="" className="tutorial-care-console__egg" />
            <span className="tutorial-care-bubble">¡ÑAM!</span>
            <span className="tutorial-care-console__caption">{petName || egg.defaultPetName} ESTÁ FELIZ</span>
          </div>
          <div className="tutorial-care-buttons" aria-label="Ejemplo de botones de cuidado">
            <div className="tutorial-care-button tutorial-care-button--a">
              <span>A</span>
              <small>MIMAR</small>
            </div>
            <div className="tutorial-care-button tutorial-care-button--b">
              <span>B</span>
              <small>COMER</small>
            </div>
            <div className="tutorial-care-button tutorial-care-button--c">
              <span>C</span>
              <small>DORMIR</small>
            </div>
          </div>
        </div>
        <div className="tutorial-care-note">
          <Heart className="w-4 h-4" />
          <span>UNA ACCIÓN · UNA REACCIÓN</span>
        </div>
      </div>
    );
  }

  if (scene === "shop") {
    return (
      <div className="tutorial-scene tutorial-scene--shop">
        <div className="tutorial-store-window">
          <div className="tutorial-store-window__top">
            <span className="font-pixel-ui text-[10px]">TIENDA DE BOLSILLO</span>
            <span className="tutorial-coin-count"><Coins className="w-4 h-4" /> 120</span>
          </div>
          <div className="tutorial-store-items">
            <div className="tutorial-store-item tutorial-store-item--active">
              <span className="tutorial-store-item__icon"><Utensils className="w-5 h-5" /></span>
              <span className="tutorial-store-item__name">SNACK</span>
              <span className="tutorial-store-item__price"><Coins className="w-3 h-3" /> 20</span>
            </div>
            <div className="tutorial-store-item">
              <span className="tutorial-store-item__icon"><Sparkles className="w-5 h-5" /></span>
              <span className="tutorial-store-item__name">OBJETO</span>
              <span className="tutorial-store-item__price"><Coins className="w-3 h-3" /> 45</span>
            </div>
            <div className="tutorial-store-item">
              <span className="tutorial-store-item__icon"><Gift className="w-5 h-5" /></span>
              <span className="tutorial-store-item__name">SORPRESA</span>
              <span className="tutorial-store-item__price"><Coins className="w-3 h-3" /> 60</span>
            </div>
          </div>
          <div className="tutorial-store-window__footer">
            <ShoppingBag className="w-4 h-4" /> OBJETOS PARA TU AVENTURA
          </div>
        </div>
        <span className="tutorial-scene__spark tutorial-scene__spark--one" aria-hidden="true">✦</span>
      </div>
    );
  }

  if (scene === "friends") {
    return (
      <div className="tutorial-scene tutorial-scene--friends">
        <div className="tutorial-friends-room">
          <div className="tutorial-friends-room__header">
            <Users className="w-4 h-4" /> SALA DE AMISTADES
          </div>
          <div className="tutorial-friend-avatars">
            <div className="tutorial-friend-avatar tutorial-friend-avatar--you">
              <span>{petName.slice(0, 1).toUpperCase() || "T"}</span>
              <small>TÚ</small>
            </div>
            <div className="tutorial-visit-arrow" aria-hidden="true">···›</div>
            <div className="tutorial-friend-avatar tutorial-friend-avatar--friend">
              <span>R</span>
              <small>RIN</small>
            </div>
          </div>
          <div className="tutorial-chat-bubble tutorial-chat-bubble--friend">
            <MessageCircle className="w-4 h-4" /> ¡Qué bien verte!
          </div>
          <div className="tutorial-visit-button"><Users className="w-4 h-4" /> VISITAR HABITACIÓN</div>
        </div>
        <span className="tutorial-friend-status"><span /> AMISTAD EN LÍNEA</span>
      </div>
    );
  }

  return (
    <div className="tutorial-scene tutorial-scene--events">
      <div className="tutorial-event-window">
        <div className="tutorial-event-window__icon"><Trophy className="w-8 h-8" /></div>
        <span className="font-pixel-ui text-[10px]">EVENTO COOPERATIVO</span>
        <h3 className="font-pixel-title text-xs leading-relaxed">FESTIVAL DE COSECHA</h3>
        <div className="tutorial-event-progress">
          <span />
        </div>
        <div className="tutorial-event-count"><span>68.400</span> / 100.000 PTS</div>
        <div className="tutorial-event-reward"><Gift className="w-4 h-4" /> RECOMPENSA: 350 MONEDAS</div>
        <div className="tutorial-event-helpers" aria-hidden="true">
          <span>B</span><span>R</span><span>T</span><span>+12</span>
        </div>
      </div>
      <span className="tutorial-scene__spark tutorial-scene__spark--two" aria-hidden="true">✦</span>
    </div>
  );
}

export function IntroTutorialPage() {
  const navigate = useNavigate();
  const [selection] = useState(() => readStarterSelection());
  const [alreadySeen] = useState(() => hasSeenFirstRunTutorial());
  const [activeStep, setActiveStep] = useState(0);

  // La intro solo se muestra tras guardar un huevo y solo durante la primera visita.
  useEffect(() => {
    if (!selection) {
      navigate("/seleccion-huevo", { replace: true });
    } else if (alreadySeen) {
      navigate("/mascota", { replace: true });
    }
  }, [alreadySeen, navigate, selection]);

  const selectedEgg =
    STARTER_EGGS.find((egg) => egg.id === selection?.eggId) ?? STARTER_EGGS[0];
  const currentStep = TUTORIAL_STEPS[activeStep];

  const finishTutorial = () => {
    markFirstRunTutorialSeen();
    navigate("/entrada-tamagotchi", { replace: true });
  };

  const handleNext = () => {
    if (activeStep === TUTORIAL_STEPS.length - 1) {
      finishTutorial();
      return;
    }
    setActiveStep((step) => Math.min(step + 1, TUTORIAL_STEPS.length - 1));
  };

  const handlePrevious = () => {
    setActiveStep((step) => Math.max(step - 1, 0));
  };

  const handleSkip = () => {
    finishTutorial();
  };

  if (!selection || alreadySeen) return null;

  return (
    <main
      className="tutorial-page min-h-screen flex items-center justify-center px-3 py-6 sm:px-6 sm:py-10"
      style={{ backgroundColor: "var(--bg-page)", color: "var(--text-main)" }}
    >
      <section className="tutorial-window retro-card w-full max-w-[1020px] rounded-2xl overflow-hidden" aria-labelledby="tutorial-title">
        <header className="tutorial-window__bar flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b-2">
          <div className="flex items-center gap-3 min-w-0">
            <span className="tutorial-window__icon"><BookOpen className="w-4 h-4" /></span>
            <div className="min-w-0">
              <p className="font-pixel-ui text-[10px] truncate">RELICPOCKET · GUÍA DE BOLSILLO</p>
              <p className="text-[10px] truncate" style={{ color: "var(--text-muted)" }}>ARCHIVO DE INICIO // {selectedEgg.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="tutorial-window__close retro-btn shrink-0 rounded-md p-1.5 cursor-pointer"
            style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-main)" }}
            aria-label="Saltar intro y continuar al juego"
            title="Saltar intro"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-4 sm:p-7 lg:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <p className="font-pixel-ui text-[10px] tracking-widest mb-2" style={{ color: "var(--accent-primary)" }}>
                PRIMERA CONEXIÓN · MODO TUTORIAL
              </p>
              <h1 id="tutorial-title" className="font-pixel-title text-sm sm:text-lg leading-relaxed">
                TU AVENTURA EN 5 PASOS
              </h1>
            </div>
            <div className="tutorial-step-counter font-pixel-ui text-[10px] px-3 py-2 rounded-lg border-2">
              PASO {String(activeStep + 1).padStart(2, "0")} / {String(TUTORIAL_STEPS.length).padStart(2, "0")}
            </div>
          </div>

          <div className="tutorial-progress" role="group" aria-label="Progreso del tutorial">
            {TUTORIAL_STEPS.map((step, index) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStep(index)}
                className={`tutorial-progress__segment${index === activeStep ? " tutorial-progress__segment--active" : ""}${index < activeStep ? " tutorial-progress__segment--done" : ""}`}
                aria-label={`Ir al paso ${index + 1}: ${step.title}`}
                aria-current={index === activeStep ? "step" : undefined}
              >
                <span>{index < activeStep ? <Check className="w-3 h-3" /> : index + 1}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-7 items-stretch">
            <div className="tutorial-scene-frame" aria-label={`Animación: ${currentStep.title}`}>
              <TutorialScene
                key={currentStep.id}
                scene={currentStep.scene}
                egg={selectedEgg}
                petName={selection.petName}
              />
            </div>

            <section className="tutorial-copy flex flex-col justify-center" aria-live="polite">
              <p className="font-pixel-ui text-[10px] tracking-wider mb-3" style={{ color: "var(--text-muted)" }}>
                {currentStep.eyebrow}
              </p>
              <h2 className="font-pixel-title text-sm sm:text-base leading-relaxed mb-4">
                {currentStep.title}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed mb-5" style={{ color: "var(--text-muted)" }}>
                {currentStep.description}
              </p>

              {currentStep.upcoming && (
                <div className="tutorial-upcoming font-pixel-ui text-[9px] px-3 py-2 rounded-lg border-2 mb-4">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>MÓDULO EN CAMINO · PARTE DE LA AVENTURA</span>
                </div>
              )}

              <div className="tutorial-tip rounded-xl border-2 p-3.5 mb-5">
                <span className="font-pixel-ui text-[9px] block mb-1" style={{ color: "var(--accent-primary)" }}>
                  TIP DE CUIDADOR
                </span>
                <p className="text-xs leading-relaxed">{currentStep.tip}</p>
              </div>

              <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                <span className="tutorial-orbit-dot" />
                <span>Animación breve; tú decides cuándo seguir.</span>
              </div>
            </section>
          </div>

          <footer className="tutorial-window__footer flex flex-wrap items-center justify-between gap-3 mt-6 pt-5 border-t-2">
            <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
              <span className="tutorial-pet-chip font-pixel-ui text-[9px] px-2.5 py-1.5 rounded-md border">
                HUEVO {selectedEgg.eggType.toUpperCase()}
              </span>
              <span>Tu primera guía solo aparece una vez.</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handlePrevious}
                disabled={activeStep === 0}
                className="retro-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-pixel-ui text-[9px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-main)" }}
              >
                <ArrowLeft className="w-3.5 h-3.5" /> ATRÁS
              </button>
              <button
                type="button"
                onClick={handleSkip}
                className="retro-btn rounded-lg px-3 py-2 font-pixel-ui text-[9px] cursor-pointer"
                style={{ backgroundColor: "var(--bg-surface)", color: "var(--text-main)" }}
              >
                SALTAR
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="retro-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 font-pixel-ui text-[9px] sm:text-[10px] cursor-pointer"
                style={{ backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }}
              >
                {activeStep === TUTORIAL_STEPS.length - 1 ? "EMPEZAR" : "SIGUIENTE"}
                {activeStep === TUTORIAL_STEPS.length - 1 ? (
                  <Sparkles className="w-3.5 h-3.5" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </footer>
        </div>
      </section>
    </main>
  );
}

export default IntroTutorialPage;
