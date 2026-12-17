import { Component, input } from '@angular/core';

/**
 * Cofre de la Cueva dibujado en SVG: tapa curva dorada, cuerpo de
 * madera oscura y cerradura. Cerrado, abierto (tapa levantada con
 * brillo saliendo) o temblando durante el suspense de la apertura.
 */
@Component({
  selector: 'app-cofre-icono',
  templateUrl: './cofre-icono.html',
  styleUrl: './cofre-icono.css',
})
export class CofreIcono {
  readonly abierto = input(false);
  readonly temblando = input(false);
}
