import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, inject, PLATFORM_ID, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Bubble {
  id: number;
  left: number;
  bottom: number;
  size: number;
  duration: number;
  delay: number;
  popped: boolean;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private readonly destroyRef = inject(DestroyRef);
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientOscillators: OscillatorNode[] = [];
  private readonly bubbleTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly clockNow = signal<Date | null>(null);

  protected readonly isPlaying = signal(false);
  protected readonly audioMessage = signal('Pulsa play para generar un paisaje sonoro relajante.');
  protected readonly bubbles = signal<Bubble[]>([
    { id: 1, left: 5, bottom: 4, size: 28, duration: 4.3, delay: 0.2, popped: false },
    { id: 2, left: 20, bottom: 6, size: 18, duration: 3.6, delay: 1.1, popped: false },
    { id: 3, left: 95, bottom: 5, size: 26, duration: 4.9, delay: 0.5, popped: false },
    { id: 4, left: 84, bottom: 8, size: 15, duration: 3.9, delay: 1.7, popped: false },
  ]);

  protected readonly timeString = computed(() => {
    const now = this.clockNow();
    return now
      ? new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' }).format(now)
      : '--:--';
  });

  protected readonly dateString = computed(() => {
    const now = this.clockNow();
    return now
      ? new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: '2-digit', month: 'short' }).format(now)
      : 'Sincronizando hora local';
  });

  protected readonly hourHandTransform = computed(() => {
    const now = this.clockNow();
    if (!now) return 'rotate(0deg)';
    const angle = (now.getHours() % 12) * 30 + now.getMinutes() * 0.5;
    return `rotate(${angle}deg)`;
  });

  protected readonly minuteHandTransform = computed(() => {
    const now = this.clockNow();
    return `rotate(${now ? now.getMinutes() * 6 : 0}deg)`;
  });

  constructor() {
    let clockTimer: ReturnType<typeof setInterval> | undefined;

    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      afterNextRender(() => {
        this.clockNow.set(new Date());
        clockTimer = setInterval(() => this.clockNow.set(new Date()), 15_000);
      });
    }

    this.destroyRef.onDestroy(() => {
      if (clockTimer !== undefined) clearInterval(clockTimer);
      for (const timer of this.bubbleTimers.values()) clearTimeout(timer);
      this.bubbleTimers.clear();
      if (this.audioContext && this.audioContext.state !== 'closed') {
        void this.audioContext.close();
      }
    });
  }

  protected toggleMusic(): void {
    if (this.isPlaying()) {
      this.stopAmbient();
      return;
    }

    this.startAmbient();
  }

  protected popBubble(id: number): void {
    this.bubbles.update((bubbles) =>
      bubbles.map((bubble) => (bubble.id === id ? { ...bubble, popped: true } : bubble)),
    );
    this.playBubbleSound();

    const previousTimer = this.bubbleTimers.get(id);
    if (previousTimer !== undefined) clearTimeout(previousTimer);

    const timer = setTimeout(() => {
      this.bubbles.update((bubbles) =>
        bubbles.map((bubble) => (bubble.id === id ? { ...bubble, popped: false } : bubble)),
      );
      this.bubbleTimers.delete(id);
    }, 650);
    this.bubbleTimers.set(id, timer);
  }

  private startAmbient(): void {
    try {
      const context = this.getAudioContext();
      void context.resume().catch(() => {
        this.audioMessage.set('El navegador no ha permitido iniciar el audio.');
      });

      const master = context.createGain();
      master.gain.setValueAtTime(0.001, context.currentTime);
      master.gain.exponentialRampToValueAtTime(0.075, context.currentTime + 1.2);
      master.connect(context.destination);
      this.masterGain = master;
      this.ambientOscillators = [];

      for (const frequency of [174.61, 220, 261.63]) {
        const oscillator = context.createOscillator();
        const toneGain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        toneGain.gain.value = 0.22;
        oscillator.connect(toneGain);
        toneGain.connect(master);
        oscillator.start();
        this.ambientOscillators.push(oscillator);
      }

      this.isPlaying.set(true);
      this.audioMessage.set('Paisaje sonoro activo · generado en este dispositivo.');
    } catch {
      this.audioMessage.set('El audio ambiental no está disponible en este navegador.');
    }
  }

  private stopAmbient(): void {
    const context = this.audioContext;
    const master = this.masterGain;
    if (context && master && context.state !== 'closed') {
      master.gain.setTargetAtTime(0.001, context.currentTime, 0.09);
      for (const oscillator of this.ambientOscillators) {
        oscillator.stop(context.currentTime + 0.35);
        oscillator.onended = () => oscillator.disconnect();
      }
      setTimeout(() => master.disconnect(), 600);
    }

    this.ambientOscillators = [];
    this.masterGain = null;
    this.isPlaying.set(false);
    this.audioMessage.set('Música ambiental pausada.');
  }

  private playBubbleSound(): void {
    try {
      const context = this.getAudioContext();
      void context.resume().catch(() => undefined);
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const startAt = context.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(660, startAt);
      oscillator.frequency.exponentialRampToValueAtTime(260, startAt + 0.16);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.09, startAt + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.2);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + 0.21);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
    } catch {
      // La burbuja sigue respondiendo visualmente si Web Audio no está disponible.
    }
  }

  private getAudioContext(): AudioContext {
    if (this.audioContext && this.audioContext.state !== 'closed') return this.audioContext;
    this.audioContext = new AudioContext();
    return this.audioContext;
  }
}
