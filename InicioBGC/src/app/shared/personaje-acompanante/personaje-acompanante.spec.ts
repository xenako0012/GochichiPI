import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PersonajeAcompanante } from './personaje-acompanante';
import { OdaEstadoService } from '../oda-estado.service';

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
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('se muestra con su botón de chat y el de ocultar, chat cerrado', () => {
    const fixture = TestBed.createComponent(PersonajeAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.acompanante-boton')).toBeTruthy();
    expect(element.querySelector('.ocultar-acompanante')).toBeTruthy();
    expect(element.querySelector('svg')).toBeTruthy();
    expect(element.querySelector('.chat-ado')).toBeFalsy();
    expect(element.querySelector('.acompanante-boton')?.getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('al pulsar a Ado se abre su chat junto al marco y al pulsar otra vez se cierra', () => {
    const fixture = TestBed.createComponent(PersonajeAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const boton = element.querySelector('.acompanante-boton') as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();
    expect(element.querySelector('.chat-ado')).toBeTruthy();
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('svg')?.getAttribute('data-estado')).toBe('bien');
    boton.click();
    fixture.detectChanges();
    expect(element.querySelector('.chat-ado')).toBeFalsy();
    expect(boton.getAttribute('aria-expanded')).toBe('false');
  });

  it('cambia de expresión según el estado del servicio', () => {
    const fixture = TestBed.createComponent(PersonajeAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const oda = TestBed.inject(OdaEstadoService);
    for (const estado of ['bien', 'positivo', 'triste'] as const) {
      oda.mostrar(estado, 60000);
      fixture.detectChanges();
      expect(element.querySelector('svg')?.getAttribute('data-estado')).toBe(estado);
    }
    oda.mostrar('normal');
    fixture.detectChanges();
    expect(element.querySelector('svg')?.getAttribute('data-estado')).toBe('normal');
    expect(element.querySelector('.placa')?.textContent).toContain('ADO');
  });

  it('el chat saluda y ofrece preguntas sugeridas pulsables', () => {
    const fixture = TestBed.createComponent(PersonajeAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('.acompanante-boton') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('.chat-mensajes')?.textContent).toContain('Soy Ado');
    const sugeridas = element.querySelectorAll('.sugerida');
    expect(sugeridas.length).toBe(6);
    expect(sugeridas[0].textContent).toContain('¿Qué es RelicPocket?');
    expect(element.querySelector('#chat-ado-campo')).toBeTruthy();
  });

  it('Esc cierra el chat y el foco vuelve a Ado', () => {
    const fixture = TestBed.createComponent(PersonajeAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const boton = element.querySelector('.acompanante-boton') as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();
    const panel = element.querySelector('.chat-ado') as HTMLElement;
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('.chat-ado')).toBeFalsy();
    expect(document.activeElement).toBe(boton);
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
