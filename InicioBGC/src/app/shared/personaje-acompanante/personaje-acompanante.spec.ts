import { TestBed } from '@angular/core/testing';
import { PersonajeAcompanante } from './personaje-acompanante';

describe('PersonajeAcompanante', () => {
  beforeEach(async () => {
    // Movimiento reducido: sin bucle rAF ni paseos durante las pruebas.
    window.matchMedia = (query: string): MediaQueryList =>
      ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList;
    window.localStorage.removeItem('iniciobgc-acompanante-oculta');

    await TestBed.configureTestingModule({
      imports: [PersonajeAcompanante],
    }).compileComponents();
  });

  it('se muestra con su botón de saludo y el de ocultar', () => {
    const fixture = TestBed.createComponent(PersonajeAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.acompanante-boton')).toBeTruthy();
    expect(element.querySelector('.ocultar-acompanante')).toBeTruthy();
    expect(element.querySelector('svg')).toBeTruthy();
  });

  it('al hacer clic muestra un bocadillo con una frase', () => {
    const fixture = TestBed.createComponent(PersonajeAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('.acompanante-boton') as HTMLButtonElement).click();
    fixture.detectChanges();
    const bocadillo = element.querySelector('.bocadillo');
    expect(bocadillo).toBeTruthy();
    expect(bocadillo?.textContent?.trim().length).toBeGreaterThan(10);
  });

  it('se puede ocultar y volver a mostrar', () => {
    const fixture = TestBed.createComponent(PersonajeAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('.ocultar-acompanante') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('.acompanante-boton')).toBeFalsy();
    const mostrar = element.querySelector('.mostrar-acompanante') as HTMLButtonElement;
    expect(mostrar).toBeTruthy();
    mostrar.click();
    fixture.detectChanges();
    expect(element.querySelector('.acompanante-boton')).toBeTruthy();
  });
});
