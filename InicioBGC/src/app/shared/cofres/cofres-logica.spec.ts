import { RAREZAS, RECOMPENSAS, recompensasDeRareza } from './cofres-data';
import {
  abrirCofreBloque,
  cofreDesbloqueado,
  leidasDeBloque,
  distintasObtenidas,
  duplicadosTotales,
  elegirRecompensa,
  ESTADO_INICIAL,
  registrarLecturaCompleta,
  registrarVisitaCueva,
  repetirSorteo,
  sanearEstado,
  sortearRareza,
  type EstadoCofres,
} from './cofres-logica';

describe('Catálogo de recompensas de los cofres', () => {
  it('las probabilidades suman 100 y son 60/25/10/5', () => {
    expect(RAREZAS.map((rareza) => rareza.probabilidad)).toEqual([60, 25, 10, 5]);
    expect(RAREZAS.reduce((suma, rareza) => suma + rareza.probabilidad, 0)).toBe(100);
  });

  it('hay recompensas de los cuatro tipos y rarezas, con ids únicos', () => {
    expect(new Set(RECOMPENSAS.map((recompensa) => recompensa.id)).size).toBe(RECOMPENSAS.length);
    for (const rareza of RAREZAS) {
      expect(recompensasDeRareza(rareza.id).length).toBeGreaterThan(0);
    }
    const tipos = new Set(RECOMPENSAS.map((recompensa) => recompensa.tipo));
    expect(tipos).toEqual(new Set(['reliquia', 'frase-oda', 'expresion-oda', 'insignia']));
    for (const recompensa of RECOMPENSAS) {
      expect(recompensa.icono.length).toBeGreaterThan(10);
      if (recompensa.tipo === 'expresion-oda') expect(recompensa.estadoOda).toBeDefined();
    }
  });

  it('Oda reacciona respondiendo en común/rara y bien/positivo en épica/legendaria', () => {
    const reaccion = Object.fromEntries(RAREZAS.map((rareza) => [rareza.id, rareza.reaccionOda]));
    expect(reaccion).toEqual({
      comun: 'respondiendo',
      rara: 'respondiendo',
      epica: 'bien',
      legendaria: 'positivo',
    });
  });
});

describe('Sorteo por rareza', () => {
  it('respeta los tramos 60/25/10/5 en los bordes', () => {
    expect(sortearRareza(0)).toBe('comun');
    expect(sortearRareza(0.5999)).toBe('comun');
    expect(sortearRareza(0.6)).toBe('rara');
    expect(sortearRareza(0.8499)).toBe('rara');
    expect(sortearRareza(0.85)).toBe('epica');
    expect(sortearRareza(0.9499)).toBe('epica');
    expect(sortearRareza(0.95)).toBe('legendaria');
    expect(sortearRareza(0.9999)).toBe('legendaria');
  });

  it('con azar uniforme, las frecuencias se acercan a las probabilidades', () => {
    const conteo: Record<string, number> = {};
    const total = 20000;
    for (let i = 0; i < total; i++) {
      const rareza = sortearRareza((i + 0.5) / total);
      conteo[rareza] = (conteo[rareza] ?? 0) + 1;
    }
    expect(conteo['comun'] / total).toBeCloseTo(0.6, 2);
    expect(conteo['rara'] / total).toBeCloseTo(0.25, 2);
    expect(conteo['epica'] / total).toBeCloseTo(0.1, 2);
    expect(conteo['legendaria'] / total).toBeCloseTo(0.05, 2);
  });

  it('elige dentro de la rareza pedida, repartiendo el azar', () => {
    const legendarias = recompensasDeRareza('legendaria');
    expect(elegirRecompensa('legendaria', 0)).toBe(legendarias[0]);
    expect(elegirRecompensa('legendaria', 0.99)).toBe(legendarias[legendarias.length - 1]);
    expect(elegirRecompensa('comun', 0.5).rareza).toBe('comun');
  });
});

