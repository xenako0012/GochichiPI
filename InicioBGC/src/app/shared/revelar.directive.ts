import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Directive, ElementRef, inject, PLATFORM_ID } from '@angular/core';

/**
 * Aparición suave al hacer scroll (lenguaje editorial V14).
 *
 * Solo actúa en el navegador: añade la clase que oculta el elemento y lo
 * revela cuando entra en pantalla con IntersectionObserver. En SSR, sin
 * JavaScript o con `prefers-reduced-motion`, el contenido se ve tal cual,
 * sin depender de la animación para existir.
 */
@Directive({
  selector: '[appRevelar]',
})
export class Revelar {
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    if (typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    const nodo = this.elemento.nativeElement;
    nodo.classList.add('revelar-oculto');

    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) {
            nodo.classList.remove('revelar-oculto');
            nodo.classList.add('revelar-visible');
            observador.disconnect();
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    );
    observador.observe(nodo);
    this.destroyRef.onDestroy(() => observador.disconnect());
  }
}
