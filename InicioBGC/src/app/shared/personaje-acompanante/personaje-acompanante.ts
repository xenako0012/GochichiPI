import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { ChatYan } from '../chat-yan/chat-yan/chat-yan';
import { YAN_AVATAR } from '../yan-avatar';
import { YanEstadoService } from '../yan-estado.service';

/**
 * Yan, el gato blanco pixel art con gafas rojas, acompañante de
 * InicioBGC desde la versión 7. Flota en la esquina inferior derecha
 * con animaciones CSS: flotación tranquila, parpadeo con un breve
 * achatado, salto al pasar el ratón y estados al responder (saltitos
 * pensando, salto alegre si sale bien, brillo dorado en positivo y
 * agachado sin color si está triste o no sabe algo). Al pulsarlo se
 * abre el chat local «Pregúntale a Yan»; también se abre desde la
 * cabecera o con el enlace ?chat=yan. Se puede ocultar y respeta
 * prefers-reduced-motion.
 */
const CLAVE_OCULTO = 'iniciobgc-yan-oculto';

@Component({
  selector: 'app-yan-acompanante',
  imports: [ChatYan],
  templateUrl: './personaje-acompanante.html',
  styleUrl: './personaje-acompanante.css',
})
export class YanAcompanante {
  private readonly platformId = inject(PLATFORM_ID);
  protected readonly yan = inject(YanEstadoService);

  protected readonly avatar = YAN_AVATAR;
  protected readonly estado = this.yan.estado;
  protected readonly chatAbierto = this.yan.chatAbierto;
  protected readonly oculto = signal(false);

  private readonly botonYan = viewChild<ElementRef<HTMLButtonElement>>('botonYan');

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    afterNextRender(() => {
      try {
        this.oculto.set(window.localStorage.getItem(CLAVE_OCULTO) === '1');
      } catch {
        // Sin almacenamiento disponible, Yan se muestra.
      }
      // Enlace directo al chat: /?chat=yan (útil para compartir y defender).
      if (new URLSearchParams(window.location.search).get('chat') === 'yan') {
        this.oculto.set(false);
        this.yan.abrirChat();
      }
    });
  }

  protected alternarChat(): void {
    this.yan.alternarChat();
  }

  protected cerrarChat(): void {
    this.yan.cerrarChat();
    // El foco vuelve a Yan, de donde salió al abrir el chat.
    this.botonYan()?.nativeElement.focus();
  }

  protected ocultar(): void {
    this.yan.cerrarChat();
    this.oculto.set(true);
    this.guardarPreferencia(true);
  }

  protected mostrar(): void {
    this.oculto.set(false);
    this.guardarPreferencia(false);
    this.yan.mostrar('bien', 3200);
  }

  private guardarPreferencia(oculto: boolean): void {
    try {
      window.localStorage.setItem(CLAVE_OCULTO, oculto ? '1' : '0');
    } catch {
      // La preferencia simplemente no persiste.
    }
  }
}
