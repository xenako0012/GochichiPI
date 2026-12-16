import { Component } from '@angular/core';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v7',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v7.html',
  styleUrl: './relicpocket-v7.css',
})
export class RelicPocketV7 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
  protected readonly levelCurve = [
    { from: 1, to: 2, xp: 100, cumulative: 100 },
    { from: 2, to: 3, xp: 150, cumulative: 250 },
    { from: 3, to: 4, xp: 200, cumulative: 450 },
    { from: 4, to: 5, xp: 250, cumulative: 700 },
    { from: 5, to: 6, xp: 300, cumulative: 1000 },
  ] as const;
}
