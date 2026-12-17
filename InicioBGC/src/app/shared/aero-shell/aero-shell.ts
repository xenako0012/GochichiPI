import { isPlatformBrowser, NgOptimizedImage } from '@angular/common';
import { afterNextRender, Component, DestroyRef, inject, input, PLATFORM_ID, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroAudioService } from '../aero-audio.service';
import { OdaEstadoService } from '../oda-estado.service';

export type PortalSection =
  | 'inicio'
  | 'bitacora'
  | 'v1'
  | 'v2'
  | 'v3'
  | 'v4'
  | 'v5'
  | 'v6'
  | 'v7'
  | 'v8'
  | 'v9'
  | 'v10'
  | 'v11'
  | 'v12'
  | 'v13'
  | 'error'
  | 'party'
  | 'personajes';

interface CalendarDay {
  day: number | null;
  route?: string;
  label?: string;
  isToday?: boolean;
}

const FRASES_ROSA: readonly string[] = [
  'Que hoy te salga todo con la calma de una página bien escrita.',
  'Una rosa azul para cada avance, por pequeño que parezca.',
  'El archivo crece despacio, como las cosas hechas con cariño.',
  'Respira: la bitácora guarda el camino para que no tengas que cargarlo.',
  'Que tu código compile a la primera y tu té siga caliente.',
];

@Component({
  selector: 'app-aero-shell',
  imports: [RouterLink, NgOptimizedImage],
  templateUrl: './aero-shell.html',
  styleUrl: './aero-shell.css',
})
export class AeroPortalShell {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly oda = inject(OdaEstadoService);
  protected readonly audio = inject(AeroAudioService);

  readonly activeSection = input<PortalSection>('inicio');
  readonly motto = input('una bitácora viva de diseño web');
  readonly showSideGadgets = input(true);

  protected readonly ornamentosVisibles = signal(true);
  private fraseIndex = 0;
  protected readonly fraseRosa = signal(FRASES_ROSA[0]);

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
    { day: 16, route: '/bitacora/relicpocket-v13', label: 'V13', isToday: true },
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

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    afterNextRender(() => {
      // Oda reacciona al contexto: emoción al abrir la portada o una
      // entrada, tristeza en la página no encontrada y pulgar arriba
      // al llegar al final de una entrada larga.
      if (this.activeSection() === 'error') {
        this.oda.mostrar('triste', 6000);
        return;
      }
      this.oda.mostrar('positivo', 3800);
      let celebrado = false;
      const alDesplazar = (): void => {
        if (celebrado) return;
        const alto = document.documentElement.scrollHeight;
        if (alto < window.innerHeight * 1.6) return;
        if (window.scrollY + window.innerHeight >= alto - 240) {
          celebrado = true;
          this.oda.mostrar('bien', 5000);
        }
      };
      window.addEventListener('scroll', alDesplazar, { passive: true });
      this.destroyRef.onDestroy(() => window.removeEventListener('scroll', alDesplazar));
    });
  }

  protected toggleOrnamentos(): void {
    this.ornamentosVisibles.update((value) => !value);
    this.audio.playChime(740, 520);
  }

  protected otraFrase(): void {
    this.fraseIndex = (this.fraseIndex + 1) % FRASES_ROSA.length;
    this.fraseRosa.set(FRASES_ROSA[this.fraseIndex]);
    this.audio.playChime(660, 880);
  }

  protected scrollToTop(): void {
    if (isPlatformBrowser(this.platformId)) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  }
}
