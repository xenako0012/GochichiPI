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

/** Mundo en píxeles del canvas (480×270): río y puentes viven ahí. */
export const WORLD_W = 480;
export const WORLD_H = 270;

/** Eje del río en píxeles, de noreste a suroeste (lo dibuja el canvas). */
export const RIVER_POINTS: ReadonlyArray<readonly [number, number]> = [
  [435, 0], [410, 45], [360, 75], [315, 112], [275, 145],
  [225, 168], [160, 195], [115, 240], [95, 270],
];

export interface Bridge {
  id: "puente-norte" | "puente-central" | "puente-sur";
  /** Centro, ángulo del eje (grados, 0 = este) y tamaño, en píxeles. */
  cx: number;
  cy: number;
  angleDeg: number;
  length: number;
  width: number;
  /** Puntos del camino al llegar desde la orilla oeste / este. */
  westRoute: ReadonlyArray<readonly [number, number]>;
  eastRoute: ReadonlyArray<readonly [number, number]>;
}

/**
 * Los tres puentes de madera sobre el río, orientados según el camino
 * que los cruza y casi perpendiculares a la corriente: el norte baja
 * en diagonal al sendero de la orilla este, el central sigue el camino
 * del mercado a la plaza y el sur enlaza con el camino de las flores
 * sin meterse en la Casa Ámbar. El dibujo y las colisiones comparten
 * esta geometría para que lo que se ve sea lo que se pisa.
 */
export const BRIDGES: readonly Bridge[] = [
  {
    id: "puente-norte",
    cx: 380, cy: 63, angleDeg: 45, length: 42, width: 16,
    westRoute: [[150, 108], [215, 104], [245, 110], [295, 96], [338, 60], [350, 34]],
    eastRoute: [[410, 92], [365, 125]],
  },
  {
    id: "puente-central",
    cx: 290, cy: 133, angleDeg: 38, length: 44, width: 16,
    westRoute: [[150, 108], [215, 104], [245, 110]],
    eastRoute: [[324, 160]],
  },
  {
    id: "puente-sur",
    cx: 146, cy: 203, angleDeg: 28, length: 42, width: 16,
    westRoute: [[118, 140], [112, 186]],
    eastRoute: [[164, 213], [160, 246], [238, 252]],
  },
];

/** Coordenadas locales de un punto en un puente: u a lo largo, v a lo ancho. */
function bridgeLocal(bridge: Bridge, px: number, py: number): { u: number; v: number } {
  const rad = (bridge.angleDeg * Math.PI) / 180;
  const dx = px - bridge.cx;
  const dy = py - bridge.cy;
  return {
    u: dx * Math.cos(rad) + dy * Math.sin(rad),
    v: -dx * Math.sin(rad) + dy * Math.cos(rad),
  };
}

/** Distancia en píxeles de un punto al eje del río. */
function riverDistance(px: number, py: number): number {
  let best = Infinity;
  for (let i = 0; i < RIVER_POINTS.length - 1; i += 1) {
    const [ax, ay] = RIVER_POINTS[i];
    const [bx, by] = RIVER_POINTS[i + 1];
    const abx = bx - ax;
    const aby = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby)));
    best = Math.min(best, Math.hypot(px - (ax + abx * t), py - (ay + aby * t)));
  }
  return best;
}

/**
 * ¿Bloquea el río este punto (en píxeles)? El agua no se pisa fuera de
 * los puentes; sobre un puente se camina por el centro del tablero y
 * las barandillas de los lados tampoco se atraviesan.
 */
function riverBlocked(px: number, py: number): boolean {
  for (const bridge of BRIDGES) {
    const { u, v } = bridgeLocal(bridge, px, py);
    if (Math.abs(u) <= bridge.length / 2 && Math.abs(v) > 6.5 && Math.abs(v) <= 9.5) {
      return true; // barandilla
    }
    if (Math.abs(u) <= bridge.length / 2 + 2 && Math.abs(v) <= 6.5) {
      return false; // tablero del puente
    }
  }
  return riverDistance(px, py) < 11.5;
}

