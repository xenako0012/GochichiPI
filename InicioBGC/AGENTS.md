# Guía de desarrollo

Este proyecto usa Angular 22, TypeScript estricto y componentes standalone (por defecto en Angular moderno).

## TypeScript
- Mantener el tipado estricto.
- Evitar `any`; usar `unknown` cuando el tipo no se conozca.
- Preferir inferencia cuando el tipo sea evidente.

## Angular
- Preferir componentes standalone y carga diferida de funcionalidades mediante rutas.
- Usar signals para estado local y `computed()` para estado derivado.
- Usar `input()` y `output()` en componentes.
- Usar control de flujo nativo (`@if`, `@for`, `@switch`).
- No añadir `standalone: true` ni `ChangeDetectionStrategy.OnPush` explícitamente.
- No usar `ngClass`, `ngStyle`, `@HostBinding` ni `@HostListener`.
- Mantener componentes pequeños, accesibles y enfocados en una responsabilidad.

## Accesibilidad
- Cumplir WCAG AA: contraste, foco visible, semántica y atributos ARIA cuando sean necesarios.
- Usar `NgOptimizedImage` para imágenes estáticas.

## Código
- Indentación de dos espacios y comillas simples en TypeScript.
- Mantener nombres y contenido de interfaz en español salvo que se decida lo contrario.
