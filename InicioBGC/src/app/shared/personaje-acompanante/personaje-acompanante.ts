import { isPlatformBrowser } from '@angular/common';
import { ChatAdo } from '../chat-ado/chat-ado/chat-ado';
import { OdaEstadoService } from '../oda-estado.service';
import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';

/**
 * Ado, acompañante original del archivo: retrato chibi dibujado por
 * piezas en SVG dentro de un marco cuadrado elegante que acompaña al
 * hacer scroll. Pelo largo azul marino, ojos turquesa, camisa blanca
 * y lazo oscuro con rosa azul. Su expresión depende del contexto
 * (OdaEstadoService): normal asomándose por el borde inferior con
 * mirada de reojo, respondiendo con ojos de punto mientras piensa,
 * pulgar arriba si algo sale bien, ojos con estrella y palitos
 * luminosos ante algo positivo y ojos llorosos ante un error.
 * Al pulsarla se abre su chat local (V18, app-chat-ado) junto al
 * marco; mientras conversa no pasea. Sigue el cursor, parpadea, de
 * vez en cuando su marco se desplaza por el borde inferior y vuelve.
 * Respeta prefers-reduced-motion, se puede ocultar y pausa su bucle
 * rAF fuera de pantalla.
 */
const CLAVE_OCULTA = 'iniciobgc-acompanante-oculta';

@Component({
  selector: 'app-personaje-acompanante',
  imports: [ChatAdo],
  templateUrl: './personaje-acompanante.html',
  styleUrl: './personaje-acompanante.css',
})
export class PersonajeAcompanante {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly oda = inject(OdaEstadoService);

  protected readonly estado = this.oda.estado;

  protected readonly oculta = signal(false);
  protected readonly chatAbierto = signal(false);
  protected readonly caminando = signal(false);
  protected readonly parpadeando = signal(false);

  private parpadeoTimer: ReturnType<typeof setTimeout> | undefined;

  private rafId = 0;
  private enPantalla = true;
  private movimientoReducido = false;
  private ratonX = -1;
  private ratonY = -1;
  private miradaX = 0;
  private miradaY = 0;
  private posicionX = 0;
  private fase: 'quieta' | 'ida' | 'pausa' | 'vuelta' = 'quieta';
  private destinoX = 0;
  private proximoPaseo = 0;
  private finPausa = 0;
  private ultimoFrame = 0;
  private observador: IntersectionObserver | undefined;
  private mediaQuery: MediaQueryList | undefined;

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;

