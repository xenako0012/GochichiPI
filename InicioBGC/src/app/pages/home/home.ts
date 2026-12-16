import { isPlatformBrowser, NgOptimizedImage } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroAudioService } from '../../shared/aero-audio.service';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

interface Bubble {
  id: number;
  left: number;
  bottom: number;
  size: number;
  duration: number;
  delay: number;
  popped: boolean;
}

type VersionFilter = 'all' | 'v12' | 'v11' | 'v10' | 'v9' | 'personajes' | 'party' | 'v8' | 'v7' | 'v6' | 'v5' | 'v4' | 'v3' | 'v2' | 'v1';

@Component({
  selector: 'app-home',
  imports: [RouterLink, NgOptimizedImage, AeroPortalShell],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  protected readonly audio = inject(AeroAudioService);

  private readonly bubbleTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private petPulseTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly clockNow = signal<Date | null>(null);
  protected readonly versionFilter = signal<VersionFilter>('all');
  protected readonly searchTerm = signal('');

  protected readonly petHappiness = signal(95);
  protected readonly petSprite = signal('💧');
  protected readonly petStatusText = signal('¡Broti explora el archivo!');
  protected readonly petPulsing = signal(false);

  protected readonly heroBubbles = signal<Bubble[]>([
    { id: 1, left: 10, bottom: 12, size: 22, duration: 5.2, delay: 0.1, popped: false },
    { id: 2, left: 32, bottom: 18, size: 16, duration: 4.5, delay: 1.0, popped: false },
    { id: 3, left: 68, bottom: 14, size: 24, duration: 5.8, delay: 0.6, popped: false },
    { id: 4, left: 88, bottom: 16, size: 18, duration: 4.8, delay: 1.4, popped: false },
  ]);

  protected readonly timeHoursMinutes = computed(() => {
    const now = this.clockNow();
    if (!now) return '--:--';
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  });

  protected readonly timeSeconds = computed(() => {
    const now = this.clockNow();
    return now ? String(now.getSeconds()).padStart(2, '0') : '--';
  });

  protected readonly dateString = computed(() => {
    const now = this.clockNow();
    return now
      ? new Intl.DateTimeFormat('es-ES', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
        }).format(now)
      : 'Sincronizando...';
  });

  protected readonly showV12 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v12';
    const queryOk =
      !q ||
      'relicpocket v12 amigos eventos cooperativos reales solicitudes notificaciones claro recompensa'.includes(q);
    return filterOk && queryOk;
  });

  protected readonly showV11 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v11';
    const queryOk =
      !q ||
      'relicpocket v11 responsive sin estirar canvas letterbox consola movil tablet estadisticas claro mapa'.includes(q);
    return filterOk && queryOk;
  });

  protected readonly showV10 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v10';
    const queryOk =
      !q ||
      'relicpocket v10 pausa antitrampas nonce marcas secuencia luces entrada consola'.includes(q);
    return filterOk && queryOk;
  });

  protected readonly showV9 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v9';
    const queryOk =
      !q ||
      'relicpocket v9 catalogo minijuegos movil navegacion inferior records 404'.includes(q);
    return filterOk && queryOk;
  });

  protected readonly showPersonajes = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'personajes';
    const queryOk =
      !q ||
      'nuevos personajes sprites rediseno brotito florabrote arboris orejitas lunareja celestina cometin astrolin cosmorion pinguino'.includes(
        q,
      );
    return filterOk && queryOk;
  });

  protected readonly showParty = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'party';
    const queryOk =
      !q ||
      'party multijugador real salones cpu socket mysql mira fuera caldero spa bufe golf desconexion'.includes(
        q,
      );
    return filterOk && queryOk;
  });

  protected readonly showV8 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v8';
    const queryOk =
      !q ||
      'relicpocket v8 ajedrez hexagonal seis jugadores multijugador bots salon temporizador'.includes(
        q,
      );
    return filterOk && queryOk;
  });

  protected readonly showV7 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v7';
    const queryOk =
      !q ||
      'relicpocket v7 ajedrez niveles spam mimar progresion mariadb arranque verificacion'.includes(
        q,
      );
    return filterOk && queryOk;
  });

  protected readonly showV6 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v6';
    const queryOk =
      !q ||
      'relicpocket v6 consola portatil minijuegos caldero humeante espora golf resultados mysql antitrampas'.includes(
        q,
      );
    return filterOk && queryOk;
  });

  protected readonly showV5 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v5';
    const queryOk =
      !q ||
      'relicpocket v5 evolucion florabrote arboris lunareja celestina astrolin cosmorion mapa poblado seguridad pr1 mysql'.includes(
        q,
      );
    return filterOk && queryOk;
  });

  protected readonly showV4 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v4';
    const queryOk =
      !q || 'relicpocket v4 mysql jwt sprites minijuegos salto luces momo lunapixel'.includes(q);
    return filterOk && queryOk;
  });

  protected readonly showV3 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v3';
    const queryOk =
      !q || 'relicpocket v3 bosque libro mascota brotito orejitas cometin'.includes(q);
    return filterOk && queryOk;
  });

  protected readonly showV2 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v2';
    const queryOk =
      !q || 'relicpocket v2 landing mysql retroconsole daltonismo logojpn'.includes(q);
    return filterOk && queryOk;
  });

  protected readonly showV1 = computed(() => {
    const f = this.versionFilter();
    const q = this.searchTerm().trim().toLowerCase();
    const filterOk = f === 'all' || f === 'v1';
    const queryOk =
      !q || 'gochichi v1 tamapals 14 pantallas lcd pixel mockup'.includes(q);
    return filterOk && queryOk;
  });

  constructor() {
    let clockTimer: ReturnType<typeof setInterval> | undefined;

    if (isPlatformBrowser(this.platformId)) {
      afterNextRender(() => {
        this.clockNow.set(new Date());
        clockTimer = setInterval(() => this.clockNow.set(new Date()), 1000);
      });
    }

    this.destroyRef.onDestroy(() => {
      if (clockTimer !== undefined) clearInterval(clockTimer);
      if (this.petPulseTimer !== undefined) clearTimeout(this.petPulseTimer);
      for (const timer of this.bubbleTimers.values()) clearTimeout(timer);
      this.bubbleTimers.clear();
    });
  }

  protected setVersionFilter(filter: VersionFilter): void {
    this.versionFilter.set(filter);
  }

  protected updateSearch(value: string): void {
    this.searchTerm.set(value);
  }

  protected interactPet(action: 'feed' | 'play' | 'docs'): void {
    this.petHappiness.update((value) => Math.min(100, value + 2));
    this.petPulsing.set(true);
    if (this.petPulseTimer !== undefined) clearTimeout(this.petPulseTimer);
    this.petPulseTimer = setTimeout(() => this.petPulsing.set(false), 300);

    if (action === 'feed') {
      this.petSprite.set('🫧');
      this.petStatusText.set('¡Gotita fresca! +Energía');
      this.audio.playBubblePop(540, 860);
    } else if (action === 'play') {
      this.petSprite.set('💚');
      this.petStatusText.set('¡Broti está feliz contigo!');
      this.audio.playBubblePop(660, 980);
    } else {
      this.petSprite.set('📖');
      this.petStatusText.set('Libro de Bolsillo al día');
      this.audio.playBubblePop(440, 680);
    }
  }

  protected popHeroBubble(id: number): void {
    this.heroBubbles.update((bubbles) =>
      bubbles.map((b) => (b.id === id ? { ...b, popped: true } : b)),
    );
    this.audio.playBubblePop(660, 260);

    const prev = this.bubbleTimers.get(id);
    if (prev !== undefined) clearTimeout(prev);

    const timer = setTimeout(() => {
      this.heroBubbles.update((bubbles) =>
        bubbles.map((b) => (b.id === id ? { ...b, popped: false } : b)),
      );
      this.bubbleTimers.delete(id);
    }, 650);
    this.bubbleTimers.set(id, timer);
  }
}
