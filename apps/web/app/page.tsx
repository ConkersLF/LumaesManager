import { headers } from 'next/headers';
import { requireAdmin } from '../lib/admin-session';
import { AppShell } from '../components/AppShell';
import { DashboardClient } from '../components/DashboardClient';
import { buildOperationStatus } from '../lib/dashboard';
import { isMlIntegrationAuthorizedServer } from '../lib/ml-integration-server';
import {
  currentAppEnv,
  fetchApiReadiness,
  isLabAuthorizedEnv,
  loadLabOrders,
  loadLabSummary,
} from '../lib/lab-client';

export const dynamic = 'force-dynamic';

export default async function StatusPage() {
  await requireAdmin();
  const appEnv = currentAppEnv();
  const labEnabled = isLabAuthorizedEnv();
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(await headers());

  const [ready, summaryRes, urgentRes] = await Promise.all([
    fetchApiReadiness().catch(() => undefined),
    labEnabled ? loadLabSummary() : Promise.resolve(null),
    labEnabled
      ? loadLabOrders({ queue: 'urgent', limit: 6 })
      : Promise.resolve(null),
  ]);

  const operation = buildOperationStatus({
    ready,
    fallbackAppEnv: appEnv,
    mlMode: process.env.ML_MODE,
    labEnabled,
  });

  return (
    <AppShell
      appEnv={operation.appEnv}
      labEnabled={labEnabled}
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="dashboard"
    >
      <DashboardClient
        labEnabled={labEnabled}
        initialOperation={operation}
        initialSummary={summaryRes && summaryRes.ok ? summaryRes.result.data : null}
        initialSummarySource={
          summaryRes && summaryRes.ok ? summaryRes.result.source : null
        }
        initialSummaryError={
          summaryRes && !summaryRes.ok ? summaryRes.error : null
        }
        initialUrgentOrders={
          urgentRes && urgentRes.ok ? urgentRes.result.data : null
        }
        initialUrgentSource={
          urgentRes && urgentRes.ok ? urgentRes.result.source : null
        }
        initialUrgentError={urgentRes && !urgentRes.ok ? urgentRes.error : null}
      />
    </AppShell>
  );
}
