import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

interface ScreenSpec {
  number: number;
  name: string;
  section: string;
  description: string;
  contents: string[];
  next: string;
}

@Component({
  selector: 'app-gochichi-v1',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './gochichi-v1.html',
  styleUrl: './gochichi-v1.css',
})
export class GochichiV1 {
  protected readonly palette = [
    { name: 'Verde LCD oscuro', hex: '#0F380F', role: 'Tipografía, bordes, píxeles activos y cabeceras.' },
    { name: 'Verde LCD medio', hex: '#306230', role: 'Botones secundarios, sombras pixel y estados inactivos.' },
    { name: 'Verde claro', hex: '#8BAC0F', role: 'Fondos de tarjetas, habitaciones y barras de progreso.' },
    { name: 'Verde pálido', hex: '#9BBC0F', role: 'Color base de pantalla y superficie principal.' },
  ];

  protected readonly mvpFeatures = [
    'Registro e inicio de sesión seguro, con correo y contraseña.',
    'Creación de mascota desde un huevo inicial y evolución por niveles.',
    'Cuidados de alimentar, jugar, limpiar y dormir, con medidores de hambre, felicidad, energía e higiene.',
    'Monedas y tienda para comprar comida, objetos y nuevos huevos.',
    'Lista y búsqueda de amistades; visitas en tiempo real para cuidar mascotas ajenas.',
    'Eventos cooperativos con progreso compartido y recompensas de grupo.',
    'Ranking global y de amistades, perfil con estadísticas y colección, y ajustes de cuenta.',
    'Persistencia de usuarios, mascotas, inventario, amistades y eventos en base de datos relacional.',
  ];

  protected readonly futureFeatures = [
    'Minijuegos multijugador sincronizados durante las visitas.',
    'Chat de texto enriquecido en las salas de visita.',
    'Decoración personalizada para la habitación de cada mascota.',
    'Especies legendarias, colección y logros desbloqueables.',
    'Torneos amistosos por temporadas.',
    'Posible empaquetado como aplicación móvil nativa para iOS y Android.',
  ];

  protected readonly technologies = [
    { layer: 'Frontend', proposal: 'HTML5, CSS3 y JavaScript', use: 'Interfaz responsive, renderizado retro en pixel art y lógica de cliente.' },
    { layer: 'Backend y tiempo real', proposal: 'Node.js, Express y Socket.IO', use: 'API REST y comunicación bidireccional para visitas y eventos.' },
    { layer: 'Base de datos', proposal: 'PostgreSQL', use: 'Usuarios, estado de mascotas, inventario, amistades y progreso.' },
    { layer: 'Autenticación', proposal: 'Correo y contraseña · Google OAuth', use: 'Registro tradicional y acceso rápido mediante proveedor externo.' },
    { layer: 'Despliegue', proposal: 'Vercel (frontend) · Render (backend)', use: 'Alojamiento web y soporte para conexiones WebSocket persistentes.' },
  ];

  protected readonly comparisons = [
    { name: 'Tamagotchi · 1996', angle: 'Cuidado portátil y original', difference: 'Gochichi lleva el cuidado al navegador y lo convierte en una actividad compartida y multijugador.' },
    { name: 'Neopets · 1999', angle: 'Portal web con economía y juegos', difference: 'La propuesta V1 destaca las visitas simultáneas y los objetivos cooperativos entre amistades.' },
    { name: 'Animal Crossing', angle: 'Vida relajada y visitas sociales', difference: 'Gochichi busca una experiencia ligera, inmediata y accesible desde el navegador, sin requerir una consola.' },
    { name: 'Pou / My Talking Tom', angle: 'Cuidado casual en móvil', difference: 'El diferencial planteado es cuidar mascotas de amistades en tiempo real y avanzar en eventos colectivos.' },
  ];

