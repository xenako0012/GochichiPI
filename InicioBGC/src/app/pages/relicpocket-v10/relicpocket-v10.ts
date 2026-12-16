import { Component } from '@angular/core';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v10',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v10.html',
  styleUrl: './relicpocket-v10.css',
})
export class RelicPocketV10 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;}
