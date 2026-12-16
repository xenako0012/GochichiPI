import { Component } from '@angular/core';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-party-multijugador-real',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './party-multijugador-real.html',
  styleUrl: './party-multijugador-real.css',
})
export class PartyMultijugadorReal {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;}
