import {
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvisosService } from '../../avisos/avisos.service';
import { YanEstadoService } from '../../yan-estado.service';
import { PREGUNTAS_SUGERIDAS, SALUDO_YAN } from '../yan-conocimiento';
import { buscarRespuesta } from '../chat-yan-logica';

interface MensajeChat {
  id: number;
  de: 'yan' | 'tu';
  texto: string;
  /** Enlace «Lo cuento en la X.Y →» cuando la respuesta tiene entrada. */
  entrada: string | null;
  ruta: string | null;
}

/**
 * Chat local «Pregúntale a Yan» (versión 7), junto a Yan en InicioBGC.
 *
 * Al pulsar a Yan (o el botón de la cabecera) se abre este panel:
 * saludo, preguntas sugeridas pulsables y campo de texto. Yan
 * «piensa» un instante dando saltitos y responde solo desde su base
 * de conocimiento (yan-conocimiento.ts) con el estado del tema y
 * enlace a la actualización que lo respalda, con la numeración
 * jerárquica; si no sabe, fallback honesto y se agacha. Sin API ni conexión: funciona también sin internet el día
 * de la defensa. Campo vacío = aviso amarillo de los de colores.
 *
 * Accesible: foco al campo al abrir (y de vuelta a Yan al cerrar,
 * eso lo hace el componente padre), Esc cierra, conversación con
 * aria-live y movimiento reducido respetado.
 */
@Component({
  selector: 'app-chat-yan',
  imports: [RouterLink],
  templateUrl: './chat-yan.html',
  styleUrl: './chat-yan.css',
})
export class ChatYan {
  readonly abierto = input(false);
  readonly cerrar = output<void>();

  private readonly yan = inject(YanEstadoService);
  private readonly avisos = inject(AvisosService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');

  protected readonly sugeridas = PREGUNTAS_SUGERIDAS;
  protected readonly mensajes = signal<readonly MensajeChat[]>([
    { id: 0, de: 'yan', texto: SALUDO_YAN, entrada: null, ruta: null },
  ]);
  protected readonly texto = signal('');
  protected readonly pensando = signal(false);
  protected readonly campoInvalido = signal(false);

  private siguienteId = 1;
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // Al abrir, el foco va al campo para poder escribir sin ratón.
    effect(() => {
      if (this.abierto()) {
        requestAnimationFrame(() => this.campo()?.nativeElement.focus());
      }
    });
    this.destroyRef.onDestroy(() => {
      if (this.temporizador !== undefined) clearTimeout(this.temporizador);
    });
  }

  protected alEscribir(event: Event): void {
    this.texto.set((event.target as HTMLInputElement).value);
    this.campoInvalido.set(false);
  }

  protected enviar(event: Event): void {
    event.preventDefault();
    this.preguntar(this.texto());
  }

  protected preguntar(pregunta: string): void {
    if (this.pensando()) return;
    const limpia = pregunta.trim();
    if (limpia === '') {
      this.campoInvalido.set(true);
      this.yan.mostrar('triste', 2600);
      this.avisos.aviso('Escribe una pregunta o pulsa una de las sugeridas.', {
        titulo: 'Pregúntale a Yan',
        clave: 'chat-yan-vacio',
        duracionMs: 5000,
      });
      this.campo()?.nativeElement.focus();
      return;
    }

    this.texto.set('');
    this.anadir({ de: 'tu', texto: limpia, entrada: null, ruta: null });
    this.pensando.set(true);
    this.yan.mostrar('respondiendo', 60000);

    const respuesta = buscarRespuesta(limpia);
    // Un instante de «pensando» dando saltitos; con movimiento
    // reducido, respuesta casi inmediata.
    const espera = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 60 : 700;
    this.temporizador = setTimeout(() => {
      this.pensando.set(false);
      this.anadir({
        de: 'yan',
        texto: respuesta.texto,
        entrada: respuesta.entrada,
        ruta: respuesta.ruta,
      });
      this.yan.mostrar(respuesta.expresion, 5200);
      this.campo()?.nativeElement.focus();
    }, espera);
  }

  protected reiniciar(): void {
    if (this.pensando()) return;
    this.mensajes.set([{ id: 0, de: 'yan', texto: SALUDO_YAN, entrada: null, ruta: null }]);
    this.siguienteId = 1;
    this.yan.mostrar('bien', 3200);
    this.campo()?.nativeElement.focus();
  }

  protected alPulsarTecla(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.cerrar.emit();
    }
  }

  private anadir(mensaje: Omit<MensajeChat, 'id'>): void {
    this.mensajes.update((actuales) => [...actuales, { ...mensaje, id: this.siguienteId++ }]);
    requestAnimationFrame(() => {
      const lista = this.lista()?.nativeElement;
      if (lista) lista.scrollTop = lista.scrollHeight;
    });
  }
}