  protected readonly screens: ScreenSpec[] = [
    {
      number: 1,
      name: 'Splash / bienvenida',
      section: 'Entrada',
      description: 'Portada que presenta la identidad TamaPals y dirige a crear una cuenta o iniciar sesión.',
      contents: ['Logo TamaPals en pixel art y mascota saludando.', 'Lema: «Cuida tu mascota. Juega con tus amigos».', 'Acciones «Empezar» y «Ya tengo cuenta».'],
      next: 'Empezar abre el registro; ya tengo cuenta lleva al inicio de sesión.',
    },
    {
      number: 2,
      name: 'Inicio de sesión',
      section: 'Entrada',
      description: 'Acceso para jugadores que ya tienen una cuenta.',
      contents: ['Campos de correo electrónico y contraseña.', 'Botón «Entrar» y opción de acceso con Google.', 'Enlace para registrarse si todavía no hay cuenta.'],
      next: 'Al validar las credenciales, continúa a Mi mascota.',
    },
    {
      number: 3,
      name: 'Registro',
      section: 'Entrada',
      description: 'Alta de un jugador y elección de su primera mascota.',
      contents: ['Nombre de usuario, correo electrónico y contraseña.', 'Selector para elegir uno de tres huevos iniciales: verde, rosa o azul.'],
      next: 'Al completar el alta, crea la mascota y abre Mi mascota.',
    },
    {
      number: 4,
      name: 'Mi mascota',
      section: 'Ciclo principal',
      description: 'Pantalla central del juego: la habitación de Pixel y el panel de cuidados.',
      contents: ['Pixel, nivel 5, y saldo de 1.250 monedas.', 'Medidores de hambre 80 %, felicidad 65 %, energía 90 % e higiene 70 %.', 'Acciones para alimentar, jugar, limpiar y dormir.', 'Navegación inferior: Inicio, Tienda, Amigos, Eventos y Perfil.'],
      next: 'Desde la barra inferior se accede al resto de áreas.',
    },
    {
      number: 5,
      name: 'Tienda',
      section: 'Ciclo principal',
      description: 'Catálogo para gastar monedas en consumibles, objetos y huevos.',
      contents: ['Pestañas Comida, Objetos y Huevos.', 'Manzana (10), hamburguesa (25), pastel (40), jabón (15), juguete (30) y huevo moteado (100).', 'Cada producto incluye su precio y una acción de compra.'],
      next: 'Comprar muestra la confirmación de compra.',
    },
    {
      number: 6,
      name: 'Amigos',
      section: 'Juego social',
      description: 'Directorio de amistades con información de la mascota y su estado.',
      contents: ['Buscador de usuarios y contador de amistades.', 'Marta: Pixel feliz y en línea; Dani: Bloop dormida; Lucía: Mochi con hambre.', 'Acción «Visitar» junto a cada amistad.'],
      next: 'Visitar abre la habitación compartida en directo.',
    },
    {
      number: 7,
      name: 'Visita en directo',
      section: 'Juego social',
      description: 'Sala compartida para interactuar y ayudar a cuidar la mascota de una amistad conectada.',
      contents: ['Habitación de Marta y distintivo «En línea ahora».', 'Acciones «Dar de comer» y «Jugar juntos».', 'Mensajes de chat de ejemplo, como «¡Hola! Pixel está feliz».'],
      next: 'La visita permite volver al listado de Amigos.',
    },
    {
      number: 8,
      name: 'Eventos cooperativos',
      section: 'Comunidad',
      description: 'Tablón de retos con metas y progreso compartido por la comunidad.',
      contents: ['«Fiesta Pixel: alimenta a GigaPixel»: 68 %, 2 horas restantes y 34 jugadores.', '«Carrera de relevos»: 45 % y 5 horas restantes.', 'Cada evento ofrece la acción «Unirse».'],
      next: 'Unirse abre el detalle del reto elegido.',
    },
    {
      number: 9,
      name: 'Detalle del evento',
      section: 'Comunidad',
      description: 'Vista del objetivo común, las contribuciones y las recompensas.',
      contents: ['Barra de progreso global al 68 %.', 'Aportaciones de ejemplo: Marta 120, tú 85 y Dani 60.', 'Acción «Aportar comida» y recompensa de 200 monedas más un huevo dorado.'],
      next: 'Permite regresar a la lista de Eventos.',
    },
    {
      number: 10,
      name: 'Ranking',
      section: 'Comunidad',
      description: 'Clasificación amistosa basada en el nivel y evolución de las mascotas.',
      contents: ['Podio de los tres primeros puestos y filtros Global / Amigos.', 'Listado clasificatorio del puesto 4 al 10.', 'Indicador personal: «Tu posición actual: #7».'],
      next: 'Desde aquí se puede volver a Mi mascota.',
    },
    {
      number: 11,
      name: 'Perfil',
      section: 'Cuenta',
      description: 'Resumen de la trayectoria del jugador y su colección.',
      contents: ['AlexRetro, nivel 12, con barra de experiencia.', '87 días cuidando, 3 eventos completados y 12.400 monedas ganadas.', 'Colección de mascotas, con ejemplos Pixel, Bloop y Giga.'],
      next: 'La cabecera del perfil abre Ajustes.',
    },
    {
      number: 12,
      name: 'Ajustes',
      section: 'Cuenta',
      description: 'Preferencias de la experiencia y gestión de la cuenta.',
      contents: ['Interruptores de notificaciones y sonido retro.', 'Selector de idioma en Español.', 'Acciones para cerrar sesión y eliminar la cuenta.'],
      next: 'Permite volver a Perfil.',
    },
    {
      number: 13,
      name: 'Error de conexión',
      section: 'Estados',
      description: 'Estado de interfaz ante una pérdida de red o desconexión del servidor.',
      contents: ['Mascota con expresión de sorpresa.', 'Mensaje «¡Sin conexión! Parece que te has quedado sin batería (de red)».', 'Acción «Reintentar».'],
      next: 'Reintentar devuelve a la pantalla previa.',
    },
    {
      number: 14,
      name: 'Confirmación de compra',
      section: 'Estados',
      description: 'Confirmación visual tras comprar un artículo en la tienda.',
      contents: ['Icono pixel art del producto adquirido.', 'Mensaje de ejemplo: «¡Compra realizada! Tu hamburguesa está en la mochila».', 'Botón «Genial».'],
      next: 'Devuelve a Tienda o a Mi mascota.',
    },
  ];

  protected readonly journey = [
    'Splash',
    'Registro / acceso',
    'Mi mascota',
    'Amigos y visita',
    'Eventos',
    'Aportar al objetivo',
    'Ranking y perfil',
  ];
}
