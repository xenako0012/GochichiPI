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
  | 'v14'
  | 'v15'
  | 'v16'
  | 'v17'
  | 'v18';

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
  /** Posición en el temario (1..20). */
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
  /** Runa propia de la entrada: trazo SVG original (viewBox 0 0 24 24).
   *  Se enciende con brillo cuando la entrada se ha leído hasta el final. */
  runa: string;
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
    descripcion: 'Responsive, amigos y eventos, la documentación que se ordena, los avisos de colores, el inventario de pantallas, las nuevas apariencias y el chat de Ado.',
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
    runa: 'M12 3v18M5 7.5l14 9M19 7.5l-14 9',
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
    runa: 'M12 3l7 9-7 9-7-9Z M12 8v8',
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
    runa: 'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2',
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
    runa: 'M7 21V11l5-7 5 4v13M7 15.5h10M4.5 21h15',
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
    runa: 'M4 18 3 8l6 4 3-7 3 7 6-4-1 10Z M4 21h16',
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
    runa: 'M12 3l8 4.5v9L12 21l-8-4.5v-9Z M12 9v6',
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
    runa: 'M5 21h14M7 21V10M17 21V10M7 10V5h3v2.5h4V5h3v5M7 15h10',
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
    runa: 'M12 2.5 20 7v10l-8 4.5L4 17V7Z M12 7.5 16 10v4l-4 2.5L8 14v-4Z',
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
    runa: 'M6 21.5v-18M6 4.5h11l-3 4 3 4H6',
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
    runa: 'M19.5 15.5A8.5 8.5 0 1 1 8.5 4.5a7 7 0 0 0 11 11Z',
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
    runa: 'M5 5h14v14H5Z M12 8.5v7M8.5 12h7',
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
    runa: 'M9 18.5V6l10-2v11.5M9 18.5a3 2.6 0 1 1-6 0 3 2.6 0 1 1 6 0ZM19 15.5a3 2.6 0 1 1-6 0 3 2.6 0 1 1 6 0Z',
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
    runa: 'M12 4l9 16H3Z M12 10.5V16M12 18.2v.3',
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
    runa: 'M12 20s-7-4.4-7-9.8A4 4 0 0 1 12 7.6a4 4 0 0 1 7 2.6C19 15.6 12 20 12 20Z',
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
    runa: 'M12 12a2 2 0 1 1 2 2 4.2 4.2 0 1 1-4.2-4.2 7.4 7.4 0 1 1 7.4 7.4',
    resumen:
      'InicioBGC estrena identidad formal retro —azul marino, crema, rosa azulada y dorado— y Ado, la acompañante chibi de cinco expresiones que vive en su marco cuadrado.',
    etiquetas: ['identidad', 'Ado', 'formal retro'],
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
    runa: 'M5 21V12a7 7 0 0 1 14 0v9M3 21h18M12 11v5M9.5 13.5h5',
    resumen:
      'La documentación se ordena como un temario: barra lateral con bloques y progreso de lectura real, páginas crema con resumen e índice, y la Cueva de las Reliquias, donde leer cada entrada enciende su runa y completar un bloque desbloquea su cofre de recompensas coleccionables.',
    etiquetas: ['temario', 'cueva', 'runas y cofres'],
    fecha: '17 de diciembre de 2026',
  },
  {
    id: 'v15',
    numero: 17,
    version: 'V15',
    titulo: 'Avisos de colores en el juego',
    titular: 'RelicPocket V15 · el juego avisa en colores',
    ruta: '/bitacora/relicpocket-v15',
    bloqueId: 'cierre',
    simbolo: '✉',
    runa: 'M4 6h16v12H4Z M4 7l8 6 8-6M12 13v5',
    resumen:
      'El componente de avisos que nació en InicioBGC llega a GochichiPI: éxito verde, información azul, aviso amarillo y error rojo en login, compras, cuidados, amigos, salones y recompensas, con hover que aclara y escala y cierre accesible.',
    etiquetas: ['avisos de colores', 'Uiverse.io', 'accesibilidad'],
    fecha: '17 de diciembre de 2026',
  },
  {
    id: 'v16',
    numero: 18,
    version: 'V16',
    titulo: 'Inventario de pantallas y mapa',
    titular: 'RelicPocket V16 · catorce pantallas, un mapa',
    ruta: '/bitacora/relicpocket-v16',
    bloqueId: 'cierre',
    simbolo: '❖',
    runa: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5Z',
    resumen:
      'Cierre académico: las 14 pantallas reales del juego anotadas una a una —ruta, qué hace cada una y cómo se llega—, el mapa de navegación que las conecta y las capturas que faltaban (portada, huevo, intro, entrada consola, libro, mapa y 404) tomadas de la aplicación real.',
    etiquetas: ['14 pantallas', 'mapa de navegación', 'cierre académico'],
    fecha: '17 de diciembre de 2026',
  },
  {
    id: 'v17',
    numero: 19,
    version: 'V17',
    titulo: 'Nuevas apariencias y forma suprema',
    titular: 'RelicPocket V17 · nuevas apariencias y forma suprema',
    ruta: '/bitacora/relicpocket-v17',
    bloqueId: 'cierre',
    simbolo: '✿',
    runa: 'M4 18h16M5 18l-1.5-9L9 13l3-7 3 7 5.5-4L19 18M12 6v3',
    resumen:
      'Las tres especies cambian de apariencia: escarabajo verde para la línea de Brotito, conejo-flor rojo para la de Orejitas y medusa azul y violeta para la de Cometín, con una cuarta etapa suprema al nivel 10.',
    etiquetas: ['nuevas apariencias', 'etapa 4 suprema', 'evolución'],
    fecha: '17 de diciembre de 2026',
  },
  {
    id: 'v18',
    numero: 20,
    version: 'V18',
    titulo: 'Ado responde: su chat local',
    titular: 'RelicPocket V18 · Ado responde desde la bitácora',
    ruta: '/bitacora/relicpocket-v18',
    bloqueId: 'cierre',
    simbolo: '✎',
    runa: 'M4 5h16v11H9l-5 4V5Z M8 9.5h8M8 12.5h5',
    resumen:
      'Ado estrena chat en InicioBGC: al pulsar su marco se abre una conversación que responde solo desde una base de conocimiento escrita para el proyecto —22 temas con palabras clave, sin API ni conexión—, enlaza a la entrada que respalda cada respuesta y, si no sabe algo, lo dice con cara triste en vez de inventarlo.',
    etiquetas: ['chat de Ado', 'sin API', 'base de conocimiento'],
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
