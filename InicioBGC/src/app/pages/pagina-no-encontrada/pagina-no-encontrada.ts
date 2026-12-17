import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Aviso } from '../../shared/avisos/aviso/aviso';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-pagina-no-encontrada',
  imports: [RouterLink, AeroPortalShell, Aviso],
  templateUrl: './pagina-no-encontrada.html',
  styleUrl: './pagina-no-encontrada.css',
})
export class PaginaNoEncontrada {
  private readonly router = inject(Router);

  /** Ruta que se intentó abrir, para el aviso de error. */
  protected readonly ruta = decodeURIComponent(this.router.url.split('?')[0]);
}