export function isBlocked(
  x: number,
  y: number,
  colliders: readonly Collider[],
): boolean {
  if (
    colliders.some(
      (c) =>
        Math.abs(x - c.x) < c.halfW + PET_RADIUS_X &&
        Math.abs(y - c.y) < c.halfH + PET_RADIUS_Y,
    )
  ) {
    return true;
  }
  return riverBlocked(x * WORLD_W, y * WORLD_H);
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
 * ¿Se puede ir en línea recta sin pisar edificios ni el río? Se
 * perdonan los primeros y últimos píxeles: las puertas están pegadas
 * al borde de su colisionador y salir de una no debe contar como
 * atravesar la pared.
 */
function segmentFree(
  a: { x: number; y: number },
  b: { x: number; y: number },
): boolean {
  const distPx = Math.hypot((b.x - a.x) * WORLD_W, (b.y - a.y) * WORLD_H);
  // Parcelas de amigas como si estuvieran ocupadas: la ruta vale
  // igual haya vecinas o no, sin meterse en su casita.
  const colliders = [...STATIC_COLLIDERS, ...friendColliders(3)];
  for (let k = 1; k < 40; k += 1) {
    const t = k / 40;
    if (t * distPx < 10 || (1 - t) * distPx < 10) continue;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    if (isBlocked(x, y, colliders)) return false;
  }
  return true;
}

/**
 * Puntos del camino por los que la mascota sabe ir: cruces de caminos,
 * entradas y salidas de los puentes y carriles libres junto a las
 * casas. Las rutas se buscan sobre este grafo (arista = tramo recto
 * sin edificios ni río), así cruzar al otro lado siempre pasa por un
 * puente y nunca se queda pegada a una pared o a la orilla.
 */
const ROUTE_NODES_PX: ReadonlyArray<readonly [number, number]> = [
  // Orilla oeste: caminos del norte y del sur.
  [72, 162], [118, 140], [118, 205], [150, 108], [215, 104], [245, 110],
  [295, 96], [338, 60],
  // Orilla este: sendero del norte, plaza y carril del sur.
  [365, 125], [370, 108], [395, 98], [410, 92], [432, 81], [408, 216], [345, 205], [305, 230],
  [238, 252],
  // Entradas, centros y salidas de los tres puentes.
  ...BRIDGES.flatMap((bridge) => [
    ...bridge.westRoute,
    [bridge.cx, bridge.cy] as const,
    ...bridge.eastRoute,
  ]),
];

/** Ruta por el grafo de caminos; null si no hay camino recto a tramos. */
function graphRoute(
  start: { x: number; y: number },
  target: { x: number; y: number },
): Array<{ x: number; y: number }> | null {
  const nodes = [
    start,
    ...ROUTE_NODES_PX.map(([px, py]) => ({ x: px / WORLD_W, y: py / WORLD_H })),
    target,
  ];
  const goal = nodes.length - 1;
  const dist = new Array<number>(nodes.length).fill(Infinity);
  const prev = new Array<number>(nodes.length).fill(-1);
  const done = new Array<boolean>(nodes.length).fill(false);
  dist[0] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodes.length; i += 1) {
      if (!done[i] && (u === -1 || dist[i] < dist[u])) u = i;
    }
    if (u === -1 || dist[u] === Infinity || u === goal) break;
    done[u] = true;
    for (let v = 0; v < nodes.length; v += 1) {
      if (v === u || done[v]) continue;
      const w = Math.hypot(nodes[v].x - nodes[u].x, nodes[v].y - nodes[u].y);
      if (dist[u] + w >= dist[v]) continue;
      if (!segmentFree(nodes[u], nodes[v])) continue;
      dist[v] = dist[u] + w;
      prev[v] = u;
    }
  }
  if (dist[goal] === Infinity) return null;
  const points: Array<{ x: number; y: number }> = [];
  for (let at = goal; at > 0; at = prev[at]) points.unshift(nodes[at]);
  return points;
}

/** Ruta a un punto del mapa cruzando el río por un puente si hace falta. */
export function routeToPoint(
  start: { x: number; y: number },
  target: { x: number; y: number },
): Array<{ x: number; y: number }> {
  if (segmentFree(start, target)) return [target];
  return graphRoute(start, target) ?? [target];
}

/**
 * Ruta hasta una puerta por los caminos del poblado: rodea edificios,
 * cruza el río por el puente que menos rodea y llega a la puerta sin
 * quedarse pegada a una pared ni a la orilla. Si el grafo no encuentra
 * camino (p. ej. la mascota está en un rincón raro), cae al carril
 * por el sur de siempre.
 */
export function routeToDoor(
  start: { x: number; y: number },
  door: { x: number; y: number },
): Array<{ x: number; y: number }> {
  const routed = graphRoute(start, door);
  if (routed) return routed;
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
