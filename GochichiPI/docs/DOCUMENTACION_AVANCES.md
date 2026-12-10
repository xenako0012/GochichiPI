# Documentación Técnica y Registro de Avances — RelicPocket (`GochichiPI`)

> **Fecha de actualización:** 10 de diciembre de 2026  
> **Estado del proyecto:** Base React + Vite + Tailwind CSS v4 + Express + MySQL (`LandingPage` y consola retro interactiva funcionales)  
> **Repositorio remoto:** `https://github.com/xenako0012/GochichiPI.git` (rama `main`)

---

## 1. Resumen Ejecutivo de los Cambios Realizados

Durante esta fase de desarrollo nos hemos centrado en la carpeta `GochichiPI/` para consolidar la base en React de la aplicación, evolucionar su identidad hacia **RelicPocket** (estética Tamagotchi / consola portátil de los años 90) y dar vida a la máquina virtual en pantalla:

1. **Ajuste del flujo de acceso en `LandingPage`:**
   - Se eliminó temporalmente el selector de huevo inicial (`HUEVO INICIAL · VISTA PREVIA`), dejando esa decisión para una pantalla/fase posterior.
   - Se estructuró el formulario con soporte dual mediante pestañas entre **Iniciar sesión** (`login`) y **Crear cuenta** (`signup`), manteniendo el campo de nombre de usuario exclusivamente en el modo registro.
2. **Rebranding a RelicPocket e integración de `LogoJPN.png`:**
   - Se reemplazó el antiguo emblema tipográfico `G` y las referencias visuales de `Gochichi` en la interfaz por **RelicPocket** y el logotipo ilustrado `public/LogoJPN.png` (que incluye tipografía japonesa retro, dispositivo Tamagotchi dorado con pantalla verde agua y mascota pixelada rosa).
   - Se actualizaron el `<title>`, el idioma del documento (`lang="es"`) y el favicon en `index.html`.
3. **Sistema cromático retro 90s y corrección de accesibilidad (`index.css`):**
   - Se redefinió la paleta completa para armonizar con `LogoJPN.png` (papel crema vintage, marfil cálido, bordes marrón espresso con sombra sólida pixelada, botones terracota-coral y consola dorada con pantalla LCD verde agua).
   - Se corrigió el conflicto de especificidad CSS entre `.dark-mode` y los perfiles de daltonismo (`[data-vision='deu' | 'pro' | 'tri']`), añadiendo reglas específicas `.dark-mode[data-vision='...']` y la variable `--accent-text` para garantizar contraste legible en todos los modos.
4. **Desarrollo de la máquina Tamagotchi interactiva (`RetroConsole.tsx` y `retroSound.ts`):**
   - Se extrajo la máquina lateral de `LandingPage.tsx` a un componente dedicado (`src/components/RetroConsole.tsx`).
   - Se sustituyó el icono estático del huevo por un **sprite pixel art SVG** (`PixelMascot`) con animaciones escalonadas (`steps()`), parpadeo natural en reposo, partículas LCD (`♥`, `★`, `♪`, `Z z`), snack pixelado (`PixelSnack`) y botones físicos interactivos **A (`MIMAR`)**, **B (`COMER`)** y **C (`DORMIR` / `LUZ ON`)**.
   - Se añadió síntesis chiptune de 8 bits mediante Web Audio API (`src/utils/retroSound.ts`), respetando el control global de sonido de la cabecera.

---

## 2. Arquitectura y Estructura Actual de `GochichiPI`

