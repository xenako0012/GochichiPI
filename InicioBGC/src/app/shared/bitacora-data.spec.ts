import { BLOQUES, ENTRADAS, entradaPorId, entradasDeBloque } from './bitacora-data';

describe('Catálogo de la bitácora', () => {
  it('tiene 19 entradas numeradas en orden, de V1 a V17 con dos especiales', () => {
    expect(ENTRADAS.length).toBe(19);
    expect(ENTRADAS.map((entrada) => entrada.numero)).toEqual(
      Array.from({ length: 19 }, (_, i) => i + 1),
    );
    expect(ENTRADAS[0].version).toBe('V1');
    expect(ENTRADAS[16].version).toBe('V15');
    expect(ENTRADAS[17].version).toBe('V16');
    expect(ENTRADAS[18].version).toBe('V17');
    expect(ENTRADAS.filter((entrada) => entrada.version === 'Especial').length).toBe(2);
  });

  it('reparte las entradas en cuatro bloques (Cierre crece con la V16 y la V17)', () => {
    expect(BLOQUES.length).toBe(4);
    expect(entradasDeBloque('origenes').length).toBe(4);
    expect(entradasDeBloque('construccion').length).toBe(4);
    expect(entradasDeBloque('compartido').length).toBe(4);
    expect(entradasDeBloque('cierre').length).toBe(7);
  });

  it('cada entrada tiene ruta, resumen, símbolo y etiquetas únicos', () => {
    const rutas = new Set(ENTRADAS.map((entrada) => entrada.ruta));
    const simbolos = new Set(ENTRADAS.map((entrada) => entrada.simbolo));
    expect(rutas.size).toBe(ENTRADAS.length);
    expect(simbolos.size).toBe(ENTRADAS.length);
    const runas = new Set(ENTRADAS.map((entrada) => entrada.runa));
    expect(runas.size).toBe(ENTRADAS.length);
    for (const entrada of ENTRADAS) {
      expect(entrada.runa.length).toBeGreaterThan(8);
      expect(entrada.ruta.startsWith('/bitacora/')).toBe(true);
      expect(entrada.resumen.length).toBeGreaterThan(40);
      expect(entrada.etiquetas.length).toBeGreaterThan(0);
    }
  });

  it('entradaPorId encuentra la V15 y la V16 y no inventa secciones', () => {
    expect(entradaPorId('v15')?.titulo).toContain('Avisos de colores');
    expect(entradaPorId('v16')?.titulo).toContain('Inventario de pantallas');
    expect(entradaPorId('v17')?.titulo).toContain('Nuevas apariencias');
    expect(entradaPorId('inicio')).toBeUndefined();
    expect(entradaPorId('cueva')).toBeUndefined();
  });
});
