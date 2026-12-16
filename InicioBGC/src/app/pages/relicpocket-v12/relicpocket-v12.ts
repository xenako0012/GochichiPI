import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v12',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v12.html',
  styleUrl: './relicpocket-v12.css',
})
export class RelicPocketV12 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;

  protected readonly paleta = [
    { nombre: 'Azul marino profundo', hex: '#16233f', uso: 'Tinta principal, barras e índice activo. Sobre crema: 13,9:1.' },
    { nombre: 'Marino de telón', hex: '#27396b', uso: 'Degradados de cabecera y del telón de portada.' },
    { nombre: 'Rosa azulada', hex: '#5b7fc4', uso: 'Rosas, iris y acentos; en texto se usa su tono oscuro #3d5a9e (6,5:1 sobre papel).' },
    { nombre: 'Rosa clara', hex: '#dbe4f7', uso: 'Fondos de insignias y selección de texto.' },
    { nombre: 'Crema', hex: '#f7f1e3', uso: 'Papel del fondo y placas sobre marino.' },
    { nombre: 'Papel', hex: '#fffdf7', uso: 'Superficie de marcos y bocadillo.' },
    { nombre: 'Dorado suave', hex: '#b08d4f', uso: 'Filetes y ornamentos; en texto, #7c5f2a (5,9:1 sobre papel).' },
  ] as const;
}
