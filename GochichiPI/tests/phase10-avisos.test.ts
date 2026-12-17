import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AUTOCIERRE_MS,
  MAX_AVISOS_VISIBLES,
  TITULOS_POR_DEFECTO,
  agregarAviso,
  autocierreMs,
  quitarAviso,
  rolDeAviso,
  type Aviso,
  type TipoAviso,
} from "../src/utils/avisos.js";

/**
 * Fase V15: avisos de colores en el juego (el mismo componente de InicioBGC,
 * Uiverse.io Cybercom682 MIT). Unidad sobre la lógica pura y comprobaciones
 * estáticas de que el CSS cumple lo pedido (hover 1.05/300 ms, sin escala
 * con movimiento reducido, pila sobre la navegación móvil y fuera de la LCD)
 * y de que cada tipo está conectado donde algo puede fallar.
 */

const aviso = (id: number, tipo: TipoAviso, mensaje: string): Aviso => ({
  id,
  tipo,
  titulo: TITULOS_POR_DEFECTO[tipo],
  mensaje,
});

test("Avisos: rol accesible por tipo (status éxito/info, alert aviso/error)", () => {
  assert.equal(rolDeAviso("exito"), "status");
  assert.equal(rolDeAviso("info"), "status");
  assert.equal(rolDeAviso("aviso"), "alert");
  assert.equal(rolDeAviso("error"), "alert");
});

test("Avisos: éxito e info se cierran solos a los 6 s; aviso y error persisten", () => {
  assert.equal(AUTOCIERRE_MS, 6000);
  assert.equal(autocierreMs("exito"), 6000);
  assert.equal(autocierreMs("info"), 6000);
  assert.equal(autocierreMs("aviso"), null);
  assert.equal(autocierreMs("error"), null);
});

test("Avisos: repetir el mismo aviso lo sustituye, no apila copias", () => {
  let pila = agregarAviso([], aviso(1, "error", "Credenciales incorrectas."));
  pila = agregarAviso(pila, aviso(2, "exito", "Compra realizada"));
  pila = agregarAviso(pila, aviso(3, "error", "Credenciales incorrectas."));
  assert.equal(pila.length, 2);
  assert.equal(pila[1].id, 3);
  // Mismo mensaje con otro tipo sí es otro aviso.
  pila = agregarAviso(pila, aviso(4, "info", "Credenciales incorrectas."));
  assert.equal(pila.length, 3);
});

test("Avisos: la pila se recorta y cerrar quita solo ese aviso", () => {
  let pila: Aviso[] = [];
  for (let i = 1; i <= MAX_AVISOS_VISIBLES + 3; i += 1) {
    pila = agregarAviso(pila, aviso(i, "info", `Mensaje ${i}`));
  }
  assert.equal(pila.length, MAX_AVISOS_VISIBLES);
  assert.equal(pila[0].mensaje, "Mensaje 4");
  pila = quitarAviso(pila, pila[0].id);
  assert.equal(pila.length, MAX_AVISOS_VISIBLES - 1);
  assert.equal(quitarAviso(pila, 9999).length, pila.length);
});

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

test("Avisos: crédito Uiverse/MIT al principio del código añadido", () => {
  for (const ruta of [
    "../src/components/Avisos.tsx",
    "../src/components/Avisos.css",
    "../src/components/avisos-context.ts",
    "../src/utils/avisos.ts",
  ]) {
    const contenido = leer(ruta);
    assert.match(
      contenido.slice(0, 220),
      /From Uiverse\.io by Cybercom682 - https:\/\/uiverse\.io\/Cybercom682\/empty-wolverine-58/,
      ruta,
    );
    assert.match(contenido.slice(0, 220), /MIT License, Copyright \(c\) Cybercom682/, ruta);
  }
});

