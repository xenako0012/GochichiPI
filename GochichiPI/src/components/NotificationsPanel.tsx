import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  fetchNotificationsFromServer,
  getAuthToken,
  markNotificationsReadOnServer,
  type NotificationInfo,
} from "../services/api";

const TYPE_ICON: Record<string, string> = {
  friend_request: "👥",
  friend_accepted: "💗",
  event_completed: "🎉",
};

interface NotificationsPanelProps {
  /** Avisa al claro de cuántos avisos quedan sin leer (para el punto rojo). */
  onUnreadChange?: (unreadCount: number) => void;
  /** Cierra el modal antes de navegar a la pestaña de amigos. */
  onNavigate?: () => void;
}

/**
 * Notificaciones reales (V12): solicitudes de amistad recibidas/aceptadas y
 * eventos cooperativos completados, guardadas en MySQL. Si no ha pasado
 * nada, la lista está vacía y se dice: nada de avisos estáticos.
 */
export function NotificationsPanel({ onUnreadChange, onNavigate }: NotificationsPanelProps) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotificationInfo[] | null>(null);
  const [error, setError] = useState<string | null>(() =>
    getAuthToken() ? null : "Inicia sesión para ver tus notificaciones reales.",
  );

  useEffect(() => {
    if (!getAuthToken()) return;
    let active = true;
    (async () => {
      try {
        const { notifications: fresh } = await fetchNotificationsFromServer();
        if (!active) return;
        setNotifications(fresh);
        // Al abrir el panel se marcan como leídas; el punto rojo desaparece.
        await markNotificationsReadOnServer().catch(() => {});
        if (active) onUnreadChange?.(0);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "No se pudieron cargar tus avisos.");
        }
      }
    })();
    return () => {
      active = false;
    };
    // onUnreadChange es estable en la práctica (setState del padre).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return (
      <div className="forest-card p-3" role="alert">
        {error}
      </div>
    );
  }
  if (!notifications) {
    return <div className="forest-card p-3">Cargando notificaciones desde MySQL…</div>;
  }
  if (notifications.length === 0) {
    return (
      <div className="forest-card p-3">
        <p className="m-0 leading-snug">
          🔔 Sin notificaciones todavía. Aquí aparecerán las solicitudes de amistad que
          recibas, las que te acepten y los eventos cooperativos que completemos entre
          toda la comunidad.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {notifications.map((notification) => (
        <article
          key={notification.id}
          className={`forest-card p-3${notification.isRead ? " opacity-80" : ""}`}
        >
          <div className="flex items-start gap-2">
            <span aria-hidden="true">{TYPE_ICON[notification.type] ?? "🔔"}</span>
            <div className="min-w-0">
              <strong className="font-pixel-ui text-[11px]">{notification.title}</strong>
              {!notification.isRead && (
                <span className="forest-pill text-[9px] ml-2">NUEVO</span>
              )}
              <p className="m-0 mt-1 leading-snug opacity-90">{notification.message}</p>
              <time
                className="block mt-1 text-[10px] opacity-60"
                dateTime={notification.createdAt}
              >
                {new Date(notification.createdAt).toLocaleString("es-ES", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
              {(notification.type === "friend_request" ||
                notification.type === "friend_accepted") && (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate?.();
                    navigate("/libro?tab=amigos");
                  }}
                  className="forest-btn forest-btn-primary mt-2 px-3 py-1.5 font-pixel-ui text-[10px] font-bold"
                >
                  ABRIR AMIGOS EN EL LIBRO →
                </button>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export default NotificationsPanel;
