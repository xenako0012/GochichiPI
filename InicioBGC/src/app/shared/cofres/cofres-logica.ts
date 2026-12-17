import {
  COSTE_REPETIR_LLAVES,
  RAREZAS,
  RECOMPENSAS,
  recompensaPorId,
  recompensasDeRareza,
  type Rareza,
  type Recompensa,
} from './cofres-data';

/**
 * Lógica pura de los cofres: sorteo por rareza, colección y llaves.
 *
 * Sin Angular ni localStorage, para poder probarla con azar controlado.
 * El azar es un número en [0, 1) como el de Math.random().
 */

export interface EstadoCofres {
  /** Llaves disponibles para repetir el sorteo. */
  llaves: number;
  /** Bloques cuyo cofre gratis ya se abrió. */
  cofresAbiertos: readonly string[];
  /** Colección: id de recompensa → veces obtenida (duplicados incluidos). */
  coleccion: Readonly<Record<string, number>>;
  /** Entradas leídas hasta el final: su runa está encendida. */
  entradasLeidas: readonly string[];
  /** Último día (AAAA-MM-DD) con llave por visitar la Cueva. */
  ultimaVisitaCueva: string | null;
  /** Sorteos totales (cofres gratis + repeticiones). */
  totalSorteos: number;
}

export const ESTADO_INICIAL: EstadoCofres = {
  llaves: 0,
  cofresAbiertos: [],
  coleccion: {},
  entradasLeidas: [],
  ultimaVisitaCueva: null,
  totalSorteos: 0,
};

export interface ResultadoSorteo {
  recompensa: Recompensa;
  /** Veces que ya se tenía antes de este sorteo (0 = nueva). */
  vecesAntes: number;
  esDuplicado: boolean;
  /** De dónde salió: cofre de bloque o repetición con llave. */
  origen: 'cofre' | 'llave';
  bloqueId?: string;
}

/** Rareza según las probabilidades visibles: 60 / 25 / 10 / 5. */
export function sortearRareza(azar: number): Rareza {
  const tirada = Math.min(Math.max(azar, 0), 0.999999) * 100;
  let acumulado = 0;
  for (const info of RAREZAS) {
    acumulado += info.probabilidad;
    if (tirada < acumulado) return info.id;
  }
  return RAREZAS[RAREZAS.length - 1].id;
}

/** Recompensa al azar dentro de la rareza, todas con la misma probabilidad. */
export function elegirRecompensa(rareza: Rareza, azar: number): Recompensa {
  const candidatas = recompensasDeRareza(rareza);
  const indice = Math.min(
    Math.floor(Math.min(Math.max(azar, 0), 0.999999) * candidatas.length),
    candidatas.length - 1,
  );
  return candidatas[indice];
}

function aplicarRecompensa(
  estado: EstadoCofres,
  recompensa: Recompensa,
  origen: ResultadoSorteo['origen'],
  bloqueId?: string,
): { estado: EstadoCofres; resultado: ResultadoSorteo } {
  const vecesAntes = estado.coleccion[recompensa.id] ?? 0;
  return {
    estado: {
      ...estado,
      coleccion: { ...estado.coleccion, [recompensa.id]: vecesAntes + 1 },
      totalSorteos: estado.totalSorteos + 1,
    },
    resultado: {
      recompensa,
      vecesAntes,
      esDuplicado: vecesAntes > 0,
      origen,
      bloqueId,
    },
  };
}

/**
 * Abre el cofre gratis de un bloque completado. Solo una vez por bloque:
 * si ya estaba abierto devuelve null y no cambia el estado.
 */
export function abrirCofreBloque(
  estado: EstadoCofres,
  bloqueId: string,
  azarRareza: number,
  azarRecompensa: number,
): { estado: EstadoCofres; resultado: ResultadoSorteo } | null {
  if (estado.cofresAbiertos.includes(bloqueId)) return null;
  const recompensa = elegirRecompensa(sortearRareza(azarRareza), azarRecompensa);
  const aplicado = aplicarRecompensa(estado, recompensa, 'cofre', bloqueId);
  return {
    estado: { ...aplicado.estado, cofresAbiertos: [...estado.cofresAbiertos, bloqueId] },
    resultado: aplicado.resultado,
  };
}

/**
 * Repite el sorteo gastando llaves (sin dinero real: las llaves solo se
 * ganan leyendo y visitando la Cueva). Sin llaves suficientes, null.
 */
