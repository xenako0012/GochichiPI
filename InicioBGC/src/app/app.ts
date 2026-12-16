import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PersonajeAcompanante } from './shared/personaje-acompanante/personaje-acompanante';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, PersonajeAcompanante],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {}
