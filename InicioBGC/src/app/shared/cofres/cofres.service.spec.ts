import { TestBed } from '@angular/core/testing';
import { CLAVE_COFRES, CofresService } from './cofres.service';

describe('CofresService', () => {
  let servicio: CofresService;

  beforeEach(() => {
    window.localStorage.removeItem(CLAVE_COFRES);
    TestBed.configureTestingModule({});
    servicio = TestBed.inject(CofresService);
    servicio.inicializar();
  });

  afterEach(() => {
    window.localStorage.removeItem(CLAVE_COFRES);
  });

  it('el cofre está bloqueado hasta leer todo el bloque', () => {
    expect(servicio.cofreDesbloqueado('origenes')).toBe(false);
    expect(servicio.pedirAperturaCofre('origenes', 'Orígenes')).toBe(false);
    for (const id of ['v1', 'v2', 'v3']) servicio.registrarLectura(id, id);
    expect(servicio.leidasDe('origenes')).toBe(3);
    expect(servicio.pedirAperturaCofre('origenes', 'Orígenes')).toBe(false);
    servicio.registrarLectura('v4', 'v4');
    expect(servicio.cofreDesbloqueado('origenes')).toBe(true);
    expect(servicio.aviso()).toContain('desbloqueado');
    expect(servicio.totalLeidas()).toBe(4);
  });

  it('abre el cofre de un bloque, lo persiste y no lo reabre', () => {
    for (const id of ['v1', 'v2', 'v3', 'v4']) servicio.registrarLectura(id, id);
    expect(servicio.pedirAperturaCofre('origenes', 'Orígenes')).toBe(true);
    expect(servicio.cofreAbierto('origenes')).toBe(true);
    expect(servicio.distintas()).toBe(1);
    expect(servicio.sorteoActivo()?.nombreBloque).toBe('Orígenes');

    servicio.cerrarSorteo();
    expect(servicio.pedirAperturaCofre('origenes', 'Orígenes')).toBe(false);

    const guardado = JSON.parse(window.localStorage.getItem(CLAVE_COFRES) ?? '{}') as {
      cofresAbiertos: string[];
    };
    expect(guardado.cofresAbiertos).toEqual(['origenes']);
  });

  it('recupera la colección guardada al inicializar de nuevo', () => {
    window.localStorage.setItem(
      CLAVE_COFRES,
      JSON.stringify({
        llaves: 4,
        cofresAbiertos: ['cierre'],
        coleccion: { 'rosa-azul-eterna': 1 },
        entradasLeidas: ['v14'],
        ultimaVisitaCueva: '2026-12-17',
        totalSorteos: 1,
      }),
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const recuperado = TestBed.inject(CofresService);
    recuperado.inicializar();
    expect(recuperado.llaves()).toBe(4);
    expect(recuperado.cofreAbierto('cierre')).toBe(true);
    expect(recuperado.vecesObtenida('rosa-azul-eterna')).toBe(1);
  });

  it('repetir gasta una llave y sin llaves no hace nada', () => {
    expect(servicio.puedeRepetir()).toBe(false);
    expect(servicio.pedirRepeticion()).toBe(false);

    servicio.registrarLectura('v1', 'Gochichi, la propuesta');
    expect(servicio.llaves()).toBe(1);
    expect(servicio.aviso()).toContain('+1 llave');
    // La misma entrada no vuelve a premiar.
    servicio.registrarLectura('v1', 'Gochichi, la propuesta');
    expect(servicio.llaves()).toBe(1);

    expect(servicio.pedirRepeticion()).toBe(true);
    expect(servicio.llaves()).toBe(0);
    expect(servicio.sorteoActivo()?.resultado.origen).toBe('llave');
  });

  it('visitar la Cueva da la llave del día una sola vez', () => {
    servicio.registrarVisitaCueva();
    expect(servicio.llaves()).toBe(1);
    servicio.registrarVisitaCueva();
    expect(servicio.llaves()).toBe(1);
  });
});
