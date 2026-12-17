import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvisosService } from '../../avisos/avisos.service';
import { OdaEstadoService } from '../../oda-estado.service';
import { CofreIcono } from '../cofre-icono/cofre-icono';
import {
  COSTE_REPETIR_LLAVES,
  ETIQUETA_TIPO,
  infoRareza,
  RAREZAS,
  RECOMPENSAS,
  type Recompensa,
} from '../cofres-data';
import { CofresService, type PeticionSorteo } from '../cofres.service';

type Fase = 'temblando' | 'ruleta' | 'resultado';

const FRASES_ODA: Record<string, string> = {
  comun: 'Ado asiente: «Todo tesoro empieza siendo pequeño.»',
  rara: 'Ado abre los ojos: «¡Esto ya brilla de verdad!»',
  epica: 'Ado levanta el pulgar: «¡Épica! La Cueva está de tu parte.»',
  legendaria: 'Ado, con ojos de estrella: «¡Legendaria! Esto va a la vitrina mayor.»',
};

interface Confeti {
  izquierda: number;
  retraso: number;
  duracion: number;
  color: string;
  giro: number;
}

/**
 * Overlay global del sorteo de cofres.
 *
 * Suspense en tres fases —el cofre tiembla, la ruleta hace pasar las
 * recompensas y al final destella el resultado— con confeti si sale
 * rara o superior y reacción de Ado según la rareza. Con
 * prefers-reduced-motion se salta directo al resultado. Es un juego
 * sin dinero real: las probabilidades (60/25/10/5) se enseñan siempre
 * y repetir cuesta llaves que solo se ganan leyendo.
 */
@Component({
  selector: 'app-cofre-sorteo',
  imports: [RouterLink, CofreIcono],
  templateUrl: './cofre-sorteo.html',
  styleUrl: './cofre-sorteo.css',
})
export class CofreSorteo {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly oda = inject(OdaEstadoService);
  private readonly avisos = inject(AvisosService);
  protected readonly cofres = inject(CofresService);

  protected readonly rarezas = RAREZAS;
  protected readonly costeRepetir = COSTE_REPETIR_LLAVES;
  protected readonly etiquetaTipo = ETIQUETA_TIPO;

  protected readonly peticion = this.cofres.sorteoActivo;
  protected readonly fase = signal<Fase>('temblando');
  protected readonly iconoRuleta = signal<Recompensa>(RECOMPENSAS[0]);
  protected readonly confeti = signal<readonly Confeti[]>([]);

  protected readonly resultado = computed(() => this.peticion()?.resultado);
  protected readonly infoResultado = computed(() => {
    const resultado = this.resultado();
    return resultado ? infoRareza(resultado.recompensa.rareza) : undefined;
  });
  protected readonly fraseOda = computed(() => {
    const resultado = this.resultado();
    return resultado ? FRASES_ODA[resultado.recompensa.rareza] : '';
  });
  /** Texto para lector de pantalla cuando aparece el resultado. */
  protected readonly anuncio = computed(() => {
    if (this.fase() !== 'resultado') return '';
    const resultado = this.resultado();
    const info = this.infoResultado();
    if (!resultado || !info) return '';
    const duplicado = resultado.esDuplicado
      ? ` Duplicado: ya lo tenías ${resultado.vecesAntes} ${resultado.vecesAntes === 1 ? 'vez' : 'veces'}.`
      : ' Recompensa nueva para tu colección.';
    return `Ha salido ${resultado.recompensa.nombre}, rareza ${info.nombre}.${duplicado}`;
  });

