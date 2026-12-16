import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AeroPortalShell } from '../../shared/aero-shell/aero-shell';

@Component({
  selector: 'app-relicpocket-v6',
  imports: [RouterLink, AeroPortalShell],
  templateUrl: './relicpocket-v6.html',
  styleUrl: './relicpocket-v6.css',
})
export class RelicPocketV6 {
  protected readonly minigameTable = [
    { id: 'rhythm', name: 'Salto Rítmico en el Claro', maxScore: 12000, maxCoins: 38, xp: '20–34 XP', controls: 'ESPACIO / ↑, clic o botón táctil SALTAR' },
    { id: 'harvest', name: 'Recolección Cooperativa', maxScore: 8500, maxCoins: 36, xp: '20–34 XP', controls: 'Ratón, ← → / A D o botones táctiles ◀ ▶' },
    { id: 'lights', name: 'Secuencia de Luces · Memoria', maxScore: 5000, maxCoins: 40, xp: '22–36 XP', controls: 'Teclas 1–5, clic o toque en pétalo' },
    { id: 'spa_clean', name: 'Limpieza y Spa del Claro', maxScore: 2200, maxCoins: 32, xp: '18–28 XP', controls: 'Clic o toque táctil (Higiene 100 %)' },
    { id: 'look_away', name: '¡Mira Fuera!', maxScore: 2000, maxCoins: 36, xp: '18–30 XP', controls: 'Flechas / WASD o botones direccionales' },
    { id: 'caldero_boom', name: 'Caldero Humeante (propio RelicPocket)', maxScore: 2000, maxCoins: 38, xp: '18–30 XP', controls: 'Teclas 1–5 o toque en válvula alquímica' },
    { id: 'buffet_frenzy', name: 'Bufé Frenético del Bosque', maxScore: 6000, maxCoins: 38, xp: '20–34 XP', controls: 'Flechas / WASD o toque en casilla' },
    { id: 'espora_golf', name: 'Golf Espora-Bomba (propio RelicPocket)', maxScore: 4200, maxCoins: 36, xp: '18–30 XP', controls: 'ESPACIO / GOLPEAR y SHIFT / DEJAR PASAR' },
  ] as const;
}
