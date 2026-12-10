export interface LandingEvent {
  id: string;
  title: string;
  description: string;
  target_goal: number;
  current_progress: number;
  reward_coins: number;
  end_date: string;
}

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

export interface LandingDataResponse {
  activeEvent: LandingEvent | null;
  showcasePet: ShowcasePet | null;
  totalPlayers: number;
}

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

export async function fetchLandingData(signal?: AbortSignal): Promise<LandingDataResponse> {
  const response = await fetch(`${API_URL}/landing`, { signal });

  if (!response.ok) {
    throw new Error(`Error HTTP ${response.status} al consultar /api/landing`);
  }

  return response.json();
}