  private readonly dialogo = viewChild<ElementRef<HTMLElement>>('dialogo');
  private temporizadores: ReturnType<typeof setTimeout>[] = [];
  private intervaloRuleta: ReturnType<typeof setInterval> | undefined;
  private focoAnterior: HTMLElement | null = null;
  private peticionAnimada: PeticionSorteo | null = null;

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    afterNextRender(() => this.cofres.inicializar());
    effect(() => {
      const peticion = this.peticion();
      if (peticion && peticion !== this.peticionAnimada) {
        this.peticionAnimada = peticion;
        this.animar(peticion);
      }
      if (!peticion) this.peticionAnimada = null;
    });
    this.destroyRef.onDestroy(() => this.limpiarTemporizadores());
  }

  protected cerrar(): void {
    this.limpiarTemporizadores();
    this.cofres.cerrarSorteo();
    this.focoAnterior?.focus();
    this.focoAnterior = null;
  }

  protected repetir(): void {
    if (!this.cofres.puedeRepetir()) {
      // Sin llaves: aviso en rojo y el diálogo se queda abierto.
      this.cofres.pedirRepeticion();
      return;
    }
    // El servicio sustituye la petición y el effect relanza la animación.
    this.cofres.cerrarSorteo();
    this.cofres.pedirRepeticion();
  }

  protected alPulsarTecla(evento: KeyboardEvent): void {
    if (evento.key === 'Escape') this.cerrar();
  }

  private animar(peticion: PeticionSorteo): void {
    this.limpiarTemporizadores();
    this.focoAnterior =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.confeti.set([]);
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Foco al diálogo para teclado; el resultado se anuncia con aria-live.
    queueMicrotask(() => this.dialogo()?.nativeElement.focus());

    if (reducido) {
      this.fase.set('resultado');
      this.reaccionarOda(peticion);
      return;
    }
    this.fase.set('temblando');
    this.temporizadores.push(
      setTimeout(() => {
        this.fase.set('ruleta');
        this.intervaloRuleta = setInterval(() => {
          this.iconoRuleta.set(RECOMPENSAS[Math.floor(Math.random() * RECOMPENSAS.length)]);
        }, 90);
        this.temporizadores.push(
          setTimeout(() => {
            if (this.intervaloRuleta !== undefined) clearInterval(this.intervaloRuleta);
            this.fase.set('resultado');
            this.reaccionarOda(peticion);
            if (peticion.resultado.recompensa.rareza !== 'comun') {
              this.confeti.set(this.generarConfeti());
            }
          }, 1350),
        );
      }, 850),
    );
  }

  private reaccionarOda(peticion: PeticionSorteo): void {
    const info = infoRareza(peticion.resultado.recompensa.rareza);
    this.oda.mostrar(info.reaccionOda, info.id === 'legendaria' ? 7000 : 5000);
    // La recompensa conseguida también queda como aviso de éxito en
    // la pila, para verla aunque se cierre el diálogo del sorteo.
    const resultado = peticion.resultado;
    this.avisos.exito(
      `Has conseguido «${resultado.recompensa.nombre}» (${info.nombre.toLowerCase()})` +
        (resultado.esDuplicado
          ? `, duplicado: ya lo tenías ${resultado.vecesAntes} ${resultado.vecesAntes === 1 ? 'vez' : 'veces'}.`
          : ', nueva en tu colección.'),
      { titulo: '¡Recompensa conseguida!', clave: 'recompensa', duracionMs: 9000 },
    );
  }

  private generarConfeti(): Confeti[] {
    const colores = ['#e3ac55', '#9db4e8', '#e79a86', '#63c7b2', '#f6ecd4'];
    return Array.from({ length: 42 }, (_, indice) => ({
      izquierda: (indice * 37 + 13) % 100,
      retraso: ((indice * 53) % 40) / 100,
      duracion: 1.5 + ((indice * 29) % 90) / 100,
      color: colores[indice % colores.length],
      giro: (indice * 67) % 360,
    }));
  }

  private limpiarTemporizadores(): void {
    for (const temporizador of this.temporizadores) clearTimeout(temporizador);
    this.temporizadores = [];
    if (this.intervaloRuleta !== undefined) clearInterval(this.intervaloRuleta);
    this.intervaloRuleta = undefined;
  }
}
