import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

/**
 * Entrada V16: inventario anotado de las 14 pantallas reales del juego,
 * mapa de navegación SVG propio y las capturas que faltaban, tomadas de
 * la aplicación real con una cuenta de prueba.
 */
@Component({
  selector: 'app-relicpocket-v16',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v16.html',
  styleUrl: './relicpocket-v16.css',
})
export class RelicPocketV16 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
