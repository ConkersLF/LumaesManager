import { localResources, requireTesting } from '@lumaes/config';

export interface MinimalRequestHeaders {
  get(name: string): string | null;
}

/**
 * Determina en el servidor si la petición actual pertenece al perfil privado F10.2A
 * autorizado para consultar `/api/admin/sales`.
 * Duplica exactamente las comprobaciones de entorno y host del BFF administrativo
 * sin debilitar guardas ni exponer credenciales.
 */
export function isContractSalesAuthorizedServer(
  headersList: MinimalRequestHeaders,
  env: Record<string, string | undefined> = process.env,
): boolean {
  try {
    requireTesting(env);
    const resources = localResources(env);
    return (
      resources.simulation &&
      env.FRONTEND_TEST === 'private' &&
      env.ML_MODE === 'disabled' &&
      headersList.get('host') === 'web:3000'
    );
  } catch {
    return false;
  }
}
