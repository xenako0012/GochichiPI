import { Link } from "react-router-dom";

export type MobileNavSection = "claro" | "juegos" | "salones" | "libro" | "cuenta" | "mapa";

const ITEMS: ReadonlyArray<{
  id: MobileNavSection;
  label: string;
  icon: string;
  to: string;
}> = [
  { id: "claro", label: "Claro", icon: "🌿", to: "/mascota" },
  { id: "juegos", label: "Juegos", icon: "🎮", to: "/minijuegos" },
  { id: "salones", label: "Salones", icon: "👥", to: "/salones" },
  { id: "libro", label: "Libro", icon: "📖", to: "/libro" },
  { id: "cuenta", label: "Cuenta", icon: "👤", to: "/mascota?modal=cuenta" },
];

/**
 * Navegación inferior para teléfono y tablet (< lg): las secciones clave
 * siempre alcanzables con el pulgar, sin depender de menús ocultos.
 * En la mascota, «Cuenta» abre su modal sin recargar la pantalla.
 */
export function MobileNav({
  active,
  onAccount,
}: {
  active: MobileNavSection;
  onAccount?: () => void;
}) {
  return (
    <nav className="mobile-nav forest-hud-root" aria-label="Navegación principal">
      {ITEMS.map((item) =>
        item.id === "cuenta" && onAccount ? (
          <button
            key={item.id}
            type="button"
            onClick={onAccount}
            className={`mobile-nav__item${active === item.id ? " is-active" : ""}`}
            aria-current={active === item.id ? "page" : undefined}
          >
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ) : (
          <Link
            key={item.id}
            to={item.to}
            className={`mobile-nav__item${active === item.id ? " is-active" : ""}`}
            aria-current={active === item.id ? "page" : undefined}
          >
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ),
      )}
    </nav>
  );
}
