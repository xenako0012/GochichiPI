# InicioBGC

Página de información de **RelicPocket** (base GochichiPI), creada con Angular 22 y renderizado SSR. Desde la versión 7 es una página simple, solo con las actualizaciones del juego: qué es RelicPocket, la lista de actualizaciones agrupada por etapas, el inventario de pantallas y el mapa, y Yan —el gato blanco con gafas rojas— respondiendo dudas en un chat local sin API. Estética del juego: crema, pantalla LCD verde agua y dorado de consola, retro suave.

## Requisitos

- Node.js compatible con Angular 22
- npm 11.20.0 (indicado en `package.json`)

## Desarrollo

```bash
npm install
npm start
```

La aplicación estará disponible en `http://localhost:4200/`. El chat de Yan también se puede abrir con `http://localhost:4200/?chat=yan`.

## Compilar y probar

```bash
npm run build
npm test
```

## Numeración de versiones

Desde la versión 7 la numeración es jerárquica: la **versión grande (X)** es una etapa, **X.Y** una funcionalidad nueva dentro de la etapa y **X.Y.Z** un cambio pequeño o arreglo. Cada actualización conserva su contenido, sus capturas y su ruta `/bitacora/...`; junto al número nuevo se muestra el antiguo («antes V14»). El catálogo único vive en `src/app/shared/bitacora-data.ts` y la tabla de equivalencias está en la entrada de la versión 7.

- **1 · La propuesta** (antes V1): Gochichi en papel, mock-up de 14 pantallas.
- **2 · Nace RelicPocket** (antes V2): nombre nuevo, consola dorada, landing y MySQL.
- **3 · El claro y el libro** (antes V3): el hogar de la mascota y el libro de bolsillo.
- **4 · El juego completo** (antes V4): backend con MySQL, sprites y minijuegos; debajo, 4.1 seguridad y evoluciones, 4.2 consola y anti-trampas, 4.3 progresión y ajedrez clásico, 4.4 ajedrez hexagonal para 6, 4.5 party multijugador real, 4.6 nuevos personajes, 4.7 catálogo y móvil (4.7.1 pausa y anti-trampas, 4.7.2 responsive) y 4.8 amigos y eventos reales.
- **5 · La documentación se ordena** (antes V13): identidad propia; debajo, 5.1 temario y Cueva con cofres y runas, 5.2 avisos de colores y 5.3 inventario de pantallas y mapa.
- **6 · Nuevas apariencias** (antes V17): escarabajo, conejo-flor y medusa con forma suprema; debajo, 6.1 el chat local de la acompañante.
- **7 · Página de información y Yan** (nueva): InicioBGC simple, sin Cueva ni gamificación, con la numeración jerárquica y el chat «Pregúntale a Yan».

Las capturas viajan embebidas en el código como data URI (`src/app/imagenes-embebidas*.ts`, generados por `../scripts/generar_imagenes_embebidas.py`) porque la subida a GitHub disponible solo admite texto; el avatar de Yan va igual en `src/app/shared/yan-avatar.ts`.
