import { BLOQUES, ENTRADAS, entradaPorId, entradasDeBloque } from './bitacora-data';

describe('Catálogo de la bitácora', () => {
  it('tiene 16 entradas numeradas en orden, de V1 a V14 con dos especiales', () => {
    expect(ENTRADAS.length).toBe(16);
    expect(ENTRADAS.map((entrada) => entrada.numero)).toEqual(
      Array.from({ length: 16 }, (_, i) => i + 1),
    );
    expect(ENTRADAS[0].version).toBe('V1');
    expect(ENTRADAS[15].version).toBe('V14');
    expect(ENTRADAS.filter((entrada) => entrada.version === 'Especial').length).toBe(2);
  });

  it('reparte las entradas en cuatro bloques de cuatro', () => {
    expect(BLOQUES.length).toBe(4);
    for (const bloque of BLOQUES) {
      expect(entradasDeBloque(bloque.id).length).toBe(4);
    }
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

  it('entradaPorId encuentra la V14 y no inventa secciones', () => {
    expect(entradaPorId('v14')?.titulo).toContain('Cueva de las Reliquias');
    expect(entradaPorId('inicio')).toBeUndefined();
    expect(entradaPorId('cueva')).toBeUndefined();
  });
});
