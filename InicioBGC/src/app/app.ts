import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisosPila } from './shared/avisos/avisos-pila/avisos-pila';
import { YanAcompanante } from './shared/personaje-acompanante/personaje-acompanante';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, YanAcompanante, AvisosPila],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {}
