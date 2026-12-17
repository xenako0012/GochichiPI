import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Home } from './home';

describe('Home (portada editorial V14)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('lista las 16 entradas de la bitácora, de V14 a V1', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const filas = fixture.nativeElement.querySelectorAll('.entrada-fila');
    expect(filas.length).toBe(16);
    expect(filas[0].getAttribute('href')).toContain('/bitacora/relicpocket-v14');
    expect(filas[15].getAttribute('href')).toContain('/bitacora/gochichi-v1');
  });

  it('el buscador filtra las entradas visibles', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const componente = fixture.componentInstance as unknown as {
      updateSearch: (valor: string) => void;
    };
    componente.updateSearch('ajedrez hexagonal');
    fixture.detectChanges();
    const filas = fixture.nativeElement.querySelectorAll('.entrada-fila');
    expect(filas.length).toBeGreaterThan(0);
    expect(filas.length).toBeLessThan(16);
  });
});
