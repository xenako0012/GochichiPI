// From Uiverse.io by Cybercom682 - https://uiverse.io/Cybercom682/empty-wolverine-58
// MIT License, Copyright (c) Cybercom682
import { TestBed } from '@angular/core/testing';
import { AvisosService, MAX_AVISOS } from './avisos.service';

describe('AvisosService', () => {
  let servicio: AvisosService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    servicio = TestBed.inject(AvisosService);
  });

  afterEach(() => {
    servicio.limpiar();
    vi.useRealTimers();
  });

  it('apila avisos de los cuatro tipos con título en español', () => {
    servicio.exito('Runa encendida');
    servicio.info('Sin resultados');
    servicio.aviso('Cofre bloqueado');
    servicio.error('Página no encontrada');
    expect(servicio.avisos().map((aviso) => aviso.tipo)).toEqual([
      'exito',
      'info',
      'aviso',
      'error',
    ]);
    expect(servicio.avisos().map((aviso) => aviso.titulo)).toEqual([
      'Éxito',
      'Información',
      'Aviso',
      'Error',
    ]);
  });

  it('éxito e información se cierran solos; aviso y error esperan', () => {
    servicio.exito('Bien');
    servicio.info('Dato');
    servicio.aviso('Cuidado');
    servicio.error('Mal');
    vi.advanceTimersByTime(6000);
    expect(servicio.avisos().map((aviso) => aviso.tipo)).toEqual(['aviso', 'error']);
  });

  it('respeta una duración propia y el 0 de no cerrarse solo', () => {
    servicio.exito('Se queda', { duracionMs: 0 });
    servicio.aviso('Se va pronto', { duracionMs: 1000 });
    vi.advanceTimersByTime(1000);
    expect(servicio.avisos().map((aviso) => aviso.mensaje)).toEqual(['Se queda']);
    vi.advanceTimersByTime(60000);
    expect(servicio.avisos()).toHaveLength(1);
  });

  it('cerrar quita solo ese aviso y limpiar vacía la pila', () => {
    const id = servicio.aviso('Uno');
    servicio.error('Dos');
    servicio.cerrar(id);
    expect(servicio.avisos().map((aviso) => aviso.mensaje)).toEqual(['Dos']);
    servicio.limpiar();
    expect(servicio.avisos()).toEqual([]);
  });

  it('la misma clave sustituye el aviso en vez de apilar copias', () => {
    servicio.aviso('Te faltan 3 entradas', { clave: 'cofre-origenes' });
    servicio.aviso('Te faltan 2 entradas', { clave: 'cofre-origenes' });
    expect(servicio.avisos()).toHaveLength(1);
    expect(servicio.avisos()[0].mensaje).toBe('Te faltan 2 entradas');
  });

  it('la pila no pasa del máximo visible', () => {
    for (let indice = 0; indice < MAX_AVISOS + 2; indice++) {
      servicio.info(`Aviso ${indice}`, { duracionMs: 0 });
    }
    expect(servicio.avisos()).toHaveLength(MAX_AVISOS);
    expect(servicio.avisos()[0].mensaje).toBe('Aviso 2');
  });
});
