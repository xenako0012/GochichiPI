import { NgOptimizedImage } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroAudioService } from '../../shared/aero-audio.service';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

interface ModuleRow {
  module: string;
  details: string;
  status: 'IMPLEMENTADO' | 'PRÓXIMA FASE';
}

interface CatalogCategory {
  id: 'comida' | 'decoraciones' | 'recuerdos';
  label: string;
  count: string;
  summary: string;
  examples: string[];
}

interface MinigameSpec {
  id: 'salto' | 'recoleccion' | 'simon';
  title: string;
  trigger: string;
  mechanics: string;
  highlights: string[];
}

interface SimonPetal {
  id: number;
  label: string;
  color: string;
  freq: number;
  cx: number;
  cy: number;
}

@Component({
  selector: 'app-relicpocket-v4',
  imports: [RouterLink, NgOptimizedImage, AeroPortalShell],
  templateUrl: './relicpocket-v4.html',
  styleUrl: './relicpocket-v4.css',
})
export class RelicPocketV4 {
  private readonly audio = inject(AeroAudioService);

  protected readonly selectedCategoryId = signal<'comida' | 'decoraciones' | 'recuerdos'>('comida');
  protected readonly activePetal = signal<number | null>(null);
  protected readonly simonNote = signal(
    'Pulsa los 5 pétalos luminosos para probar los tonos chiptune de Simon Retro.',
  );
  protected readonly simonRound = signal(1);

  protected readonly modules: readonly ModuleRow[] = [
    {
      module: 'Backend Express + MySQL',
      details:
        'src/server.ts, src/database/ensureSchema.ts, database/schema.sql, scripts/dev-all.mjs (npm run dev:all).',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'Autenticación JWT y Sesiones',
      details:
        'src/middleware/auth.ts, src/routes/auth.routes.ts (bcryptjs + jsonwebtoken) y cliente src/services/api.ts.',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'API de Mascota y Bolsillo',
      details:
        'src/routes/pet.routes.ts (bloqueo estricto 409, cuidados, desgaste offline) y src/routes/pocket.routes.ts (compras SQL transaccionales).',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'Libro de Bolsillo (/libro)',
      details:
        'BookPage.tsx: apertura sin transparencia en /mascota, formato ampliado, filtros integrados y 17 sprites PNG limpios en public/items/.',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'Minijuegos en el Claro',
      details:
        'MinigameOverlay.tsx y minigames.ts: Salto Rítmico, Recolección Cooperativa y Secuencia de Luces (Simon Retro).',
      status: 'IMPLEMENTADO',
    },
    {
      module: 'Multijugador en Directo',
      details:
        'socket.ts: salas en tiempo real con Socket.IO y los 4 party games futuros (¡Mira Fuera!, Bowser, Bufé, Golf).',
      status: 'PRÓXIMA FASE',
    },
  ];

  protected readonly schemaNotes: readonly string[] = [
    'Esquema compatible e idempotente: ensureDatabaseSchema() adapta automáticamente bases previas añadiendo users.tutorial_seen, pets.egg_id, pets.xp, pets.is_light_on, pets.last_updated_at, items_catalog y pocket_inventory.',
    'Seguridad y transacciones: contraseñas protegidas con bcryptjs, rutas protegidas mediante Bearer <token> y compras/consumos atómicos con BEGIN / COMMIT / ROLLBACK.',
    'Desacoplamiento visual: corregido en PetPage.tsx (isNight={!lightsOn}) para que activar Modo Oscuro no duerma a la mascota.',
  ];