```text
GochichiPI/
├── docs/
│   └── DOCUMENTACION_AVANCES.md   # Este documento técnico de seguimiento
├── public/
│   └── LogoJPN.png                # Logotipo oficial estilo sticker retro japonés
├── src/
│   ├── components/
│   │   └── RetroConsole.tsx       # Consola portátil animada e interactiva (Tamagotchi)
│   ├── pages/
│   │   └── LandingPage.tsx        # Página principal (accesos rápidos, eventos, login/registro y consola)
│   ├── routes/
│   │   └── landing.routes.ts      # Endpoint Express GET /api/landing
│   ├── services/
│   │   ├── api.ts                 # Reservado para cliente API general
│   │   ├── landingService.ts      # Fetch tipado a /api/landing
│   │   └── socket.ts              # Reservado para cliente Socket.IO
│   ├── types/
│   │   └── game.ts                # Reservado para tipos del juego
│   ├── utils/
│   │   └── retroSound.ts          # Generador ligero de sonidos chiptune (Web Audio API)
│   ├── App.tsx                    # Enrutador principal ("/" y placeholder "/mascota")
│   ├── App.css                    # Estilos heredados de plantilla inicial
│   ├── db.ts                      # Pool de conexiones MySQL (mysql2/promise)
│   ├── index.css                  # Variables de tema, accesibilidad, retro-cards y keyframes LCD
│   ├── main.tsx                   # Punto de entrada React
│   └── server.ts                  # Servidor Express en puerto 3001
├── index.html                     # Documento HTML raíz (título, favicon LogoJPN.png, lang="es")
├── package.json                   # Dependencias y scripts (dev, build, lint, preview)
├── tsconfig.app.json              # TypeScript estricto (noUnusedLocals, noUnusedParameters)
└── vite.config.ts                 # Configuración de Vite + React + Tailwind v4
```

### Dependencias principales (`package.json`)
- **Frontend:** `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `react-router-dom` (`^7.18.7`), `lucide-react` (`^1.87.0`), `tailwindcss` (`^4.3.5` con `@tailwindcss/vite`).
- **Backend / Tiempo real / BD:** `express` (`^5.3.0`), `cors` (`^2.8.6`), `dotenv` (`^18.0.10`), `mysql2` (`^3.26.6`), `socket.io-client` (`^4.8.4`).
- **Herramientas de desarrollo:** `vite` (`^8.4.0`), `typescript` (`~6.0.3`), `eslint` (`^10.15.0`), `tsx` (`^4.23.15`).

---

## 3. Detalle Técnico por Módulo Modificado

### 3.1. Documento Raíz (`index.html`) y Enrutador (`src/App.tsx`)
- **`index.html`:**
  - Idioma actualizado de `en` a `es`.
  - Favicon enlazado a `/LogoJPN.png` (`type="image/png"`).
  - Título actualizado a `RelicPocket · Mascotas Virtuales Retro`.
- **`src/App.tsx`:**
  - Ruta `/`: renderiza `<LandingPage />`.
  - Ruta `/mascota`: corregidas las clases antiguas inexistentes (`bg-lcd-pale`, `text-lcd-dark`, `font-pixel`) por estilos alineados al sistema actual (`var(--bg-page)`, `var(--text-main)` y `.font-pixel-title`).

---

### 3.2. Sistema Visual, Temas y Accesibilidad (`src/index.css`)

#### Tipografías
Se mantienen 3 fuentes cargadas desde Google Fonts para equilibrar estética pixel art y legibilidad en formularios:
- `.font-pixel-title` (`'Press Start 2P', monospace`): títulos principales y cabecera de marca.
- `.font-pixel-ui` (`'Silkscreen', monospace`): etiquetas, botones, estadísticas LCD y controles de consola.
- `body` (`'Inter', system-ui, sans-serif`): descripciones, textos informativos y campos de entrada.

#### Paleta Base (inspirada en `LogoJPN.png`)
| Variable CSS | Modo Claro (`:root`) | Modo Oscuro (`.dark-mode`) | Uso principal |
| :--- | :--- | :--- | :--- |
| `--bg-page` | `#F5ECD8` | `#1A120E` | Fondo general con trama de puntos (`radial-gradient` de `16px x 16px`) |
| `--bg-surface` | `#FFF9EE` | `#261B16` | Superficie de tarjetas, cabecera y pie de página |
| `--bg-subtle` | `#EDE0C8` | `#352720` | Inputs, tarjetas secundarias y botones neutros |
| `--text-main` | `#2D1E16` | `#FAF0DC` | Texto principal de alto contraste |
| `--text-muted` | `#6B5344` | `#CBB7A4` | Subtítulos y metadatos |
| `--border-retro` | `#2D1E16` | `#F2C14E` | Contornos pixel y sombras sólidas offset |
| `--accent-primary` | `#C74322` | `#FF784F` | Botones primarios y pestaña activa |
| `--accent-secondary` | `#F2C14E` | `#D99B26` | Carcasa dorada de la consola portátil |
| `--accent-tertiary` | `#E86A92` | `#FF7BA9` | Botón físico `C` de la consola |
| `--accent-text` | `#FFF9EE` | `#24140E` | Color de texto sobre `--accent-primary` |
| `--lcd-screen` | `#B6D8CE` | `#9AC6B8` | Pantalla LCD verde agua de la máquina |
| `--lcd-ink` | `#1B2B25` | `#16241F` | Tinta oscura de los píxeles dentro del LCD |

