import { ENTRADAS } from '../bitacora-data';
import { PREGUNTAS_SUGERIDAS, TEMAS_ADO } from './ado-conocimiento';
import { buscarRespuesta, normalizarTexto } from './chat-ado-logica';

describe('Chat local de Ado: normalización', () => {
  it('quita mayúsculas, acentos y puntuación', () => {
    expect(normalizarTexto('¿Cómo funciona el AJEDREZ?')).toBe('como funciona el ajedrez');
    expect(normalizarTexto('¡Bufé Frenético!')).toBe('bufe frenetico');
    expect(normalizarTexto('  ¿Y   la   Cueva…?  ')).toBe('y la cueva');
    expect(normalizarTexto('')).toBe('');
  });
});

describe('Chat local de Ado: preguntas sugeridas', () => {
  it('cada sugerida responde su tema con enlace a la entrada correcta', () => {
    const esperado: Record<string, { tema: string; entrada: string }> = {
      '¿Qué es RelicPocket?': { tema: 'que-es-relicpocket', entrada: 'V2' },
      '¿Qué minijuegos hay?': { tema: 'minijuegos', entrada: 'V9' },
      '¿Cómo funciona el ajedrez de 6 jugadores?': {
        tema: 'ajedrez-hexagonal',
        entrada: 'V8',
      },
      '¿Cómo sube de nivel mi mascota?': { tema: 'subir-de-nivel', entrada: 'V7' },
      '¿Qué es la Cueva de las Reliquias?': { tema: 'cueva', entrada: 'V14' },
      '¿Con qué tecnologías está hecho?': { tema: 'tecnologias', entrada: 'V4' },
    };
    for (const pregunta of PREGUNTAS_SUGERIDAS) {
      const respuesta = buscarRespuesta(pregunta);
      expect(respuesta.tema?.id, pregunta).toBe(esperado[pregunta].tema);
      expect(respuesta.entrada, pregunta).toBe(esperado[pregunta].entrada);
      expect(respuesta.ruta, pregunta).toBe(
        ENTRADAS.find((entrada) => entrada.version === esperado[pregunta].entrada)?.ruta,
      );
    }
  });
});

describe('Chat local de Ado: variantes y sinónimos', () => {
  const casos: readonly (readonly [string, string])[] = [
    // Sin acentos, sin interrogantes, en minúsculas o gritando.
    ['que es relicpocket', 'que-es-relicpocket'],
    ['DE QUE VA EL JUEGO', 'que-es-relicpocket'],
    ['ajedrez hexagonal', 'ajedrez-hexagonal'],
    ['quiero jugar al ajedrez de seis jugadores', 'ajedrez-hexagonal'],
    ['xp', 'subir-de-nivel'],
    ['subir nivel mascota', 'subir-de-nivel'],
    ['mimar sin parar da niveles?', 'subir-de-nivel'],
    ['como evoluciona mi mascota', 'especies-evoluciones'],
    ['que especies hay', 'especies-evoluciones'],
    ['la medusa y el escarabajo', 'nuevas-apariencias'],
    ['que son las nuevas apariencias', 'nuevas-apariencias'],
    ['se guarda mi progreso si recargo', 'persistencia'],
    ['donde se guarda todo, en la base de datos?', 'persistencia'],
    ['que minijuego es el del caldero', 'minijuegos'],
    ['hay spa y golf?', 'minijuegos'],
    ['el party es contra la cpu o con personas reales', 'multijugador-real'],
    ['jugar con amigos en una sala con codigo', 'multijugador-real'],
    ['como anado amigas y acepto solicitudes', 'amigos-eventos'],
    ['eventos cooperativos', 'amigos-eventos'],
    ['puedo hacer trampas con la pausa', 'pausa-anti-trampas'],
    ['que es la cueva', 'cueva'],
    ['quien es la guardiana de llama cosmica', 'cueva'],
    ['como consigo llaves para los cofres', 'cofres-llaves-runas'],
    ['probabilidades de la recompensa legendaria', 'cofres-llaves-runas'],
    ['que significan los avisos de colores', 'avisos-colores'],
    ['quien eres, ado?', 'quien-es-ado'],
    ['quien ha hecho el juego', 'autora'],
    ['es de belen?', 'autora'],
    ['con que esta hecho, react o angular', 'tecnologias'],
    ['usa mysql y socket?', 'tecnologias'],
    ['que es iniciobgc', 'que-es-iniciobgc'],
    ['como uso el temario y el buscador', 'navegar-bitacora'],
    ['cuantas pantallas tiene el juego', 'inventario-pantallas'],
    ['el mapa de navegacion', 'inventario-pantallas'],
    ['hola ado', 'saludo'],
    ['muchas gracias', 'gracias'],
    ['como funciona tu chat, eres una ia?', 'chat-local'],
  ];

  it.each(casos)('«%s» → %s', (pregunta, tema) => {
    expect(buscarRespuesta(pregunta).tema?.id).toBe(tema);
  });

  it('la expresión acompaña al tema (estrellas, pulgar, triste)', () => {
    expect(buscarRespuesta('ajedrez de 6 jugadores').expresion).toBe('positivo');
    expect(buscarRespuesta('¿qué es RelicPocket?').expresion).toBe('bien');
    expect(buscarRespuesta('¿cuál es la capital de Francia?').expresion).toBe('triste');
  });
});

describe('Chat local de Ado: cuando no sabe, no inventa', () => {
  it.each([
    '¿cuál es la capital de Francia?',
    '¿qué tiempo hace hoy en Avilés?',
    'cuéntame un chiste',
    '¿cuánto cuesta un billete a Madrid?',
    'asdf qwer zxcv',
    '',
    '   ',
    '¿?',
  ])('«%s» → fallback honesto sin enlace', (pregunta) => {
    const respuesta = buscarRespuesta(pregunta);
    expect(respuesta.tema).toBeNull();
    expect(respuesta.entrada).toBeNull();
    expect(respuesta.ruta).toBeNull();
    expect(respuesta.expresion).toBe('triste');
    expect(respuesta.texto).toContain('no lo tengo en mi bitácora');
  });
});

describe('Base de conocimiento de Ado', () => {
  it('tiene 22 temas con id único y respuestas en su voz', () => {
    expect(TEMAS_ADO.length).toBe(22);
    expect(new Set(TEMAS_ADO.map((tema) => tema.id)).size).toBe(TEMAS_ADO.length);
    for (const tema of TEMAS_ADO) {
      expect(tema.palabrasClave.length, tema.id).toBeGreaterThan(0);
      expect(tema.respuesta.length, tema.id).toBeGreaterThan(30);
    }
  });

  it('cada entrada enlazada existe en la bitácora', () => {
    const versiones = new Set(ENTRADAS.map((entrada) => entrada.version));
    for (const tema of TEMAS_ADO) {
      if (tema.entrada !== null) {
        expect(versiones.has(tema.entrada), `${tema.id} → ${tema.entrada}`).toBe(true);
      }
    }
  });

  it('la pregunta canónica de cada tema se responde a sí misma', () => {
    for (const tema of TEMAS_ADO) {
      expect(buscarRespuesta(tema.pregunta).tema?.id, tema.pregunta).toBe(tema.id);
    }
  });
});
