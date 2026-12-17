import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AvisosService } from '../../avisos/avisos.service';
import { OdaEstadoService } from '../../oda-estado.service';
import { ChatAdo } from './chat-ado';

describe('ChatAdo', () => {
  beforeEach(async () => {
    // Movimiento reducido: respuesta casi inmediata en las pruebas.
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

    await TestBed.configureTestingModule({
      imports: [ChatAdo],
      providers: [provideRouter([])],
    }).compileComponents();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function abrir() {
    const fixture = TestBed.createComponent(ChatAdo);
    fixture.componentRef.setInput('abierto', true);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('cerrado no pinta el panel; abierto saluda con sugeridas y campo', () => {
    const fixture = TestBed.createComponent(ChatAdo);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.chat-ado')).toBeFalsy();

    fixture.componentRef.setInput('abierto', true);
    fixture.detectChanges();
    expect(element.querySelector('.chat-ado')).toBeTruthy();
    expect(element.textContent).toContain('¡Hola! Soy Ado.');
    expect(element.querySelectorAll('.sugerida').length).toBe(6);
    expect(element.querySelector('#chat-ado-campo')).toBeTruthy();
    expect(element.querySelector('.chat-mensajes')?.getAttribute('aria-live')).toBe('polite');
  });

  it('una pregunta sugerida se responde con enlace a su entrada', () => {
    const { fixture, element } = abrir();
    const sugerida = [...element.querySelectorAll<HTMLButtonElement>('.sugerida')].find((boton) =>
      boton.textContent?.includes('ajedrez de 6'),
    );
    sugerida?.click();
    fixture.detectChanges();
    // Mientras piensa: indicador y ojos de punto.
    expect(element.querySelector('.mensaje-pensando')).toBeTruthy();
    expect(TestBed.inject(OdaEstadoService).estado()).toBe('respondiendo');

    vi.advanceTimersByTime(200);
    fixture.detectChanges();
    expect(element.textContent).toContain('ajedrez hexagonal para 6 jugadores');
    const enlace = element.querySelector<HTMLAnchorElement>('.mensaje-enlace');
    expect(enlace?.textContent).toContain('Lo cuento en la V8');
    expect(enlace?.getAttribute('href')).toBe('/bitacora/relicpocket-v8');
    expect(TestBed.inject(OdaEstadoService).estado()).toBe('positivo');
  });

  it('una pregunta escrita sin acentos también se entiende', () => {
    const { fixture, element } = abrir();
    const campo = element.querySelector<HTMLInputElement>('#chat-ado-campo');
    if (!campo) throw new Error('sin campo');
    campo.value = 'que minijuegos hay';
    campo.dispatchEvent(new Event('input'));
    element
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(200);
    fixture.detectChanges();
    expect(element.textContent).toContain('catálogo de minijuegos');
    expect(element.querySelector('.mensaje-enlace')?.textContent).toContain('V9');
  });

  it('lo que no sabe lo dice con cara triste y sin enlace', () => {
    const { fixture, element } = abrir();
    const campo = element.querySelector<HTMLInputElement>('#chat-ado-campo');
    if (!campo) throw new Error('sin campo');
    campo.value = '¿cuál es la capital de Francia?';
    campo.dispatchEvent(new Event('input'));
    element
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(200);
    fixture.detectChanges();
    expect(element.textContent).toContain('no lo tengo en mi bitácora todavía');
    expect(element.querySelector('.mensaje-enlace')).toBeFalsy();
    expect(TestBed.inject(OdaEstadoService).estado()).toBe('triste');
  });

  it('enviar el campo vacío avisa en amarillo y no añade mensajes', () => {
    const { fixture, element } = abrir();
    const antes = element.querySelectorAll('.mensaje').length;
    element
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(element.querySelectorAll('.mensaje').length).toBe(antes);
    const avisos = TestBed.inject(AvisosService).avisos();
    expect(avisos.length).toBe(1);
    expect(avisos[0].tipo).toBe('aviso');
    expect(element.querySelector('#chat-ado-campo')?.getAttribute('aria-invalid')).toBe('true');
  });
});
