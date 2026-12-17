import { Injectable, signal } from '@angular/core';

/**
 * Estados/expresiones de Ado, la acompañante del archivo:
 * - normal: asomándose por el borde inferior de su marco, mirada de reojo.
 * - respondiendo: carita simple de ojos de punto mientras habla.
 * - bien: pulgar arriba y lengua fuera cuando algo sale bien.
 * - positivo: ojos con estrella y palitos luminosos ante algo bueno.
 * - triste: ojos llorosos ante un error o una página no encontrada.
 */
export type EstadoOda = 'normal' | 'respondiendo' | 'bien' | 'positivo' | 'triste';

@Injectable({ providedIn: 'root' })
export class OdaEstadoService {
  readonly estado = signal<EstadoOda>('normal');
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  /** Muestra una expresión unos segundos y vuelve a la normal. */
  mostrar(estado: EstadoOda, duracionMs = 4500): void {
    if (this.temporizador !== undefined) clearTimeout(this.temporizador);
    this.estado.set(estado);
    if (estado !== 'normal') {
      this.temporizador = setTimeout(() => this.estado.set('normal'), duracionMs);
    }
  }
}
