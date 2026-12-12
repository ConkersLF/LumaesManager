import { requireAdmin } from '../../lib/admin-session';
import { notFound } from 'next/navigation';
import { AppShell } from '../../components/AppShell';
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

  const [catalogRes, rulesRes] = await Promise.all([
    loadLabCatalog(),
    loadLabListingRules(),
  ]);
  const appEnv = currentAppEnv();

  return (
    <AppShell appEnv={appEnv} labEnabled variant="lab">
      <LabWorkbench
        appEnv={appEnv}
        catalog={catalogRes.data}
        initialSource={catalogRes.source}
        listingRules={rulesRes.ok ? rulesRes.result.data : []}
      />
    </AppShell>
  );
}
