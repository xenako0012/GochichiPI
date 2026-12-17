import type { EstadoOda } from '../oda-estado.service';

/**
 * Catálogo de los cofres de la Cueva (V14).
 *
 * Juego de colección sin dinero real: cada bloque completado de la
 * bitácora tiene un cofre que se abre una vez gratis, y el sorteo se
 * puede repetir gastando llaves que se ganan leyendo entradas hasta el
 * final o visitando la Cueva. Las probabilidades son fijas y se enseñan
 * en la interfaz tal cual están aquí:
 *
 *   común 60 % · rara 25 % · épica 10 % · legendaria 5 %
 *
 * Dentro de cada rareza, todas las recompensas tienen la misma
 * probabilidad. Los iconos son SVG originales dibujados por trazos
 * (path de 24×24) con la identidad azul marino/crema/rosa azulada/dorado.
 */

export type Rareza = 'comun' | 'rara' | 'epica' | 'legendaria';

export type TipoRecompensa = 'reliquia' | 'frase-oda' | 'expresion-oda' | 'insignia';

export interface InfoRareza {
  id: Rareza;
  nombre: string;
  /** Probabilidad en tanto por ciento (suman 100). */
  probabilidad: number;
  color: string;
  colorSuave: string;
  /** Cómo reacciona Oda al salir esta rareza. */
  reaccionOda: EstadoOda;
}

export const RAREZAS: readonly InfoRareza[] = [
  {
    id: 'comun',
    nombre: 'Común',
    probabilidad: 60,
    color: '#9db4e8',
    colorSuave: 'rgba(157, 180, 232, 0.18)',
    reaccionOda: 'respondiendo',
  },
  {
    id: 'rara',
    nombre: 'Rara',
    probabilidad: 25,
    color: '#63c7b2',
    colorSuave: 'rgba(99, 199, 178, 0.18)',
    reaccionOda: 'respondiendo',
  },
  {
    id: 'epica',
    nombre: 'Épica',
    probabilidad: 10,
    color: '#e79a86',
    colorSuave: 'rgba(231, 154, 134, 0.20)',
    reaccionOda: 'bien',
  },
  {
    id: 'legendaria',
    nombre: 'Legendaria',
    probabilidad: 5,
    color: '#e3ac55',
    colorSuave: 'rgba(227, 172, 85, 0.22)',
    reaccionOda: 'positivo',
  },
];

export function infoRareza(rareza: Rareza): InfoRareza {
  return RAREZAS.find((info) => info.id === rareza) ?? RAREZAS[0];
}

export interface Recompensa {
  id: string;
  nombre: string;
  rareza: Rareza;
  tipo: TipoRecompensa;
  /** Qué es / qué dice, en una frase. */
  descripcion: string;
  /** Trazo SVG original (viewBox 0 0 24 24, relleno currentColor). */
  icono: string;
  /** Solo expresiones de Oda: estado que se muestra al tocarla en la galería. */
  estadoOda?: EstadoOda;
}

export const ETIQUETA_TIPO: Record<TipoRecompensa, string> = {
  reliquia: 'Reliquia',
  'frase-oda': 'Frase de Oda',
  'expresion-oda': 'Expresión de Oda',
  insignia: 'Insignia de versión',
};

