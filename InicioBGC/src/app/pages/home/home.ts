import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';
import { Revelar } from '../../shared/revelar.directive';

interface EntradaBitacora {
  id: string;
  version: string;
  rotulo: string;
  fecha: string;
  titulo: string;
  resumen: string;
  ruta: string;
  palabras: string;
}

/**
 * Portada editorial V14: titular enorme, secciones numeradas 1.0/2.0/3.0
 * y la bitácora como lista elegante de entradas. Conserva el contenido,
 * las rutas y el buscador/filtro de la portada anterior; desaparecen el
 * foro de cajitas, el calendario y los widgets.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, AeroPortalShell, Revelar],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly versionFilter = signal<string>('all');
  protected readonly searchTerm = signal('');

  protected readonly entradas: readonly EntradaBitacora[] = [
    {
      id: 'v14',
      version: 'V14',
      rotulo: 'Rediseño editorial · Versión 14',
      fecha: 'Jueves, 17 de diciembre de 2026',
      titulo: 'RelicPocket - V14 · Menos cajitas, más aire',
      resumen:
        'La estética formal retro no convenció, así que InicioBGC adopta un lenguaje editorial limpio: titular enorme, secciones numeradas, lista de entradas elegante, navegación mínima y mucho espacio en blanco. Contenido, rutas, imágenes embebidas y Oda con sus cinco estados, intactos.',
      ruta: '/bitacora/relicpocket-v14',
      palabras:
        'relicpocket v14 rediseno editorial limpio titular enorme secciones numeradas aire minimalismo oda iniciobgc',
    },
    {
      id: 'v13',
      version: 'V13',
      rotulo: 'Rediseño formal retro · Versión 13',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'RelicPocket - V13 · Papel, tinta y una rosa azul: adiós burbujas',
      resumen:
        'InicioBGC cambia de piel por completo: azul marino profundo, blanco, crema, rosa azulada y dorado suave, marcos finos, tipografía elegante de sistema y Oda, la acompañante chibi original en SVG dentro de un marco cuadrado: se asoma por el borde, sigue el cursor de reojo y cambia de expresión según lo que pase en la página. Contenido, rutas e imágenes de V1-V12, intactos.',
      ruta: '/bitacora/relicpocket-v13',
      palabras:
        'relicpocket v13 rediseno formal retro azul marino rosa lazo oda personaje acompanante iniciobgc papel tinta marco',
    },
    {
      id: 'v12',
      version: 'V12',
      rotulo: 'Amigos y eventos reales · Versión 12',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'RelicPocket - V12 · Amigos y eventos cooperativos reales',
      resumen:
        'Adiós a los amigos inventados del Libro, al progreso de eventos sembrado y a las notificaciones fijas: solicitudes de amistad entre cuentas reales con visita al claro en solo lectura, tres eventos cooperativos que solo avanzan regando, jugando y cuidando de verdad, recompensa reclamable una sola vez y avisos nacidos de hechos reales en MySQL.',
      ruta: '/bitacora/relicpocket-v12',
      palabras:
        'relicpocket v12 amigos eventos cooperativos reales solicitudes notificaciones claro recompensa',
    },
    {
      id: 'v11',
      version: 'V11',
      rotulo: 'Responsive sin estirar · Versión 11',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'RelicPocket - V11 · Responsive sin estirar en teléfono, tablet y ordenador',
      resumen:
        'Canvas de minijuegos con aspecto real y letterboxing LCD, consola que cabe en el teléfono sin scroll, HUD legible con botones de 44 px, claro sin aplastar a la mascota, estadísticas visibles en móvil y mapa del poblado 16:9. Medido a 390, 820 y 1440 px con capturas antes/después.',
      ruta: '/bitacora/relicpocket-v11',
      palabras:
        'relicpocket v11 responsive sin estirar canvas letterbox consola movil tablet estadisticas claro mapa',
    },
    {
      id: 'v10',
      version: 'V10',
      rotulo: 'Pausa, anti-trampas y marcas · Versión 10',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'RelicPocket - V10 · Pausa real, anti-trampas con nonce y marcas ajenas fuera',
      resumen:
        'Pausa que congela temporizadores, lógica y entrada en los 10 juegos (con explicación en salón), sesiones de partida con nonce en MySQL, pista de Luces cobrada en servidor, 0 puntos sin pago y Secuencia de Luces sin marcas ajenas.',
      ruta: '/bitacora/relicpocket-v10',
      palabras:
        'relicpocket v10 pausa antitrampas nonce marcas secuencia luces entrada consola',
    },
    {
      id: 'v9',
      version: 'V9',
      rotulo: 'Catálogo y móvil · Versión 9',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'RelicPocket - V9 · Catálogo de minijuegos accesible desde móvil',
      resumen:
        'Ruta /minijuegos real con los 10 juegos, récords de MySQL y navegación inferior en teléfono y tablet para llegar a juegos, salones, libro y cuenta con el pulgar.',
      ruta: '/bitacora/relicpocket-v9',
      palabras: 'relicpocket v9 catalogo minijuegos movil navegacion inferior records 404',
    },
    {
      id: 'personajes',
      version: 'Especial',
      rotulo: 'Rediseño visual · Entrada especial',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'Nuevos personajes · cada forma tiene su sprite',
      resumen:
        'Nueve sprites originales estilo consola de los 2000 para las tres especies y sus evoluciones: planta verde, conejita rosa y pingüino azul capitán, integrados en el claro, el libro, los salones y los minijuegos party.',
      ruta: '/bitacora/nuevos-personajes',
      palabras:
        'nuevos personajes sprites rediseno brotito florabrote arboris orejitas lunareja celestina cometin astrolin cosmorion pinguino',
    },
    {
      id: 'party',
      version: 'Especial',
      rotulo: 'Corrección prioritaria · Entrada especial',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'Party multijugador real · la otra persona ya juega',
      resumen:
        'Sesión party autoritativa en Socket.IO y MySQL: sala de espera con personas reales, cuenta atrás sincronizada, puntuaciones en directo, resultado compartido y CPU solo si la anfitriona la acepta expresamente.',
      ruta: '/bitacora/party-multijugador-real',
      palabras:
        'party multijugador real salones cpu socket mysql mira fuera caldero spa bufe golf desconexion',
    },
    {
      id: 'v8',
      version: 'V8',
      rotulo: 'Multijugador estrella · Versión 8',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'RelicPocket - V8 · Ajedrez Hexagonal para 6 jugadores',
      resumen:
        'Seis ejércitos en un tablero hexagonal de 127 casillas: salón propio de 6 con código, bots que rellenan asientos y sustituyen por temporizador, eliminaciones por mate o ahogado con piezas neutrales y recompensas validadas en servidor. El ajedrez clásico contra la máquina se mantiene intacto.',
      ruta: '/bitacora/relicpocket-v8',
      palabras:
        'relicpocket v8 ajedrez hexagonal seis jugadores multijugador bots salon temporizador',
    },
    {
      id: 'v7',
      version: 'V7',
      rotulo: 'Verificación + Fase 3 · Versión 7',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'RelicPocket - V7 · Arranque reparado, niveles sin spam y Ajedrez Relic',
      resumen:
        'Verificación real de las fases 1-2 con MariaDB local: corregida la collation que impedía arrancar el backend, rediseñada la subida de niveles (mimar sin parar ya no evoluciona) y nuevo Ajedrez Relic contra la máquina en su ventana consola, con la partida guardada en MySQL.',
      ruta: '/bitacora/relicpocket-v7',
      palabras:
        'relicpocket v7 ajedrez niveles spam mimar progresion mariadb arranque verificacion',
    },
    {
      id: 'v6',
      version: 'V6',
      rotulo: 'Fase 2 completada · Versión 6',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'RelicPocket - V6 · Consola Portátil Dedicada & Recompensas Anti-Trampas en MySQL',
      resumen:
        'Ventana aparte /minijuegos/:gameId con carcasa dorada y LCD verde agua, pausa, confirmación de salida, controles táctiles, rebranding completo (Caldero Humeante y Golf Espora-Bomba) y validación en servidor POST /api/minigames/complete.',
      ruta: '/bitacora/relicpocket-v6',
      palabras:
        'relicpocket v6 consola portatil minijuegos caldero humeante espora golf resultados mysql antitrampas',
    },
    {
      id: 'v5',
      version: 'V5',
      rotulo: 'Fase 1 completada · Versión 5',
      fecha: 'Miércoles, 16 de diciembre de 2026',
      titulo: 'RelicPocket - V5 · Seguridad PR #1, Evoluciones (9 Formas) & Poblado 16-bit',
      resumen:
        'Sincronización de seguridad sin secretos en código, límites de intentos en login/registro, persistencia completa en MySQL y transformaciones visuales de 3 etapas por especie (Florabrote, Arboris, Lunareja, Celestina, Astrolín, Cosmorion) con capturas reales del antes y después junto al Mapa del Poblado 16-bit (/mapa).',
      ruta: '/bitacora/relicpocket-v5',
      palabras:
        'relicpocket v5 evolucion florabrote arboris lunareja celestina astrolin cosmorion mapa poblado seguridad pr1 mysql',
    },
    {
      id: 'v4',
      version: 'V4',
      rotulo: 'Memoria técnica · Versión 4',
      fecha: 'Martes, 15 de diciembre de 2026',
      titulo: 'RelicPocket - V4 · MySQL, 17 Sprites PNG & Minijuegos',
      resumen:
        'Backend funcional conectado a MySQL (localhost:3307), autenticación JWT con bcryptjs, compras SQL transaccionales, 17 sprites PNG transparentes en /libro y los tres primeros minijuegos interactivos integrados en el claro de /mascota.',
      ruta: '/bitacora/relicpocket-v4',
      palabras: 'relicpocket v4 mysql jwt sprites minijuegos salto luces momo lunapixel',
    },
    {
      id: 'v3',
      version: 'V3',
      rotulo: 'Informe de avances · Versión 3',
      fecha: 'Lunes, 14 de diciembre de 2026',
      titulo: 'RelicPocket - V3 · Claro del Bosque & Libro de Bolsillo',
      resumen:
        'Flujo inicial completo operativo en frontend: selección obligatoria con vínculo bloqueado (/seleccion-huevo), tutorial y transición cinemática, hábitat en Canvas 16-bit (/mascota) con 3 especies (Brotito, Orejitas, Cometín) y el nuevo Libro de Bolsillo (/libro).',
      ruta: '/bitacora/relicpocket-v3',
      palabras: 'relicpocket v3 bosque libro mascota brotito orejitas cometin',
    },
    {
      id: 'v2',
      version: 'V2',
      rotulo: 'Memoria técnica · Versión 2',
      fecha: 'Jueves, 10 de diciembre de 2026',
      titulo: 'RelicPocket - V2 · Rebranding & Consola de Bolsillo',
      resumen:
        'Evolución desde Gochichi - V1: nuevo logotipo LogoJPN.png, consola interactiva con sonido chiptune 8-bit, accesibilidad visual en 8 combinaciones y primer endpoint /api/landing conectado a MySQL.',
      ruta: '/bitacora/relicpocket-v2',
      palabras: 'relicpocket v2 landing mysql retroconsole daltonismo logojpn',
    },
    {
      id: 'v1',
      version: 'V1',
      rotulo: 'Mock-up UI/UX · Versión 1',
      fecha: 'Jueves, 3 de diciembre de 2026',
      titulo: 'Gochichi - V1 · TamaPals & 14 Pantallas LCD',
      resumen:
        'Propuesta fundacional de juego web multijugador de mascotas virtuales con paleta LCD retro de 4 tonos verdes, 14 pantallas diseñadas y cuidado compartido entre amistades.',
      ruta: '/bitacora/gochichi-v1',
      palabras: 'gochichi v1 tamapals 14 pantallas lcd pixel mockup',
    },
  ];

  protected readonly entradasVisibles = computed(() => {
    const filtro = this.versionFilter();
    const consulta = this.searchTerm().trim().toLowerCase();
    return this.entradas.filter((entrada) => {
      const filtroOk = filtro === 'all' || filtro === entrada.id;
      const consultaOk =
        !consulta ||
        `${entrada.titulo} ${entrada.resumen} ${entrada.palabras}`.toLowerCase().includes(consulta);
      return filtroOk && consultaOk;
    });
  });

  protected setVersionFilter(filter: string): void {
    this.versionFilter.set(filter);
  }

  protected updateSearch(value: string): void {
    this.searchTerm.set(value);
  }
}
