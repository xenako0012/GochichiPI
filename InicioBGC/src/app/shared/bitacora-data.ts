/**
 * Catálogo único de la bitácora de InicioBGC.
 *
 * Alimenta la portada de información (últimas actualizaciones y lista
 * completa por bloques), el hero de cada entrada (titular, caja de
 * resumen y etiquetas) y la navegación anterior/siguiente. El contenido
 * completo de cada entrada sigue viviendo en su página; aquí solo va el
 * resumen de una o dos frases.
 */

export type SeccionId =
  | 'inicio'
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
  | 'v18'
  | 'v19'
  | 'v20'
  | 'v21'
  | 'v22'
  | 'v23';

/**
 * Etapa = versión grande (X). Debajo cuelgan sus funcionalidades (X.Y)
 * y los arreglos de cada una (X.Y.Z). Criterio desde la reacomodación
 * (versión 7): X es un cambio de etapa, X.Y una funcionalidad nueva
 * dentro de la etapa y X.Y.Z un cambio pequeño o arreglo. Cada entrada
 * conserva su PR y su ruta; solo cambia cómo se numera y se agrupa.
 */
export interface Etapa {
  /** Número de la versión grande: «1»…«8». */
  numero: string;
  nombre: string;
  descripcion: string;
  /** Color del punto de la etapa en la lista de actualizaciones. */
  color: string;
}

export interface Entrada {
  id: Exclude<SeccionId, 'inicio' | 'error'>;
  /** Posición en la bitácora (1..24). */
  numero: number;
  /** Versión jerárquica: «4» etapa, «4.7» funcionalidad, «4.7.1» arreglo. */
  version: string;
  /** Numeración anterior a la reacomodación de la 7 («V14», «Especial»). */
  antes: string;
  titulo: string;
  /** Titular grande de la página de la entrada. */
  titular: string;
  ruta: string;
  /** Caja de resumen al inicio de la entrada. */
  resumen: string;
  etiquetas: readonly string[];
  fecha: string;
}

export const ETAPAS: readonly Etapa[] = [
  {
    numero: '1',
    nombre: 'La propuesta',
    descripcion: 'Gochichi en papel: la mascota, el mock-up de 14 pantallas y la paleta LCD.',
    color: '#b97f26',
  },
  {
    numero: '2',
    nombre: 'Nace RelicPocket',
    descripcion: 'Nombre nuevo, consola retro dorada, landing y MySQL.',
    color: '#2e7d68',
  },
  {
    numero: '3',
    nombre: 'El claro y el libro',
    descripcion: 'La mascota gana un hogar y el libro de bolsillo.',
    color: '#3f9d7a',
  },
  {
    numero: '4',
    nombre: 'El juego completo',
    descripcion:
      'Backend con MySQL y minijuegos, y debajo sus mejoras: seguridad, consola, progresión, ajedrez hexagonal, party real, personajes, catálogo, amigos y eventos.',
    color: '#8a5f1c',
  },
  {
    numero: '5',
    nombre: 'La documentación se ordena',
    descripcion: 'Identidad propia, temario y Cueva, avisos de colores e inventario de pantallas.',
    color: '#4c8a6d',
  },
  {
    numero: '6',
    nombre: 'Nuevas apariencias',
    descripcion: 'Escarabajo, conejo-flor y medusa con forma suprema, y el chat local de la acompañante.',
    color: '#c2503e',
  },
  {
    numero: '7',
    nombre: 'Página de información y Yan',
    descripcion:
      'InicioBGC simple, sin gamificación, con Yan respondiendo desde la bitácora, y la fruta del juego limpia y sin estirar.',
    color: '#b97f26',
  },
  {
    numero: '8',
    nombre: 'El poblado pixel art',
    descripcion:
      'Pueblo de consola portátil con tiles, casas aún cerradas y colisiones, y las criaturas en pixel art animado de 3 etapas.',
    color: '#2f6fb2',
  },
  {
    numero: '9',
    nombre: 'La aldea granja',
    descripcion:
      'El poblado gana cultivos y una oveja con pixel art CC0 de Kenney acreditado en Créditos, día y noche, y Vida Aldea: cultivo, pesca, interior, eventos y NPC.',
    color: '#4c9143',
  },
];

