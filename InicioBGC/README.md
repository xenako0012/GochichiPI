# InicioBGC

Web de documentación del proceso de diseño de RelicPocket, creada con Angular CLI 22 y renderizado SSR. La interfaz inicial usa una dirección visual Frutiger Aero: cielos azules, superficies translúcidas y detalles acuáticos.

## Requisitos

- Node.js compatible con Angular 22
- npm 11.20.0 (indicado en `package.json`)

## Desarrollo

```bash
npm install
npm start
```

La aplicación estará disponible en `http://localhost:4200/`.

## Compilar y probar

```bash
npm run build
npm test
```

La bitácora se escribe a medida que avanza el proyecto y contiene doce entradas numeradas y dos especiales:

- **Gochichi - V1** (3 de diciembre de 2026): primera memoria y mock-up de 14 pantallas.
- **RelicPocket - V2** (10 de diciembre de 2026): nuevo nombre e identidad, consola dorada y accesibilidad cromática.
- **RelicPocket - V3** (14 de diciembre de 2026): Claro del Bosque, Libro de Bolsillo y las 3 especies.
- **RelicPocket - V4** (15 de diciembre de 2026): backend con MySQL, sprites y primeros minijuegos.
- **RelicPocket - V5** (16 de diciembre de 2026): autenticación segura, persistencia y evoluciones.
- **RelicPocket - V6** (16 de diciembre de 2026): minijuegos en consola aparte y recompensas anti-trampas.
- **RelicPocket - V7** (16 de diciembre de 2026): verificación, arranque reparado en MariaDB, niveles sin spam y Ajedrez Relic.
- **RelicPocket - V8** (16 de diciembre de 2026): Ajedrez Hexagonal multijugador para 6 jugadores con salón propio, bots y temporizador.
- **Especial Party multijugador real** (16 de diciembre de 2026): sesión party autoritativa con personas reales y CPU solo opt-in.
- **RelicPocket - V9** (16 de diciembre de 2026): catálogo de minijuegos en `/minijuegos`, navegación inferior móvil y récords reales de MySQL.
- **RelicPocket - V10** (16 de diciembre de 2026): pausa real en los 10 juegos, anti-trampas arcade con nonce en servidor y marcas ajenas retiradas.
- **RelicPocket - V11** (16 de diciembre de 2026): responsive sin estirar a 390/820/1440 px, canvas con letterboxing LCD, consola sin scroll en móvil, estadísticas en móvil y mapa 16:9.
- **RelicPocket - V12** (16 de diciembre de 2026): amigos reales con solicitudes y visita al claro, eventos cooperativos con progreso real y recompensa de una sola reclamación, y notificaciones derivadas de hechos reales.
- **RelicPocket - V13** (16 de diciembre de 2026): rediseño formal retro de InicioBGC (azul marino, crema, rosa azulada y dorado) y Ado, la acompañante chibi original en marco cuadrado con expresiones según el contexto.
- **Party multijugador real** (entrada especial, 16 de diciembre de 2026): sesión party autoritativa con personas reales, CPU solo opt-in y resultado compartido en MySQL.
- **Nuevos personajes** (entrada especial, 16 de diciembre de 2026): rediseño de las 3 especies × 3 etapas con sprites originales estilo consola de los 2000 (planta, conejita y pingüino capitán), integrados en claro, selección de huevo, libro, evolución, mapa, salones y party.

Cada entrada tiene su página de detalle en `/bitacora/...` con capturas reales guardadas en `public/documentos/imagenes/`; las entradas V1-V4 conservan además su PDF fuente en `public/documentos/` como material complementario.
