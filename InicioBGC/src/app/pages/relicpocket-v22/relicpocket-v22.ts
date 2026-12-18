import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v22',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v22.html',
  styleUrl: './relicpocket-v22.css',
})
export class RelicPocketV22 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
