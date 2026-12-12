import { enabled } from './oauth';

export interface MinimalHeaders {
  get(name: string): string | null;
}

/**
 * Evalúa en el servidor si el perfil actual y el host entrante coinciden exactamente
 * con el perfil compatible F05/F06 (`testing` + simulación + `F05_ENABLED=fixture` + `web:3000`).
 * Reutiliza sin debilitar la guarda existente `enabled(req)` de `lib/oauth.ts`.
 */
export function isMlIntegrationAuthorizedServer(headersList: MinimalHeaders): boolean {
  return enabled({ headers: headersList } as unknown as Request);
}
