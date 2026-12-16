import { NgOptimizedImage } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

interface StatusItem {
  area: string;
  label: string;
  status: string;
  detail: string;
}

@Component({
  selector: 'app-relicpocket-v2',
  imports: [RouterLink, NgOptimizedImage, AeroPortalShell],
  templateUrl: './relicpocket-v2.html',
  styleUrl: './relicpocket-v2.css',
})
export class RelicPocketV2 {
  protected readonly statusItems: StatusItem[] = [
    { area: 'Landing y acceso', label: 'MVP · Acceso', status: 'Implementado · UI', detail: 'Landing con pestañas Iniciar sesión / Crear cuenta. En esta fase no se pide elegir huevo antes de tiempo.' },
    { area: 'Marca y accesibilidad', label: 'MVP · UI/UX', status: 'Implementado', detail: 'Rebranding RelicPocket, LogoJPN, modo claro/oscuro y cuatro perfiles visuales: EST, DEU, PRO y TRI.' },
    { area: 'Consola portátil', label: 'MVP · Consola', status: 'Implementado', detail: 'Consola de bolsillo animada con acciones idle, mimar, comer y dormir, más sonido chiptune 8-bit.' },
    { area: 'Landing API', label: 'MVP · Backend', status: 'Implementado', detail: 'Carga de evento cooperativo, mascota destacada y cantidad de jugadores desde /api/landing, con fallback local.' },
    { area: 'Autenticación real', label: 'MVP · Seguridad', status: 'Pendiente · siguiente', detail: 'Login, registro cifrado y OAuth con Google / Apple en Express + MySQL.' },
    { area: 'Mascota persistente', label: 'MVP · Núcleo', status: 'Pendiente · siguiente', detail: 'Elegir huevo después del registro y crear /mascota con cuidados persistentes.' },
    { area: 'Juego social', label: 'MVP · Social', status: 'Planificado', detail: 'Tienda, monedas, amistades, visitas en directo con Socket.IO, eventos participativos y ranking.' },
    { area: 'Ampliaciones', label: 'Futuro', status: 'Planificado', detail: 'Minijuegos en salas, chat enriquecido, personalización de habitaciones y logros.' },
  ];

  protected readonly stack = [
    { layer: 'Frontend', tools: 'React 19.3 · TypeScript 6 · Vite 8 · Tailwind CSS v4', detail: 'Componentes modulares, react-router-dom v7, lucide-react y variables CSS reactivas.' },
    { layer: 'Audio retro', tools: 'Web Audio API', detail: 'Utilidad retroSound.ts: tonos chiptune ligeros de onda cuadrada para los botones físicos A, B y C.' },
    { layer: 'Backend / API', tools: 'Node.js · Express 5 · CORS · dotenv', detail: 'API REST en el puerto 3001; src/server.ts y src/routes/landing.routes.ts.' },
    { layer: 'Base de datos', tools: 'MySQL · mysql2/promise', detail: 'Pool de conexiones en src/db.ts; puerto 3307, base gochichi y tablas de usuarios, pets y coop_events.' },
    { layer: 'Tiempo real', tools: 'socket.io-client instalado', detail: 'Dependencia preparada para las futuras visitas en directo y eventos compartidos; aún no conectada al flujo completo.' },
  ];

  protected readonly palette = [
    { token: '--bg-page', light: '#F5ECD8', dark: '#1A120E', use: 'Fondo de papel crema vintage / consola nocturna con trama de puntos.' },
    { token: '--bg-surface', light: '#FFF9EE', dark: '#261B16', use: 'Tarjetas retro, cabecera y pie.' },
    { token: '--bg-subtle', light: '#EDE0C8', dark: '#352720', use: 'Campos, tarjetas secundarias y botones neutros.' },
    { token: '--border-retro', light: '#2D1E16', dark: '#F2C14E', use: 'Contornos y sombras duras pixeladas.' },
    { token: '--accent-primary', light: '#C74322', dark: '#FF784F', use: 'Acciones principales, pestaña activa y LED de encendido.' },
    { token: '--accent-secondary', light: '#F2C14E', dark: '#D99B26', use: 'Carcasa dorada de la consola portátil.' },
    { token: '--accent-tertiary', light: '#E86A92', dark: '#FF7BA9', use: 'Botón físico C y estados asociados.' },
    { token: '--lcd-screen', light: '#B6D8CE', dark: '#9AC6B8', use: 'Pantalla LCD con scanlines; tinta indicada: #1B2B25.' },
  ];

  protected readonly visionProfiles = [
    { code: 'EST', name: 'Estándar', change: 'Paleta base retro: terracota, dorado, rosa coral y verde agua.', eggs: 'Verde #3D7A5A · Rosa #B8426E · Azul #246391.' },
    { code: 'DEU', name: 'Deuteranopia', change: 'Acentos azules y carcasa ámbar para reducir confusiones rojo-verde.', eggs: 'Azul #1F6391 / #56B4E9 · Ámbar #E69F00.' },
    { code: 'PRO', name: 'Protanopia', change: 'Azul profundo y dorado, con reglas específicas para modo oscuro.', eggs: 'Azul #155986 / #4DA3D9 · Dorado #D9C43B.' },
    { code: 'TRI', name: 'Tritanopia', change: 'Verde esmeralda y coral cálido con contraste verificado.', eggs: 'Esmeralda #006B4E / #00B88A · Coral #E76F51.' },
  ];

  protected readonly interfaceBlocks = [
    { title: 'Cabecera global', detail: 'LogoJPN.png, marca RELICPOCKET y controles de modo oscuro, visión y sonido.' },
    { title: 'Columna auxiliar', detail: 'Accesos rápidos y módulo con el evento cooperativo activo.' },
    { title: 'Acceso dual', detail: 'Panel central con pestañas Iniciar sesión y Crear cuenta; el campo de nombre de usuario aparece solo al registrarse.' },
    { title: 'Consola RetroConsole', detail: 'Consola de bolsillo ilustrada e interactiva, con sprite PixelMascot SVG de 16 × 16 y líneas de exploración LCD.' },
  ];

  protected readonly controls = [
    { key: 'A', label: 'MIMAR', state: 'La consola salta y muestra corazones; +2 % de felicidad visual.' },
    { key: 'B', label: 'COMER', state: 'Aparece un snack pixelado; +3 % de hambre visual.' },
    { key: 'C', label: 'DORMIR / LUZ ON', state: 'El LCD se atenúa y la mascota duerme; +5 % de energía visual.' },
  ];

  protected readonly fileChanges = [
    { file: 'index.html', action: 'Modificado', change: 'Idioma español, título RelicPocket · Mascotas Virtuales Retro y favicon LogoJPN.' },
    { file: 'public/LogoJPN.png', action: 'Añadido', change: 'Logotipo japonés estilo sticker en cabecera e icono del navegador.' },
    { file: 'src/index.css', action: 'Modificado', change: 'Paleta retro, contraste dinámico, fondos punteados, scanlines y animaciones.' },
    { file: 'src/App.tsx · LandingPage.tsx', action: 'Modificado', change: 'Rebranding, acceso sin selector de huevo e integración de RetroConsole.' },
    { file: 'src/components/RetroConsole.tsx', action: 'Creado', change: 'Consola interactiva, mascota pixel art, snack, parpadeo y controles A/B/C.' },
    { file: 'src/utils/retroSound.ts', action: 'Creado', change: 'Efectos chiptune 8-bit sintetizados con Web Audio API.' },
  ];
}