export const ENTRADAS: readonly Entrada[] = [
  {
    id: 'v1',
    numero: 1,
    version: '1',
    antes: 'V1',
    titulo: 'Gochichi, la propuesta',
    titular: 'Gochichi 1 · la mascota nace en papel',
    ruta: '/bitacora/gochichi-v1',
    resumen:
      'La idea central del proyecto: una mascota virtual en una consola LCD de los 90, con su público, su MVP de 14 pantallas y las tecnologías propuestas antes de escribir una línea del juego.',
    etiquetas: ['mock-up UI/UX', 'consola LCD', '14 pantallas'],
    fecha: '3 de diciembre de 2026',
  },
  {
    id: 'v2',
    numero: 2,
    version: '2',
    antes: 'V2',
    titulo: 'RelicPocket y la consola retro',
    titular: 'RelicPocket 2 · nombre nuevo, consola retro',
    ruta: '/bitacora/relicpocket-v2',
    resumen:
      'Gochichi se convierte en RelicPocket: landing, consola retro, MySQL y modo daltónico. La mascota deja de ser un dibujo y empieza a vivir en una pantalla.',
    etiquetas: ['landing', 'MySQL', 'daltonismo'],
    fecha: '10 de diciembre de 2026',
  },
  {
    id: 'v3',
    numero: 3,
    version: '3',
    antes: 'V3',
    titulo: 'El claro del bosque y el libro',
    titular: 'RelicPocket 3 · el claro del bosque y el libro de bolsillo',
    ruta: '/bitacora/relicpocket-v3',
    resumen:
      'La mascota gana un hogar: el claro del bosque en /mascota y el libro de bolsillo en /libro, con Brotito, Orejitas y Cometín como primeras compañeras.',
    etiquetas: ['/mascota', '/libro', 'Brotito · Orejitas · Cometín'],
    fecha: '14 de diciembre de 2026',
  },
  {
    id: 'v4',
    numero: 4,
    version: '4',
    antes: 'V4',
    titulo: 'Backend, sprites y minijuegos',
    titular: 'RelicPocket 4 · backend, sprites y primeros minijuegos',
    ruta: '/bitacora/relicpocket-v4',
    resumen:
      'MySQL y JWT por detrás, 17 sprites PNG por delante y los primeros minijuegos en el claro: salto, luces y memoria. El juego ya se juega y se guarda.',
    etiquetas: ['MySQL', 'JWT', 'minijuegos'],
    fecha: '15 de diciembre de 2026',
  },
  {
    id: 'v5',
    numero: 5,
    version: '4.1',
    antes: 'V5',
    titulo: 'Seguridad, persistencia y evoluciones',
    titular: 'RelicPocket 4.1 · seguridad, persistencia total y evoluciones',
    ruta: '/bitacora/relicpocket-v5',
    resumen:
      'Fase 1: el .env expuesto sale del repo, todo se persiste en MySQL y las mascotas evolucionan — Florabrote, Arboris, Lunareja, Celestina, Astrolín y Cosmorion.',
    etiquetas: ['seguridad', 'persistencia MySQL', 'evoluciones'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v6',
    numero: 6,
    version: '4.2',
    antes: 'V6',
    titulo: 'Consola portátil y anti-trampas',
    titular: 'RelicPocket 4.2 · consola portátil aparte y recompensas honestas',
    ruta: '/bitacora/relicpocket-v6',
    resumen:
      'Fase 2: los minijuegos se mudan a una consola retro dedicada y las recompensas se validan en servidor, para que ningún resultado se invente en el navegador.',
    etiquetas: ['consola retro', 'anti-trampas', 'validación en servidor'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v7',
    numero: 7,
    version: '4.3',
    antes: 'V7',
    titulo: 'Arranque, niveles y Ajedrez Relic',
    titular: 'RelicPocket 4.3 · arranque reparado, niveles sin spam y Ajedrez Relic',
    ruta: '/bitacora/relicpocket-v7',
    resumen:
      'Verificación de las fases 1 y 2, progresión que no se puede farmear mimando sin parar y el ajedrez clásico contra la máquina como modo tranquilo.',
    etiquetas: ['progresión', 'ajedrez clásico', 'MariaDB'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v8',
    numero: 8,
    version: '4.4',
    antes: 'V8',
    titulo: 'Ajedrez hexagonal para 6',
    titular: 'RelicPocket 4.4 · ajedrez hexagonal para 6 jugadores',
    ruta: '/bitacora/relicpocket-v8',
    resumen:
      'El modo estrella multijugador: tablero hexagonal, salón propio para seis jugadores, temporizador y bots para completar la mesa cuando falta gente.',
    etiquetas: ['hexagonal', '6 jugadores', 'salón'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'party',
    numero: 9,
    version: '4.5',
    antes: 'Especial',
    titulo: 'Party multijugador real',
    titular: 'Party multijugador real · la otra persona ya juega',
    ruta: '/bitacora/party-multijugador-real',
    resumen:
      'Corrección prioritaria: el party dejaba de jugar contra CPU disfrazada. Sesión autoritativa en Socket.IO y MySQL, probada con dos clientes y resultado compartido.',
    etiquetas: ['Socket.IO', 'sin CPU', 'dos clientes'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'personajes',
    numero: 10,
    version: '4.6',
    antes: 'Especial',
    titulo: 'Nuevos personajes',
    titular: 'Nuevos personajes · cada forma tiene su sprite',
    ruta: '/bitacora/nuevos-personajes',
    resumen:
      'Rediseño de personajes con sprites simples pero bonitos, de consola portátil de los 2000: el pingüino azul Cometín → Astrolín → Cosmorion y sus compañeras.',
    etiquetas: ['sprites', 'Cometín', 'Brotito · Orejitas'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v9',
    numero: 11,
    version: '4.7',
    antes: 'V9',
    titulo: 'El catálogo ya existe',
    titular: 'RelicPocket 4.7 · el catálogo ya existe',
    ruta: '/bitacora/relicpocket-v9',
    resumen:
      'Catálogo de minijuegos y navegación móvil: todo alcanzable con el pulgar, con récords y página 404 propia. Nada queda escondido en un rincón.',
    etiquetas: ['catálogo', 'navegación móvil', 'récords'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v10',
    numero: 12,
    version: '4.7.1',
    antes: 'V10',
    titulo: 'Pausa real y marcas ajenas fuera',
    titular: 'RelicPocket 4.7.1 · pausa de verdad y recompensas honestas',
    ruta: '/bitacora/relicpocket-v10',
    resumen:
      'Pausa real en los 10 juegos, anti-trampas arcade con nonce en servidor y fuera las marcas ajenas: lo que se ve es de RelicPocket y lo que se gana, se gana.',
    etiquetas: ['pausa real', 'nonce', 'anti-trampas'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v11',
    numero: 13,
    version: '4.7.2',
    antes: 'V11',
    titulo: 'Responsive sin estirar',
    titular: 'RelicPocket 4.7.2 · nada se estira, todo cabe',
    ruta: '/bitacora/relicpocket-v11',
    resumen:
      'Canvas con letterbox en teléfono, tablet y ordenador: la consola se adapta sin deformarse y las capturas antes/después lo demuestran pantalla a pantalla.',
    etiquetas: ['responsive', 'letterbox', 'antes / después'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v12',
    numero: 14,
    version: '4.8',
    antes: 'V12',
    titulo: 'Amigos y eventos reales',
    titular: 'RelicPocket 4.8 · amigos de verdad, eventos de verdad',
    ruta: '/bitacora/relicpocket-v12',
    resumen:
      'Solicitudes de amistad, eventos cooperativos con progreso compartido y notificaciones, todo persistido en MySQL. La comunidad deja de ser decorado.',
    etiquetas: ['amigos', 'eventos cooperativos', 'notificaciones'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v13',
    numero: 15,
    version: '5',
    antes: 'V13',
    titulo: 'Papel, tinta y una rosa azul',
    titular: 'RelicPocket 5 · papel, tinta y una rosa azul',
    ruta: '/bitacora/relicpocket-v13',
    resumen:
      'InicioBGC estrena identidad formal retro —azul marino, crema, rosa azulada y dorado— y Ado, la acompañante chibi de cinco expresiones que vive en su marco cuadrado.',
    etiquetas: ['identidad', 'Ado', 'formal retro'],
    fecha: '16 de diciembre de 2026',
  },
  {
    id: 'v14',
    numero: 16,
    version: '5.1',
    antes: 'V14',
    titulo: 'Temario y Cueva de las Reliquias',
    titular: 'RelicPocket 5.1 · temario y Cueva de las Reliquias',
    ruta: '/bitacora/relicpocket-v14',
    resumen:
      'La documentación se ordena como un temario: barra lateral con bloques y progreso de lectura real, páginas crema con resumen e índice, y la Cueva de las Reliquias, donde leer cada entrada enciende su runa y completar un bloque desbloquea su cofre de recompensas coleccionables.',
    etiquetas: ['temario', 'cueva', 'runas y cofres'],
    fecha: '17 de diciembre de 2026',
  },
  {
    id: 'v15',
    numero: 17,
    version: '5.2',
    antes: 'V15',
    titulo: 'Avisos de colores en el juego',
    titular: 'RelicPocket 5.2 · el juego avisa en colores',
    ruta: '/bitacora/relicpocket-v15',
    resumen:
      'El componente de avisos que nació en InicioBGC llega a GochichiPI: éxito verde, información azul, aviso amarillo y error rojo en login, compras, cuidados, amigos, salones y recompensas, con hover que aclara y escala y cierre accesible.',
    etiquetas: ['avisos de colores', 'Uiverse.io', 'accesibilidad'],
    fecha: '17 de diciembre de 2026',
  },
  {
    id: 'v16',
    numero: 18,
    version: '5.3',
    antes: 'V16',
    titulo: 'Inventario de pantallas y mapa',
    titular: 'RelicPocket 5.3 · catorce pantallas, un mapa',
    ruta: '/bitacora/relicpocket-v16',
    resumen:
      'Cierre académico: las 14 pantallas reales del juego anotadas una a una —ruta, qué hace cada una y cómo se llega—, el mapa de navegación que las conecta y las capturas que faltaban (portada, huevo, intro, entrada consola, libro, mapa y 404) tomadas de la aplicación real.',
    etiquetas: ['14 pantallas', 'mapa de navegación', 'cierre académico'],
    fecha: '17 de diciembre de 2026',
  },
  {
    id: 'v17',
    numero: 19,
    version: '6',
    antes: 'V17',
    titulo: 'Nuevas apariencias y forma suprema',
    titular: 'RelicPocket 6 · nuevas apariencias y forma suprema',
    ruta: '/bitacora/relicpocket-v17',
    resumen:
      'Las tres especies cambian de apariencia: escarabajo verde para la línea de Brotito, conejo-flor rojo para la de Orejitas y medusa azul y violeta para la de Cometín, con una cuarta etapa suprema al nivel 10.',
    etiquetas: ['nuevas apariencias', 'etapa 4 suprema', 'evolución'],
    fecha: '17 de diciembre de 2026',
  },
  {
    id: 'v18',
    numero: 20,
    version: '6.1',
    antes: 'V18',
    titulo: 'Ado responde: su chat local',
    titular: 'RelicPocket 6.1 · Ado responde desde la bitácora',
    ruta: '/bitacora/relicpocket-v18',
    resumen:
      'Ado estrena chat en InicioBGC: al pulsar su marco se abre una conversación que responde solo desde una base de conocimiento escrita para el proyecto —22 temas con palabras clave, sin API ni conexión—, enlaza a la entrada que respalda cada respuesta y, si no sabe algo, lo dice con cara triste en vez de inventarlo.',
    etiquetas: ['chat de Ado', 'sin API', 'base de conocimiento'],
    fecha: '17 de diciembre de 2026',
  },
  {
    id: 'v19',
    numero: 21,
    version: '7',
    antes: 'Nueva',
    titulo: 'Página de información y Yan responde',
    titular: 'RelicPocket 7 · InicioBGC se reacomoda: información simple y Yan',
    ruta: '/bitacora/relicpocket-v19',
    resumen:
      'InicioBGC deja de ser un temario con Cueva, cofres y runas y pasa a ser la página de información simple de RelicPocket: qué es el juego, sus actualizaciones de la 1 a la 7 legibles con sus capturas, el inventario de pantallas y el mapa a un toque, y Yan —el gato blanco de las gafas rojas— respondiendo en el chat local «Pregúntale a Yan», sin API y sin inventar.',
    etiquetas: ['página de información', 'Yan', 'chat local'],
    fecha: '18 de diciembre de 2026',
  },
  {
    id: 'v20',
    numero: 22,
    version: '7.1',
    antes: 'Nueva',
    titulo: 'La fruta, limpia y sin estirar',
    titular: 'RelicPocket 7.1 · la fruta, limpia y sin estirar',
    ruta: '/bitacora/relicpocket-v20',
    resumen:
      'La baya y el pastelito traían restos de otra imagen pegados y sin recortar, la fruta de Recolección se estiraba a cuadrado y, con sesión iniciada, el libro enseñaba emojis en vez de los sprites de comida. Todo limpio: sprites recortados con su proporción en el libro, el bufé y Recolección.',
    etiquetas: ['sprites de comida', 'proporción natural', 'libro'],
    fecha: '18 de diciembre de 2026',
  },
  {
    id: 'v21',
    numero: 23,
    version: '8',
    antes: 'Nueva',
    titulo: 'El poblado pixel art y las criaturas animadas',
    titular: 'RelicPocket 8 · el poblado pixel art y las criaturas animadas',
    ruta: '/bitacora/relicpocket-v21',
    resumen:
      'El poblado se rehace como pueblo de consola portátil: tiles de hierba, caminos con losas, farolas, fuente y tres casas nuevas aún cerradas que avisan con cariño al tocar a su puerta, con colisiones, caminar animado y otras jugadoras interpoladas con su nombre. Las criaturas pasan al pixel art animado de 4 fotogramas de Belén, en 3 etapas con la suprema al nivel 6.',
    etiquetas: ['poblado pixel art', 'casas cerradas', 'animaciones'],
    fecha: '18 de diciembre de 2026',
  },
  {
    id: 'v22',
    numero: 24,
    version: '8.1',
    antes: 'Nueva',
    titulo: 'Las casas, de la misma rama pixel art',
    titular: 'RelicPocket 8.1 · las casas, de la misma rama pixel art',
    ruta: '/bitacora/relicpocket-v22',
    resumen:
      'Todas las casas del poblado salen ahora del mismo dibujante pixel art —tejado a dos aguas con tejas, chimenea, vigas y zócalo de piedra; solo cambia el color—, el huerto queda entero junto a Tu Casa sin que la casa se vea encima, y todo lo que tiene altura se dibuja ordenado por profundidad: quien está detrás queda tapado y quien está delante tapa.',
    etiquetas: ['casas pixel art', 'capas por profundidad', 'huerto'],
    fecha: '18 de diciembre de 2026',
  },

  {
    id: 'v23',
    numero: 25,
    version: '9',
    antes: 'Nueva',
    titulo: 'La aldea granja, de día y de noche',
    titular: 'RelicPocket 9 · la aldea granja, de día y de noche',
    ruta: '/bitacora/relicpocket-v23',
    resumen:
      'El poblado se acerca a una aldea granja de día y de noche, con pixel art CC0 de Kenney en Créditos y Vida Aldea adaptada de la mini web Aldea Bruma de Gemini: cultivo en MySQL, pesca, interior editable, eventos por fecha y NPC con diálogo, solo con las animaciones necesarias y sin vídeo.',
    etiquetas: ['aldea granja', 'día y noche', 'créditos CC0'],
    fecha: '31 de diciembre de 2026',
  },

];

export function etapaDe(entrada: Entrada): Etapa {
  const numero = entrada.version.split('.')[0];
  return ETAPAS.find((etapa) => etapa.numero === numero) ?? ETAPAS[0];
}

export function entradasDeEtapa(numeroEtapa: string): readonly Entrada[] {
  return ENTRADAS.filter((entrada) => entrada.version.split('.')[0] === numeroEtapa);
}

/** Nivel jerárquico: 1 = etapa (X), 2 = funcionalidad (X.Y), 3 = arreglo (X.Y.Z). */
export function nivelDe(entrada: Entrada): number {
  return entrada.version.split('.').length;
}

export function entradaPorId(id: SeccionId): Entrada | undefined {
  return ENTRADAS.find((entrada) => entrada.id === id);
}
