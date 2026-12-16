import { isPlatformBrowser, NgOptimizedImage } from '@angular/common';
import { Component, inject, input, PLATFORM_ID, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroAudioService } from '../aero-audio.service';

export type PortalSection = 'inicio' | 'bitacora' | 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'v6' | 'v7' | 'v8' | 'v9' | 'v10' | 'v11' | 'v12' | 'party' | 'personajes';

interface CalendarDay {
  day: number | null;
  route?: string;
  label?: string;
  isToday?: boolean;
}

@Component({
  selector: 'app-aero-shell',
  imports: [RouterLink, NgOptimizedImage],
  templateUrl: './aero-shell.html',
  styleUrl: './aero-shell.css',
})
export class AeroPortalShell {
  private readonly platformId = inject(PLATFORM_ID);
  protected readonly audio = inject(AeroAudioService);

  readonly activeSection = input<PortalSection>('inicio');
  readonly motto = input('una bitácora viva de diseño web');
  readonly showSideGadgets = input(true);

  protected readonly bubblesVisible = signal(true);
  protected readonly aquariumExcited = signal(false);
  protected readonly aquariumMessage = signal('Haz clic para dar comida a los peces');
  private aquariumTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly decCalendar: readonly CalendarDay[] = [
    { day: null },
    { day: null },
    { day: 1 },
    { day: 2 },
    { day: 3, route: '/bitacora/gochichi-v1', label: 'V1' },
    { day: 4 },
    { day: 5 },
    { day: 6 },
    { day: 7 },
    { day: 8 },
    { day: 9 },
    { day: 10, route: '/bitacora/relicpocket-v2', label: 'V2' },
    { day: 11 },
    { day: 12 },
    { day: 13 },
    { day: 14, route: '/bitacora/relicpocket-v3', label: 'V3' },
    { day: 15, route: '/bitacora/relicpocket-v4', label: 'V4' },
    { day: 16, route: '/bitacora/relicpocket-v12', label: 'V12', isToday: true },
    { day: 17 },
    { day: 18 },
    { day: 19 },
    { day: 20 },
    { day: 21 },
    { day: 22 },
    { day: 23 },
    { day: 24 },
    { day: 25 },
    { day: 26 },
    { day: 27 },
    { day: 28 },
    { day: 29 },
    { day: 30 },
    { day: 31 },
    { day: null },
    { day: null },
  ];

  protected toggleBubbles(): void {
    this.bubblesVisible.update((value) => !value);
    this.audio.playBubblePop(740, 320);
  }

  protected feedAquarium(): void {
    this.audio.playBubblePop(580, 920);
    this.aquariumExcited.set(true);
    this.aquariumMessage.set('¡Glub glub! Los peces nadan felices 🫧');
    if (this.aquariumTimer !== undefined) clearTimeout(this.aquariumTimer);
    this.aquariumTimer = setTimeout(() => {
      this.aquariumExcited.set(false);
      this.aquariumMessage.set('Haz clic para dar comida a los peces');
    }, 2200);
  }

  protected scrollToTop(): void {
    if (isPlatformBrowser(this.platformId)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
