import { NgOptimizedImage } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

interface ScopeItem {
  module: string;
  description: string;
  routeOrFiles: string;
  status: 'IMPLEMENTADO' | 'PRÓXIMA FASE';
}

interface PaletteToken {
  light: string;
  dark: string;
  token: string;
  usage: string;
}

interface SpeciesInfo {
  id: 'huevo1' | 'huevo2' | 'huevo3';
  eggLabel: string;
  name: string;
  trait: string;
  description: string;
  accentHex: string;
}

interface KeyMechanic {
  area: string;
  detail: string;
}

type VisionFilter = 'none' | 'deu' | 'pro' | 'tri';

@Component({
  selector: 'app-relicpocket-v3',
  imports: [RouterLink, NgOptimizedImage, AeroPortalShell],
  templateUrl: './relicpocket-v3.html',
  styleUrl: './relicpocket-v3.css',
})
export class RelicPocketV3 {
  protected readonly selectedSpeciesId = signal<'huevo1' | 'huevo2' | 'huevo3'>('huevo1');
  protected readonly isNightMode = signal(false);
  protected readonly visionFilter = signal<VisionFilter>('none');
  protected readonly hunger = signal(100);
  protected readonly happiness = signal(100);
  protected readonly energy = signal(82);
  protected readonly hygiene = signal(100);
  protected readonly coins = signal(290);
  protected readonly forestActionNote = signal(
    'Claro del bosque activo · Manta de Picnic colocada desde /libro.',
  );

  protected readonly scopeItems: readonly ScopeItem[] = [
    {
      module: 'LandingPage y Consola Demo',
      description:
        'Acceso dual (Iniciar sesión / Crear cuenta), eventos desde MySQL con fallback local y consola retro animada.',
      routeOrFiles: '/ (LandingPage.tsx, RetroConsole.tsx)',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'Selección Inicial y Nombre Obligatorio',
      description:
        '3 huevos con nombre obligatorio para avanzar y bloqueo total tras asignar mascota.',
      routeOrFiles: '/seleccion-huevo (EggSelectionPage.tsx)',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'Tutorial de 5 Pasos y Transición',
      description:
        'Guía inicial de una sola vez y apagado/encendido cinemático hacia el hábitat.',
      routeOrFiles: '/intro, /entrada-consola (antes /entrada-tamagotchi, con redirección)',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'Claro del Bosque a Pantalla Completa',
      description:
        'Motor Canvas pixel-art sin carcasa externa, 3 especies distintas, ciclo Día/Noche, 5 cuidados, audio 8-bit y HUD flotante.',
      routeOrFiles: '/mascota (PetPage.tsx, ForestCanvas.tsx)',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'Libro de Bolsillo (/libro)',
      description:
        'Libro cerrado con animación de apertura, diario de doble página, Tienda de Objetos, Tienda de Comida, Inventario y Amigos con persistencia en localStorage.',
      routeOrFiles: '/libro (BookPage.tsx, gameStorage.ts)',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'Autenticación Real, Salón de Eventos y WebSockets',
      description:
        'Login/Registro en MySQL, minijuegos y visitas en directo con Socket.IO.',
      routeOrFiles: 'server.ts, socket.ts',
      status: 'PRÓXIMA FASE',
    },
  ];

  protected readonly paletteTokens: readonly PaletteToken[] = [
    {
      light: '#F6ECD7',
      dark: '#1A1310',
      token: '--bg-page',
      usage: 'Fondo base en pantallas de bienvenida, selección y tutorial.',
    },
    {
      light: '#C8401E',
      dark: '#FF784E',
      token: '--accent-primary',
      usage: 'Botones principales y estados destacados con --accent-text.',
    },
    {
      light: '#F2C14E',
      dark: '#DDA22A',
      token: '--accent-secondary',
      usage: 'Detalles dorados retro, cierres del libro y acentos de consola.',
    },
    {
      light: '#0F5C68',
      dark: '#2292A4',
      token: '--hud-accent',
      usage: 'Acento del HUD flotante del claro del bosque y barras segmentadas de 20 celdas.',
    },
    {
      light: '#F6DCB8',
      dark: '#9C5B3E',
      token: 'Libro (/libro)',
      usage: 'Páginas de pergamino y cubierta de cuero con marcapáginas de colores.',
    },
  ];

