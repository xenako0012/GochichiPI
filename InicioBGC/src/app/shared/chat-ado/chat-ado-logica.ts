/**
 * Motor local del chat de Ado: coincidencia por palabras clave.
 *
 * Normaliza la pregunta (minúsculas, sin diacríticos, sin puntuación) y
 * puntúa cada tema de la base de conocimiento: una palabra clave que
 * aparece suma su longitud (las palabras largas y específicas pesan más
 * que las cortas y genéricas, así «cueva» gana a «qué es» incluso en
 * empate, por ser la palabra suelta más larga) y una frase
 * clave suma la de todas sus palabras cuando aparecen seguidas. Las
 * variantes con la misma raíz cuentan (minijuego/minijuegos,
 * evoluciona/evolución, cofre/cofres) sin necesidad de listarlas todas.
 *
 * Si el mejor tema no alcanza el mínimo, Ado no inventa: devuelve el
 * fallback honesto con cara triste y sugiere temas que sí conoce.
 */
import { ENTRADAS } from '../bitacora-data';
import type { EstadoOda } from '../oda-estado.service';
import { FALLBACK_ADO, TEMAS_ADO, type TemaAdo } from './ado-conocimiento';

export interface RespuestaAdo {
  /** Tema que ha respondido, o null si ha sido el fallback. */
  tema: TemaAdo | null;
  texto: string;
  expresion: EstadoOda;
  /** Versión enlazada («V8») y su ruta, si el tema tiene entrada. */
  entrada: string | null;
  ruta: string | null;
  /** Puntuación del tema ganador (0 en el fallback); útil en pruebas. */
  puntuacion: number;
}

/** Mínimo para responder: «xp», «cpu» o «ado» ya bastan si son exactos. */
const PUNTUACION_MINIMA = 2;

/** Minúsculas, sin acentos ni puntuación: «¿Ajedrez?» → «ajedrez». */
export function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function palabrasDe(texto: string): string[] {
  const normalizado = normalizarTexto(texto);
  return normalizado === '' ? [] : normalizado.split(' ');
}

/**
 * Dos palabras coinciden si son iguales o comparten raíz: una es
 * prefijo de la otra, la corta tiene al menos 4 letras y no se llevan
 * más de 3 (evolución/evoluciona, transforma/transformarse,
 * pantalla/pantallas). Las cortas («ado», «cpu», «spa») solo exactas,
 * para que «adoptar» no despierte a Ado.
 */
function coinciden(palabra: string, clave: string): boolean {
  if (palabra === clave) return true;
  const corta = palabra.length <= clave.length ? palabra : clave;
  const larga = palabra.length <= clave.length ? clave : palabra;
  return corta.length >= 4 && larga.length - corta.length <= 3 && larga.startsWith(corta);
}

/** Puntos de una palabra/frase clave dentro de la pregunta, o 0. */
function puntosClave(clave: string, palabras: readonly string[]): number {
  const trozos = palabrasDe(clave);
  if (trozos.length === 0 || trozos.length > palabras.length) return 0;
  for (let i = 0; i + trozos.length <= palabras.length; i++) {
    if (trozos.every((trozo, j) => coinciden(palabras[i + j], trozo))) {
      return trozos.reduce((suma, trozo) => suma + trozo.length, 0);
    }
  }
  return 0;
}

export function buscarRespuesta(pregunta: string): RespuestaAdo {
  const palabras = palabrasDe(pregunta);
  let mejor: TemaAdo | null = null;
  let mejorPuntuacion = 0;
  let mejoresClaves = 0;
  let mejorPalabra = 0;

  for (const tema of TEMAS_ADO) {
    let puntuacion = 0;
    let claves = 0;
    let palabraLarga = 0;
    for (const clave of tema.palabrasClave) {
      const puntos = puntosClave(clave, palabras);
      if (puntos > 0) {
        puntuacion += puntos;
        claves++;
        palabraLarga = Math.max(
          palabraLarga,
          ...palabrasDe(clave).map((trozo) => trozo.length),
        );
      }
    }
    if (
      puntuacion > mejorPuntuacion ||
      (puntuacion === mejorPuntuacion &&
        puntuacion > 0 &&
        (palabraLarga > mejorPalabra ||
          (palabraLarga === mejorPalabra && claves > mejoresClaves)))
    ) {
      mejor = tema;
      mejorPuntuacion = puntuacion;
      mejoresClaves = claves;
      mejorPalabra = palabraLarga;
    }
  }

  if (mejor === null || mejorPuntuacion < PUNTUACION_MINIMA) {
    return {
      tema: null,
      texto: FALLBACK_ADO.respuesta,
      expresion: FALLBACK_ADO.expresion,
      entrada: null,
      ruta: null,
      puntuacion: 0,
    };
  }

  const entrada = mejor.entrada
    ? ENTRADAS.find((candidata) => candidata.version === mejor.entrada)
    : undefined;
  return {
    tema: mejor,
    texto: mejor.respuesta,
    expresion: mejor.expresion,
    entrada: entrada ? mejor.entrada : null,
    ruta: entrada?.ruta ?? null,
    puntuacion: mejorPuntuacion,
  };
}
