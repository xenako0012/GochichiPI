import { Component, input } from '@angular/core';

/**
 * Runa de una entrada de la bitácora: glifo SVG original grabado en
 * una losa con forma de arco. Apagada se ve gris y tenue; encendida
 * (entrada leída hasta el final) brilla con el color de su bloque.
 */
@Component({
  selector: 'app-runa-icono',
  templateUrl: './runa-icono.html',
  styleUrl: './runa-icono.css',
})
export class RunaIcono {
  /** Trazo SVG de la runa (viewBox 0 0 24 24), de bitacora-data. */
  readonly trazo = input.required<string>();
  readonly encendida = input(false);
  /** Color del bloque al que pertenece la entrada. */
  readonly color = input('#e3ac55');
}
