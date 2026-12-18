import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { YanAcompanante } from './personaje-acompanante';
import { YanEstadoService } from '../yan-estado.service';

describe('YanAcompanante', () => {
  beforeEach(async () => {
    window.localStorage.removeItem('iniciobgc-yan-oculto');

    await TestBed.configureTestingModule({
      imports: [YanAcompanante],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('se muestra con su avatar, su placa y el botón de ocultar, chat cerrado', () => {
    const fixture = TestBed.createComponent(YanAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.yan-boton')).toBeTruthy();
    expect(element.querySelector('.ocultar-yan')).toBeTruthy();
    const img = element.querySelector<HTMLImageElement>('.yan-img');
    expect(img?.getAttribute('src')).toContain('data:image/webp;base64,');
    expect(element.querySelector('.yan-placa')?.textContent).toContain('YAN');
    expect(element.querySelector('.chat-yan')).toBeFalsy();
    expect(element.querySelector('.yan-boton')?.getAttribute('aria-expanded')).toBe('false');
  });

  it('al pulsar a Yan se abre su chat y al pulsar otra vez se cierra', () => {
    const fixture = TestBed.createComponent(YanAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const boton = element.querySelector('.yan-boton') as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();
    expect(element.querySelector('.chat-yan')).toBeTruthy();
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('.yan-img')?.getAttribute('data-estado')).toBe('bien');
    boton.click();
    fixture.detectChanges();
    expect(element.querySelector('.chat-yan')).toBeFalsy();
    expect(boton.getAttribute('aria-expanded')).toBe('false');
  });

  it('cambia de estado según el servicio (respondiendo, bien, positivo, triste)', () => {
    const fixture = TestBed.createComponent(YanAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const yan = TestBed.inject(YanEstadoService);
    for (const estado of ['respondiendo', 'bien', 'positivo', 'triste'] as const) {
      yan.mostrar(estado, 60000);
      fixture.detectChanges();
      expect(element.querySelector('.yan-img')?.getAttribute('data-estado')).toBe(estado);
      expect(element.querySelector('.yan-boton')?.classList.contains(`estado-${estado}`)).toBe(
        true,
      );
    }
    yan.mostrar('normal');
    fixture.detectChanges();
    expect(element.querySelector('.yan-img')?.getAttribute('data-estado')).toBe('normal');
  });

  it('el chat saluda en voz de Yan y ofrece preguntas sugeridas pulsables', () => {
    const fixture = TestBed.createComponent(YanAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('.yan-boton') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('.chat-mensajes')?.textContent).toContain('Soy Yan');
    const sugeridas = element.querySelectorAll('.sugerida');
    expect(sugeridas.length).toBe(6);
    expect(sugeridas[0].textContent).toContain('¿Qué es RelicPocket?');
    expect(element.querySelector('#chat-yan-campo')).toBeTruthy();
  });

  it('Esc cierra el chat y el foco vuelve a Yan', () => {
    const fixture = TestBed.createComponent(YanAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const boton = element.querySelector('.yan-boton') as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();
    const panel = element.querySelector('.chat-yan') as HTMLElement;
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('.chat-yan')).toBeFalsy();
    expect(document.activeElement).toBe(boton);
  });

  it('se puede ocultar y volver a mostrar', () => {
    const fixture = TestBed.createComponent(YanAcompanante);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('.ocultar-yan') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('.yan-boton')).toBeFalsy();
    const mostrar = element.querySelector('.mostrar-yan') as HTMLButtonElement;
    expect(mostrar).toBeTruthy();
    mostrar.click();
    fixture.detectChanges();
    expect(element.querySelector('.yan-boton')).toBeTruthy();
  });
});
