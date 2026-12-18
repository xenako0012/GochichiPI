import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v19',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v19.html',
  styleUrl: './relicpocket-v19.css',
})
export class RelicPocketV19 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
