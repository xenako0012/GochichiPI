import { Injectable, signal } from '@angular/core';

/**
 * Estados de Yan, el gato blanco de las gafas rojas que acompaña en
 * InicioBGC desde la versión 7:
 * - normal: flotando tranquilo en su esquina.
 * - respondiendo: saltitos cortos mientras «piensa» la respuesta.
 * - bien: salto alegre cuando algo sale bien.
 * - positivo: brillo dorado ante una buena noticia.
 * - triste: se agacha y pierde color ante un error o si no sabe algo.
 */
export type EstadoYan = 'normal' | 'respondiendo' | 'bien' | 'positivo' | 'triste';

@Injectable({ providedIn: 'root' })
export class YanEstadoService {
  readonly estado = signal<EstadoYan>('normal');
  /** El chat «Pregúntale a Yan» se abre desde Yan o desde la cabecera. */
  readonly chatAbierto = signal(false);
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  /** Muestra un estado unos segundos y vuelve al normal. */
  mostrar(estado: EstadoYan, duracionMs = 4500): void {
    if (this.temporizador !== undefined) clearTimeout(this.temporizador);
    this.estado.set(estado);
    if (estado !== 'normal') {
      this.temporizador = setTimeout(() => this.estado.set('normal'), duracionMs);
    }
  }

  abrirChat(): void {
    this.chatAbierto.set(true);
    this.mostrar('bien', 3200);
  }

  cerrarChat(): void {
    this.chatAbierto.set(false);
    this.mostrar('normal');
  }

  alternarChat(): void {
    if (this.chatAbierto()) this.cerrarChat();
    else this.abrirChat();
  }
}
