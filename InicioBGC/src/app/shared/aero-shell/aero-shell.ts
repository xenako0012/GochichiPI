import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroAudioService } from '../aero-audio.service';
import { Aviso } from '../avisos/aviso/aviso';
import { AvisosService } from '../avisos/avisos.service';
import {
  BLOQUES,
  bloqueDe,
  ENTRADAS,
  entradaPorId,
  entradasDeBloque,
  type Entrada,
  type SeccionId,
} from '../bitacora-data';
import { CofreIcono } from '../cofres/cofre-icono/cofre-icono';
import { CofresService } from '../cofres/cofres.service';
import { RunaIcono } from '../runa-icono/runa-icono';
import { OdaEstadoService } from '../oda-estado.service';

/** Alias histórico: las páginas pasan su sección con este tipo. */
export type PortalSection = SeccionId;

interface ItemIndice {
  id: string;
  texto: string;
}

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Marco de InicioBGC desde la V14: sin navegación superior.
 *
 * Barra lateral oscura con el temario de la bitácora (bloques, lista
 * numerada con checks, buscador y mini arcos hacia la Cueva), contenido
 * crema con titular grande y caja de resumen, índice «En esta página» a
 * la derecha en ordenador y anterior/siguiente con puntos de progreso.
 * El contenido de cada entrada se proyecta tal cual; solo cambia el marco.
 */
@Component({
  selector: 'app-aero-shell',
  imports: [RouterLink, CofreIcono, RunaIcono, Aviso],
  templateUrl: './aero-shell.html',
  styleUrl: './aero-shell.css',
})
export class AeroPortalShell {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly oda = inject(OdaEstadoService);
  protected readonly audio = inject(AeroAudioService);
  protected readonly cofres = inject(CofresService);
  private readonly avisos = inject(AvisosService);

  readonly activeSection = input<PortalSection>('inicio');
  readonly motto = input('una bitácora viva de diseño web');

  protected readonly bloques = BLOQUES;
  protected readonly entradas = ENTRADAS;
  protected readonly total = ENTRADAS.length;

  protected readonly entradaActual = computed(() => entradaPorId(this.activeSection()));
  protected readonly bloqueActual = computed(() => {
    const entrada = this.entradaActual();
    return entrada ? bloqueDe(entrada) : undefined;
  });
  protected readonly anterior = computed<Entrada | undefined>(() => {
    const entrada = this.entradaActual();
    return entrada ? ENTRADAS[entrada.numero - 2] : undefined;
  });
  protected readonly siguiente = computed<Entrada | undefined>(() => {
    const entrada = this.entradaActual();
    return entrada ? ENTRADAS[entrada.numero] : undefined;
  });

  /** Bloques desplegados en el temario; por defecto, el de la entrada actual. */
  protected readonly desplegados = signal<ReadonlySet<string>>(new Set());
  protected readonly busqueda = signal('');
  protected readonly temarioAbierto = signal(false);
  protected readonly indice = signal<readonly ItemIndice[]>([]);
  protected readonly indiceActivo = signal('resumen-entrada');

