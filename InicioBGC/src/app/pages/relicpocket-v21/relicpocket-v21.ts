import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v21',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v21.html',
  styleUrl: './relicpocket-v21.css',
})
export class RelicPocketV21 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
