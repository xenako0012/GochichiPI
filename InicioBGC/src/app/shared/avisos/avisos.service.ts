// From Uiverse.io by Cybercom682 - https://uiverse.io/Cybercom682/empty-wolverine-58
// MIT License, Copyright (c) Cybercom682
import { Injectable, signal } from '@angular/core';

/** Tipos de aviso de la tarjeta de alerta (éxito, información, aviso y error). */
export type TipoAviso = 'exito' | 'info' | 'aviso' | 'error';

export interface Aviso {
  id: number;
  tipo: TipoAviso;
  titulo: string;
  mensaje: string;
  /** Si se repite un aviso con la misma clave, se sustituye en vez de apilarse. */
  clave?: string;
}

export interface OpcionesAviso {
  titulo?: string;
  /**
   * Milisegundos hasta el cierre automático; 0 = no se cierra solo.
   * Por defecto éxito/info se cierran solos y aviso/error esperan a la persona.
   */
  duracionMs?: number;
  clave?: string;
}

const TITULOS: Record<TipoAviso, string> = {
  exito: 'Éxito',
  info: 'Información',
  aviso: 'Aviso',
  error: 'Error',
};

const DURACION_POR_DEFECTO: Record<TipoAviso, number> = {
  exito: 6000,
  info: 6000,
  aviso: 0,
  error: 0,
};

/** Máximo de avisos visibles a la vez en la pila. */
export const MAX_AVISOS = 4;

/**
 * Pila global de avisos de InicioBGC.
 *
 * Cualquier componente puede disparar un aviso con exito()/info()/
 * aviso()/error(); la pila (app-avisos-pila, esquina inferior
 * izquierda, sin tapar a Oda) los muestra y se pueden cerrar a mano.
 * Éxito e información se cierran solos a los 6 segundos; aviso y
 * error se quedan hasta que se cierran, para que no se pierda nada
 * importante. Repetir la misma clave sustituye el aviso anterior
 * (p. ej. pulsar varias veces un cofre bloqueado no apila copias).
 */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  readonly avisos = signal<readonly Aviso[]>([]);
  private siguienteId = 1;
  private readonly temporizadores = new Map<number, ReturnType<typeof setTimeout>>();

  exito(mensaje: string, opciones: OpcionesAviso = {}): number {
    return this.mostrar('exito', mensaje, opciones);
  }

  info(mensaje: string, opciones: OpcionesAviso = {}): number {
    return this.mostrar('info', mensaje, opciones);
  }

  aviso(mensaje: string, opciones: OpcionesAviso = {}): number {
    return this.mostrar('aviso', mensaje, opciones);
  }

  error(mensaje: string, opciones: OpcionesAviso = {}): number {
    return this.mostrar('error', mensaje, opciones);
  }

  mostrar(tipo: TipoAviso, mensaje: string, opciones: OpcionesAviso = {}): number {
    const aviso: Aviso = {
      id: this.siguienteId++,
      tipo,
      titulo: opciones.titulo ?? TITULOS[tipo],
      mensaje,
      clave: opciones.clave,
    };
    this.avisos.update((actuales) => {
      const sinDuplicado = opciones.clave
        ? actuales.filter((actual) => {
            if (actual.clave !== opciones.clave) return true;
            this.cancelarTemporizador(actual.id);
            return false;
          })
        : [...actuales];
      const pila = [...sinDuplicado, aviso];
      // La pila no crece sin fin: fuera los más antiguos.
      while (pila.length > MAX_AVISOS) {
        const retirado = pila.shift();
        if (retirado) this.cancelarTemporizador(retirado.id);
      }
      return pila;
    });

    const duracion = opciones.duracionMs ?? DURACION_POR_DEFECTO[tipo];
    if (duracion > 0) {
      this.temporizadores.set(
        aviso.id,
        setTimeout(() => this.cerrar(aviso.id), duracion),
      );
    }
    return aviso.id;
  }

  cerrar(id: number): void {
    this.cancelarTemporizador(id);
    this.avisos.update((actuales) => actuales.filter((aviso) => aviso.id !== id));
  }

  limpiar(): void {
    for (const id of [...this.temporizadores.keys()]) this.cancelarTemporizador(id);
    this.avisos.set([]);
  }

  private cancelarTemporizador(id: number): void {
    const temporizador = this.temporizadores.get(id);
    if (temporizador !== undefined) clearTimeout(temporizador);
    this.temporizadores.delete(id);
  }
}
