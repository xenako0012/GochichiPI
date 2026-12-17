// From Uiverse.io by Cybercom682 - https://uiverse.io/Cybercom682/empty-wolverine-58
// MIT License, Copyright (c) Cybercom682
import { Component, inject } from '@angular/core';
import { Aviso } from '../aviso/aviso';
import { AvisosService } from '../avisos.service';

/**
 * Pila visible de avisos: esquina inferior izquierda, sobre el
 * contenido pero sin tapar a Ado, que vive en su marco cuadrado de
 * la esquina inferior derecha. En móvil la pila deja libre el ancho
 * del marco de Ado.
 */
@Component({
  selector: 'app-avisos-pila',
  imports: [Aviso],
  templateUrl: './avisos-pila.html',
  styleUrl: './avisos-pila.css',
})
export class AvisosPila {
  protected readonly avisos = inject(AvisosService);
}
