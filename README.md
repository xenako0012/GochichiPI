# RelicPocket · GochichiPI + InicioBGC

> **Cuida tu mascota. Juega con tus amigos.**

Proyecto académico de **Belén Gutiérrez Castellano** (2º de DAM, CIFP Avilés).
Este repositorio reúne dos aplicaciones que se complementan:

| Carpeta | Qué es | Tecnología |
|---|---|---|
| [`GochichiPI/`](GochichiPI/) | **RelicPocket**, el juego de mascota virtual | React 19 + TypeScript + Vite · Node/Express 5 · Socket.IO · MySQL/MariaDB |
| [`InicioBGC/`](InicioBGC/) | Página de información con todas las actualizaciones del juego | Angular 22 (SSR) |

## RelicPocket, el juego

Juego web de mascotas virtuales con estética retro de consola portátil
japonesa: carcasa dorada, pantalla LCD verde agua, pixel art y papel crema.
La mascota nace de un huevo, se cuida en su claro y evoluciona en **cuatro
etapas** al subir de nivel, hasta su forma suprema. Todo el progreso se
guarda en MySQL.

- **Tres líneas evolutivas** con apariencias propias: Brotito → Florabrote
  (escarabajo del claro) → Arboris → **Arboris Supremo**; Orejitas →
  Lunareja (coneja flor) → Celestina → **Celestina Suprema**; y Cometín →
  Astrolín (medusa de la marea) → Cosmorion → **Cosmorion Supremo**. La
  forma suprema se alcanza a nivel 10, o a nivel 9 con la Corona Reliquia.
- **Progresión equilibrada:** mimar sin parar no sube niveles; la XP de
  cuidados solo premia cubrir necesidades reales (con enfriamiento,
  rendimientos decrecientes y tope diario) y la fuente principal de XP es
  jugar.
- **Minijuegos en ventana consola**, con recompensas validadas en servidor:
  juegos arcade, cooperativos y party, Ajedrez Relic contra la máquina y el
  modo estrella, **Ajedrez Hexagonal multijugador para 6 jugadores**.
- **Multijugador real** con Socket.IO: salones con código, chat, poblado
  compartido y party con personas de verdad.
- **Amigos y eventos cooperativos reales** en MySQL: solicitudes, visita al
  claro de cada amigo en solo lectura y objetivos comunes con recompensa
  reclamable una sola vez.
- **Accesible y adaptable:** modo claro/oscuro, 4 perfiles de visión
  (daltonismo), sonido retro desactivable y diseño para teléfono, tablet y
  ordenador.

Para ejecutarlo en local y ver el mapa de navegación, sigue el
[README de GochichiPI](GochichiPI/README.md).

## InicioBGC, la documentación

Página de información simple con las actualizaciones de RelicPocket,
agrupadas por versiones jerárquicas (**X** = etapa, **X.Y** = mejora
importante, **X.Y.Z** = cambio pequeño), el inventario de las 14 pantallas
con su mapa de navegación y capturas reales. **Yan**, el gato blanco con
gafas rojas, responde dudas sobre el proyecto en un chat local sin API
(«Pregúntale a Yan»), enlazando a la entrada de cada respuesta.

Para ejecutarla en local, sigue el [README de InicioBGC](InicioBGC/README.md).

## Autora

- **Diseño y desarrollo:** Belén Gutiérrez Castellano — proyecto académico
  (Yan Studio).
