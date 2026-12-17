import { NgOptimizedImage } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';
import { BLOQUES, ENTRADAS, entradasDeBloque } from '../../shared/bitacora-data';

/**
 * Portada de InicioBGC desde la V14: página de concepto del temario.
 * Titular grande, caja de resumen, los cuatro bloques con sus arcos y
 * las últimas entradas; el temario completo vive en la barra lateral.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, NgOptimizedImage, AeroPortalShell],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly bloques = BLOQUES;
  protected readonly total = ENTRADAS.length;
  protected readonly ultimas = [...ENTRADAS].slice(-3).reverse();
  protected readonly primera = ENTRADAS[0];

  protected entradasDe(bloqueId: string) {
    return entradasDeBloque(bloqueId);
  }
}
