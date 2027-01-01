import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_ALDEA_V9 } from '../../imagenes-aldea-v9';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v23',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v23.html',
  styleUrl: './relicpocket-v23.css',
})
export class RelicPocketV23 {
  protected readonly imagenes = IMAGENES_ALDEA_V9;
}
