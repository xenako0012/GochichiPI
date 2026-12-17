import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v18',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v18.html',
  styleUrl: './relicpocket-v18.css',
})
export class RelicPocketV18 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
