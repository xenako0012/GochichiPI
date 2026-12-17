import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  BLOQUES,
  bloqueDe,
  ENTRADAS,
  entradasDeBloque,
  type Entrada,
} from '../../shared/bitacora-data';

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Cueva de las Reliquias: la bitácora vista como colección.
 * Cada bloque es un arco con su color y cada entrada, una reliquia
 * numerada con su símbolo encendido. Al elegir una tarjeta, el panel
 * de detalle muestra su resumen y el botón para leerla.
 */
@Component({
  selector: 'app-cueva',
  imports: [RouterLink],
  templateUrl: './cueva.html',
  styleUrl: './cueva.css',
})
export class Cueva {
  protected readonly bloques = BLOQUES;
  protected readonly total = ENTRADAS.length;

  protected readonly bloqueId = signal(BLOQUES[BLOQUES.length - 1].id);
  protected readonly seleccionada = signal<Entrada>(ENTRADAS[ENTRADAS.length - 1]);
  protected readonly busqueda = signal('');

  protected readonly bloque = computed(
    () => BLOQUES.find((bloque) => bloque.id === this.bloqueId()) ?? BLOQUES[0],
  );
  protected readonly bloqueSeleccionada = computed(() => bloqueDe(this.seleccionada()));

  protected readonly galeria = computed<readonly Entrada[]>(() => {
    const q = normalizar(this.busqueda().trim());
    if (q) {
      return ENTRADAS.filter((entrada) =>
        normalizar(`${entrada.version} ${entrada.titulo} ${entrada.resumen}`).includes(q),
      );
    }
    return entradasDeBloque(this.bloqueId());
  });

  protected entradasDe(bloqueId: string): readonly Entrada[] {
    return entradasDeBloque(bloqueId);
  }

  protected elegirBloque(bloqueId: string): void {
    this.bloqueId.set(bloqueId);
    this.busqueda.set('');
    const primera = entradasDeBloque(bloqueId)[0];
    if (primera) this.seleccionada.set(primera);
  }

  protected elegirEntrada(entrada: Entrada): void {
    this.seleccionada.set(entrada);
    this.bloqueId.set(entrada.bloqueId);
  }

  protected actualizarBusqueda(valor: string): void {
    this.busqueda.set(valor);
  }
}
