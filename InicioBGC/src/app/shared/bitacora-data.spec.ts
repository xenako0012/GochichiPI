import {
  ENTRADAS,
  ETAPAS,
  entradaPorId,
  entradasDeEtapa,
  etapaDe,
  nivelDe,
} from './bitacora-data';

describe('Catálogo de actualizaciones', () => {
  it('tiene 25 entradas numeradas en orden, de la 1 a la 9', () => {
    expect(ENTRADAS.length).toBe(25);
    expect(ENTRADAS.map((entrada) => entrada.numero)).toEqual(
      Array.from({ length: 25 }, (_, i) => i + 1),
    );
    expect(ENTRADAS[0].version).toBe('1');
    expect(ENTRADAS[20].version).toBe('7');
    expect(ENTRADAS[21].version).toBe('7.1');
    expect(ENTRADAS[22].version).toBe('8');
    expect(ENTRADAS[23].version).toBe('8.1');
    expect(ENTRADAS[24].version).toBe('9');
  });

  it('la numeración es jerárquica: X etapa, X.Y funcionalidad, X.Y.Z arreglo', () => {
    const versiones = ENTRADAS.map((entrada) => entrada.version);
    expect(versiones).toEqual([
      '1',
      '2',
      '3',
      '4',
      '4.1',
      '4.2',
      '4.3',
      '4.4',
      '4.5',
      '4.6',
      '4.7',
      '4.7.1',
      '4.7.2',
      '4.8',
      '5',
      '5.1',
      '5.2',
      '5.3',
      '6',
      '6.1',
      '7',
      '7.1',
      '8',
      '8.1',
      '9',
    ]);
    // Cada funcionalidad cuelga de una etapa existente y cada arreglo
    // de una funcionalidad existente.
    const conjunto = new Set(versiones);
    for (const entrada of ENTRADAS) {
      const partes = entrada.version.split('.');
      if (partes.length >= 2) expect(conjunto.has(partes[0]), entrada.version).toBe(true);
      if (partes.length === 3)
        expect(conjunto.has(`${partes[0]}.${partes[1]}`), entrada.version).toBe(true);
      expect(nivelDe(entrada)).toBe(partes.length);
    }
    expect(new Set(versiones).size).toBe(versiones.length);
  });

  it('conserva la numeración anterior de cada entrada renumerada', () => {
    const antes = new Map(ENTRADAS.map((entrada) => [entrada.version, entrada.antes]));
    expect(antes.get('1')).toBe('V1');
    expect(antes.get('4.4')).toBe('V8');
    expect(antes.get('4.5')).toBe('Especial');
    expect(antes.get('4.7.1')).toBe('V10');
    expect(antes.get('5.1')).toBe('V14');
    expect(antes.get('5.3')).toBe('V16');
    expect(antes.get('6.1')).toBe('V18');
    expect(antes.get('7')).toBe('Nueva');
  });

  it('agrupa las entradas en siete etapas con la versión grande como título', () => {
    expect(ETAPAS.map((etapa) => etapa.numero)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(entradasDeEtapa('1').length).toBe(1);
    expect(entradasDeEtapa('4').length).toBe(11);
    expect(entradasDeEtapa('5').length).toBe(4);
    expect(entradasDeEtapa('6').length).toBe(2);
    expect(entradasDeEtapa('7').length).toBe(2);
    expect(entradasDeEtapa('8').length).toBe(2);
    expect(entradasDeEtapa('9').length).toBe(1);
    const pausa = entradaPorId('v10');
    expect(pausa && etapaDe(pausa).numero).toBe('4');
  });

  it('cada entrada tiene ruta, resumen y etiquetas', () => {
    const rutas = new Set(ENTRADAS.map((entrada) => entrada.ruta));
    expect(rutas.size).toBe(ENTRADAS.length);
    for (const entrada of ENTRADAS) {
      expect(entrada.ruta.startsWith('/bitacora/')).toBe(true);
      expect(entrada.resumen.length).toBeGreaterThan(40);
      expect(entrada.etiquetas.length).toBeGreaterThan(0);
    }
  });

  it('entradaPorId encuentra por id histórico y no inventa secciones', () => {
    expect(entradaPorId('v16')?.version).toBe('5.3');
    expect(entradaPorId('v16')?.titulo).toContain('Inventario de pantallas');
    expect(entradaPorId('v19')?.version).toBe('7');
    expect(entradaPorId('v19')?.titulo).toContain('Yan');
    expect(entradaPorId('v20')?.version).toBe('7.1');
    expect(entradaPorId('v21')?.version).toBe('8');
    expect(entradaPorId('v22')?.version).toBe('8.1');
    expect(entradaPorId('v23')?.version).toBe('9');
    expect(entradaPorId('v20')?.titulo).toContain('fruta');
    expect(entradaPorId('inicio')).toBeUndefined();
    expect(entradaPorId('error')).toBeUndefined();
  });
});
