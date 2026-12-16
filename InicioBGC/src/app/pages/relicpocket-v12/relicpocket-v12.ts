import { Component } from '@angular/core';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v12',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v12.html',
  styleUrl: './relicpocket-v12.css',
})
export class RelicPocketV12 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