  protected readonly speciesList: readonly SpeciesInfo[] = [
    {
      id: 'huevo1',
      eggLabel: 'Huevo Verde',
      name: 'Brotito',
      trait: 'huevo1 · Equilibrado',
      description: 'Cuerpo verde esmeralda con brote de dos hojas animadas.',
      accentHex: '#2f9e59',
    },
    {
      id: 'huevo2',
      eggLabel: 'Huevo Rosa',
      name: 'Orejitas',
      trait: 'huevo2 · Social',
      description: 'Conejita rosada de orejas largas, interior pastel y lazo dorado.',
      accentHex: '#d45a8b',
    },
    {
      id: 'huevo3',
      eggLabel: 'Huevo Azul',
      name: 'Cometín',
      trait: 'huevo3 · Explorador',
      description: 'Criatura azul cobalto con antena estelar y bufanda dorada.',
      accentHex: '#246391',
    },
  ];

  protected readonly keyMechanics: readonly KeyMechanic[] = [
    {
      area: 'Bloqueo estricto de mascota',
      detail:
        'Una vez elegida y nombrada en /seleccion-huevo, la selección se guarda en localStorage (relicpocket.starter-selection). Ni saveStarterSelection(), ni /seleccion-huevo, ni /mascota permiten cambiar o sobrescribir la mascota asignada (VÍNCULO ACTIVO · BLOQUEADO).',
    },
    {
      area: 'Hábitat Canvas 16-bit',
      detail:
        'Escenario interactivo a pantalla completa (ForestCanvas.tsx): permite acariciar a la mascota, moverla por el claro, descubrir monedas (+5) en las setas, alternar Día/Noche con luciérnagas y farolillo (LUZ ON / LUZ OFF) y ejecutar los 5 cuidados (COMER, JUGAR, LIMPIAR, MIMAR, LUZ) con audio chiptune (ForestSoundFX).',
    },
    {
      area: 'Libro de Bolsillo (/libro)',
      detail:
        'En /mascota se muestra cerrado en el lateral izquierdo; al pulsarlo realiza la animación de apertura y navega a /libro. Dentro ofrece 4 pestañas superiores (Objetos, Comida, Inventario, Amigos), 4 marcapáginas laterales de filtro, cierre con ✕ y sincronización inmediata en localStorage (relicpocket.pocket-state).',
    },
    {
      area: 'Barra de navegación (<nav>)',
      detail:
        'Sustituye el enlace a Menú Principal por Salón de Eventos (preparado para futuros minijuegos), manteniendo Créditos (monedero), Avisos (notificaciones) y Cuenta.',
    },
  ];

  protected readonly selectedSpecies = computed(
    () =>
      this.speciesList.find((item) => item.id === this.selectedSpeciesId()) ??
      this.speciesList[0],
  );

  protected readonly canvasFilterCss = computed(() => {
    const mode = this.visionFilter();
    if (mode === 'deu') return 'url(#v3-deuteranopia-filter)';
    if (mode === 'pro') return 'url(#v3-protanopia-filter)';
    if (mode === 'tri') return 'url(#v3-tritanopia-filter)';
    return 'none';
  });

  protected selectSpecies(id: 'huevo1' | 'huevo2' | 'huevo3'): void {
    this.selectedSpeciesId.set(id);
    const chosen = this.speciesList.find((item) => item.id === id);
    if (chosen) {
      this.forestActionNote.set(
        `Vista previa de ${chosen.name} (${chosen.eggLabel}) en el claro del bosque.`,
      );
    }
  }

  protected setVisionFilter(mode: VisionFilter): void {
    this.visionFilter.set(mode);
  }

  protected applyCareAction(
    action: 'COMER' | 'JUGAR' | 'LIMPIAR' | 'MIMAR' | 'LUZ',
  ): void {
    if (action === 'COMER') {
      this.hunger.set(100);
      this.forestActionNote.set('COMER · Snack del claro servido (+Hambre 100%).');
    } else if (action === 'JUGAR') {
      this.happiness.set(100);
      this.energy.update((value) => Math.max(40, value - 6));
      this.forestActionNote.set('JUGAR · Paseo sobre la Manta de Picnic.');
    } else if (action === 'LIMPIAR') {
      this.hygiene.set(100);
      this.forestActionNote.set('LIMPIAR · Brisa limpia en el claro del bosque.');
    } else if (action === 'MIMAR') {
      this.happiness.update((value) => Math.min(100, value + 5));
      this.forestActionNote.set('MIMAR · Caricia directa en el Canvas 16-bit ♥');
    } else {
      const nextNight = !this.isNightMode();
      this.isNightMode.set(nextNight);
      this.energy.update((value) => (nextNight ? Math.min(100, value + 12) : value));
      this.forestActionNote.set(
        nextNight
          ? 'LUZ OFF · Luciérnagas y farolillo encendidos (+Energía).'
          : 'LUZ ON · Amanece en el claro del bosque.',
      );
    }
  }

  protected findMushroomCoins(): void {
    this.coins.update((value) => value + 5);
    this.forestActionNote.set('¡Seta explorada! +5 créditos añadidos al monedero.');
  }
}
