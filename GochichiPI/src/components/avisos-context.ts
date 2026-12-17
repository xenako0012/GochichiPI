// From Uiverse.io by Cybercom682 - https://uiverse.io/Cybercom682/empty-wolverine-58
// MIT License, Copyright (c) Cybercom682
/**
 * Contexto y hook de los avisos de colores (V15). Van aparte del componente
 * (Avisos.tsx) para que el fast-refresh de Vite no se queje: este archivo no
 * exporta componentes, solo el contexto y useAvisos().
 */
import { createContext, useContext } from "react";
import type { TipoAviso } from "../utils/avisos";

export interface AvisosApi {
  /** Muestra un aviso de cualquier tipo; devuelve su id. */
  mostrar: (tipo: TipoAviso, mensaje: string, titulo?: string) => number;
  exito: (mensaje: string, titulo?: string) => number;
  info: (mensaje: string, titulo?: string) => number;
  aviso: (mensaje: string, titulo?: string) => number;
  error: (mensaje: string, titulo?: string) => number;
  cerrar: (id: number) => void;
}

export const AvisosContext = createContext<AvisosApi | null>(null);

/** Hook para disparar avisos desde cualquier página o panel. */
export function useAvisos(): AvisosApi {
  const api = useContext(AvisosContext);
  if (!api) {
    throw new Error("useAvisos necesita <AvisosProvider> por encima en el árbol.");
  }
  return api;
}