test("Avisos: CSS con hover que aclara y escala 1.05 en 300 ms", () => {
  const css = leer("../src/components/Avisos.css");
  assert.match(css, /border-left: 7px solid var\(--aviso-color\)/);
  assert.match(css, /transition:\s*\n?\s*transform 300ms ease/);
  assert.match(css, /\.aviso:hover[\s\S]*?transform: scale\(1\.05\)/);
  assert.match(css, /\.aviso:hover[\s\S]*?color-mix\(in srgb, var\(--aviso-fondo\) 45%, #ffffff\)/);
  for (const tipo of ["exito", "info", "aviso", "error"]) {
    assert.match(css, new RegExp(`\\.aviso--${tipo} \\{`), tipo);
    assert.match(css, new RegExp(`\\.dark-mode \\.aviso--${tipo} \\{`), `oscuro ${tipo}`);
  }
});

test("Avisos: sin escala con prefers-reduced-motion", () => {
  const css = leer("../src/components/Avisos.css");
  const bloque = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(bloque, /transform: none/);
  assert.match(bloque, /animation: none/);
});

test("Avisos: la pila no tapa la navegación móvil ni la consola de minijuegos", () => {
  const css = leer("../src/components/Avisos.css");
  // Móvil/tablet: por encima de la navegación inferior fija.
  assert.match(css, /@media \(max-width: 1023px\) \{[\s\S]*?bottom: calc\(92px/);
  // Consola: arriba a la derecha, fuera de la LCD y de sus botones.
  assert.match(css, /\.avisos-pila--consola \{[\s\S]*?top: 118px/);
  const componente = leer("../src/components/Avisos.tsx");
  assert.match(componente, /location\.pathname\.startsWith\("\/minijuegos\/"\)/);
  assert.match(componente, /aria-label=\{`Cerrar aviso: \$\{aviso\.mensaje\}`\}/);
});

test("Avisos: cada tipo está conectado donde algo puede fallar", () => {
  const fuentes: Record<string, string> = {
    landing: leer("../src/pages/LandingPage.tsx"),
    huevo: leer("../src/pages/EggSelectionPage.tsx"),
    libro: leer("../src/pages/BookPage.tsx"),
    amigos: leer("../src/components/FriendsBookPanel.tsx"),
    eventos: leer("../src/components/CoopEventsPanel.tsx"),
    salones: leer("../src/pages/MultiplayerLobbyPage.tsx"),
    mapa: leer("../src/pages/VillageMapPage.tsx"),
    claro: leer("../src/pages/PetPage.tsx"),
    consola: leer("../src/pages/MinigameConsolePage.tsx"),
  };
  // Campos vacíos / mal rellenados: amarillo.
  assert.match(fuentes.landing, /avisos\.aviso\("Escribe tu correo/);
  assert.match(fuentes.huevo, /avisos\.aviso\("El nombre de tu mascota es obligatorio/);
  assert.match(fuentes.salones, /avisos\.aviso\("Escribe el código del salón/);
  // Credenciales, servidor y código inválido: rojo.
  assert.match(fuentes.landing, /avisos\.error\(/);
  assert.match(fuentes.salones, /"Código no válido"/);
  assert.match(fuentes.mapa, /"Código no válido"/);
  // Compra sin monedas (amarillo) y realizada (verde).
  assert.match(fuentes.libro, /"Te faltan monedas"/);
  assert.match(fuentes.libro, /"Compra realizada"/);
  assert.match(fuentes.mapa, /"Te faltan monedas"/);
  // Cuidado con estadística llena: amarillo con 0 XP.
  assert.match(fuentes.claro, /stat_full[\s\S]*?avisos\.aviso/);
  assert.match(fuentes.claro, /\(0 XP\)/);
  // Amigos: enviada/aceptada verde, error rojo, visita azul.
  assert.match(fuentes.amigos, /"Solicitud enviada"/);
  assert.match(fuentes.amigos, /"¡Nuevo amigo!"/);
  assert.match(fuentes.amigos, /avisos\.error\(/);
  assert.match(fuentes.amigos, /avisos\.info\(/);
  // Recompensas de evento y minijuego reclamadas: verde.
  assert.match(fuentes.eventos, /"Recompensa reclamada"/);
  assert.match(fuentes.consola, /"Recompensa de minijuego"/);
  // Nivel y evolución: verde.
  assert.match(fuentes.claro, /"¡Subida de nivel!"/);
  assert.match(fuentes.claro, /"¡Evolución!"/);
  assert.match(fuentes.consola, /"¡Evolución!"/);
});
