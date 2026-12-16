import { Component } from '@angular/core';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v8',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v8.html',
  styleUrl: './relicpocket-v8.css',
})
export class RelicPocketV8 {
  protected readonly imagenes = IMAGENES_EMBEBIDAS;
  protected readonly seats = [
    { seat: 'Asiento 0', color: 'Terracota', hex: '#C74322' },
    { seat: 'Asiento 1', color: 'Dorado', hex: '#B8860B' },
    { seat: 'Asiento 2', color: 'Rosa', hex: '#D14D7E' },
    { seat: 'Asiento 3', color: 'Verde LCD', hex: '#1F7A5C' },
    { seat: 'Asiento 4', color: 'Azul', hex: '#2E6FB7' },
    { seat: 'Asiento 5', color: 'Morado', hex: '#7B5EA7' },
  ] as const;
}
