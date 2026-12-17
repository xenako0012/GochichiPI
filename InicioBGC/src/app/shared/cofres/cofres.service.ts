import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { AvisosService } from '../avisos/avisos.service';
import { BLOQUES, ENTRADAS, entradasDeBloque } from '../bitacora-data';
import { COSTE_REPETIR_LLAVES, RECOMPENSAS } from './cofres-data';
import {
  abrirCofreBloque,
  cofreDesbloqueado as cofreDesbloqueadoLogica,
  leidasDeBloque,
  distintasObtenidas,
  duplicadosTotales,
  ESTADO_INICIAL,
  registrarLecturaCompleta,
  registrarVisitaCueva,
  repetirSorteo,
  sanearEstado,
  type EstadoCofres,
  type ResultadoSorteo,
} from './cofres-logica';

export const CLAVE_COFRES = 'iniciobgc-cofres-v1';

/** Petición de apertura que consume el overlay del sorteo. */
export interface PeticionSorteo {
  resultado: ResultadoSorteo;
  /** Nombre del bloque si salió de su cofre. */
  nombreBloque?: string;
}

/**
 * Estado de los cofres de la Cueva, guardado en localStorage.
 *
 * En servidor (SSR) arranca vacío y se hidrata en el navegador con
 * inicializar(), para no romper la hidratación. Es un juego de
 * colección sin dinero real: no hay compras ni pagos de ningún tipo,
 * las llaves solo se ganan leyendo entradas y visitando la Cueva.
 */
