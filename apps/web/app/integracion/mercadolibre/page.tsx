import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { AppShell } from '../../../components/AppShell';
import { MercadoLibreIntegrationClient } from '../../../components/MercadoLibreIntegrationClient';
import { requireAdmin } from '../../../lib/admin-session';
import { currentAppEnv, isLabAuthorizedEnv } from '../../../lib/lab-client';
import { isMlIntegrationAuthorizedServer } from '../../../lib/ml-integration-server';

export const dynamic = 'force-dynamic';

export default async function IntegracionMercadoLibrePage() {
  await requireAdmin();
  const requestHeaders = await headers();
  if (!isLabAuthorizedEnv() || !isMlIntegrationAuthorizedServer(requestHeaders)) {
    notFound();
  }

  const appEnv = currentAppEnv();

  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled
      variant="integration"
    >
      <MercadoLibreIntegrationClient appEnv={appEnv} />
    </AppShell>
  );
}
