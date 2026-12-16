import { Component } from '@angular/core';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v9',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v9.html',
  styleUrl: './relicpocket-v9.css',
})
export class RelicPocketV9 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;}
