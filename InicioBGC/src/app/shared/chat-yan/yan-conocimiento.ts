/**
 * Base de conocimiento local de Yan (versión 7).
 *
 * Yan responde SOLO desde estos temas, escritos para InicioBGC: sin
 * API, sin conexión y sin inventar. Cada tema lleva palabras clave
 * (con sinónimos y variantes), la respuesta en voz de Yan —el gato
 * blanco de las gafas rojas—, la actualización que la respalda con la
 * numeración jerárquica («Lo cuento en la 4.4 →») y el estado que
 * pone al responder. Si ninguna coincidencia basta, chat-yan-logica
 * usa el fallback honesto de abajo.
 *
 * Origen: la base preparada con Belén para el chat local de la 6.1,
 * reescrita en voz de Yan y con los enlaces a la nueva numeración en
 * la reacomodación de la 7. Para enseñarle algo nuevo a Yan basta
 * añadir un tema aquí y su prueba en chat-yan-logica.spec.ts.
 */
import type { EstadoYan } from '../yan-estado.service';

export interface TemaYan {
  id: string;
  /** Pregunta canónica que el tema sabe responder. */
  pregunta: string;
  /** Palabras o frases clave; se comparan sin acentos ni mayúsculas. */
  palabrasClave: readonly string[];
  respuesta: string;
  /** Versión jerárquica que respalda la respuesta («4.4») o null. */
  entrada: string | null;
  expresion: EstadoYan;
}

export const SALUDO_YAN =
  '¡Miau! Soy Yan, el gato de las gafas rojas. Pregúntame por RelicPocket, los minijuegos, las pantallas o cualquier versión y te lo cuento desde la bitácora.';

export const PREGUNTAS_SUGERIDAS: readonly string[] = [
  '¿Qué es RelicPocket?',
  '¿Qué minijuegos hay?',
  '¿Cómo funciona el ajedrez de 6 jugadores?',
  '¿Cómo sube de nivel mi mascota?',
  '¿Cuántas pantallas tiene el juego?',
  '¿Cómo van las versiones?',
];

export const FALLBACK_YAN: { respuesta: string; expresion: EstadoYan } = {
  respuesta:
    'Mmm, eso no lo tengo en mi bitácora todavía, y no me lo voy a inventar. Puedo contarte qué es RelicPocket, sus 14 pantallas, los minijuegos, el ajedrez de 6, cómo van las versiones o con qué tecnologías está hecho. ¿Por dónde empezamos?',
  expresion: 'triste',
};

