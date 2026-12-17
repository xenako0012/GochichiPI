import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';
import { Revelar } from '../../shared/revelar.directive';

@Component({
  selector: 'app-relicpocket-v14',
  imports: [RouterLink, AeroPortalShell, Revelar],
  templateUrl: './relicpocket-v14.html',
  styleUrl: './relicpocket-v14.css',
})
export class RelicPocketV14 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
}