#### Corrección de Perfiles de Daltonismo (`est`, `deu`, `pro`, `tri`)
Anteriormente, `[data-vision='deu']`, `[data-vision='pro']` y `[data-vision='tri']` tenían la misma especificidad CSS `(0,1,0)` que `.dark-mode` y sobrescribían los colores con valores de modo claro cuando el modo oscuro estaba activo.
- Ahora existen reglas dedicadas para **Modo Claro** (`[data-vision='...']`) y **Modo Oscuro** (`.dark-mode[data-vision='...']` con especificidad `(0,2,0)`).
- Se ajustaron los 3 sets de color de mascota/huevo (`--huevo1_*`, `--huevo2_*`, `--huevo3_*`) para modo claro (`mc`) y modo oscuro (`mo`) manteniendo diferenciación segura para deuteranopia, protanopia y tritanopia.

#### Clases Utilitarias y Animaciones CSS
- `.retro-card`: borde sólido de `3px` y sombra dura `5px 5px 0px var(--border-retro)`.
- `.retro-btn`: borde de `2px`, sombra `3px 3px 0px` y efecto de elevación/pulsación en `:hover` y `:active`.
- `.retro-scanlines`: líneas horizontales semitransparentes cada `4px` que simulan una pantalla LCD de bolsillo de los 90.
- `.console-hw-btn`: botones físicos circulares con sombra inferior sólida (`0 3px 0 #2D1E16`) que se hunden `2px` al pulsar.
- Keyframes escalonados con `steps()` para movimiento auténtico pixel a pixel:
  - `tama-bob` (`1.1s steps(2, end)`)
  - `tama-jump` (`0.65s steps(4, end)`)
  - `tama-munch` (`0.45s steps(2, end)`)
  - `tama-sleep-breathe` (`2.2s steps(2, end)`)
  - `tama-float-up` (`1.5s steps(4, end)`)
  - `tama-led-pulse` (`2s ease-in-out`)

---

### 3.3. Página de Inicio (`src/pages/LandingPage.tsx`)

La página está organizada en 3 bloques visuales:

1. **Cabecera superior (`<header>`):**
   - Muestra `/LogoJPN.png` junto a `RELICPOCKET` y el subtítulo `MASCOTAS DE BOLSILLO · RETRO 90s`.
   - Incluye 3 controles globales de experiencia:
     - Alternancia **Modo Claro / Modo Oscuro** (`isDark`, añade/quita `.dark-mode` en `document.documentElement`).
     - Selector de **Perfil de Visión** (`vision`: `est`, `deu`, `pro`, `tri`, aplica `data-vision` en `document.documentElement`).
     - Botón de **Sonido Retro** (`soundEnabled`, controla la reproducción de tonos 8-bit en la consola).