export const TEMAS_YAN: readonly TemaYan[] = [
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
      'RelicPocket es el juego de mascota virtual de Belén: cuidas a tu criatura en el claro, juegas minijuegos sola o con amigas y todo tu progreso se guarda de verdad en MySQL. Yo vigilo desde esta página, con las gafas puestas.',
    entrada: '2',
    expresion: 'bien',
  },
  {
    id: 'que-es-iniciobgc',
    pregunta: '¿Qué es InicioBGC?',
    palabrasClave: ['iniciobgc', 'esta web', 'bitacora', 'documentacion', 'pagina'],
    respuesta:
      'InicioBGC es la página de información de RelicPocket: solo las actualizaciones del juego, de la versión 1 a la última, con capturas reales. Antes era un temario con Cueva y cofres; en la 7 se reacomodó a esto, simple y legible. Y llegué yo.',
    entrada: '7',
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
      'Lo ha hecho Belén Gutiérrez Castellano, estudiante de 2º de DAM en el CIFP Avilés. Es su proyecto académico, con plazo hasta febrero. Yo solo pongo la cara bonita y respondo preguntas.',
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
      'El juego usa React, TypeScript y Vite, con backend en Express, MySQL y Socket.IO para el multijugador. InicioBGC, donde estamos tú y yo, está en Angular.',
    entrada: '4',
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
      'Puedes empezar con Brotito, Orejitas o Cometín, y cada uno evoluciona al subir de nivel: Brotito → Florabrote → Arboris, Orejitas → Lunareja → Celestina y Cometín → Astrolín → Cosmorion. Desde la 6 además tienen apariencias nuevas —escarabajo, conejo-flor y medusa— con una forma suprema para cada línea.',
    entrada: '6',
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
      'Subes de nivel cuidando a tu mascota cuando lo necesita y jugando minijuegos. Ojo, que lo he comprobado con las gafas: mimarla sin parar no vale, los cuidados dan XP solo con necesidad real y hay tope diario. Nada de trampas.',
    entrada: '4.3',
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
      'Todo se guarda en MySQL: tu mascota, niveles, monedas, amigos y eventos. Si recargas o vuelves mañana, sigue ahí. Como yo, que no me muevo de mi esquina.',
    entrada: '4.8',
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
      'Hay un catálogo de minijuegos en ventana aparte, con la estética de la consola dorada: entre otros Spa, ¡Mira Fuera!, Caldero Humeante, Bufé Frenético, Golf Espora-Bomba y el ajedrez. El Spa es mi favorito, por razones obvias de gato.',
    entrada: '4.7',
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
      'El modo party es multijugador real: creas una sala, compartes el código y juegan personas de verdad, con la sesión controlada por el servidor. La CPU solo rellena plazas si la anfitriona lo marca. Nada de robots disfrazados, que yo los huelo.',
    entrada: '4.5',
    expresion: 'positivo',
  },
  {
    id: 'ajedrez-hexagonal',
    pregunta: '¿Cómo funciona el ajedrez de 6 jugadores?',
    palabrasClave: ['ajedrez', 'hexagonal', '6 jugadores', 'seis jugadores'],
    respuesta:
      'Además del ajedrez clásico contra la máquina, hay un modo estrella: ajedrez hexagonal para 6 jugadores en la misma partida. Seis personas, un tablero y yo mirando por encima de las gafas.',
    entrada: '4.4',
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
    entrada: '4.8',
    expresion: 'bien',
  },
  {
    id: 'pausa-anti-trampas',
    pregunta: '¿Hay pausa y anti-trampas?',
    palabrasClave: ['pausa', 'trampas', 'anti trampas', 'anticheat', 'hacer trampas', 'trampear'],
    respuesta:
      'Los minijuegos tienen pausa real y protecciones anti-trampas: pausar no sirve para ganar ventaja. Lo sé porque lo intenté. Una vez. Bueno, dos.',
    entrada: '4.7.1',
    expresion: 'bien',
  },
  {
    id: 'cueva',
    pregunta: '¿Qué es la Cueva de las Reliquias?',
    palabrasClave: ['cueva', 'reliquias', 'guardiana', 'llama cosmica'],
    respuesta:
      'La Cueva fue la vista oscura de la bitácora en la etapa 5, con arcos y una tarjeta por versión. En la 7 se retiró: InicioBGC es ahora la página de información simple del juego, y la Cueva queda contada en su actualización, como historia.',
    entrada: '5.1',
    expresion: 'bien',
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
      'Eso era la gamificación de la etapa 5: leer entradas encendía runas, daba llaves y desbloqueaba cofres con sorteo. En la 7 se retiró todo para que la página sea solo información del juego. Si te gustaba, queda documentado en la 5.1; yo prefiero dormir sin cofres.',
    entrada: '5.1',
    expresion: 'bien',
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
      'Los avisos tienen cuatro colores: verde si algo sale bien, azul para información, amarillo si falta algo y rojo si hay un error. Están en el juego y también aquí: si me preguntas sin escribir nada, verás el amarillo.',
    entrada: '5.2',
    expresion: 'bien',
  },
  {
    id: 'quien-es-yan',
    pregunta: '¿Quién es Yan?',
    palabrasClave: ['yan', 'quien eres', 'acompanante', 'tu nombre', 'gato', 'gafas'],
    respuesta:
      '¡Soy yo! Yan, el gato blanco de las gafas rojas. Acompaño en InicioBGC desde la versión 7, floto en mi esquina, reacciono a lo que pasa en la página y respondo preguntas sobre RelicPocket desde la bitácora.',
    entrada: '7',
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
      'navegar',
      'indice',
      'encontrar',
      'donde esta',
      'navego',
      'navego por la bitacora',
      'actualizaciones',
    ],
    respuesta:
      'Fácil: en la portada tienes las últimas actualizaciones y la lista completa agrupada por etapas, con buscador. Cada actualización enlaza con la anterior y la siguiente, y arriba del todo están Inicio, Actualizaciones y Pantallas y mapa. Y si te pierdes, me preguntas a mí.',
    entrada: '7',
    expresion: 'bien',
  },
  {
    id: 'versiones',
    pregunta: '¿Cómo van las versiones?',
    palabrasClave: [
      'versiones',
      'numeracion',
      'numero de version',
      'jerarquica',
      'etapas',
      'que significa 4.7',
      'antes v14',
      'renumerar',
    ],
    respuesta:
      'Desde la 7 la numeración es jerárquica: la versión grande (X) es una etapa, X.Y es una funcionalidad nueva dentro de la etapa y X.Y.Z un arreglo pequeño. Por ejemplo, la 4 es «el juego completo», la 4.7 el catálogo de minijuegos y la 4.7.1 su pausa y anti-trampas. Junto a cada número verás el antiguo, como «antes V14», para no perder la pista.',
    entrada: '7',
    expresion: 'positivo',
  },
  {
    id: 'inventario-pantallas',
    pregunta: '¿Cuántas pantallas tiene el juego?',
    palabrasClave: [
      'pantallas',
      'cuantas pantallas',
      'inventario',
      'mapa de navegacion',
      'donde esta el mapa',
      'navegacion del juego',
      'rutas',
      'mapa',
    ],
    respuesta:
      '¡14 pantallas reales! Portada, selección de huevo, intro, entrada a la consola, el claro, el libro, los salones, el mapa, el catálogo de minijuegos, la consola de cada minijuego, los dos ajedreces, la party en salón y la página no encontrada. En la 5.3 están todas anotadas con su mapa de navegación, y en la portada tienes el acceso directo.',
    entrada: '5.3',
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
      'En la 6 las tres líneas cambiaron de aspecto —escarabajo, conejo-flor mitad polilla y medusa— y en la 8 Belén las pasó a pixel art animado de 4 fotogramas, en 3 etapas: inicial, evolucionada y suprema al nivel 6. Se mueven en el claro, en los minijuegos y caminando por el poblado. Yo ya floto, que conste.',
    entrada: '6',
    expresion: 'positivo',
  },
  {
    id: 'fruta-limpia',
    pregunta: '¿Qué pasó con la fruta?',
    palabrasClave: [
      'fruta',
      'baya',
      'fresa',
      'pastelito',
      'pastel',
      'manzana',
      'platano',
      'comida del libro',
      'sprites de comida',
      'imagenes de la fruta',
      'recoleccion',
    ],
    respuesta:
      'La baya y el pastelito traían restos de otra imagen pegados y sin recortar, la fruta de Recolección se estiraba a cuadrado y el libro, con sesión iniciada, enseñaba emojis en vez de los sprites. En la 7.1 quedó todo limpio y con su proporción natural. Yo lo revisé con las gafas puestas.',
    entrada: '7.1',
    expresion: 'positivo',
  },
  {
    id: 'poblado-pixel-art',
    pregunta: '¿Qué hay de nuevo en el poblado?',
    palabrasClave: [
      'poblado',
      'mapa del poblado',
      'casas cerradas',
      'casa azul',
      'casa rosa',
      'casa ambar',
      'pixel art',
      'fuente del poblado',
      'farolas',
      'colisiones',
      'entrar en las casas',
    ],
    respuesta:
      'En la 8 el poblado es un pueblo de consola portátil: tiles de hierba, caminos con losas, farolas que se encienden de noche y una fuente con chorros. Hay tres casas nuevas —Azul, Rosa y Ámbar— que aún no se pueden visitar por dentro: camina hasta su puerta, toca y un aviso de colores te lo cuenta. Ya no se atraviesan las paredes, tu mascota camina con su animación pixel art y las demás jugadoras se ven con su nombre. Las casas de siempre siguen abiertas, no te preocupes.',
    entrada: '8',
    expresion: 'positivo',
  },
  {
    id: 'casas-capas',
    pregunta: '¿Qué pasó con las casas y el huerto?',
    palabrasClave: [
      'casas del poblado',
      'estetica de las casas',
      'tejados',
      'huerto',
      'casa encima del huerto',
      'capas',
      'profundidad',
      'solapes',
    ],
    respuesta:
      'En la 8.1 todas las casas del poblado salen del mismo dibujante pixel art —tejado a dos aguas con tejas, chimenea, vigas y zócalo de piedra; solo cambia el color del tejado— y el huerto quedó entero junto a Tu Casa, sin que la casa se vea encima. Además todo lo que tiene altura se dibuja ordenado por profundidad: si tu mascota pasa detrás de un árbol o una casa, queda tapada como debe.',
    entrada: '8.1',
    expresion: 'positivo',
  },
  {
    id: 'aldea-granja',
    pregunta: '¿Qué es la aldea granja de la versión 9?',
    palabrasClave: ['aldea granja', 'granja', 'cultivos', 'kenney', 'creditos', 'dia y noche'],
    respuesta:
      'En la 9 el poblado se acerca a una aldea granja: cultivos en el huerto, oveja, girasoles, colmena y cajas de semillas, y la misma escena de día y de noche con farolas y luciérnagas. Parte del pixel art es de Tiny Town y Tiny Farm de Kenney, licencia CC0, y está explicado en el apartado Créditos del poblado. En Vida Aldea se puede cultivar en 12 parcelas guardadas en MySQL, pescar como minijuego, editar el interior, ver eventos según la fecha y hablar con NPC; los vecinos de verdad son las personas usuarias.',
    entrada: '9',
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
      '¡Miau, hola! Qué alegría verte por InicioBGC. Pregúntame por RelicPocket, los minijuegos, las pantallas o cualquier versión, y te lo cuento desde la bitácora.',
    entrada: null,
    expresion: 'bien',
  },
  {
    id: 'gracias',
    pregunta: 'Gracias',
    palabrasClave: ['gracias', 'muchas gracias', 'mil gracias'],
    respuesta: '¡De nada! Para eso floto en esta esquina. Si te queda otra duda del proyecto, dispara.',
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
      'Mi chat es local y sin trucos: respondo solo desde la base de preguntas escrita para el proyecto, sin API ni conexión. Si algo no está en mi bitácora, lo digo y no me lo invento. Gato honesto.',
    entrada: '7',
    expresion: 'positivo',
  },
];