    afterNextRender(() => {
      try {
        this.oculta.set(window.localStorage.getItem(CLAVE_OCULTA) === '1');
      } catch {
        // Sin almacenamiento disponible, la acompañante se muestra.
      }

      this.mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.movimientoReducido = this.mediaQuery.matches;
      const alCambiarMovimiento = (event: MediaQueryListEvent): void => {
        this.movimientoReducido = event.matches;
        if (event.matches) this.detenerTodo();
        else this.arrancar();
      };
      this.mediaQuery.addEventListener('change', alCambiarMovimiento);

      const alMoverRaton = (event: PointerEvent): void => {
        this.ratonX = event.clientX;
        this.ratonY = event.clientY;
      };
      window.addEventListener('pointermove', alMoverRaton, { passive: true });
      window.addEventListener('pointerdown', alMoverRaton, { passive: true });

      const alCambiarVisibilidad = (): void => {
        if (document.hidden) this.detenerBucle();
        else this.arrancar();
      };
      document.addEventListener('visibilitychange', alCambiarVisibilidad);

      if (typeof IntersectionObserver !== 'undefined') {
        this.observador = new IntersectionObserver(
          (entries) => {
            this.enPantalla = entries.some((entry) => entry.isIntersecting);
            if (this.enPantalla) this.arrancar();
            else this.detenerBucle();
          },
          { threshold: 0 },
        );
        this.observador.observe(this.host.nativeElement);
      }

      this.destroyRef.onDestroy(() => {
        this.mediaQuery?.removeEventListener('change', alCambiarMovimiento);
        window.removeEventListener('pointermove', alMoverRaton);
        window.removeEventListener('pointerdown', alMoverRaton);
        document.removeEventListener('visibilitychange', alCambiarVisibilidad);
        this.observador?.disconnect();
        this.detenerTodo();
      });

      this.arrancar();
    });
  }

  private readonly botonAdo = viewChild<ElementRef<HTMLButtonElement>>('botonAdo');

  /** Pulsar a Ado abre o cierra su chat junto al marco. */
  protected alternarChat(): void {
    if (this.chatAbierto()) {
      this.cerrarChat();
      return;
    }
    this.chatAbierto.set(true);
    // Mientras conversa, Ado se queda quieta en su esquina.
    this.detenerTodo();
    this.oda.mostrar('bien', 3200);
  }

  protected cerrarChat(): void {
    if (!this.chatAbierto()) return;
    this.chatAbierto.set(false);
    this.oda.mostrar('normal');
    // El foco vuelve a Ado, de donde salió al abrir el chat.
    this.botonAdo()?.nativeElement.focus();
    this.arrancar();
  }

  protected ocultar(): void {
    this.chatAbierto.set(false);
    this.oculta.set(true);
    this.detenerTodo();
    this.guardarPreferencia(true);
  }

  protected mostrar(): void {
    this.oculta.set(false);
    this.guardarPreferencia(false);
    this.arrancar();
  }

  private guardarPreferencia(oculta: boolean): void {
    try {
      window.localStorage.setItem(CLAVE_OCULTA, oculta ? '1' : '0');
    } catch {
      // La preferencia simplemente no persiste.
    }
  }

  private arrancar(): void {
    if (this.movimientoReducido || this.oculta() || this.chatAbierto() || document.hidden || !this.enPantalla) return;
    if (this.rafId !== 0) return;
    this.proximoPaseo = performance.now() + 14000 + Math.random() * 10000;
    this.ultimoFrame = performance.now();
    this.programarParpadeo();
    this.rafId = requestAnimationFrame(this.bucle);
  }

  private detenerBucle(): void {
    if (this.rafId !== 0) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  private detenerTodo(): void {
    this.detenerBucle();
    if (this.parpadeoTimer !== undefined) clearTimeout(this.parpadeoTimer);
    this.parpadeando.set(false);
    this.caminando.set(false);
    this.fase = 'quieta';
    this.posicionX = 0;
    this.miradaX = 0;
    this.miradaY = 0;
    this.aplicarTransformaciones();
  }

  private programarParpadeo(): void {
    if (this.parpadeoTimer !== undefined) clearTimeout(this.parpadeoTimer);
    this.parpadeoTimer = setTimeout(
      () => {
        if (this.movimientoReducido || this.oculta() || document.hidden) return;
        this.parpadeando.set(true);
        setTimeout(() => this.parpadeando.set(false), 150);
        this.programarParpadeo();
      },
      2400 + Math.random() * 2800,
    );
  }

  private readonly bucle = (ahora: number): void => {
    this.rafId = 0;
    if (this.movimientoReducido || this.oculta() || this.chatAbierto() || document.hidden || !this.enPantalla) return;
    const dt = Math.min(50, ahora - this.ultimoFrame) / 1000;
    this.ultimoFrame = ahora;

    this.actualizarMirada();
    this.actualizarPaseo(ahora, dt);
    this.aplicarTransformaciones();
    this.rafId = requestAnimationFrame(this.bucle);
  };

  private actualizarMirada(): void {
    if (this.ratonX < 0) return;
    const caja = this.host.nativeElement.getBoundingClientRect();
    const centroX = caja.left + caja.width / 2 + this.posicionX;
    const centroY = caja.top + caja.height * 0.32;
    const dx = this.ratonX - centroX;
    const dy = this.ratonY - centroY;
    const distancia = Math.max(1, Math.hypot(dx, dy));
    const alcance = Math.min(1, distancia / 420);
    const objetivoX = (dx / distancia) * 3.2 * alcance;
    const objetivoY = (dy / distancia) * 2.2 * alcance;
    // Suavizado: la mirada y la cabeza llegan con un pequeño retardo.
    this.miradaX += (objetivoX - this.miradaX) * 0.08;
    this.miradaY += (objetivoY - this.miradaY) * 0.08;
  }

  private actualizarPaseo(ahora: number, dt: number): void {
    const velocidad = 58; // px/s, un paseo tranquilo
    if (this.fase === 'quieta') {
      if (ahora >= this.proximoPaseo && window.innerWidth > 560) {
        const maximo = Math.max(160, window.innerWidth - 320);
        this.destinoX = -(140 + Math.random() * (maximo - 140));
        this.fase = 'ida';
        this.caminando.set(true);
      } else if (ahora >= this.proximoPaseo) {
        this.proximoPaseo = ahora + 16000;
      }
      return;
    }
    if (this.fase === 'pausa') {
      if (ahora >= this.finPausa) {
        this.fase = 'vuelta';
        this.caminando.set(true);
          }
      return;
    }
    const destino = this.fase === 'ida' ? this.destinoX : 0;
    const paso = velocidad * dt;
    if (Math.abs(destino - this.posicionX) <= paso) {
      this.posicionX = destino;
      this.caminando.set(false);
      if (this.fase === 'ida') {
        this.fase = 'pausa';
        this.finPausa = ahora + 1800;
          } else {
        this.fase = 'quieta';
        this.proximoPaseo = ahora + 20000 + Math.random() * 16000;
      }
    } else {
      this.posicionX += Math.sign(destino - this.posicionX) * paso;
    }
  }

  private aplicarTransformaciones(): void {
    const estilo = this.host.nativeElement.style;
    estilo.setProperty('--mirada-x', `${this.miradaX.toFixed(2)}px`);
    estilo.setProperty('--mirada-y', `${this.miradaY.toFixed(2)}px`);
    estilo.setProperty('--cabeza-giro', `${(this.miradaX * 1.9).toFixed(2)}deg`);
    estilo.setProperty('--cabeza-x', `${(this.miradaX * 0.9).toFixed(2)}px`);
    estilo.setProperty('--posicion-x', `${this.posicionX.toFixed(1)}px`);
  }
}
