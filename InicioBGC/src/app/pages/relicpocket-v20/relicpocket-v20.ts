import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v20',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v20.html',
  styleUrl: './relicpocket-v20.css',
})
export class RelicPocketV20 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
