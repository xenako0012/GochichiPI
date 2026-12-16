import { Component } from '@angular/core';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v11',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v11.html',
  styleUrl: './relicpocket-v11.css',
})
export class RelicPocketV11 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;}
