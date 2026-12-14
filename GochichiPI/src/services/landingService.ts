// Estructura tipada del evento cooperativo que la landing muestra como novedad.
export interface LandingEvent {
  id: string;
  title: string;
  description: string;
  target_goal: number;
  current_progress: number;
  reward_coins: number;
  end_date: string;
}

// Datos de la mascota destacada que aparece en la consola de la página inicial.
export interface ShowcasePet {
  id: string;
  name: string;
  egg_type: "verde" | "rosa" | "azul";
  stage: number;
  level: number;
  hunger: number;
  happiness: number;
  energy: number;
  hygiene: number;
  owner_username: string;
}

// Formato completo de la respuesta que devuelve GET /api/landing.
export interface LandingDataResponse {
  activeEvent: LandingEvent | null;
  showcasePet: ShowcasePet | null;
  totalPlayers: number;
}

// Permite configurar la API por entorno; usa el servidor local como opción de desarrollo.
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

/**
 * Solicita al backend los datos iniciales de la landing.
 * El AbortSignal opcional permite cancelar la petición si el componente se desmonta.
 */
export async function fetchLandingData(signal?: AbortSignal): Promise<LandingDataResponse> {
  const response = await fetch(`${API_URL}/landing`, { signal });

  // Convierte respuestas HTTP no satisfactorias en errores manejables por la interfaz.
  if (!response.ok) {
    throw new Error(`Error HTTP ${response.status} al consultar /api/landing`);
  }

  // Interpreta el JSON recibido usando el tipo de respuesta definido arriba.
  return response.json();
}
