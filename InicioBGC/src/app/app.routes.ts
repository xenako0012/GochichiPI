import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'RelicPocket · información y actualizaciones | InicioBGC',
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
  {
    path: 'bitacora/relicpocket-v3',
    title: 'RelicPocket - V3 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v3/relicpocket-v3').then((page) => page.RelicPocketV3),
  },
  {
    path: 'bitacora/relicpocket-v4',
    title: 'RelicPocket - V4 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v4/relicpocket-v4').then((page) => page.RelicPocketV4),
  },
  {
    path: 'bitacora/relicpocket-v5',
    title: 'RelicPocket - V5 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v5/relicpocket-v5').then((page) => page.RelicPocketV5),
  },
  {
    path: 'bitacora/relicpocket-v6',
    title: 'RelicPocket - V6 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v6/relicpocket-v6').then((page) => page.RelicPocketV6),
  },
  {
    path: 'bitacora/party-multijugador-real',
    title: 'Party multijugador real | Documentación RelicPocket',
    loadComponent: () =>
      import('./pages/party-multijugador-real/party-multijugador-real').then(
        (page) => page.PartyMultijugadorReal,
      ),
  },
  {
    path: 'bitacora/nuevos-personajes',
    title: 'Nuevos personajes | Documentación RelicPocket',
    loadComponent: () =>
      import('./pages/nuevos-personajes/nuevos-personajes').then((page) => page.NuevosPersonajes),
  },
  {
    path: 'bitacora/relicpocket-v7',
    title: 'RelicPocket - V7 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v7/relicpocket-v7').then((page) => page.RelicPocketV7),
  },
  {
    path: 'bitacora/relicpocket-v8',
    title: 'RelicPocket - V8 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v8/relicpocket-v8').then((page) => page.RelicPocketV8),
  },
  {
    path: 'bitacora/relicpocket-v9',
    title: 'RelicPocket - V9 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v9/relicpocket-v9').then((page) => page.RelicPocketV9),
  },
  {
    path: 'bitacora/relicpocket-v11',
    title: 'RelicPocket - V11 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v11/relicpocket-v11').then((page) => page.RelicPocketV11),
  },
  {
    path: 'bitacora/relicpocket-v10',
    title: 'RelicPocket - V10 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v10/relicpocket-v10').then((page) => page.RelicPocketV10),
  },
  {
    path: 'bitacora/relicpocket-v12',
    title: 'RelicPocket - V12 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v12/relicpocket-v12').then((page) => page.RelicPocketV12),
  },
  {
    path: 'bitacora/relicpocket-v13',
    title: 'RelicPocket - V13 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v13/relicpocket-v13').then((page) => page.RelicPocketV13),
  },
  {
    path: 'bitacora/relicpocket-v14',
    title: 'RelicPocket - V14 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v14/relicpocket-v14').then((page) => page.RelicPocketV14),
  },
  {
    path: 'bitacora/relicpocket-v15',
    title: 'RelicPocket - V15 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v15/relicpocket-v15').then((page) => page.RelicPocketV15),
  },
  {
    path: 'bitacora/relicpocket-v16',
    title: 'RelicPocket - V16 | Documentación RelicPocket',
    loadComponent: () =>
      import('./pages/relicpocket-v16/relicpocket-v16').then((page) => page.RelicPocketV16),
  },
  {
    path: 'bitacora/relicpocket-v17',
    title: 'RelicPocket - V17 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v17/relicpocket-v17').then((page) => page.RelicPocketV17),
  },
  {
    path: 'bitacora/relicpocket-v18',
    title: 'RelicPocket - V18 | Documentación RelicPocket',
    loadComponent: () => import('./pages/relicpocket-v18/relicpocket-v18').then((page) => page.RelicPocketV18),
  },
  {
    path: 'bitacora/relicpocket-v19',
    title: 'RelicPocket 7 · Página de información y Yan | InicioBGC',
    loadComponent: () => import('./pages/relicpocket-v19/relicpocket-v19').then((page) => page.RelicPocketV19),
  },
  {
    path: 'bitacora/relicpocket-v20',
    title: 'RelicPocket 7.1 · La fruta, limpia y sin estirar | InicioBGC',
    loadComponent: () => import('./pages/relicpocket-v20/relicpocket-v20').then((page) => page.RelicPocketV20),
  },
  {
    path: 'bitacora/relicpocket-v21',
    title: 'RelicPocket 8 · El poblado pixel art y las criaturas animadas | InicioBGC',
    loadComponent: () => import('./pages/relicpocket-v21/relicpocket-v21').then((page) => page.RelicPocketV21),
  },
  {
    path: 'bitacora/relicpocket-v22',
    title: 'RelicPocket 8.1 · Las casas, de la misma rama pixel art | InicioBGC',
    loadComponent: () => import('./pages/relicpocket-v22/relicpocket-v22').then((page) => page.RelicPocketV22),
  },
  {
    path: 'bitacora/relicpocket-v23',
    title: 'RelicPocket 9 · La aldea granja, de día y de noche | InicioBGC',
    loadComponent: () => import('./pages/relicpocket-v23/relicpocket-v23').then((page) => page.RelicPocketV23),
  },
  {
    // La Cueva se retiró en la 7: los enlaces antiguos van a la portada.
    path: 'cueva',
    redirectTo: '',
    pathMatch: 'full',
  },
  {
    path: '**',
    title: 'Página no encontrada | Documentación RelicPocket',
    loadComponent: () =>
      import('./pages/pagina-no-encontrada/pagina-no-encontrada').then(
        (page) => page.PaginaNoEncontrada,
      ),
  },
];
