import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';
import {
  ENTRADAS,
  ETAPAS,
  entradasDeEtapa,
  nivelDe,
  type Entrada,
} from '../../shared/bitacora-data';
import { YAN_AVATAR } from '../../shared/yan-avatar';
import { YanEstadoService } from '../../shared/yan-estado.service';

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Las 14 pantallas reales del juego (inventario completo en la 5.3). */
const PANTALLAS: readonly string[] = [
  'Portada',
  'Selección de huevo',
  'Intro / tutorial',
  'Entrada consola',
  'Claro / mascota',
  'Libro de Bolsillo',
  'Salones',
  'Mapa / poblado',
  'Catálogo de minijuegos',
  'Consola de minijuego',
  'Ajedrez clásico',
  'Ajedrez hexagonal',
  'Party en salón',
  'Página no encontrada',
];

/**
 * Portada de InicioBGC desde la versión 7: página de información
 * simple de RelicPocket. Qué es el juego, últimas actualizaciones,
 * la lista completa agrupada por etapas con numeración jerárquica
 * (X etapa, X.Y funcionalidad, X.Y.Z arreglo), acceso directo al
 * inventario de pantallas y mapa, y Yan respondiendo dudas.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly yan = inject(YanEstadoService);
  protected readonly avatarYan = YAN_AVATAR;
  protected readonly etapas = ETAPAS;
  protected readonly total = ENTRADAS.length;
  protected readonly ultimas = [...ENTRADAS].slice(-3).reverse();
  protected readonly ultima = ENTRADAS[ENTRADAS.length - 1];
  protected readonly pantallas = PANTALLAS;
  protected readonly busqueda = signal('');

  protected readonly resultados = computed<readonly Entrada[]>(() => {
    const q = normalizar(this.busqueda().trim());
    if (!q) return [];
    return ENTRADAS.filter((entrada) =>
      normalizar(
        `${entrada.version} ${entrada.antes} ${entrada.titulo} ${entrada.resumen} ${entrada.etiquetas.join(' ')}`,
      ).includes(q),
    );
  });

  protected entradasDe(numeroEtapa: string): readonly Entrada[] {
    return entradasDeEtapa(numeroEtapa);
  }

  protected nivel(entrada: Entrada): number {
    return nivelDe(entrada);
  }

  protected actualizarBusqueda(valor: string): void {
    this.busqueda.set(valor);
  }
}
