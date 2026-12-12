import { headers } from 'next/headers';
import { requireAdmin } from '../../lib/admin-session';
import { notFound } from 'next/navigation';
import { AppShell } from '../../components/AppShell';
import { isMlIntegrationAuthorizedServer } from '../../lib/ml-integration-server';
import { LabWorkbench } from '../../components/LabWorkbench';
import {
  currentAppEnv,
  isLabAuthorizedEnv,
  loadLabCatalog,
  loadLabListingRules,
} from '../../lib/lab-client';

export const dynamic = 'force-dynamic';

export default async function LaboratorioPage() {
  await requireAdmin();
  if (!isLabAuthorizedEnv()) {
    notFound();
  }

  const [catalogRes, rulesRes, requestHeaders] = await Promise.all([
    loadLabCatalog(),
    loadLabListingRules(),
    headers(),
  ]);
  const appEnv = currentAppEnv();
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(requestHeaders);

  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="lab"
    >
      <LabWorkbench
        appEnv={appEnv}
        catalog={catalogRes.data}
        initialSource={catalogRes.source}
        listingRules={rulesRes.ok ? rulesRes.result.data : []}
      />
    </AppShell>
  );
}