  protected readonly catalogCategories: readonly CatalogCategory[] = [
    {
      id: 'comida',
      label: 'Comida',
      count: '9 alimentos',
      summary:
        'Cada alimento cuenta con sprite PNG transparente en public/items/ y animación propia al comerlo.',
      examples: [
        'Baya del Claro (+15% Hambre, +5% Felicidad · 15 créditos)',
        'Manzana Crujiente (animación de 3 etapas de mordisco)',
        'Plátano Dorado (animación de 3 fases de pelado)',
        'Onigiri, Té de Rocío, Pastelito, Sopa, Torre de Tostadas y Burger Especial',
      ],
    },
    {
      id: 'decoraciones',
      label: 'Decoraciones',
      count: '6 objetos colocables',
      summary:
        'Decoraciones colocables directamente sobre el claro del bosque desde el Libro de Bolsillo.',
      examples: [
        'Cesta de Manzanas (con abejita animada en el claro)',
        'Tabla de Quesos y Tarro de Miel',
        'Manta de Picnic y mobiliario retro del claro',
      ],
    },
    {
      id: 'recuerdos',
      label: 'Recuerdos',
      count: '2 recuerdos de vínculo',
      summary:
        'Objetos especiales que documentan la evolución inicial del vínculo en la partida.',
      examples: [
        'Cáscara (recuerdo del huevo eclosionado)',
        'Hoja Brújula (guía del claro del bosque)',
      ],
    },
  ];

  protected readonly minigames: readonly MinigameSpec[] = [
    {
      id: 'salto',
      title: 'Salto Rítmico en el Claro',
      trigger: 'Botón JUGAR / Salón de Eventos',
      mechanics:
        'Físicas reales AABB sobre troncos musgosos y setas musicales con rebote y voltereta 360° al caer encima.',
      highlights: [
        'Bloqueo y pérdida de corazón al chocar de frente.',
        'Animación de carrera estilo Kirby con patitas alternas y polvo.',
        'Marcador fantasma 2P de LunaPixel en tiempo real.',
      ],
    },
    {
      id: 'recoleccion',
      title: 'Recolección Cooperativa',
      trigger: 'Salón de Eventos',
      mechanics:
        'Caída animada de frutas reales (fresa, manzana, plátano) con balanceo y destello.',
      highlights: [
        'Control fluido con ratón o teclado (← → / A D).',
        'Colaboración en el claro junto al ayudante co-op Momo.',
      ],
    },
    {
      id: 'simon',
      title: 'Secuencia de Luces · Memoria (Simon Retro)',
      trigger: 'Salón de Eventos · Claro nocturno',
      mechanics:
        'Consola circular SVG de 5 pétalos luminosos en el claro nocturno con tonos chiptune.',
      highlights: [
        'Botón AYUDA (-10 créditos) para repetir el patrón.',
        'Mezclador Fisher-Yates para generar secuencias sin repeticiones consecutivas.',
      ],
    },
  ];

  protected readonly simonPetals: readonly SimonPetal[] = [
    { id: 1, label: 'Sol', color: '#facc15', freq: 523.25, cx: 110, cy: 40 },
    { id: 2, label: 'Agua', color: '#38bdf8', freq: 587.33, cx: 176, cy: 88 },
    { id: 3, label: 'Hoja', color: '#4ade80', freq: 659.25, cx: 151, cy: 164 },
    { id: 4, label: 'Coral', color: '#fb7185', freq: 783.99, cx: 69, cy: 164 },
    { id: 5, label: 'Estrella', color: '#c084fc', freq: 880, cx: 44, cy: 88 },
  ];

  protected selectCategory(id: 'comida' | 'decoraciones' | 'recuerdos'): void {
    this.selectedCategoryId.set(id);
  }

  protected activeCategory(): CatalogCategory {
    return (
      this.catalogCategories.find((item) => item.id === this.selectedCategoryId()) ??
      this.catalogCategories[0]
    );
  }

  protected pressSimonPetal(petal: SimonPetal): void {
    this.activePetal.set(petal.id);
    this.audio.playBubblePop(petal.freq, petal.freq * 1.12);
    this.simonNote.set(`Pétalo ${petal.label} iluminado · ${Math.round(petal.freq)} Hz (chiptune)`);
    setTimeout(() => {
      if (this.activePetal() === petal.id) {
        this.activePetal.set(null);
      }
    }, 320);
  }

  protected nextFisherYatesDemo(): void {
    const nextRound = (this.simonRound() % 5) + 1;
    this.simonRound.set(nextRound);
    const chosen = this.simonPetals[(nextRound * 2) % this.simonPetals.length];
    this.pressSimonPetal(chosen);
    this.simonNote.set(
      `Ronda ${nextRound}/5 (Fisher-Yates sin repetición) · Siguiente pétalo: ${chosen.label}`,
    );
  }
}