describe('Cofres de bloque y repetición con llaves', () => {
  it('el cofre de un bloque se abre una sola vez y suma a la colección', () => {
    const abierto = abrirCofreBloque(ESTADO_INICIAL, 'origenes', 0.97, 0);
    expect(abierto).not.toBeNull();
    expect(abierto!.resultado.recompensa.rareza).toBe('legendaria');
    expect(abierto!.resultado.esDuplicado).toBe(false);
    expect(abierto!.estado.cofresAbiertos).toEqual(['origenes']);
    expect(distintasObtenidas(abierto!.estado)).toBe(1);

    expect(abrirCofreBloque(abierto!.estado, 'origenes', 0.1, 0)).toBeNull();
  });

  it('repetir cuesta una llave y sin llaves no sortea', () => {
    expect(repetirSorteo(ESTADO_INICIAL, 0.1, 0)).toBeNull();
    const conLlaves: EstadoCofres = { ...ESTADO_INICIAL, llaves: 2 };
    const repetido = repetirSorteo(conLlaves, 0.1, 0);
    expect(repetido!.estado.llaves).toBe(1);
    expect(repetido!.resultado.origen).toBe('llave');
    expect(repetido!.estado.totalSorteos).toBe(1);
  });

  it('los duplicados se cuentan y se marcan en el resultado', () => {
    const primera = abrirCofreBloque(ESTADO_INICIAL, 'origenes', 0.1, 0)!;
    const segunda = abrirCofreBloque(primera.estado, 'cierre', 0.1, 0)!;
    expect(segunda.resultado.recompensa.id).toBe(primera.resultado.recompensa.id);
    expect(segunda.resultado.esDuplicado).toBe(true);
    expect(segunda.resultado.vecesAntes).toBe(1);
    expect(distintasObtenidas(segunda.estado)).toBe(1);
    expect(duplicadosTotales(segunda.estado)).toBe(1);
  });
});

describe('Llaves por leer y por visitar la Cueva', () => {
  it('leer una entrada hasta el final da una llave solo la primera vez', () => {
    const primera = registrarLecturaCompleta(ESTADO_INICIAL, 'v1');
    expect(primera.llaveGanada).toBe(true);
    expect(primera.estado.llaves).toBe(1);
    const segunda = registrarLecturaCompleta(primera.estado, 'v1');
    expect(segunda.llaveGanada).toBe(false);
    expect(segunda.estado.llaves).toBe(1);
    const otra = registrarLecturaCompleta(segunda.estado, 'v2');
    expect(otra.estado.llaves).toBe(2);
  });

  it('visitar la Cueva da una llave al día como mucho', () => {
    const hoy = registrarVisitaCueva(ESTADO_INICIAL, '2026-12-17');
    expect(hoy.llaveGanada).toBe(true);
    expect(registrarVisitaCueva(hoy.estado, '2026-12-17').llaveGanada).toBe(false);
    const manana = registrarVisitaCueva(hoy.estado, '2026-12-18');
    expect(manana.llaveGanada).toBe(true);
    expect(manana.estado.llaves).toBe(2);
  });
});

describe('Saneado del estado guardado', () => {
  it('descarta basura y recompensas desconocidas', () => {
    expect(sanearEstado(null)).toEqual(ESTADO_INICIAL);
    expect(sanearEstado('cofres')).toEqual(ESTADO_INICIAL);
    const saneado = sanearEstado({
      llaves: 3.9,
      cofresAbiertos: ['origenes', 42],
      coleccion: { 'rosa-azul-eterna': 2, inventada: 9, 'guijarro-del-claro': -1 },
      lecturasPremiadas: ['v1'],
      ultimaVisitaCueva: '2026-12-17',
      totalSorteos: 5,
    });
    expect(saneado.llaves).toBe(3);
    expect(saneado.cofresAbiertos).toEqual(['origenes']);
    expect(saneado.coleccion).toEqual({ 'rosa-azul-eterna': 2 });
    expect(saneado.totalSorteos).toBe(5);
    // Migración: lecturasPremiadas pasa a entradasLeidas.
    expect(saneado.entradasLeidas).toEqual(['v1']);
  });
});

describe('Progreso de lectura y desbloqueo de cofres', () => {
  const bloque = ['v1', 'v2', 'v3', 'v4'];

  it('el cofre se desbloquea solo al leer todas las entradas del bloque', () => {
    let estado = ESTADO_INICIAL;
    expect(cofreDesbloqueado(estado, 'origenes', bloque)).toBe(false);
    for (const id of bloque.slice(0, 3)) {
      estado = registrarLecturaCompleta(estado, id).estado;
    }
    expect(leidasDeBloque(estado, bloque)).toBe(3);
    expect(cofreDesbloqueado(estado, 'origenes', bloque)).toBe(false);
    estado = registrarLecturaCompleta(estado, 'v4').estado;
    expect(leidasDeBloque(estado, bloque)).toBe(4);
    expect(cofreDesbloqueado(estado, 'origenes', bloque)).toBe(true);
    // Cada lectura dio su llave.
    expect(estado.llaves).toBe(4);
  });

  it('un cofre ya abierto sigue desbloqueado aunque falten lecturas', () => {
    const estado: EstadoCofres = { ...ESTADO_INICIAL, cofresAbiertos: ['origenes'] };
    expect(cofreDesbloqueado(estado, 'origenes', bloque)).toBe(true);
  });
});
