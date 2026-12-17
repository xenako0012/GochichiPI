import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisosPila } from './shared/avisos/avisos-pila/avisos-pila';
import { CofreSorteo } from './shared/cofres/cofre-sorteo/cofre-sorteo';
import { PersonajeAcompanante } from './shared/personaje-acompanante/personaje-acompanante';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, PersonajeAcompanante, CofreSorteo, AvisosPila],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {}
