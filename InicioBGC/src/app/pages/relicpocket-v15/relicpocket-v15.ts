import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v15',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v15.html',
  styleUrl: './relicpocket-v15.css',
})
export class RelicPocketV15 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
