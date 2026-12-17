import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-pagina-no-encontrada',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './pagina-no-encontrada.html',
  styleUrl: './pagina-no-encontrada.css',
})
export class PaginaNoEncontrada {}
