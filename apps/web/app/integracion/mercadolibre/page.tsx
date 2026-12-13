import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { AppShell } from '../../../components/AppShell';
import { MercadoLibreIntegrationHub } from '../../../components/MercadoLibreIntegrationHub';
import { requireAdmin } from '../../../lib/admin-session';
import { isContractSalesAuthorizedServer } from '../../../lib/contract-sales-server';
import { parseSafeIntegrationTab } from '../../../lib/integration-monitor';
import { currentAppEnv, isLabAuthorizedEnv } from '../../../lib/lab-client';
import { isMlIntegrationAuthorizedServer } from '../../../lib/ml-integration-server';

export const dynamic = 'force-dynamic';

export default async function IntegracionMercadoLibrePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [rawSearch, requestHeaders] = await Promise.all([searchParams, headers()]);
  const labConnectionEnabled = isMlIntegrationAuthorizedServer(requestHeaders);
  const contractMonitorEnabled = isContractSalesAuthorizedServer(requestHeaders);

  if (!isLabAuthorizedEnv() || (!labConnectionEnabled && !contractMonitorEnabled)) {
    notFound();
  }

  const appEnv = currentAppEnv();
  const rawVista = rawSearch.vista;
  const initialTab = parseSafeIntegrationTab(
    typeof rawVista === 'string' ? rawVista : null,
    { labConnectionEnabled, contractMonitorEnabled },
  );

  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled
      variant="integration"
    >
      <MercadoLibreIntegrationHub
        appEnv={appEnv}
        initialTab={initialTab}
        labConnectionEnabled={labConnectionEnabled}
        contractMonitorEnabled={contractMonitorEnabled}
      />
    </AppShell>
  );
}
