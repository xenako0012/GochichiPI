import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, Component, DestroyRef, inject, input, PLATFORM_ID } from '@angular/core';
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
  | 'v14'
  | 'error'
  | 'party'
  | 'personajes';

/**
 * Marco editorial V14: navegación mínima arriba, contenido con mucho aire
 * y pie tipográfico. Sustituye al foro formal retro de la V13 (calendario,
 * índice de cajitas y tarjetas laterales). Conserva la misma API de
 * entradas para que las páginas V1-V13 no cambien, y las reacciones de Oda.
 */
@Component({
  selector: 'app-aero-shell',
  imports: [RouterLink],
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
  /** Compatibilidad con las páginas antiguas: ya no hay gadgets laterales. */
  readonly showSideGadgets = input(true);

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

  protected scrollToTop(): void {
    if (isPlatformBrowser(this.platformId)) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  }
}
