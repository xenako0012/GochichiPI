// From Uiverse.io by Cybercom682 - https://uiverse.io/Cybercom682/empty-wolverine-58
// MIT License, Copyright (c) Cybercom682
import { Component, computed, input, output } from '@angular/core';
import type { TipoAviso } from '../avisos.service';

const TITULOS: Record<TipoAviso, string> = {
  exito: 'Éxito',
  info: 'Información',
  aviso: 'Aviso',
  error: 'Error',
};

/**
 * Tarjeta de alerta reutilizable (éxito verde, información azul,
 * aviso amarillo, error rojo): borde izquierdo de color, icono
 * circular de información, fondo tintado que se aclara al pasar el
 * ratón y escala 1.05 con transición de 300 ms, como el original de
 * Uiverse.io adaptado al CSS del proyecto (sin Tailwind en el
 * componente). Con prefers-reduced-motion no hay escala.
 *
 * Aviso y error se anuncian con role="alert"; éxito e información
 * con role="status". Se puede cerrar con su botón (cerrable) y
 * también sirve en línea dentro de una página (sin resultados de un
 * buscador, página no encontrada…), no solo en la pila global.
 */
@Component({
  selector: 'app-aviso',
  templateUrl: './aviso.html',
  styleUrl: './aviso.css',
})
export class Aviso {
  readonly tipo = input<TipoAviso>('info');
  readonly titulo = input('');
  readonly mensaje = input.required<string>();
  readonly cerrable = input(true);
  readonly cerrar = output<void>();

  protected readonly tituloVisible = computed(() => this.titulo() || TITULOS[this.tipo()]);
  protected readonly rol = computed(() =>
    this.tipo() === 'aviso' || this.tipo() === 'error' ? 'alert' : 'status',
  );
}
