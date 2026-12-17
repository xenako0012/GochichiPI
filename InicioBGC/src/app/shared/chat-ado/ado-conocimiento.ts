/**
 * Base de conocimiento local de Ado (V18).
 *
 * Ado responde SOLO desde estos temas, escritos para InicioBGC: sin API,
 * sin conexión y sin inventar. Cada tema lleva palabras clave (con
 * sinónimos y variantes), la respuesta en voz de Ado, la entrada de la
 * bitácora que la respalda («Lo cuento en la VX →») y la expresión que
 * pone al responder. Si ninguna coincidencia basta, chat-ado-logica usa
 * el fallback honesto de abajo.
 *
 * Origen: base preparada con Belén el 17 de diciembre de 2026
 * (19 temas) más saludo, gracias y el propio chat. Para enseñarle algo
 * nuevo a Ado basta añadir un tema aquí y su prueba en
 * chat-ado-logica.spec.ts.
 */
import type { EstadoOda } from '../oda-estado.service';

export interface TemaAdo {
  id: string;
  /** Pregunta canónica que el tema sabe responder. */
  pregunta: string;
  /** Palabras o frases clave; se comparan sin acentos ni mayúsculas. */
  palabrasClave: readonly string[];
  respuesta: string;
  /** Versión de la bitácora que respalda la respuesta («V8») o null. */
  entrada: string | null;
  expresion: EstadoOda;
}

export const SALUDO_ADO =
  '¡Hola! Soy Ado. Pregúntame por RelicPocket, los minijuegos, la Cueva o cualquier versión de la bitácora.';

export const PREGUNTAS_SUGERIDAS: readonly string[] = [
  '¿Qué es RelicPocket?',
  '¿Qué minijuegos hay?',
  '¿Cómo funciona el ajedrez de 6 jugadores?',
  '¿Cómo sube de nivel mi mascota?',
  '¿Qué es la Cueva de las Reliquias?',
  '¿Con qué tecnologías está hecho?',
];

export const FALLBACK_ADO: { respuesta: string; expresion: EstadoOda } = {
  respuesta:
    'Uy, eso no lo tengo en mi bitácora todavía. Puedo contarte qué es RelicPocket, sus 14 pantallas, los minijuegos, el ajedrez de 6, los cofres de la Cueva o con qué tecnologías está hecho. ¿Por dónde empezamos?',
  expresion: 'triste',
};