2. **Columna izquierda (`lg:col-span-4`):**
   - **Acceso rápido y recursos:** enlace a GitHub, botón `ACCEDER COMO INVITADO` (navega a `/mascota`), `INICIAR CON APPLE` e `INICIAR CON GOOGLE`.
   - **Novedades y evento:** muestra `data.totalPlayers`, progreso porcentual y puntuación del evento cooperativo activo (`data.activeEvent`), además de las tarjetas informativas de salas en tiempo real y accesibilidad cromática.

3. **Panel principal derecho (`lg:col-span-8`):**
   - **Formulario de autenticación (`xl:col-span-7`):**
     - Selector de modo (`authMode: "login" | "signup"`) con pestañas `INICIAR SESIÓN` y `CREAR CUENTA`.
     - En modo `login`: solicita `CORREO ELECTRÓNICO` y `CONTRASEÑA` con botón `ENTRAR A RELICPOCKET`.
     - En modo `signup`: añade `NOMBRE DE USUARIO` (`username`), mantiene `CORREO ELECTRÓNICO` y `CONTRASEÑA`, cambia el título a `CREA TU CUENTA EN RELICPOCKET` y el botón a `CREAR MI CUENTA`.
     - **Sin selector de huevo** en esta pantalla, según lo requerido para esta etapa.
     - Al enviar (`handleSubmit`), navega actualmente hacia `/mascota` (pendiente de conectar con endpoints reales de autenticación en futuras iteraciones).
   - **Máquina portátil (`xl:col-span-5`):**
     - Renderiza `<RetroConsole pet={data.showcasePet} eggColor={getEggColorVar(showcaseEggId)} soundEnabled={soundEnabled} />`.
     - Mapea `egg_type` (`"verde" | "rosa" | "azul"`) mediante `EGG_COLOR_MAP` hacia `huevo1 | huevo2 | huevo3` para teñir la mascota según el tema y perfil de daltonismo activos.

4. **Pie de página (`<footer>`):**
   - Indica el estado de sincronización con el backend:
     - `SINCRONIZANDO CON MYSQL...`
     - `CONECTADO A MYSQL (RELICPOCKET)` cuando `/api/landing` responde correctamente.
     - `MODO VISTA LOCAL (BACKEND APAGADO)` cuando entra en `FALLBACK_DATA`.
   - Muestra el perfil de tema y visión activo.

---

### 3.4. Consola Tamagotchi Animada (`src/components/RetroConsole.tsx`)

Componente autocontenido que simula la consola física de RelicPocket:

- **Estados internos (`PetMood`):** `"idle" | "happy" | "feed" | "sleep"`.
- **Ciclos automáticos (`useEffect`):**
  - En `idle`, ejecuta un parpadeo de `180ms` cada `3200ms` con limpieza de temporizadores al desmontar o cambiar de estado.
  - Los estados temporales `happy` y `feed` regresan automáticamente a `idle` tras `2800ms` (`ACTION_DURATION_MS`).
- **Componentes internos SVG pixel art (`shapeRendering="crispEdges"`):**
  - `PixelMascot`: matriz pixelada `16x16` con orejas, cuerpo, cola, sombra LCD, mejillas y 5 variantes faciales/corporales (normal, parpadeo, feliz con patitas levantadas, comiendo y durmiendo).
  - `PixelSnack`: matriz `8x8` de onigiri/snack retro que aparece junto a la mascota al alimentar.
