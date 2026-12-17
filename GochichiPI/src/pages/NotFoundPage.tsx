import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useAvisos } from "../components/avisos-context";
import { MobileNav } from "../components/MobileNav";

/** Pantalla amable para rutas desconocidas: nunca una página en blanco. */
export function NotFoundPage({
  title = "Este sendero no existe",
  message = "La página que buscas se ha perdido entre los árboles del claro. Tu mascota te espera a la vuelta.",
}: {
  title?: string;
  message?: string;
}) {
  const avisos = useAvisos();
  useEffect(() => {
    avisos.error(message, title);
    // Solo al llegar a la página perdida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="catalog-screen forest-hud-root">
      <main className="catalog-shell">
        <section className="forest-panel catalog-hero" aria-labelledby="not-found-title">
          <p className="catalog-eyebrow">RELICPOCKET · 404</p>
          <h1 id="not-found-title" className="font-pixel-title catalog-title">
            {title}
          </h1>
          <p className="catalog-lead">{message}</p>
          <div className="catalog-actions">
            <Link to="/mascota" className="forest-btn forest-btn-primary catalog-cta">
              🌿 Volver al claro
            </Link>
            <Link to="/minijuegos" className="forest-btn catalog-cta">
              🎮 Ver el catálogo de minijuegos
            </Link>
          </div>
        </section>
      </main>
      <MobileNav active="claro" />
    </div>
  );
}