export const TEMAS_ADO: readonly TemaAdo[] = [
  {
    id: 'que-es-relicpocket',
    pregunta: '¿Qué es RelicPocket?',
    palabrasClave: [
      'que es',
      'juego',
      'mascota virtual',
      'de que va',
      'relicpocket',
      'gochichi',
      'de que trata',
      'en que consiste',
    ],
    respuesta:
      'RelicPocket es el juego de mascota virtual de Belén: cuidas a tu criatura, juegas minijuegos sola o con amigas y todo tu progreso se guarda de verdad en MySQL.',
    entrada: 'V2',
    expresion: 'bien',
  },
  {
    id: 'que-es-iniciobgc',
    pregunta: '¿Qué es InicioBGC?',
    palabrasClave: ['iniciobgc', 'esta web', 'bitacora', 'documentacion', 'pagina'],
    respuesta:
      'InicioBGC es mi casa: la bitácora donde Belén cuenta cada versión del proyecto, de la V1 a la última, con capturas reales. Yo vivo en el marco de la derecha.',
    entrada: 'V14',
    expresion: 'bien',
  },
  {
    id: 'autora',
    pregunta: '¿Quién lo ha hecho?',
    palabrasClave: [
      'autora',
      'belen',
      'quien lo ha hecho',
      'quien lo hizo',
      'creadora',
      'quien ha hecho',
      'quien creo',
      'creado',
      'desarrolladora',
      'quien lo creo',
    ],
    respuesta:
      'Lo ha hecho Belén Gutiérrez Castellano, estudiante de 2º de DAM en el CIFP Avilés. Es su proyecto académico, con plazo hasta febrero.',
    entrada: null,
    expresion: 'bien',
  },
  {
    id: 'tecnologias',
    pregunta: '¿Con qué tecnologías está hecho?',
    palabrasClave: [
      'tecnologias',
      'stack',
      'angular',
      'react',
      'mysql',
      'socket',
      'typescript',
      'express',
      'vite',
      'esta hecho',
      'hecho con',
      'lenguajes',
      'framework',
      'programado',
    ],
    respuesta:
      'El juego usa React, TypeScript y Vite, con backend en Express, MySQL y Socket.IO para el multijugador. InicioBGC, donde estamos, está en Angular.',
    entrada: 'V4',
    expresion: 'bien',
  },
  {
    id: 'especies-evoluciones',
    pregunta: '¿Qué especies hay y cómo evolucionan?',
    palabrasClave: [
      'especies',
      'personajes',
      'brotito',
      'orejitas',
      'cometin',
      'evolucion',
      'evoluciona',
      'transforma',
      'florabrote',
      'arboris',
      'lunareja',
      'celestina',
      'astrolin',
      'cosmorion',
      'evoluciones',
      'transformar',
      'etapas',
      'criaturas',
    ],
    respuesta:
      'Puedes empezar con Brotito, Orejitas o Cometín, y cada uno evoluciona al subir de nivel: Brotito → Florabrote → Arboris, Orejitas → Lunareja → Celestina y Cometín → Astrolín → Cosmorion. Y ojo, que están llegando nuevas apariencias —escarabajo, conejo-flor y medusa— con una forma suprema para cada línea.',
    entrada: 'V10',
    expresion: 'positivo',
  },
  {
    id: 'subir-de-nivel',
    pregunta: '¿Cómo sube de nivel mi mascota?',
    palabrasClave: [
      'nivel',
      'xp',
      'experiencia',
      'mimar',
      'cuidados',
      'subir',
      'progresion',
      'sube',
      'suben',
      'subiendo',
      'subir de nivel',
      'cuidar',
      'cuido',
      'cuidados diarios',
    ],
    respuesta:
      'Subes de nivel cuidando a tu mascota cuando lo necesita y jugando minijuegos. Ojo: mimarla sin parar no vale, los cuidados dan XP solo con necesidad real y hay tope diario. ¡Nada de trampas!',
    entrada: 'V7',
    expresion: 'bien',
  },
  {
    id: 'persistencia',
    pregunta: '¿Se guarda mi progreso?',
    palabrasClave: [
      'guardar',
      'guarda',
      'progreso',
      'persistencia',
      'base de datos',
      'guardado',
      'se guarda',
      'mi cuenta',
      'guardar progreso',
    ],
    respuesta:
      'Todo se guarda en MySQL: tu mascota, niveles, monedas, amigos y eventos. Si recargas o vuelves mañana, sigue ahí.',
    entrada: 'V12',
    expresion: 'bien',
  },
  {
    id: 'minijuegos',
    pregunta: '¿Qué minijuegos hay?',
    palabrasClave: [
      'minijuegos',
      'juegos',
      'catalogo',
      'spa',
      'caldero',
      'golf',
      'bufe',
      'mira fuera',
      'que juegos',
      'jugar a que',
    ],
    respuesta:
      'Hay un catálogo de minijuegos en ventana aparte, con la estética de la consola: entre otros Spa, ¡Mira Fuera!, Caldero Humeante, Bufé Frenético, Golf Espora-Bomba y el ajedrez.',
    entrada: 'V9',
    expresion: 'positivo',
  },
  {
    id: 'multijugador-real',
    pregunta: '¿El multijugador es real?',
    palabrasClave: [
      'multijugador',
      'jugar con amigas',
      'party',
      'sala',
      'codigo',
      'cpu',
      'personas reales',
      'jugar con amigos',
      'jugar juntas',
      'con personas',
      'en linea',
      'online',
      'modo party',
    ],
    respuesta:
      'El modo party es multijugador real: creas una sala, compartes el código y juegan personas de verdad, con la sesión controlada por el servidor. La CPU solo rellena plazas si la anfitriona lo marca.',
    entrada: 'V9',
    expresion: 'positivo',
  },
  {
    id: 'ajedrez-hexagonal',
    pregunta: '¿Cómo funciona el ajedrez de 6 jugadores?',
    palabrasClave: ['ajedrez', 'hexagonal', '6 jugadores', 'seis jugadores'],
    respuesta:
      '¡Mi favorito! Además del ajedrez clásico contra la máquina, hay un modo estrella: ajedrez hexagonal para 6 jugadores en la misma partida.',
    entrada: 'V8',
    expresion: 'positivo',
  },
  {
    id: 'amigos-eventos',
    pregunta: '¿Cómo funcionan los amigos y los eventos?',
    palabrasClave: [
      'amigos',
      'amigas',
      'eventos',
      'solicitudes',
      'cooperativo',
      'anado',
      'anadir',
      'agregar',
      'agrega',
      'solicitud',
      'lista de amigos',
      'buscar amigas',
    ],
    respuesta:
      'Puedes buscar amigas, enviar y aceptar solicitudes, ver su mascota real y participar en eventos cooperativos con recompensa, todo guardado en MySQL.',
    entrada: 'V12',
    expresion: 'bien',
  },
  {
    id: 'pausa-anti-trampas',
    pregunta: '¿Hay pausa y anti-trampas?',
    palabrasClave: ['pausa', 'trampas', 'anti trampas', 'anticheat', 'hacer trampas', 'trampear'],
    respuesta:
      'Los minijuegos tienen pausa real y protecciones anti-trampas: pausar no sirve para ganar ventaja.',
    entrada: 'V10',
    expresion: 'bien',
  },
  {
    id: 'cueva',
    pregunta: '¿Qué es la Cueva de las Reliquias?',
    palabrasClave: ['cueva', 'reliquias', 'guardiana', 'llama cosmica'],
    respuesta:
      'La Cueva es la vista oscura de la bitácora, con arcos y una tarjeta por versión. La guarda la criatura de llama cósmica.',
    entrada: 'V14',
    expresion: 'positivo',
  },
  {
    id: 'cofres-llaves-runas',
    pregunta: '¿Cómo funcionan los cofres, las llaves y las runas?',
    palabrasClave: [
      'cofres',
      'cofre',
      'llaves',
      'llave',
      'runas',
      'runa',
      'gambling',
      'recompensas',
      'probabilidades',
      'sorteo',
      'legendaria',
    ],
    respuesta:
      'Al leer una entrada hasta el final se enciende su runa y ganas una llave. Al completar un bloque se desbloquea su cofre: el sorteo tiene probabilidades visibles (común 60 %, rara 25 %, épica 10 %, legendaria 5 %) y 16 recompensas coleccionables. Sin dinero real, solo vicio sano.',
    entrada: 'V14',
    expresion: 'positivo',
  },
  {
    id: 'avisos-colores',
    pregunta: '¿Qué significan los avisos de colores?',
    palabrasClave: [
      'avisos',
      'aviso',
      'errores',
      'colores',
      'notificaciones',
      'mal rellenado',
      'alerta',
      'alertas',
    ],
    respuesta:
      'Los avisos tienen cuatro colores: verde si algo sale bien, azul para información, amarillo si falta algo y rojo si hay un error, como repetir un sorteo sin llaves. También están en el juego.',
    entrada: 'V15',
    expresion: 'bien',
  },
  {
    id: 'quien-es-ado',
    pregunta: '¿Quién es Ado?',
    palabrasClave: ['ado', 'quien eres', 'acompanante', 'tu nombre'],
    respuesta:
      '¡Soy yo! Ado, la acompañante de InicioBGC. Vivo en el marco cuadrado, reacciono a lo que pasa en la web y ahora también respondo preguntas sobre el proyecto.',
    entrada: 'V18',
    expresion: 'positivo',
  },
  {
    id: 'navegar-bitacora',
    pregunta: '¿Cómo navego por la bitácora?',
    palabrasClave: [
      'temario',
      'buscar',
      'buscador',
      'entradas',
      'versiones',
      'navegar',
      'indice',
      'encontrar',
      'donde esta',
      'navego',
      'navegar',
      'navego por la bitacora',
    ],
    respuesta:
      'A la izquierda tienes el temario por bloques con buscador, y cada entrada trae resumen e índice «En esta página». Sin nav superior: todo está en el lateral.',
    entrada: 'V14',
    expresion: 'bien',
  },
  {
    id: 'inventario-pantallas',
    pregunta: '¿Cuántas pantallas tiene el juego?',
    palabrasClave: [
      'pantallas',
      'cuantas pantallas',
      'inventario',
      'mapa de navegacion',
      'navegacion del juego',
      'rutas',
    ],
    respuesta:
      '¡14 pantallas reales! Portada, selección de huevo, intro, entrada a la consola, el claro, el libro, los salones, el mapa, el catálogo de minijuegos, la consola de cada minijuego, los dos ajedreces, la sala party y la página 404. En la V16 están todas anotadas con su mapa de navegación.',
    entrada: 'V16',
    expresion: 'positivo',
  },
  {
    id: 'nuevas-apariencias',
    pregunta: '¿Qué son las nuevas apariencias?',
    palabrasClave: [
      'nuevas apariencias',
      'apariencias nuevas',
      'escarabajo',
      'conejo-flor',
      'conejo flor',
      'medusa',
      'suprema',
      'forma suprema',
      'animaciones',
      'animacion',
      'tablet',
      'apariencias',
    ],
    respuesta:
      'Belén está renovando el aspecto de las tres líneas: escarabajo, conejo-flor mitad polilla y medusa, cada una con su forma intermedia, final y una suprema nueva. Las animaciones las está haciendo ella en su tablet, así que pronto se moverán con su propio estilo.',
    entrada: 'V17',
    expresion: 'positivo',
  },
  {
    id: 'saludo',
    pregunta: 'Hola',
    palabrasClave: [
      'hola',
      'buenas',
      'buenos dias',
      'buenas tardes',
      'buenas noches',
      'hey',
      'saludos',
    ],
    respuesta:
      '¡Hola! Qué alegría verte por la bitácora. Pregúntame por RelicPocket, los minijuegos, la Cueva o cualquier versión, y te lo cuento desde mis páginas.',
    entrada: null,
    expresion: 'bien',
  },
  {
    id: 'gracias',
    pregunta: 'Gracias',
    palabrasClave: ['gracias', 'muchas gracias', 'mil gracias'],
    respuesta:
      '¡De nada! Para eso vivo en este marco. Si te queda otra duda del proyecto, dispara.',
    entrada: null,
    expresion: 'positivo',
  },
  {
    id: 'chat-local',
    pregunta: '¿Cómo funciona tu chat?',
    palabrasClave: [
      'chat',
      'como funcionas',
      'como respondes',
      'inteligencia artificial',
      'eres una ia',
      'sin internet',
      'api',
      'hablar contigo',
      'preguntarte',
      'consultar la web',
    ],
    respuesta:
      'Mi chat es local y sin trucos: respondo solo desde la base de preguntas que Belén y Yan escribieron para mí, sin API ni conexión. Si algo no está en mi bitácora, lo digo y no me lo invento.',
    entrada: 'V18',
    expresion: 'positivo',
  },
];
