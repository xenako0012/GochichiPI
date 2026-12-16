# RelicPocket (GochichiPI)

> **Cuida tu mascota. Juega con tus amigos.**

RelicPocket es un juego web de mascotas virtuales con estética retro de consola portátil japonesa de los años 90: carcasa dorada, pantalla LCD verde agua, pixel art y papel crema. Tu mascota nace de un huevo, evoluciona en tres etapas al subir de nivel, y todo su progreso se guarda en MySQL. Puedes visitar el poblado, entrar en salones multijugador en tiempo real y jugar minijuegos en su ventana consola, incluido el Ajedrez Relic contra la máquina y el Ajedrez Hexagonal multijugador para 6 jugadores.

La documentación del proceso, entrada a entrada con capturas reales, está en el proyecto hermano [`InicioBGC`](../InicioBGC) de este repositorio.

## Características

- **Mascota y evoluciones:** 3 huevos con 3 etapas cada uno y mejoras reliquia: planta verde (Brotito → Florabrote → Arboris), conejita rosa (Orejitas → Lunareja → Celestina) y pingüino azul (Cometín → Astrolín → Cosmorion), con sprites originales estilo consola de los 2000 embebidos como data URI en `src/assets/petSpritesData.ts` (ver nota de imágenes embebidas).
- **Cuidados con progresión equilibrada:** la XP de cuidados solo premia cubrir necesidades reales, con enfriamiento, rendimientos decrecientes y tope diario; la fuente principal de XP es jugar.
- **Minijuegos en ventana consola:** 8 juegos arcade/cooperativos/party más Ajedrez Relic (fácil y difícil), con recompensas validadas en servidor y guardadas en MySQL.
- **Ajedrez Hexagonal para 6 jugadores:** modo estrella multijugador en tablero hexagonal de 127 casillas, salón propio con código de 6 caracteres, bots que rellenan asientos y sustituyen por temporizador, eliminaciones por mate/ahogado con piezas neutrales y recompensas por puntos validadas en servidor.
- **Multijugador real:** salones con código, chat, poblado compartido y minijuegos party con Socket.IO.
- **Libro de Bolsillo:** tienda, inventario y decoraciones.
- **Amigos reales:** buscar cuidadores por nombre de usuario, enviar/aceptar/rechazar solicitudes, ver la mascota real de cada amigo (especie, forma, etapa y nivel), visitar su claro en solo lectura y eliminar la amistad; todo en MySQL y sin exponer correos.
- **Eventos cooperativos reales:** tres objetivos comunes (regar huertos, jugar minijuegos, cuidar mascotas) cuyo progreso solo crece con acciones validadas en servidor; aportación registrada por persona, recompensa reclamable una sola vez al completar y notificaciones derivadas de hechos reales (solicitudes y eventos completados).
- **Accesibilidad:** modo claro/oscuro, 4 perfiles de visión (daltonismo), sonido retro desactivable y diseño adaptable a teléfono, tablet y ordenador.

## Tecnologías

- **Frontend:** React 19, TypeScript, Vite, React Router, Tailwind CSS.
- **Backend:** Node.js, Express 5, Socket.IO.
- **Base de datos:** MySQL o MariaDB (`mysql2`), con esquema idempotente que se crea/actualiza al arrancar.
- **Autenticación:** correo y contraseña con bcrypt y JWT; límites de intentos en acceso y registro.

## Ejecutar en local

Requisitos: Node.js 20+ y un servidor MySQL/MariaDB en marcha (por ejemplo XAMPP) con una base de datos creada, por ejemplo `gochichi`.

```bash
cd GochichiPI
npm install
cp .env.example .env   # edita .env con tu MySQL y un JWT_SECRET propio
npm run dev            # levanta frontend (5173) y backend (3001) a la vez
```

Abre `http://localhost:5173`. El backend anuncia «Servidor RelicPocket (HTTP + Socket.IO) escuchando en http://localhost:3001» y `GET http://localhost:3001/api/health` confirma la conexión con la base de datos.

Nunca subas tu `.env` al repositorio: está en `.gitignore` y solo se versiona `.env.example` sin secretos.

## Pruebas

Con el backend en marcha (`npm run dev`) y la base de datos local:

```bash
npm run lint
npm run build
npm test
```

La suite cubre evoluciones, validación anti-trampas de minijuegos, progresión de cuidados (incluido el spam de 100 mimos), reglas del ajedrez clásico y del ajedrez hexagonal para 6 jugadores, party multijugador real, récords del catálogo y amigos/eventos cooperativos reales (solicitudes, privacidad sin correo, contribución y reclamación única), con tests de integración contra la API, Socket.IO y MySQL reales. Nota: el límite de registro en memoria devuelve 429 si se repite la suite sin reiniciar el backend; ejecuta por archivos reiniciándolo si hace falta.

## Mapa de navegación

```text
/ (bienvenida y acceso)
 ├─ registro / inicio de sesión
 ├─ /seleccion-huevo → /intro → /entrada-consola → /mascota (claro)
 │    ├─ /libro (tienda, inventario, amigos)
 │    ├─ /minijuegos (catálogo con récords de MySQL; en móvil, nav inferior Claro/Juegos/Salones/Libro/Cuenta)
 │    │    └─ /minijuegos/:gameId (ventana consola de cada minijuego)
 │    ├─ /minijuegos/ajedrez (Ajedrez Relic)
 │    ├─ /minijuegos/ajedrez-hexagonal (Ajedrez Hexagonal, 6 jugadores)
 │    ├─ /salones (multijugador en tiempo real)
 │    └─ /mapa (poblado y casas)
```

## Autora

- **Diseño y desarrollo:** Belén Gutiérrez Castellano — proyecto académico (Yan Studio).

## Nota: imágenes embebidas

Los sprites de personaje (`src/assets/petSpritesData.ts`) y las capturas de
InicioBGC (`InicioBGC/src/app/imagenes-embebidas.ts`) viajan dentro del
código como data URI base64. Motivo: el acceso de subida a GitHub usado
para este trabajo solo admite archivos de texto UTF-8 y un PNG subido por
esa vía queda guardado como texto corrupto. Así no hace falta subir ningún
binario a mano. Para regenerar los módulos desde los PNG locales:
`python3 scripts/generar_imagenes_embebidas.py` (en la raíz del repo).
Para volver a PNG normales, guarda los archivos en `public/pets/` y
`InicioBGC/public/documentos/imagenes/`, apunta el código a esas rutas y
borra los módulos generados.
