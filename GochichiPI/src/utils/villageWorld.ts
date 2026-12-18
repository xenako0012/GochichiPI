import { CORE_BUILDINGS, FRIEND_PLOTS } from "../types/village.js";

/**
 * Mundo del poblado (versión 8): casas nuevas aún cerradas, colisiones y
 * movimiento con deslizamiento. Lógica pura y testeable, sin canvas: el
 * dibujo vive en VillageCanvas y los avisos en VillageMapPage.
 *
 * Coordenadas normalizadas 0..1 sobre el mundo 480×270, como el resto
 * del poblado. Las casas cerradas son decoración jugable: se puede
 * caminar hasta su puerta y tocar, pero todavía no se puede entrar
 * (las casas y edificios de siempre siguen funcionando igual).
 */

export interface ClosedHouse {
  id: "casa-azul" | "casa-rosa" | "casa-ambar";
  name: string;
  x: number;
  y: number;
  doorX: number;
  doorY: number;
  roofMain: string;
  roofLight: string;
  wall: string;
  /** Aviso amable al intentar entrar. */
  message: string;
}

export const CLOSED_HOUSES: readonly ClosedHouse[] = [
  {
    id: "casa-azul",
    name: "Casa Azul",
    x: 0.105,
    y: 0.27,
    doorX: 0.105,
    doorY: 0.345,
    roofMain: "#2f6fb2",
    roofLight: "#5aa2dd",
    wall: "#fdf6e3",
    message:
      "La Casa Azul aún está en obras: se oyen martillazos y huele a madera nueva. Todavía no se puede entrar, ¡pero pronto tendrá vecinas!",
  },
  {
    id: "casa-rosa",
    name: "Casa Rosa",
    x: 0.625,
    y: 0.16,
    doorX: 0.625,
    doorY: 0.235,
    roofMain: "#d6506b",
    roofLight: "#f28ba0",
    wall: "#fff3ec",
    message:
      "En la Casa Rosa están plantando el jardín y la puerta está cerrada con una guirnalda. Aún no se puede entrar; vuelve cuando florezca.",
  },
  {
    id: "casa-ambar",
    name: "Casa Ámbar",
    x: 0.4,
    y: 0.83,
    doorX: 0.4,
    doorY: 0.905,
    roofMain: "#c97b1e",
    roofLight: "#eda83a",
    wall: "#fdf3dd",
    message:
      "La Casa Ámbar guarda las reliquias del poblado y su puerta aún no se abre: se abrirá en una próxima versión. Por ahora, a mirar desde la valla.",
  },
];

export interface Collider {
  /** Centro y semianchos en coordenadas normalizadas. */
  x: number;
  y: number;
  halfW: number;
  halfH: number;
}

/**
 * Colisionadores de edificios: cubren la construcción pero dejan libre
 * la franja de la puerta (el borde inferior), para poder llegar hasta
 * ella y entrar/tocar sin atravesar paredes.
 */
function buildingCollider(x: number, y: number, doorY: number): Collider {
  const top = y - 0.075;
  const bottom = Math.max(top + 0.02, doorY - 0.028);
  return { x, y: (top + bottom) / 2, halfW: 0.042, halfH: (bottom - top) / 2 };
}

export const STATIC_COLLIDERS: readonly Collider[] = [
  ...CORE_BUILDINGS.map((b) => buildingCollider(b.x, b.y, b.doorY)),
  ...CLOSED_HOUSES.map((h) => buildingCollider(h.x, h.y, h.doorY)),
  // Fuente de la plaza empedrada junto al molino.
  { x: 0.71, y: 0.68, halfW: 0.03, halfH: 0.04 },
  // Glorieta de flores central.
  { x: 0.408, y: 0.49, halfW: 0.04, halfH: 0.042 },
];

/** Colisionadores de las parcelas ocupadas por amigas (las libres se pisan). */
export function friendColliders(friendCount: number): Collider[] {
  return FRIEND_PLOTS.slice(0, Math.max(0, friendCount)).map((p) =>
    buildingCollider(p.x, p.y, p.doorY),
  );
}

const PET_RADIUS_X = 0.012;
const PET_RADIUS_Y = 0.02;

export function isBlocked(
  x: number,
  y: number,
  colliders: readonly Collider[],
): boolean {
  return colliders.some(
    (c) =>
      Math.abs(x - c.x) < c.halfW + PET_RADIUS_X &&
      Math.abs(y - c.y) < c.halfH + PET_RADIUS_Y,
  );
}

/**
 * Mueve intentando primero el desplazamiento completo y, si choca,
 * cada eje por separado: así la mascota se desliza pegada a la pared
 * en vez de quedarse clavada (movimiento suave tipo consola portátil).
 */
export function moveWithCollisions(
  pos: { x: number; y: number },
  dx: number,
  dy: number,
  colliders: readonly Collider[],
): { x: number; y: number; moved: boolean } {
  const clamp = (v: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, v));
  const nx = clamp(pos.x + dx, 0.045, 0.955);
  const ny = clamp(pos.y + dy, 0.14, 0.925);
  if (!isBlocked(nx, ny, colliders)) {
    return { x: nx, y: ny, moved: nx !== pos.x || ny !== pos.y };
  }
  if (!isBlocked(nx, pos.y, colliders) && nx !== pos.x) {
    return { x: nx, y: pos.y, moved: true };
  }
  if (!isBlocked(pos.x, ny, colliders) && ny !== pos.y) {
    return { x: pos.x, y: ny, moved: true };
  }
  return { x: pos.x, y: pos.y, moved: false };
}

/** Casa cerrada cuya puerta está al alcance de tocar (Enter/clic). */
export function closedHouseAtDoor(
  x: number,
  y: number,
): ClosedHouse | null {
  return (
    CLOSED_HOUSES.find((h) => Math.hypot(x - h.doorX, y - h.doorY) < 0.075) ??
    null
  );
}

/** Casa cerrada pulsada en el mapa (caja sobre la construcción). */
export function closedHouseAtPoint(
  nx: number,
  ny: number,
): ClosedHouse | null {
  return (
    CLOSED_HOUSES.find(
      (h) => Math.abs(nx - h.x) < 0.055 && Math.abs(ny - h.y) < 0.085,
    ) ?? null
  );
}

/**
 * Ruta hasta una puerta rodeando por el sur: baja a un carril libre
 * bajo los edificios, cruza en horizontal y sube hasta la puerta.
 * Sin esto, con colisiones la mascota se quedaba pegada a la primera
 * pared que cruzaba la línea recta (p. ej. Tu Casa camino a la Azul).
 */
export function routeToDoor(
  start: { x: number; y: number },
  door: { x: number; y: number },
): Array<{ x: number; y: number }> {
  const laneY = Math.max(0.55, Math.min(0.92, Math.max(start.y, door.y) + 0.1));
  const points = [
    { x: start.x, y: laneY },
    { x: door.x, y: laneY },
    { x: door.x, y: door.y },
  ];
  return points.filter(
    (pt, i) =>
      Math.hypot(pt.x - start.x, pt.y - start.y) > 0.01 &&
      (i === 0 || Math.hypot(pt.x - points[i - 1].x, pt.y - points[i - 1].y) > 0.01),
  );
}
