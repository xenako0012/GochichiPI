/**
 * Catálogo único de la bitácora de InicioBGC.
 *
 * Alimenta el temario lateral, el hero de cada entrada (titular, caja de
 * resumen y etiquetas), la navegación anterior/siguiente, la portada y la
 * Cueva de las Reliquias. El contenido completo de cada entrada sigue
 * viviendo en su página; aquí solo va el resumen de una o dos frases.
 */

export type SeccionId =
  | 'inicio'
  | 'cueva'
  | 'error'
  | 'v1'
  | 'v2'
  | 'v3'
  | 'v4'
  | 'v5'
  | 'v6'
  | 'v7'
  | 'v8'
  | 'party'
  | 'personajes'
  | 'v9'
  | 'v10'
  | 'v11'
  | 'v12'
  | 'v13'
  | 'v14';

export interface Bloque {
  id: string;
  nombre: string;
  descripcion: string;
  /** Color del arco y del punto del bloque (legible sobre el marino). */
  color: string;
  /** Fondo suave del arco en la Cueva. */
  colorSuave: string;
}

export interface Entrada {
  id: Exclude<SeccionId, 'inicio' | 'cueva' | 'error'>;
  /** Posición en el temario (1..16). */
  numero: number;
  /** Etiqueta corta: «V1», «Especial»… */
  version: string;
  titulo: string;
  /** Titular grande de la página de la entrada. */
  titular: string;
  ruta: string;
  bloqueId: string;
  /** Símbolo propio de la reliquia, encendido en la Cueva. */
  simbolo: string;
  /** Caja de resumen al inicio de la entrada. */
  resumen: string;
  etiquetas: readonly string[];
  fecha: string;
}

export const BLOQUES: readonly Bloque[] = [
  {
    id: 'origenes',
    nombre: 'Orígenes',
    descripcion: 'De la propuesta Gochichi a los primeros minijuegos con backend.',
    color: '#e3ac55',
    colorSuave: 'rgba(227, 172, 85, 0.20)',
  },
  {
    id: 'construccion',
    nombre: 'Construcción',
    descripcion: 'Seguridad, consola portátil, niveles y ajedrez hexagonal.',
    color: '#9db4e8',
    colorSuave: 'rgba(157, 180, 232, 0.20)',
  },
  {
    id: 'compartido',
    nombre: 'Multijugador y personajes',
    descripcion: 'Party con personas reales, sprites nuevos y catálogo alcanzable.',
    color: '#63c7b2',
    colorSuave: 'rgba(99, 199, 178, 0.20)',
  },
  {
    id: 'cierre',
    nombre: 'Cierre',
    descripcion: 'Responsive, amigos y eventos, y la documentación que se ordena.',
    color: '#e79a86',
    colorSuave: 'rgba(231, 154, 134, 0.20)',
  },
];