@Injectable({ providedIn: 'root' })
export class CofresService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly avisos = inject(AvisosService);
  private inicializado = false;

  readonly estado = signal<EstadoCofres>(ESTADO_INICIAL);
  /** Sorteo en curso que debe animar el overlay (null = cerrado). */
  readonly sorteoActivo = signal<PeticionSorteo | null>(null);

  readonly llaves = computed(() => this.estado().llaves);
  readonly cofresAbiertos = computed(() => this.estado().cofresAbiertos);
  readonly distintas = computed(() => distintasObtenidas(this.estado()));
  readonly totalRecompensas = RECOMPENSAS.length;
  readonly duplicados = computed(() => duplicadosTotales(this.estado()));
  readonly puedeRepetir = computed(() => this.llaves() >= COSTE_REPETIR_LLAVES);
  /** Progreso de lectura real: entradas leídas hasta el final. */
  readonly totalLeidas = computed(
    () => ENTRADAS.filter((entrada) => this.estado().entradasLeidas.includes(entrada.id)).length,
  );
  readonly totalEntradas = ENTRADAS.length;

  /** Lee localStorage una sola vez, ya en el navegador. */
  inicializar(): void {
    if (this.inicializado || !isPlatformBrowser(this.platformId)) return;
    this.inicializado = true;
    try {
      const guardado = window.localStorage.getItem(CLAVE_COFRES);
      if (guardado) this.estado.set(sanearEstado(JSON.parse(guardado) as unknown));
    } catch {
      // localStorage no disponible o corrupto: se juega en memoria.
    }
  }

  cofreAbierto(bloqueId: string): boolean {
    return this.estado().cofresAbiertos.includes(bloqueId);
  }

  /** ¿Se ha leído esta entrada hasta el final? Su runa está encendida. */
  entradaLeida(entradaId: string): boolean {
    return this.estado().entradasLeidas.includes(entradaId);
  }

  leidasDe(bloqueId: string): number {
    return leidasDeBloque(
      this.estado(),
      entradasDeBloque(bloqueId).map((entrada) => entrada.id),
    );
  }

  /** El cofre se desbloquea al leer todas las entradas del bloque. */
  cofreDesbloqueado(bloqueId: string): boolean {
    return cofreDesbloqueadoLogica(
      this.estado(),
      bloqueId,
      entradasDeBloque(bloqueId).map((entrada) => entrada.id),
    );
  }

  vecesObtenida(recompensaId: string): number {
    return this.estado().coleccion[recompensaId] ?? 0;
  }

  /**
   * Abre el cofre gratis de un bloque y lanza la animación del sorteo.
   * Si aún está bloqueado (o ya se abrió), avisa de cuánto falta en
   * vez de no hacer nada.
   */
  pedirAperturaCofre(bloqueId: string, nombreBloque: string): boolean {
    this.inicializar();
    if (this.sorteoActivo()) return false;
    if (!this.cofreDesbloqueado(bloqueId)) {
      const faltan = entradasDeBloque(bloqueId).length - this.leidasDe(bloqueId);
      this.avisos.aviso(
        `El cofre de ${nombreBloque} sigue bloqueado: te ${faltan === 1 ? 'falta' : 'faltan'} ` +
          `${faltan} ${faltan === 1 ? 'entrada' : 'entradas'} por leer hasta el final ` +
          `para desbloquearlo.`,
        { titulo: 'Cofre bloqueado', clave: `cofre-bloqueado-${bloqueId}` },
      );
      return false;
    }
    const aplicado = abrirCofreBloque(this.estado(), bloqueId, Math.random(), Math.random());
    if (!aplicado) {
      this.avisos.info(
        `El cofre de ${nombreBloque} ya está abierto: puedes repetir el sorteo ` +
          `por ${COSTE_REPETIR_LLAVES} llave en la Cueva.`,
        { titulo: 'Cofre ya abierto', clave: `cofre-abierto-${bloqueId}` },
      );
      return false;
    }
    this.guardar(aplicado.estado);
    this.sorteoActivo.set({ resultado: aplicado.resultado, nombreBloque });
    return true;
  }

  /**
   * Repite el sorteo gastando una llave y lanza la animación.
   * Sin llaves avisa de cuántas hacen falta y cómo ganarlas.
   */
  pedirRepeticion(): boolean {
    this.inicializar();
    if (this.sorteoActivo()) return false;
    const aplicado = repetirSorteo(this.estado(), Math.random(), Math.random());
    if (!aplicado) {
      this.avisos.error(
        `No tienes llaves: repetir el sorteo cuesta ${COSTE_REPETIR_LLAVES} llave ` +
          `y tienes ${this.llaves()}. Lee una entrada hasta el final o vuelve ` +
          `mañana a la Cueva para ganar otra.`,
        { titulo: 'Sin llaves', clave: 'sin-llaves' },
      );
      return false;
    }
    this.guardar(aplicado.estado);
    this.sorteoActivo.set({ resultado: aplicado.resultado });
    return true;
  }

  cerrarSorteo(): void {
    this.sorteoActivo.set(null);
  }

  /**
   * Entrada leída hasta el final: se enciende su runa, +1 llave la
   * primera vez y, si con ella se completa el bloque, su cofre queda
   * desbloqueado para el sorteo.
   */
  registrarLectura(entradaId: string, tituloEntrada: string): void {
    this.inicializar();
    const entrada = ENTRADAS.find((candidata) => candidata.id === entradaId);
    const bloque = BLOQUES.find((candidato) => candidato.id === entrada?.bloqueId);
    const yaDesbloqueado = bloque ? this.cofreDesbloqueado(bloque.id) : false;
    const { estado, llaveGanada } = registrarLecturaCompleta(this.estado(), entradaId);
    if (!llaveGanada) return;
    this.guardar(estado);
    if (bloque && !yaDesbloqueado && this.cofreDesbloqueado(bloque.id)) {
      this.avisos.exito(
        `¡Bloque ${bloque.nombre} completado! Su cofre de la Cueva está desbloqueado ` +
          `y se abre una vez gratis.`,
        { titulo: 'Cofre desbloqueado', clave: `cofre-desbloqueado-${bloque.id}` },
      );
    } else {
      this.avisos.exito(
        `Has leído «${tituloEntrada}» hasta el final: su runa se ha encendido (+1 llave).`,
        { titulo: 'Runa encendida', clave: `runa-${entradaId}` },
      );
    }
  }

  /** Visita a la Cueva: +1 llave, como mucho una al día. */
  registrarVisitaCueva(): void {
    this.inicializar();
    const hoy = new Date().toISOString().slice(0, 10);
    const { estado, llaveGanada } = registrarVisitaCueva(this.estado(), hoy);
    if (!llaveGanada) return;
    this.guardar(estado);
    this.avisos.exito('Oda te da la llave de hoy por visitar la Cueva: +1 llave.', {
      titulo: 'Llave del día',
      clave: 'llave-cueva',
    });
  }

  private guardar(estado: EstadoCofres): void {
    this.estado.set(estado);
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      window.localStorage.setItem(CLAVE_COFRES, JSON.stringify(estado));
    } catch {
      // Sin almacenamiento: la colección vive solo en esta sesión.
    }
  }
}
