// From Uiverse.io by Cybercom682 - https://uiverse.io/Cybercom682/empty-wolverine-58
// MIT License, Copyright (c) Cybercom682
/**
 * Sistema de avisos de colores de RelicPocket (V15).
 *
 * El mismo componente que Belén pidió primero para InicioBGC y después para
 * el juego («eso también va a ser para GochichiPI»): éxito verde, información
 * azul, aviso amarillo y error rojo, con fondo tintado, borde izquierdo,
 * icono, hover que aclara y escala 1.05 (300 ms) y botón de cerrar accesible.
 *
 * Uso: envolver la app en <AvisosProvider> (ya hecho en App.tsx) y disparar
 * desde cualquier página con el hook:
 *
 *   const avisos = useAvisos();
 *   avisos.exito("Compraste +1 Baya Roja.");
 *   avisos.aviso("No tienes suficientes monedas.", "Te faltan 10 🪙");
 *   avisos.error("Credenciales incorrectas.");
 *
 * Éxito e información se cierran solos a los 6 s (role=status); aviso y
 * error persisten hasta que se cierran (role=alert). La pila flota sin tapar
 * la navegación inferior móvil y, en la consola de minijuegos, se coloca
 * arriba a la derecha para no cubrir la LCD ni sus botones.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { CircleCheck, CircleExclamationPoint, Info, OctagonX, X } from "lucide-react";
import {
  TITULOS_POR_DEFECTO,
  agregarAviso,
  autocierreMs,
  quitarAviso,
  rolDeAviso,
  type Aviso,
  type TipoAviso,
} from "../utils/avisos";
import { AvisosContext, type AvisosApi } from "./avisos-context";
import "./Avisos.css";


const ICONOS: Record<TipoAviso, typeof Info> = {
  exito: CircleCheck,
  info: Info,
  aviso: CircleExclamationPoint,
  error: OctagonX,
};

/** Tarjeta de un aviso: reutilizable también suelta (sin pila). */
export function AvisoCard({
  aviso,
  onCerrar,
}: {
  aviso: Aviso;
  onCerrar: (id: number) => void;
}) {
  const Icono = ICONOS[aviso.tipo];
  return (
    <div className={`aviso aviso--${aviso.tipo}`} role={rolDeAviso(aviso.tipo)}>
      <span className="aviso__icono" aria-hidden="true">
        <Icono size={18} strokeWidth={2.4} />
      </span>
      <div className="aviso__cuerpo">
        <p className="aviso__titulo font-pixel-ui">{aviso.titulo}</p>
        <p className="aviso__mensaje">{aviso.mensaje}</p>
      </div>
      <button
        type="button"
        className="aviso__cerrar"
        onClick={() => onCerrar(aviso.id)}
        aria-label={`Cerrar aviso: ${aviso.mensaje}`}
      >
        <X size={16} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </div>
  );
}

export function AvisosProvider({ children }: { children: ReactNode }) {
  const [pila, setPila] = useState<Aviso[]>([]);
  const siguienteId = useRef(1);
  const temporizadores = useRef(new Map<number, number>());
  const location = useLocation();
  // Consola de minijuegos (y ajedreces): la pila no tapa la LCD.
  const enConsola = location.pathname.startsWith("/minijuegos/");

  const cerrar = useCallback((id: number) => {
    const temporizador = temporizadores.current.get(id);
    if (temporizador !== undefined) {
      window.clearTimeout(temporizador);
      temporizadores.current.delete(id);
    }
    setPila((prev) => quitarAviso(prev, id));
  }, []);

  const mostrar = useCallback(
    (tipo: TipoAviso, mensaje: string, titulo?: string) => {
      const id = siguienteId.current++;
      const nuevo: Aviso = {
        id,
        tipo,
        titulo: titulo ?? TITULOS_POR_DEFECTO[tipo],
        mensaje,
      };
      setPila((prev) => {
        // Si el mismo aviso ya estaba, su temporizador viejo se cancela:
        // el nuevo manda y vuelve a contar desde cero.
        for (const anterior of prev) {
          if (anterior.tipo === tipo && anterior.mensaje === mensaje) {
            const temporizador = temporizadores.current.get(anterior.id);
            if (temporizador !== undefined) {
              window.clearTimeout(temporizador);
              temporizadores.current.delete(anterior.id);
            }
          }
        }
        return agregarAviso(prev, nuevo);
      });
      const espera = autocierreMs(tipo);
      if (espera !== null) {
        temporizadores.current.set(
          id,
          window.setTimeout(() => cerrar(id), espera),
        );
      }
      return id;
    },
    [cerrar],
  );

  // Al desmontar, ningún temporizador queda suelto.
  useEffect(() => {
    const mapa = temporizadores.current;
    return () => {
      for (const temporizador of mapa.values()) window.clearTimeout(temporizador);
      mapa.clear();
    };
  }, []);

  const api = useMemo<AvisosApi>(
    () => ({
      mostrar,
      exito: (mensaje, titulo) => mostrar("exito", mensaje, titulo),
      info: (mensaje, titulo) => mostrar("info", mensaje, titulo),
      aviso: (mensaje, titulo) => mostrar("aviso", mensaje, titulo),
      error: (mensaje, titulo) => mostrar("error", mensaje, titulo),
      cerrar,
    }),
    [mostrar, cerrar],
  );

  return (
    <AvisosContext.Provider value={api}>
      {children}
      {pila.length > 0 && (
        <div
          className={`avisos-pila${enConsola ? " avisos-pila--consola" : ""}`}
          aria-label="Avisos del juego"
        >
          {pila.map((aviso) => (
            <AvisoCard key={aviso.id} aviso={aviso} onCerrar={cerrar} />
          ))}
        </div>
      )}
    </AvisosContext.Provider>
  );
}
