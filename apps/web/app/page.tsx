import { headers } from 'next/headers';
import { requireAdmin } from '../lib/admin-session';
import { AppShell } from '../components/AppShell';
import { DashboardClient } from '../components/DashboardClient';
import { DashboardHubClient } from '../components/DashboardHubClient';
import { parseSafeDashboardTab } from '../lib/contract-dashboard';
import { isContractSalesAuthorizedServer } from '../lib/contract-sales-server';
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

export default async function StatusPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [rawSearch, requestHeaders] = await Promise.all([
    searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>),
    headers(),
  ]);
  const appEnv = currentAppEnv();
  const labEnabled = isLabAuthorizedEnv();
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(requestHeaders);
  const contractDashboardEnabled = isContractSalesAuthorizedServer(requestHeaders);
  const rawFuente = rawSearch.fuente;
  const initialTab = parseSafeDashboardTab(
    typeof rawFuente === 'string' ? rawFuente : null,
    contractDashboardEnabled,
  );
  const shouldLoadLabAtSsr = !contractDashboardEnabled || initialTab === 'lab';

  const [ready, summaryRes, urgentRes] = await Promise.all([
    fetchApiReadiness().catch(() => undefined),
    labEnabled && shouldLoadLabAtSsr ? loadLabSummary() : Promise.resolve(null),
    labEnabled && shouldLoadLabAtSsr
      ? loadLabOrders({ queue: 'urgent', limit: 6 })
      : Promise.resolve(null),
  ]);

  const operation = buildOperationStatus({
    ready,
    fallbackAppEnv: appEnv,
    mlMode: process.env.ML_MODE,
    labEnabled,
  });

  const initialSummary =
    summaryRes && summaryRes.ok ? summaryRes.result.data : null;
  const initialSummarySource =
    summaryRes && summaryRes.ok ? summaryRes.result.source : null;
  const initialSummaryError =
    summaryRes && !summaryRes.ok ? summaryRes.error : null;
  const initialUrgentOrders =
    urgentRes && urgentRes.ok ? urgentRes.result.data : null;
  const initialUrgentSource =
    urgentRes && urgentRes.ok ? urgentRes.result.source : null;
  const initialUrgentError =
    urgentRes && !urgentRes.ok ? urgentRes.error : null;

  return (
    <AppShell
      appEnv={operation.appEnv}
      labEnabled={labEnabled}
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="dashboard"
    >
      {contractDashboardEnabled ? (
        <DashboardHubClient
          labEnabled={labEnabled}
          contractDashboardEnabled={contractDashboardEnabled}
          initialTab={initialTab}
          initialOperation={operation}
          initialLabData={
            shouldLoadLabAtSsr
              ? {
                  summary: initialSummary,
                  summarySource: initialSummarySource,
                  summaryError: initialSummaryError,
                  urgentOrders: initialUrgentOrders,
                  urgentSource: initialUrgentSource,
                  urgentError: initialUrgentError,
                }
              : null
          }
        />
      ) : (
        <DashboardClient
          labEnabled={labEnabled}
          initialOperation={operation}
          initialSummary={initialSummary}
          initialSummarySource={initialSummarySource}
          initialSummaryError={initialSummaryError}
          initialUrgentOrders={initialUrgentOrders}
          initialUrgentSource={initialUrgentSource}
          initialUrgentError={initialUrgentError}
        />
      )}
    </AppShell>
  );
}
