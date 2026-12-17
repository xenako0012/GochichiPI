import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: 'bitacora/gochichi-v1', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v2', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v3', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v4', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v5', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v6', renderMode: RenderMode.Server },
  { path: 'bitacora/party-multijugador-real', renderMode: RenderMode.Server },
  { path: 'bitacora/nuevos-personajes', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v7', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v8', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v9', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v11', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v10', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v12', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v13', renderMode: RenderMode.Server },
  { path: 'bitacora/relicpocket-v14', renderMode: RenderMode.Server },
  { path: 'cueva', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Server },
];
