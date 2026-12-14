// Acciones de la consola que tienen una secuencia de tonos asociada.
type RetroToneType = "pet" | "feed" | "sleep" | "wake" | "locked";

// Se reutiliza un único AudioContext para evitar crear uno nuevo en cada pulsación.
let sharedAudioCtx: AudioContext | null = null;

/** Crea o recupera el contexto de audio del navegador, si está disponible. */
function getAudioContext(): AudioContext | null {
  // Protege la importación del módulo en entornos sin navegador, como SSR o pruebas.
  if (typeof window === "undefined") return null;

  // Algunos navegadores exponen AudioContext con el prefijo webkit.
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  // Inicializa el contexto bajo demanda y lo reanuda si el navegador lo dejó suspendido.
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

/**
 * Reproduce un breve efecto chiptune de 8 bits para los botones de la consola.
 * Si el sonido está desactivado o el navegador no admite audio web, no hace nada.
 */
export function playRetroBeep(type: RetroToneType, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Cada acción usa una pequeña melodía definida mediante frecuencias en hercios.
  const sequences: Record<RetroToneType, number[]> = {
    pet: [523.25, 659.25, 783.99],
    feed: [440, 587.33],
    sleep: [392, 329.63],
    wake: [329.63, 440, 523.25],
    locked: [220, 174.61],
  };

  const notes = sequences[type];
  const now = ctx.currentTime;

  // Genera un oscilador cuadrado por nota y aplica una envolvente corta para evitar sonidos sostenidos.
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + idx * 0.085;
    const duration = 0.075;

    osc.type = "square";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.045, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration);
  });
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType,
  gainVal: number,
  slideTo: number | null,
  enabled: boolean,
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  } catch {
    // Ignora bloqueos de reproducción automática antes de la primera interacción.
  }
}

/** Efectos chiptune específicos del hábitat del claro del bosque. */
export const ForestSoundFX = {
  blip: (enabled: boolean) => playTone(660, 0.06, "square", 0.05, 880, enabled),
  eat: (enabled: boolean) => {
    playTone(330, 0.07, "triangle", 0.08, 440, enabled);
    window.setTimeout(() => playTone(440, 0.09, "triangle", 0.08, 660, enabled), 85);
  },
  playJump: (enabled: boolean) => {
    playTone(293.66, 0.08, "square", 0.05, 587.33, enabled);
    window.setTimeout(() => playTone(587.33, 0.11, "square", 0.05, 880, enabled), 80);
  },
  clean: (enabled: boolean) => {
    [523, 659, 784, 1046].forEach((f, i) => {
      window.setTimeout(() => playTone(f, 0.07, "sine", 0.07, null, enabled), i * 55);
    });
  },
  love: (enabled: boolean) => {
    playTone(587.33, 0.1, "triangle", 0.07, 783.99, enabled);
    window.setTimeout(() => playTone(880, 0.14, "triangle", 0.07, 1046.5, enabled), 100);
  },
  sleepToggle: (isAwake: boolean, enabled: boolean) => {
    if (isAwake) {
      playTone(329.63, 0.12, "sine", 0.06, 659.25, enabled);
    } else {
      playTone(523.25, 0.12, "sine", 0.06, 329.63, enabled);
    }
  },
  bookOpen: (enabled: boolean) => {
    playTone(392, 0.07, "triangle", 0.07, 523.25, enabled);
    window.setTimeout(() => playTone(587.33, 0.09, "triangle", 0.07, 783.99, enabled), 75);
  },
  bookClose: (enabled: boolean) => {
    playTone(659.25, 0.07, "triangle", 0.06, 392, enabled);
  },
  pageTurn: (enabled: boolean) => {
    playTone(523.25, 0.05, "sine", 0.05, 659.25, enabled);
  },
};
