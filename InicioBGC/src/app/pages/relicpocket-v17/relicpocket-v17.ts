import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v17',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v17.html',
  styleUrl: './relicpocket-v17.css',
})
export class RelicPocketV17 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
