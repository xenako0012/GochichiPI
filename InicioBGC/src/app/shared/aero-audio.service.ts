import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AeroAudioService {
  private readonly platformId = inject(PLATFORM_ID);
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientOscillators: OscillatorNode[] = [];

  readonly isPlaying = signal(false);
  readonly statusMessage = signal('Pulsa ▶ para activar la música ambiental Aero.');

  toggleAmbient(): void {
    if (this.isPlaying()) {
      this.stopAmbient();
      return;
    }
    this.startAmbient();
  }

  playBubblePop(startFreq = 660, endFreq = 260): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const context = this.getAudioContext();
      void context.resume().catch(() => undefined);
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const startAt = context.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(startFreq, startAt);
      oscillator.frequency.exponentialRampToValueAtTime(endFreq, startAt + 0.16);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.075, startAt + 0.015);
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
      // Visual interaction continues even if Web Audio is blocked.
    }
  }

  private startAmbient(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const context = this.getAudioContext();
      void context.resume().catch(() => {
        this.statusMessage.set('El navegador bloqueó el inicio de audio.');
      });

      const master = context.createGain();
      master.gain.setValueAtTime(0.001, context.currentTime);
      master.gain.exponentialRampToValueAtTime(0.065, context.currentTime + 1.1);
      master.connect(context.destination);
      this.masterGain = master;
      this.ambientOscillators = [];

      for (const frequency of [174.61, 220, 261.63, 329.63]) {
        const oscillator = context.createOscillator();
        const toneGain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        toneGain.gain.value = 0.17;
        oscillator.connect(toneGain);
        toneGain.connect(master);
        oscillator.start();
        this.ambientOscillators.push(oscillator);
      }

      this.isPlaying.set(true);
      this.statusMessage.set('Reproduciendo: Crystal Horizon (Web Audio)');
    } catch {
      this.statusMessage.set('Audio ambiental no disponible en este navegador.');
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
    this.statusMessage.set('Música ambiental pausada.');
  }

  private getAudioContext(): AudioContext {
    if (this.audioContext && this.audioContext.state !== 'closed') {
      return this.audioContext;
    }
    this.audioContext = new AudioContext();
    return this.audioContext;
  }
}
