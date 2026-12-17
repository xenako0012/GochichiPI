// From Uiverse.io by Cybercom682 - https://uiverse.io/Cybercom682/empty-wolverine-58
// MIT License, Copyright (c) Cybercom682
/**
 * Lógica pura del sistema de avisos de colores de RelicPocket (V15).
 *
 * El mismo componente que ya vive en InicioBGC, adaptado al juego: éxito
 * verde, información azul, aviso amarillo y error rojo. Aquí solo van las
 * reglas (rol accesible, autocierre, deduplicación y tope de la pila) para
 * poder probarlas sin navegador; el render está en components/Avisos.tsx.
 */

export type TipoAviso = "exito" | "info" | "aviso" | "error";

export interface Aviso {
  id: number;
  tipo: TipoAviso;
  titulo: string;
  mensaje: string;
}

/** Máximo de avisos visibles a la vez: la pila nunca tapa la pantalla. */
export const MAX_AVISOS_VISIBLES = 4;

/** Éxito e información se cierran solos a los 6 s; aviso y error esperan. */
export const AUTOCIERRE_MS = 6000;

export const TITULOS_POR_DEFECTO: Record<TipoAviso, string> = {
  exito: "¡Hecho!",
  info: "Información",
  aviso: "Ojo",
  error: "Algo salió mal",
};

/** role=status para éxito/info (no interrumpe) y role=alert para aviso/error. */
export function rolDeAviso(tipo: TipoAviso): "status" | "alert" {
  return tipo === "aviso" || tipo === "error" ? "alert" : "status";
}

/** Milisegundos hasta el autocierre, o null si el aviso persiste. */
export function autocierreMs(tipo: TipoAviso): number | null {
  return tipo === "exito" || tipo === "info" ? AUTOCIERRE_MS : null;
}

/**
 * Añade un aviso a la pila. Repetir el mismo aviso (mismo tipo y mensaje)
 * lo sustituye en vez de apilar copias, y la pila se recorta a los últimos
 * MAX_AVISOS_VISIBLES para no tapar la navegación ni la consola.
 */
export function agregarAviso(pila: readonly Aviso[], nuevo: Aviso): Aviso[] {
  const sinDuplicado = pila.filter(
    (aviso) => !(aviso.tipo === nuevo.tipo && aviso.mensaje === nuevo.mensaje),
  );
  return [...sinDuplicado, nuevo].slice(-MAX_AVISOS_VISIBLES);
}

export function quitarAviso(pila: readonly Aviso[], id: number): Aviso[] {
  return pila.filter((aviso) => aviso.id !== id);
}
