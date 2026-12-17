import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  BLOQUES,
  bloqueDe,
  ENTRADAS,
  entradasDeBloque,
  type Entrada,
} from '../../shared/bitacora-data';
import { Aviso } from '../../shared/avisos/aviso/aviso';
import { AvisosService } from '../../shared/avisos/avisos.service';
import { CofreIcono } from '../../shared/cofres/cofre-icono/cofre-icono';
import {
  COSTE_REPETIR_LLAVES,
  ETIQUETA_TIPO,
  infoRareza,
  RAREZAS,
  RECOMPENSAS,
  type Recompensa,
} from '../../shared/cofres/cofres-data';
import { CofresService } from '../../shared/cofres/cofres.service';
import { IMAGENES_EMBEBIDAS } from '../../imagenes-embebidas';
import { RunaIcono } from '../../shared/runa-icono/runa-icono';
import { OdaEstadoService } from '../../shared/oda-estado.service';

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
 *
 * Cada entrada tiene su runa, que se enciende al leerla hasta el
 * final; al completar un bloque se desbloquea su cofre, que sortea
 * una recompensa coleccionable (común 60 %, rara 25 %, épica 10 %,
 * legendaria 5 %). Repetir cuesta llaves que se ganan leyendo o
 * visitando la Cueva. Juego sin dinero real; todo vive en
 * localStorage. La guardiana es la criatura de llama cósmica de
 * Belén, flotando sobre los arcos y reaccionando a cada sorteo;
 * Oda sigue en su marco en el resto de la página.
 */
@Component({
  selector: 'app-cueva',
  imports: [RouterLink, CofreIcono, RunaIcono, Aviso],
  templateUrl: './cueva.html',
  styleUrl: './cueva.css',
})
export class Cueva {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly oda = inject(OdaEstadoService);
  protected readonly cofres = inject(CofresService);
  private readonly avisos = inject(AvisosService);

  protected readonly bloques = BLOQUES;
  protected readonly total = ENTRADAS.length;
  protected readonly recompensas = RECOMPENSAS;
  protected readonly rarezas = RAREZAS;
  protected readonly etiquetaTipo = ETIQUETA_TIPO;
  protected readonly costeRepetir = COSTE_REPETIR_LLAVES;
  protected readonly criatura = IMAGENES_EMBEBIDAS['criatura-llama-cosmica'];

  /** Frase y celebración de la criatura guardiana de la Cueva. */
  protected readonly fraseCriatura = signal(
    'Soy la guardiana de la Cueva. Lee las entradas, enciende sus runas y desbloquearás los cofres.',
  );
  protected readonly criaturaCelebrando = signal(false);
  private temporizadorCriatura: ReturnType<typeof setTimeout> | undefined;
  private fraseIndex = -1;

  protected readonly bloqueId = signal(BLOQUES[BLOQUES.length - 1].id);
  protected readonly seleccionada = signal<Entrada>(ENTRADAS[ENTRADAS.length - 1]);
  protected readonly busqueda = signal('');

  protected readonly bloque = computed(
    () => BLOQUES.find((bloque) => bloque.id === this.bloqueId()) ?? BLOQUES[0],
  );
  protected readonly bloqueSeleccionada = computed(() => bloqueDe(this.seleccionada()));
  protected readonly cofresAbiertos = computed(() => this.cofres.cofresAbiertos().length);

  protected readonly galeria = computed<readonly Entrada[]>(() => {
    const q = normalizar(this.busqueda().trim());
    if (q) {
      return ENTRADAS.filter((entrada) =>
        normalizar(`${entrada.version} ${entrada.titulo} ${entrada.resumen}`).includes(q),
      );
    }
    return entradasDeBloque(this.bloqueId());
  });

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    afterNextRender(() => {
      this.cofres.inicializar();
      // Visitar la Cueva da una llave al día.
      this.cofres.registrarVisitaCueva();
    });
    // La criatura reacciona cuando se abre un cofre o se repite el sorteo.
    effect(() => {
      const peticion = this.cofres.sorteoActivo();
      if (!peticion) return;
      const rareza = peticion.resultado.recompensa.rareza;
      const frases: Record<string, string> = {
        comun: '¡Un tesoro pequeño! Mis llamas hacen una lucecita.',
        rara: '¡Rara! Mira cómo brillan mis llamas verde y rosa.',
        epica: '¡Épica! ¡La Cueva entera se ha encendido!',
        legendaria: '¡LEGENDARIA! ¡Mis llamas son una fiesta cósmica!',
      };
      this.fraseCriatura.set(frases[rareza]);
      this.criaturaCelebrando.set(true);
      if (this.temporizadorCriatura !== undefined) clearTimeout(this.temporizadorCriatura);
      this.temporizadorCriatura = setTimeout(() => this.criaturaCelebrando.set(false), 4200);
    });
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorCriatura !== undefined) clearTimeout(this.temporizadorCriatura);
    });
  }

  protected tocarCriatura(): void {
    const frases = [
      'Cada runa encendida es una entrada leída hasta el final.',
      'Completa un bloque y su cofre se desbloqueará solo.',
      'Sin dinero de verdad, ¿eh? Aquí solo valen las llaves de leer.',
      'Oda guarda el archivo; yo guardo la Cueva. Buen equipo.',
      'Las legendarias salen un 5 % de las veces. Paciencia cósmica.',
    ];
    this.fraseIndex = (this.fraseIndex + 1) % frases.length;
    this.fraseCriatura.set(frases[this.fraseIndex]);
    this.criaturaCelebrando.set(true);
    if (this.temporizadorCriatura !== undefined) clearTimeout(this.temporizadorCriatura);
    this.temporizadorCriatura = setTimeout(() => this.criaturaCelebrando.set(false), 1600);
  }

  protected colorBloque(bloqueId: string): string {
    return BLOQUES.find((bloque) => bloque.id === bloqueId)?.color ?? '#e3ac55';
  }

  protected leidasEnGaleria(): number {
    return this.galeria().filter((entrada) => this.cofres.entradaLeida(entrada.id)).length;
  }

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

  /** Enter con el buscador vacío: aviso en vez de no hacer nada. */
  protected buscarConEnter(): void {
    if (this.busqueda().trim()) return;
    this.avisos.aviso('Escribe algo para buscar una reliquia: el campo está vacío.', {
      titulo: 'Buscador vacío',
      clave: 'buscador-cueva-vacio',
    });
  }

  protected abrirCofre(bloqueId: string, nombreBloque: string): void {
    this.cofres.pedirAperturaCofre(bloqueId, nombreBloque);
  }

  protected repetirSorteo(): void {
    this.cofres.pedirRepeticion();
  }

  protected infoDe(recompensa: Recompensa) {
    return infoRareza(recompensa.rareza);
  }

  /** Las expresiones coleccionadas se pueden volver a ver en Oda. */
  protected tocarRecompensa(recompensa: Recompensa): void {
    if (recompensa.estadoOda && this.cofres.vecesObtenida(recompensa.id) > 0) {
      this.oda.mostrar(recompensa.estadoOda, 5000);
    }
  }
}