export const ENTRADAS: readonly Entrada[] = [
  {
    id: 'v1',
    numero: 1,
    version: 'V1',
    titulo: 'Gochichi, la propuesta',
    titular: 'Gochichi V1 · la mascota nace en papel',
    ruta: '/bitacora/gochichi-v1',
    bloqueId: 'origenes',
    simbolo: '✦',
    resumen:
      'La idea central del proyecto: una mascota virtual en una consola LCD de los 90, con su público, su MVP de 14 pantallas y las tecnologías propuestas antes de escribir una línea del juego.',
    etiquetas: ['mock-up UI/UX', 'consola LCD', '14 pantallas'],
    fecha: '3 de diciembre de 2026',
  },
  {
    id: 'v2',
    numero: 2,
    version: 'V2',
    titulo: 'RelicPocket y la consola retro',
    titular: 'RelicPocket V2 · nombre nuevo, consola retro',
    ruta: '/bitacora/relicpocket-v2',
    bloqueId: 'origenes',
    simbolo: '◆',
    resumen:
      'Gochichi se convierte en RelicPocket: landing, consola retro, MySQL y modo daltónico. La mascota deja de ser un dibujo y empieza a vivir en una pantalla.',
    etiquetas: ['landing', 'MySQL', 'daltonismo'],
    fecha: '10 de diciembre de 2026',
  },
  {
    id: 'v3',
    numero: 3,
    version: 'V3',
    titulo: 'El claro del bosque y el libro',
    titular: 'RelicPocket V3 · el claro del bosque y el libro de bolsillo',
    ruta: '/bitacora/relicpocket-v3',
    bloqueId: 'origenes',
    simbolo: '❀',
    resumen:
      'La mascota gana un hogar: el claro del bosque en /mascota y el libro de bolsillo en /libro, con Brotito, Orejitas y Cometín como primeras compañeras.',
    etiquetas: ['/mascota', '/libro', 'Brotito · Orejitas · Cometín'],
    fecha: '14 de diciembre de 2026',
  },
  {
    id: 'v4',
    numero: 4,
    version: 'V4',
    titulo: 'Backend, sprites y minijuegos',
    titular: 'RelicPocket V4 · backend, sprites y primeros minijuegos',
    ruta: '/bitacora/relicpocket-v4',
    bloqueId: 'origenes',
    simbolo: '♞',
    resumen:
      'MySQL y JWT por detrás, 17 sprites PNG por delante y los primeros minijuegos en el claro: salto, luces y memoria. El juego ya se juega y se guarda.',
    etiquetas: ['MySQL', 'JWT', 'minijuegos'],
    fecha: '15 de diciembre de 2026',
  },
  {
    id: 'v5',
    numero: 5,
    version: 'V5',
    titulo: 'Seguridad, persistencia y evoluciones',
    titular: 'RelicPocket V5 · seguridad, persistencia total y evoluciones',
    ruta: '/bitacora/relicpocket-v5',
    bloqueId: 'construccion',
    simbolo: '♛',
    resumen:
      'Fase 1: el .env expuesto sale del repo, todo se persiste en MySQL y las mascotas evolucionan — Florabrote, Arboris, Lunareja, Celestina, Astrolín y Cosmorion.',
    etiquetas: ['seguridad', 'persistencia MySQL', 'evoluciones'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v6',
    numero: 6,
    version: 'V6',
    titulo: 'Consola portátil y anti-trampas',
    titular: 'RelicPocket V6 · consola portátil aparte y recompensas honestas',
    ruta: '/bitacora/relicpocket-v6',
    bloqueId: 'construccion',
    simbolo: '⬢',
    resumen:
      'Fase 2: los minijuegos se mudan a una consola retro dedicada y las recompensas se validan en servidor, para que ningún resultado se invente en el navegador.',
    etiquetas: ['consola retro', 'anti-trampas', 'validación en servidor'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v7',
    numero: 7,
    version: 'V7',
    titulo: 'Arranque, niveles y Ajedrez Relic',
    titular: 'RelicPocket V7 · arranque reparado, niveles sin spam y Ajedrez Relic',
    ruta: '/bitacora/relicpocket-v7',
    bloqueId: 'construccion',
    simbolo: '♜',
    resumen:
      'Verificación de las fases 1 y 2, progresión que no se puede farmear mimando sin parar y el ajedrez clásico contra la máquina como modo tranquilo.',
    etiquetas: ['progresión', 'ajedrez clásico', 'MariaDB'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v8',
    numero: 8,
    version: 'V8',
    titulo: 'Ajedrez hexagonal para 6',
    titular: 'RelicPocket V8 · ajedrez hexagonal para 6 jugadores',
    ruta: '/bitacora/relicpocket-v8',
    bloqueId: 'construccion',
    simbolo: '⬣',
    resumen:
      'El modo estrella multijugador: tablero hexagonal, salón propio para seis jugadores, temporizador y bots para completar la mesa cuando falta gente.',
    etiquetas: ['hexagonal', '6 jugadores', 'salón'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'party',
    numero: 9,
    version: 'Especial',
    titulo: 'Party multijugador real',
    titular: 'Party multijugador real · la otra persona ya juega',
    ruta: '/bitacora/party-multijugador-real',
    bloqueId: 'compartido',
    simbolo: '⚑',
    resumen:
      'Corrección prioritaria: el party dejaba de jugar contra CPU disfrazada. Sesión autoritativa en Socket.IO y MySQL, probada con dos clientes y resultado compartido.',
    etiquetas: ['Socket.IO', 'sin CPU', 'dos clientes'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'personajes',
    numero: 10,
    version: 'Especial',
    titulo: 'Nuevos personajes',
    titular: 'Nuevos personajes · cada forma tiene su sprite',
    ruta: '/bitacora/nuevos-personajes',
    bloqueId: 'compartido',
    simbolo: '☾',
    resumen:
      'Rediseño de personajes con sprites simples pero bonitos, de consola portátil de los 2000: el pingüino azul Cometín → Astrolín → Cosmorion y sus compañeras.',
    etiquetas: ['sprites', 'Cometín', 'Brotito · Orejitas'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v9',
    numero: 11,
    version: 'V9',
    titulo: 'El catálogo ya existe',
    titular: 'RelicPocket V9 · el catálogo ya existe',
    ruta: '/bitacora/relicpocket-v9',
    bloqueId: 'compartido',
    simbolo: '✚',
    resumen:
      'Catálogo de minijuegos y navegación móvil: todo alcanzable con el pulgar, con récords y página 404 propia. Nada queda escondido en un rincón.',
    etiquetas: ['catálogo', 'navegación móvil', 'récords'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v10',
    numero: 12,
    version: 'V10',
    titulo: 'Pausa real y marcas ajenas fuera',
    titular: 'RelicPocket V10 · pausa de verdad y recompensas honestas',
    ruta: '/bitacora/relicpocket-v10',
    bloqueId: 'compartido',
    simbolo: '♪',
    resumen:
      'Pausa real en los 10 juegos, anti-trampas arcade con nonce en servidor y fuera las marcas ajenas: lo que se ve es de RelicPocket y lo que se gana, se gana.',
    etiquetas: ['pausa real', 'nonce', 'anti-trampas'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v11',
    numero: 13,
    version: 'V11',
    titulo: 'Responsive sin estirar',
    titular: 'RelicPocket V11 · nada se estira, todo cabe',
    ruta: '/bitacora/relicpocket-v11',
    bloqueId: 'cierre',
    simbolo: '▲',
    resumen:
      'Canvas con letterbox en teléfono, tablet y ordenador: la consola se adapta sin deformarse y las capturas antes/después lo demuestran pantalla a pantalla.',
    etiquetas: ['responsive', 'letterbox', 'antes / después'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v12',
    numero: 14,
    version: 'V12',
    titulo: 'Amigos y eventos reales',
    titular: 'RelicPocket V12 · amigos de verdad, eventos de verdad',
    ruta: '/bitacora/relicpocket-v12',
    bloqueId: 'cierre',
    simbolo: '❦',
    resumen:
      'Solicitudes de amistad, eventos cooperativos con progreso compartido y notificaciones, todo persistido en MySQL. La comunidad deja de ser decorado.',
    etiquetas: ['amigos', 'eventos cooperativos', 'notificaciones'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v13',
    numero: 15,
    version: 'V13',
    titulo: 'Papel, tinta y una rosa azul',
    titular: 'RelicPocket V13 · papel, tinta y una rosa azul',
    ruta: '/bitacora/relicpocket-v13',
    bloqueId: 'cierre',
    simbolo: '✧',
    resumen:
      'InicioBGC estrena identidad formal retro —azul marino, crema, rosa azulada y dorado— y Oda, la acompañante chibi de cinco expresiones que vive en su marco cuadrado.',
    etiquetas: ['identidad', 'Oda', 'formal retro'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v14',
    numero: 16,
    version: 'V14',
    titulo: 'Temario y Cueva de las Reliquias',
    titular: 'RelicPocket V14 · temario y Cueva de las Reliquias',
    ruta: '/bitacora/relicpocket-v14',
    bloqueId: 'cierre',
    simbolo: '♟',
    resumen:
      'La documentación se ordena como un temario: barra lateral con bloques y progreso, páginas crema con resumen e índice, y la Cueva de las Reliquias donde cada entrada enciende su símbolo.',
    etiquetas: ['temario', 'cueva', 'sin nav superior'],
    fecha: '17 de diciembre de 2026',
  },
];

export function bloqueDe(entrada: Entrada): Bloque {
  return BLOQUES.find((bloque) => bloque.id === entrada.bloqueId) ?? BLOQUES[0];
}

export function entradasDeBloque(bloqueId: string): readonly Entrada[] {
  return ENTRADAS.filter((entrada) => entrada.bloqueId === bloqueId);
}

export function entradaPorId(id: SeccionId): Entrada | undefined {
  return ENTRADAS.find((entrada) => entrada.id === id);
}