- **Botones físicos interactivos (`A`, `B`, `C`) y clic en pantalla:**
  - **Botón A (`MIMAR`) / clic en LCD / teclado (`Enter` o `Espacio`):** cambia a `happy`, muestra partículas `♥ ★ ♥`, actualiza el mensaje a `¡<NOMBRE> SALUDA!`, incrementa `petCount` (`+2%` visual en `FELICIDAD`, tope `100%`) y dispara tono `"pet"`.
  - **Botón B (`COMER`):** cambia a `feed`, muestra `PixelSnack`, mensaje `¡ÑAM! SNACK RETRO`, incrementa `snackCount` (`+3%` visual en `HAMBRE`, tope `100%`) y dispara tono `"feed"`.
  - **Botón C (`DORMIR` / `LUZ ON`):** alterna el estado `sleep`, oscurece la pantalla (`brightness(0.82)`), muestra `Z z` flotantes y `MODO DESCANSO ZZZ`, añade `+5%` visual temporal a `ENERGÍA` y dispara tonos `"sleep"` / `"wake"`.

---

### 3.5. Audio Chiptune 8-bit (`src/utils/retroSound.ts`)

- Utiliza un `AudioContext` compartido (creado bajo demanda tras interacción del usuario y reanudado si está en estado `suspended`).
- Genera ondas cuadradas (`osc.type = "square"`) con envolvente de ganancia corta para no saturar:
  - `pet`: arpegio ascendente `[523.25, 659.25, 783.99]` Hz.
  - `feed`: 2 notas `[440, 587.33]` Hz.
  - `sleep`: descenso `[392, 329.63]` Hz.
  - `wake`: ascenso `[329.63, 440, 523.25]` Hz.
- Si `soundEnabled` es `false` o el entorno no soporta `AudioContext`, no produce salida ni errores.

---

### 3.6. Conexión Frontend ↔ Backend (`landingService.ts`, `landing.routes.ts`, `server.ts`, `db.ts`)

- `landingService.ts` consulta `GET ${VITE_API_URL || "http://localhost:3001/api"}/landing` con `AbortController` para cancelar peticiones pendientes al desmontar.
- `server.ts` levanta Express en el puerto `3001` con CORS habilitado para `http://localhost:5173`.
- `landing.routes.ts` consulta en MySQL (`db.ts`, puerto por defecto `3307`, base de datos `gochichi`):
  1. Evento cooperativo activo más próximo (`coop_events`).
  2. Mascota activa destacada de mayor nivel con su dueño (`pets` + `users`).
  3. Total de usuarios registrados (`users`).
- Si el backend no responde, `LandingPage` utiliza `FALLBACK_DATA` (evento `"Festival de Cosecha Digital"`, mascota `"Chichipón"` Nv.12 Etapa 3 de `@BelenRetro`, 4 jugadores) para permitir el desarrollo visual sin bloqueo.

---

## 4. Verificaciones Realizadas

Tras la última modificación de código se validó:
1. **Compilación de producción (`npm run build`):** `tsc -b && vite build` completado sin errores (código `0`).
2. **Análisis estático (`npm run lint`):** `eslint .` completado sin errores ni advertencias (código `0`).
3. **Pruebas funcionales en navegador (`http://localhost:5173/`):**
   - Carga correcta de `LogoJPN.png` (HTTP `200`, sin errores de consola ni recursos `404`).
   - Alternancia funcional entre pestañas `INICIAR SESIÓN` y `CREAR CUENTA` sin selector de huevo.
   - Comprobación visual de **Modo Claro** y **Modo Oscuro**.
   - Prueba interactiva de la máquina Tamagotchi: botón `A` (`MIMAR`), botón `B` (`COMER`), botón `C` (`DORMIR` / `LUZ ON`) y actualización en pantalla de sus animaciones y contadores.

---

## 5. Próximos Pasos Sugeridos

- Conectar los formularios de `INICIAR SESIÓN` y `CREAR CUENTA` con rutas reales de autenticación en Express + MySQL (`/api/auth/login`, `/api/auth/register`) y hash de contraseñas.
- Implementar el flujo posterior al registro para la selección del huevo inicial en su propia vista/modal antes de entrar a `/mascota`.
- Construir la pantalla `/mascota` reutilizando `<RetroConsole />` conectado al estado persistente en base de datos y sincronización en tiempo real con Socket.IO (`src/services/socket.ts`).