  protected readonly resultados = computed<readonly Entrada[]>(() => {
    const q = normalizar(this.busqueda().trim());
    if (!q) return [];
    return ENTRADAS.filter((entrada) =>
      normalizar(
        `${entrada.version} ${entrada.titulo} ${entrada.resumen} ${entrada.etiquetas.join(' ')}`,
      ).includes(q),
    );
  });

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    afterNextRender(() => {
      const bloque = this.bloqueActual();
      this.desplegados.set(new Set([bloque?.id ?? BLOQUES[0].id]));
      this.construirIndice();
      this.reaccionarOda();
    });
  }

  protected entradasDe(bloqueId: string): readonly Entrada[] {
    return entradasDeBloque(bloqueId);
  }

  protected estaDesplegado(bloqueId: string): boolean {
    // Antes de hidratar, el bloque actual se ve abierto (SSR sin salto).
    if (this.desplegados().size === 0)
      return (this.bloqueActual()?.id ?? BLOQUES[0].id) === bloqueId;
    return this.desplegados().has(bloqueId);
  }

  protected alternarBloque(bloqueId: string): void {
    this.desplegados.update((actual) => {
      const siguiente = new Set(actual);
      if (siguiente.has(bloqueId)) siguiente.delete(bloqueId);
      else siguiente.add(bloqueId);
      return siguiente;
    });
  }

  protected actualizarBusqueda(valor: string): void {
    this.busqueda.set(valor);
  }

  /** Enter con el buscador vacío: aviso en vez de no hacer nada. */
  protected buscarConEnter(): void {
    if (this.busqueda().trim()) return;
    this.avisos.aviso('Escribe algo para buscar una entrada: el campo está vacío.', {
      titulo: 'Buscador vacío',
      clave: 'buscador-temario-vacio',
    });
  }

  protected cerrarTemario(): void {
    this.temarioAbierto.set(false);
  }

  protected colorBloque(bloqueId: string): string {
    return BLOQUES.find((bloque) => bloque.id === bloqueId)?.color ?? '#e3ac55';
  }

  /** Cofre del bloque en el temario: se desbloquea leyendo el bloque. */
  protected abrirCofre(bloqueId: string, nombreBloque: string): void {
    this.cofres.pedirAperturaCofre(bloqueId, nombreBloque);
  }

  /**
   * Índice «En esta página»: se construye desde los encabezados reales
   * del contenido proyectado (barras de sección de las entradas o h2 con
   * id en portada/V14), sin duplicar la lista a mano en cada página.
   */
  private construirIndice(): void {
    const raiz = this.host.nativeElement;
    const items: ItemIndice[] = [];
    if (this.entradaActual()) items.push({ id: 'resumen-entrada', texto: 'Resumen' });

    const secciones = raiz.querySelectorAll<HTMLElement>('.contenido-pagina section');
    secciones.forEach((seccion, indiceSeccion) => {
      const barra = seccion.querySelector<HTMLElement>(
        ':scope > .aero-winbar-blue, :scope > .aero-winbar-green',
      );
      const titulo = seccion.querySelector<HTMLElement>(':scope h2[id]');
      // La primera sección de una entrada es su cabecera: ya la cubre el hero.
      if (this.entradaActual() && indiceSeccion === 0) return;
      const clonBarra = barra?.cloneNode(true) as HTMLElement | undefined;
      clonBarra?.querySelector('.aero-winctrls')?.remove();
      const texto = (clonBarra?.textContent ?? titulo?.textContent ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!texto) return;
      if (!seccion.id) seccion.id = `seccion-${indiceSeccion + 1}`;
      items.push({ id: seccion.id, texto: texto.charAt(0) + texto.slice(1).toLowerCase() });
    });
    this.indice.set(items.slice(0, 9));

    // Resalta en el índice la sección que se está leyendo.
    const observador = new IntersectionObserver(
      (registros) => {
        for (const registro of registros) {
          if (registro.isIntersecting) this.indiceActivo.set(registro.target.id);
        }
      },
      { rootMargin: '-20% 0px -70% 0px' },
    );
    for (const item of this.indice()) {
      const elemento = document.getElementById(item.id);
      if (elemento) observador.observe(elemento);
    }
    this.destroyRef.onDestroy(() => observador.disconnect());
  }

  private reaccionarOda(): void {
    if (this.activeSection() === 'error') {
      this.oda.mostrar('triste', 6000);
      return;
    }
    this.oda.mostrar('positivo', 3800);
    let celebrado = false;
    const alDesplazar = (): void => {
      if (celebrado) return;
      const alto = document.documentElement.scrollHeight;
      // Llegar al final de la página (en entradas cortas, tras unos
      // segundos en ella gracias al temporizador de abajo).
      if (window.scrollY + window.innerHeight >= alto - 240) {
        celebrado = true;
        this.oda.mostrar('bien', 5000);
        // Leer la entrada hasta el final da una llave para los cofres.
        const entrada = this.entradaActual();
        if (entrada) this.cofres.registrarLectura(entrada.id, entrada.titulo);
      }
    };
    window.addEventListener('scroll', alDesplazar, { passive: true });
    const temporizador = setTimeout(alDesplazar, 4000);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('scroll', alDesplazar);
      clearTimeout(temporizador);
    });
  }
}
