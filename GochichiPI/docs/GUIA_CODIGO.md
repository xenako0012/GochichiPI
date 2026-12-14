# Guía rápida del código — RelicPocket

Este documento sirve como mapa inicial para revisar el proyecto y saber dónde hacer cambios. La lógica de la aplicación sigue en sus módulos originales; la guía no sustituye los comentarios del código.

## Estructura de trabajo

| Archivo o carpeta | Qué contiene |
| --- | --- |
| `src/main.tsx` | Punto de entrada de React: carga los estilos globales y monta `App` en `index.html`. |
| `src/App.tsx` | Enrutador del navegador: `/` landing, `/seleccion-huevo`, `/intro`, `/entrada-tamagotchi` (transición) y `/mascota` (maquetación base de la habitación). |
| `src/pages/LandingPage.tsx` | Página inicial: preferencias visuales, formulario, novedades, llamada a la API y consola. El registro conduce al menú de huevos. |
| `src/pages/EggSelectionPage.tsx` | Selección de huevo, perfil cromático/sonido, nombre de mascota, estadísticas iniciales y guardado de la elección; dirige a `/intro` solo la primera vez. |
| `src/pages/IntroTutorialPage.tsx` | Ventana de tutorial retro con cinco escenas animadas de avance manual: estado, cuidados, tienda, amistades/visitas y eventos cooperativos. Marca la intro como vista al completarla o saltarla. |
| `src/pages/TamagotchiLoadingPage.tsx` | Transición de entrada: acerca el dispositivo, apaga la LCD y llega a `/mascota`; respeta movimiento reducido. |
| `src/pages/PetPage.tsx` | Maquetación responsive de la habitación: navegación y preferencias globales, accesos rápidos, zonas LCD provisionales, variantes de mascota, amigos y estadísticas iniciales; aún no implementa el bucle jugable. |
| `src/components/EggSprite.tsx` | Presenta los PNG transparentes de los huevos con animaciones CSS de flotación y hover. |
| `src/components/RetroConsole.tsx` | Consola Tamagotchi: mascota SVG con tintas de especie de alto contraste, estados de ánimo, acciones A/B/C y medidores de demostración. |
| `src/index.css` | Paletas estándar/deuteranopia/protanopia/tritanopia para modo claro y oscuro, tintas de mascota de alto contraste, variables semánticas y animaciones con soporte para `prefers-reduced-motion`. |
| `src/utils/retroSound.ts` | Síntesis de sonidos chiptune con Web Audio API. |
| `src/services/landingService.ts` | Tipos de respuesta y petición del frontend a `GET /api/landing`. |
| `src/routes/landing.routes.ts` | Endpoint Express que consulta eventos, mascota destacada y total de usuarios. |
| `src/server.ts` | Configuración y arranque del servidor Express. |
| `src/db.ts` | Pool de conexiones MySQL; lee sus ajustes desde variables de entorno o valores locales predeterminados. |
| `src/types/game.ts` | Tipos compartidos de huevos/perfiles, datos `STARTER_EGGS` (incluida la ruta de imagen) y contrato de la elección inicial guardada. |
| `src/utils/gameStorage.ts` | Lectura/escritura de la elección inicial y de la marca de primera visita del tutorial en `localStorage`. |
| `public/eggs/` | PNG de los huevos verde, rosa y azul con el fondo blanco eliminado. |
| `src/services/api.ts`, `src/services/socket.ts` | Archivos reservados para futuras funciones comunes de API y tiempo real. Aún no implementan esas funciones. |
| `docs/` | Documentación y registro de avances del proyecto. |

## Recorrido recomendado para entender una petición

1. La aplicación se monta desde `src/main.tsx` y `src/App.tsx` selecciona la página según la ruta.
2. En `LandingPage.tsx`, el registro (`signup`) conduce a `/seleccion-huevo`; el login y el acceso de invitado mantienen `/mascota`.
3. `EggSelectionPage.tsx` muestra `STARTER_EGGS` y guarda `{ eggId, eggType, petName }` en `localStorage` bajo `relicpocket.starter-selection`.
4. Tras confirmar el primer huevo, `IntroTutorialPage.tsx` presenta cinco escenas con avance manual. Al completar o saltar la intro se guarda `relicpocket.tutorial-seen`, se reproduce `/entrada-tamagotchi` y se llega a `/mascota`; las elecciones posteriores van directamente a esa ruta. `PetPage.tsx` carga la selección guardada y presenta la maqueta responsive de la habitación, sin activar todavía cuidados ni progresión.
5. La landing solicita sus datos a `landingService.ts` y muestra datos de respaldo si falla la API.
6. El navegador consulta `GET /api/landing` en Express.
7. `landing.routes.ts` pide los registros necesarios a MySQL mediante el pool de `db.ts`.

## Comandos disponibles

Desde esta carpeta del proyecto:

- `npm install`: instala las dependencias.
- `npm run dev`: inicia el frontend Vite.
- `npm run build`: comprueba TypeScript y genera la compilación de producción.
- `npm run lint`: ejecuta ESLint.

El backend Express se ejecuta por separado; todavía no hay un script npm para iniciarlo. La base de datos MySQL también debe estar disponible para que el endpoint real funcione. La vista de inicio dispone de datos locales de respaldo cuando no puede conectar.

## Notas de esta copia de trabajo

- La carpeta de trabajo se ha preparado con el frontend React/Vite que aparece en la estructura compartida.
- No se copió el archivo `.env` del repositorio; no conviene incluir credenciales en una copia compartida. `.env.example` se conserva como referencia.
- `src/App.css` parece ser estilo heredado de la plantilla inicial y no se importa desde el punto de entrada actual; se conserva sin eliminarlo.
- La ruta `/mascota` ya tiene una base visual y estructural en `PetPage.tsx`: los cuatro accesos, notificaciones y zonas de consola responden con estados de vista previa; amigos, comida, objetos y eventos continúan siendo placeholders. No se ha añadido el bucle jugable ni persistencia de estadísticas.
- No se modificaron `fetchLandingData`, `FALLBACK_DATA` ni el comportamiento de `RetroConsole`.
- Las paletas se seleccionan con `data-vision` (`est`, `deu`, `pro`, `tri`); cada perfil tiene tokens claros y oscuros con superficies y texto derivados para conservar contraste. La mascota de la landing usa tintas propias por tipo de huevo para destacar sobre las pantallas LCD. En `RetroConsole.tsx` solo se adaptaron colores, sin cambiar sus interacciones.
- Tema, perfil de visión y sonido se sincronizan mediante atributos de `document.documentElement` en las páginas que ofrecen controles globales, incluida la nueva `PetPage.tsx`.
