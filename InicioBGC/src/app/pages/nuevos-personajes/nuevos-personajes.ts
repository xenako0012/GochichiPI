import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-nuevos-personajes',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './nuevos-personajes.html',
  styleUrl: './nuevos-personajes.css',
})
export class NuevosPersonajes {}