export function repetirSorteo(
  estado: EstadoCofres,
  azarRareza: number,
  azarRecompensa: number,
): { estado: EstadoCofres; resultado: ResultadoSorteo } | null {
  if (estado.llaves < COSTE_REPETIR_LLAVES) return null;
  const recompensa = elegirRecompensa(sortearRareza(azarRareza), azarRecompensa);
  const aplicado = aplicarRecompensa(estado, recompensa, 'llave');
  return {
    estado: { ...aplicado.estado, llaves: estado.llaves - COSTE_REPETIR_LLAVES },
    resultado: aplicado.resultado,
  };
}

/** +1 llave la primera vez que se lee una entrada hasta el final. */
export function registrarLecturaCompleta(
  estado: EstadoCofres,
  entradaId: string,
): { estado: EstadoCofres; llaveGanada: boolean } {
  if (estado.entradasLeidas.includes(entradaId)) {
    return { estado, llaveGanada: false };
  }
  return {
    estado: {
      ...estado,
      llaves: estado.llaves + 1,
      entradasLeidas: [...estado.entradasLeidas, entradaId],
    },
    llaveGanada: true,
  };
}

/** Entradas leídas de un bloque, de las que lo forman. */
export function leidasDeBloque(
  estado: EstadoCofres,
  entradaIdsDelBloque: readonly string[],
): number {
  return entradaIdsDelBloque.filter((id) => estado.entradasLeidas.includes(id)).length;
}

/**
 * El cofre de un bloque se desbloquea al leer todas sus entradas
 * hasta el final (o si ya se abrió en una visita anterior).
 */
export function cofreDesbloqueado(
  estado: EstadoCofres,
  bloqueId: string,
  entradaIdsDelBloque: readonly string[],
): boolean {
  if (estado.cofresAbiertos.includes(bloqueId)) return true;
  return (
    entradaIdsDelBloque.length > 0 &&
    leidasDeBloque(estado, entradaIdsDelBloque) === entradaIdsDelBloque.length
  );
}

/** +1 llave por visitar la Cueva, como mucho una al día. */
export function registrarVisitaCueva(
  estado: EstadoCofres,
  hoy: string,
): { estado: EstadoCofres; llaveGanada: boolean } {
  if (estado.ultimaVisitaCueva === hoy) return { estado, llaveGanada: false };
  return {
    estado: { ...estado, llaves: estado.llaves + 1, ultimaVisitaCueva: hoy },
    llaveGanada: true,
  };
}

/** Recompensas distintas conseguidas (sin contar duplicados). */
export function distintasObtenidas(estado: EstadoCofres): number {
  return RECOMPENSAS.filter((recompensa) => (estado.coleccion[recompensa.id] ?? 0) > 0).length;
}

/** Duplicados totales: copias extra por encima de la primera de cada una. */
export function duplicadosTotales(estado: EstadoCofres): number {
  return Object.entries(estado.coleccion).reduce((suma, [id, veces]) => {
    if (!recompensaPorId(id)) return suma;
    return suma + Math.max(0, veces - 1);
  }, 0);
}

/** Sanea un estado leído de localStorage (puede venir de otra versión). */
export function sanearEstado(valor: unknown): EstadoCofres {
  if (!valor || typeof valor !== 'object') return ESTADO_INICIAL;
  const bruto = valor as Record<string, unknown>;
  const listaTexto = (clave: string): string[] =>
    Array.isArray(bruto[clave])
      ? (bruto[clave] as unknown[]).filter((item): item is string => typeof item === 'string')
      : [];
  const coleccion: Record<string, number> = {};
  if (bruto['coleccion'] && typeof bruto['coleccion'] === 'object') {
    for (const [id, veces] of Object.entries(bruto['coleccion'] as Record<string, unknown>)) {
      if (recompensaPorId(id) && typeof veces === 'number' && veces > 0) {
        coleccion[id] = Math.floor(veces);
      }
    }
  }
  const entero = (clave: string): number => {
    const numero = bruto[clave];
    return typeof numero === 'number' && Number.isFinite(numero) && numero > 0
      ? Math.floor(numero)
      : 0;
  };
  return {
    llaves: entero('llaves'),
    cofresAbiertos: listaTexto('cofresAbiertos'),
    coleccion,
    // Migración: antes las leídas se guardaban como lecturasPremiadas.
    entradasLeidas: [
      ...new Set([...listaTexto('entradasLeidas'), ...listaTexto('lecturasPremiadas')]),
    ],
    ultimaVisitaCueva:
      typeof bruto['ultimaVisitaCueva'] === 'string' ? bruto['ultimaVisitaCueva'] : null,
    totalSorteos: entero('totalSorteos'),
  };
}
