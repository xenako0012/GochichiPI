import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

interface EvolutionMatrixRow {
  egg: string;
  stage1: string;
  stage2: string;
  stage3: string;
  visualSignature: string;
}

interface ScreenshotCard {
  src: string;
  alt: string;
  caption: string;
  tag: string;
}

@Component({
  selector: 'app-relicpocket-v5',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v5.html',
  styleUrl: './relicpocket-v5.css',
})
export class RelicPocketV5 {
  protected readonly evolutionRows: readonly EvolutionMatrixRow[] = [
    {
      egg: 'Huevo Verde (Equilibrado)',
      stage1: 'Brotito (Nv. 1–2)',
      stage2: 'Florabrote (Nv. 3–5 / Nv. 2+ con Amuleto)',
      stage3: 'Arboris (Nv. 6+ / Nv. 5+ con Corona)',
      visualSignature: 'Dos hojitas → capullo coral-dorado y hojas dobles → corona floral dorada abierta y manto de musgo.',
    },
    {
      egg: 'Huevo Rosa (Social)',
      stage1: 'Orejitas (Nv. 1–2)',
      stage2: 'Lunareja (Nv. 3–5 / Nv. 2+ con Amuleto)',
      stage3: 'Celestina (Nv. 6+ / Nv. 5+ con Corona)',
      visualSignature: 'Orejas rectas y lazo → orejas aladas con puntas estelares → diadema lunar dorada y manto brillante.',
    },
    {
      egg: 'Huevo Azul (Explorador)',
      stage1: 'Cometín (Nv. 1–2)',
      stage2: 'Astrolín (Nv. 3–5 / Nv. 2+ con Amuleto)',
      stage3: 'Cosmorion (Nv. 6+ / Nv. 5+ con Corona)',
      visualSignature: 'Antena simple → doble antena en V y visor táctico → anillo orbital dorado, hombreras y capa cósmica.',
    },
  ];

  protected readonly screenshots: readonly ScreenshotCard[] = [
    {
      src: '/documentos/imagenes/v5-evolucion-arbol-etapa1.png',
      alt: 'Modal de evolución en RelicPocket mostrando a Brotito en Etapa 1 y la vista previa de Florabrote y Arboris junto a las tres reliquias de crianza',
      caption: 'Antes de evolucionar: árbol de 3 etapas con vista previa de Florabrote y Arboris y mejoras persistidas en MySQL.',
      tag: 'ANTES · ETAPA 1 (BROTITO)',
    },
    {
      src: '/documentos/imagenes/v5-evolucion-transformacion.png',
      alt: 'Animación y ventana de Transformación Reliquia Nivel 2 mostrando el cambio visual de Brotito a Florabrote',
      caption: 'Momento de transformación al alcanzar Nivel 2 con el Amuleto de Rocío: metamorfosis de Brotito a Florabrote.',
      tag: 'TRANSFORMACIÓN EN VIVO',
    },
    {
      src: '/documentos/imagenes/v5-evolucion-claro-etapa2.png',
      alt: 'Claro del bosque de RelicPocket con BrotitoLive ya evolucionado a Florabrote luciendo su capullo floral coral-dorado sobre la cabeza',
      caption: 'Después de evolucionar: Florabrote (Etapa 2/3, Nivel 2) renderizado en tiempo real en el Canvas 16-bit del claro.',
      tag: 'DESPUÉS · ETAPA 2 (FLORABROTE)',
    },
    {
      src: '/documentos/imagenes/v5-mapa-poblado-16bit.png',
      alt: 'Mapa del Poblado 16-bit de RelicPocket con río, tres puentes, molino animado, Tu Casa, Mercado Comida, Flores y Objetos y Casa de Belen',
      caption: 'Mapa del Poblado 16-bit (/mapa) conectado a salones multijugador activos y casas decorables en user_houses.',
      tag: 'POBLADO 16-BIT (/MAPA)',
    },
  ];

  protected readonly problemsSolved: readonly { issue: string; fix: string }[] = [
    {
      issue: 'Fallo de compilación TS2769 en src/middleware/auth.ts tras fusionar PR #1 (JWT_SECRET tipado como string | undefined dentro de clausuras).',
      fix: 'Estrechamiento explícito en constante tipada const JWT_SECRET: string = rawJwtSecret tras validar su presencia obligatoria en el entorno, sin reintroducir ningún secreto de respaldo.',
    },
    {
      issue: 'Redirección errónea a /seleccion-huevo al iniciar sesión con cuentas que ya tenían mascota en MySQL.',
      fix: 'Serialización camelCase consistente (eggId, eggType, stage, level, xp) en auth.routes.ts e hidratación autorreparable desde MySQL en LandingPage.tsx, PetPage.tsx y EggSelectionPage.tsx.',
    },
    {
      issue: 'Error Failed to fetch (:3001) cuando se ejecutaba npm run dev únicamente con Vite.',
      fix: 'Unificación de npm run dev con scripts/dev-all.mjs comprobando puertos TCP 3001 y 5173 para levantar backend Express + Socket.IO y frontend Vite juntos sin bloqueos.',
    },
    {
      issue: 'Archivos de caché InicioBGC/.angular/cache versionados accidentalmente en commits previos.',
      fix: 'Añadido /.angular a InicioBGC/.gitignore y limpieza del índice con git rm -r --cached.',
    },
  ];
}
