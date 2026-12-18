import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, Component, computed, inject, input, PLATFORM_ID } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ENTRADAS,
  entradaPorId,
  etapaDe,
  nivelDe,
  type Entrada,
  type SeccionId,
} from '../bitacora-data';
import { YanEstadoService } from '../yan-estado.service';

/** Alias histórico: las páginas pasan su sección con este tipo. */
export type PortalSection = SeccionId;

/**
 * Marco de InicioBGC desde la versión 7: página de información simple
 * de RelicPocket. Cabecera crema con la marca y tres enlaces (Inicio,
 * Actualizaciones, Pantallas y mapa) más el botón «Pregúntale a Yan»,
 * contenido centrado con medida de lectura y, en las entradas, hero
 * con la versión jerárquica (etapa X, funcionalidad X.Y, arreglo
 * X.Y.Z), su numeración anterior, resumen y anterior/siguiente.
 * Sin temario lateral, sin Cueva y sin gamificación.
 */
@Component({
  selector: 'app-aero-shell',
  imports: [RouterLink],
  templateUrl: './aero-shell.html',
  styleUrl: './aero-shell.css',
})
export class AeroPortalShell {
  private readonly platformId = inject(PLATFORM_ID);
  protected readonly yan = inject(YanEstadoService);

  readonly activeSection = input<PortalSection>('inicio');
  readonly motto = input('información y actualizaciones de RelicPocket');

  protected readonly total = ENTRADAS.length;
  protected readonly ultima = ENTRADAS[ENTRADAS.length - 1];

  protected readonly entradaActual = computed(() => entradaPorId(this.activeSection()));
  protected readonly etapaActual = computed(() => {
    const entrada = this.entradaActual();
    return entrada ? etapaDe(entrada) : undefined;
  });
  protected readonly anterior = computed<Entrada | undefined>(() => {
    const entrada = this.entradaActual();
    return entrada ? ENTRADAS[entrada.numero - 2] : undefined;
  });
  protected readonly siguiente = computed<Entrada | undefined>(() => {
    const entrada = this.entradaActual();
    return entrada ? ENTRADAS[entrada.numero] : undefined;
  });

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    afterNextRender(() => {
      // Yan reacciona a dónde estás: triste si te pierdes, contento si lees.
      if (this.activeSection() === 'error') this.yan.mostrar('triste', 6000);
      else if (this.entradaActual()) this.yan.mostrar('positivo', 3200);
    });
  }

  /** «Etapa», «Funcionalidad» o «Arreglo» según el nivel jerárquico. */
  protected tipoVersion(entrada: Entrada): string {
    const nivel = nivelDe(entrada);
    return nivel === 1 ? 'Etapa' : nivel === 2 ? 'Funcionalidad' : 'Arreglo';
  }
}
