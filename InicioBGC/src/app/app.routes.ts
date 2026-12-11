import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Documentación RelicPocket',
    loadComponent: () => import('./pages/home/home').then((page) => page.Home),
  },
  {
    path: 'bitacora/gochichi-v1',
    title: 'Gochichi - V1 | Documentación RelicPocket',
    loadComponent: () => import('./pages/gochichi-v1/gochichi-v1').then((page) => page.GochichiV1),
  },
  {
    path: 'bitacora/relicpocket-v2',
    title: 'RelicPocket - V2 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v2/relicpocket-v2').then((page) => page.RelicPocketV2),
  },
  { path: '**', redirectTo: '' },
];