export const RECOMPENSAS: readonly Recompensa[] = [
  // ---- Comunes (60 %) ----
  {
    id: 'guijarro-del-claro',
    nombre: 'Guijarro del Claro',
    rareza: 'comun',
    tipo: 'reliquia',
    descripcion: 'Una piedrecita lisa del claro del bosque, tibia como si acabara de salir el sol.',
    icono: 'M4 16c0-4 4-8 8-8s8 3 8 7c0 3-3 5-8 5s-8-1-8-4Z',
  },
  {
    id: 'frase-lucecita',
    nombre: '«Cada página enciende una lucecita»',
    rareza: 'comun',
    tipo: 'frase-oda',
    descripcion: 'Oda lo dice bajito, como quien enciende las lámparas del archivo al anochecer.',
    icono: 'M4 5h16v10H9l-5 4V5Zm4 4h8v2H8V9Zm0 3.4h5.4V14H8v-1.6Z',
  },
  {
    id: 'insignia-v2',
    nombre: 'Insignia V2 · Consola retro',
    rareza: 'comun',
    tipo: 'insignia',
    descripcion: 'Por el día en que Gochichi se convirtió en RelicPocket y estrenó consola.',
    icono: 'M12 2l7 3v6c0 5-3 9-7 11-4-2-7-6-7-11V5l7-3Zm0 4.2L8.5 7.7V11c0 3.4 1.8 6.2 3.5 7.6 1.7-1.4 3.5-4.2 3.5-7.6V7.7L12 6.2Z',
  },
  {
    id: 'pluma-de-bitacora',
    nombre: 'Pluma de Bitácora',
    rareza: 'comun',
    tipo: 'reliquia',
    descripcion: 'La pluma con la que se escriben las entradas. Nunca se queda sin tinta azul marino.',
    icono: 'M20 4c-6 0-12 4-14 12l-2 4 4-2C16 16 20 10 20 4ZM7.2 16.8C8.6 11.6 12.4 7.8 17.6 6.4c-1.4 5.2-5.2 9-10.4 10.4Z',
  },
  {
    id: 'frase-tu-sitio',
    nombre: '«Guardo tu sitio entre estas páginas»',
    rareza: 'comun',
    tipo: 'frase-oda',
    descripcion: 'Oda deja una rosa azulada marcando la página, por si vuelves mañana.',
    icono: 'M5 3h14v18l-7-4.6L5 21V3Zm2.4 2.4v11.2L12 13.7l4.6 2.9V5.4H7.4Z',
  },
  {
    id: 'insignia-v9',
    nombre: 'Insignia V9 · El catálogo',
    rareza: 'comun',
    tipo: 'insignia',
    descripcion: 'Por el catálogo de minijuegos alcanzable con el pulgar, sin nada escondido.',
    icono: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Zm-7-7v3h3V6H6Zm9 0v3h3V6h-3ZM6 15v3h3v-3H6Zm9 0v3h3v-3h-3Z',
  },
  // ---- Raras (25 %) ----
  {
    id: 'rosa-azulada',
    nombre: 'Rosa Azulada de Oda',
    rareza: 'rara',
    tipo: 'reliquia',
    descripcion: 'La rosa del lazo de Oda, en miniatura y sin marchitarse jamás.',
    icono: 'M12 3a4.5 4.5 0 1 1-4.5 4.5A4.5 4.5 0 0 1 12 3Zm0 3a1.8 1.8 0 1 0 1.8 1.8A1.8 1.8 0 0 0 12 6Zm-1 6.4c-2.8.6-5.2 2.6-6 5.6 2.6.4 5.2-.8 6.7-3 .2 2.2 1.8 4 4 4.6.4-3-1.2-5.6-3.7-6.4L12 21l-1-8.6Z',
  },
  {
    id: 'oda-pulgar-arriba',
    nombre: 'Oda con pulgar arriba',
    rareza: 'rara',
    tipo: 'expresion-oda',
    descripcion: 'La expresión de «bien» de Oda, guardada para cuando la necesites. Tócala en la galería.',
    icono: 'M7 21v-9H4v9h3Zm1.5 0h7.2c.9 0 1.7-.6 2-1.5l1.6-5.4c.3-1.1-.5-2.1-1.6-2.1h-4l.9-4.2c.2-1.1-.6-2.1-1.7-2.3-1 0-1.9.7-2.2 1.7L8.5 12v9Z',
    estadoOda: 'bien',
  },
  {
    id: 'insignia-v8',
    nombre: 'Insignia V8 · Hexagonal',
    rareza: 'rara',
    tipo: 'insignia',
    descripcion: 'Por el ajedrez hexagonal de seis jugadores, el modo estrella multijugador.',
    icono: 'M12 2l8.5 5v10L12 22l-8.5-5V7L12 2Zm0 3.2L6.3 8.5v7L12 18.8l5.7-3.3v-7L12 5.2Zm0 3.1 3.4 2v3.4L12 15.7l-3.4-2V10.3L12 8.3Z',
  },
  {
    id: 'llave-de-sol',
    nombre: 'Llave de Sol del Archivo',
    rareza: 'rara',
    tipo: 'reliquia',
    descripcion: 'Abre la vitrina donde duermen las partituras de los minijuegos de ritmo.',
    icono: 'M14.5 3a4.5 4.5 0 1 0 4.4 5.6L21 6.5V3h-3.5v2.6l-1.9 1.9A4.5 4.5 0 0 0 14.5 3Zm0 3a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2ZM9.8 11.2 3 18v3h3l1.8-1.8v-2.4h2.4l1.6-1.6-2-2Z',
  },
  {
    id: 'frase-orgullosa',
    nombre: '«Estoy orgullosa de RelicPocket»',
    rareza: 'rara',
    tipo: 'frase-oda',
    descripcion: 'Oda, con las manos en el marco, mirando la bitácora entera de arriba abajo.',
    icono: 'M12 21s-7.5-4.6-9.3-9C1.3 8.6 3.4 5 6.8 5c2 0 3.9 1.1 5.2 2.9C13.3 6.1 15.2 5 17.2 5c3.4 0 5.5 3.6 4.1 7-1.8 4.4-9.3 9-9.3 9Z',
  },
  // ---- Épicas (10 %) ----
  {
    id: 'cometa-de-cometin',
    nombre: 'Cometa de Cometín',
    rareza: 'epica',
    tipo: 'reliquia',
    descripcion: 'Un cometa de bolsillo que dejó Cometín al pasar. Todavía brilla azul.',
    icono: 'M15.5 2.5a6 6 0 1 0 6 6 6 6 0 0 0-6-6Zm-3.4 8.9-9.6 9.6 2.8-.7 1 1-1.7 2.7 9.4-9.4a6 6 0 0 1-1.9-3.2Z',
  },
  {
    id: 'oda-ojos-estrella',
    nombre: 'Oda con ojos de estrella',
    rareza: 'epica',
    tipo: 'expresion-oda',
    descripcion: 'La expresión «positivo» de Oda, con sus palitos luminosos. Tócala en la galería.',
    icono: 'm12 2 2.6 6.2 6.7.6-5 4.5 1.5 6.6L12 16.4 6.2 19.9l1.5-6.6-5-4.5 6.7-.6L12 2Z',
    estadoOda: 'positivo',
  },
  {
    id: 'insignia-v14',
    nombre: 'Insignia V14 · La Cueva',
    rareza: 'epica',
    tipo: 'insignia',
    descripcion: 'Por el temario ordenado y esta misma Cueva de las Reliquias.',
    icono: 'M4 21V11a8 8 0 0 1 16 0v10h-4.6v-9a3.4 3.4 0 0 0-6.8 0v9H4Zm8-13.6 1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 13.4l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4L12 7.4Z',
  },
  // ---- Legendarias (5 %) ----
  {
    id: 'rosa-azul-eterna',
    nombre: 'Rosa Azul Eterna',
    rareza: 'legendaria',
    tipo: 'reliquia',
    descripcion: 'La reliquia mayor de la Cueva: la primera rosa azulada del archivo, dorada por el tiempo.',
    icono: 'M12 2a5 5 0 1 1-5 5 5 5 0 0 1 5-5Zm0 3.4a2 2 0 1 0 2 2 2 2 0 0 0-2-2ZM10.6 12C7.4 12.6 4.6 15 3.8 18.4c3 .5 6-.9 7.7-3.4.3 2.5 2.1 4.5 4.6 5.2.5-3.4-1.4-6.4-4.3-7.3L12 22l-1.4-10ZM3 3l1 2.4L6.4 6 4 7 3 9.4 2 7 .6 6 2 5.4 3 3Zm18 0 1 2.4L24.4 6 22 7l-1 2.4L20 7l-2.4-1L20 5.4 21 3Z',
  },
  {
    id: 'guardiana-de-la-cueva',
    nombre: 'Insignia dorada · Guardiana de la Cueva',
    rareza: 'legendaria',
    tipo: 'insignia',
    descripcion: 'Oda te nombra guardiana honoraria de la Cueva de las Reliquias. Con ceremonia y todo.',
    icono: 'M3 8l4.5 3L12 5l4.5 6L21 8l-1.8 10H4.8L3 8Zm2.4 12h13.2v2H5.4v-2ZM12 11.2l1 2 2.2.3-1.6 1.6.4 2.2-2-1-2 1 .4-2.2-1.6-1.6L11 13.2l1-2Z',
  },
];

export function recompensaPorId(id: string): Recompensa | undefined {
  return RECOMPENSAS.find((recompensa) => recompensa.id === id);
}

export function recompensasDeRareza(rareza: Rareza): readonly Recompensa[] {
  return RECOMPENSAS.filter((recompensa) => recompensa.rareza === rareza);
}

/** Coste en llaves de repetir el sorteo cuando ya no quedan cofres gratis. */
export const COSTE_REPETIR_LLAVES = 1;
