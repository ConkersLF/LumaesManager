import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { AppShell } from '../../components/AppShell';
import { OrdersWorkspace } from '../../components/OrdersWorkspace';
import { PedidosHubClient, type LabBootstrapState } from '../../components/PedidosHubClient';
import { requireAdmin } from '../../lib/admin-session';
import {
  parseDispatchParam,
  parseInstructionStatusParam,
  parsePersonalizedParam,
  parseQueueParam,
} from '../../lib/bff-guards';
import {
  parseInitialContractQuery,
  resolveInitialPedidosSource,
} from '../../lib/contract-sales';
import { isContractSalesAuthorizedServer } from '../../lib/contract-sales-server';
import {
  currentAppEnv,
  isLabAuthorizedEnv,
  loadLabListingRules,
  loadLabOrders,
  loadLabSummary,
} from '../../lib/lab-client';
import { isMlIntegrationAuthorizedServer } from '../../lib/ml-integration-server';

export const dynamic = 'force-dynamic';

export default async function PedidosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  if (!isLabAuthorizedEnv()) {
    notFound();
  }

  const [raw, requestHeaders] = await Promise.all([searchParams, headers()]);
  const pick = (key: string): string | null => {
    const val = raw[key];
    return typeof val === 'string' ? val : null;
  };

  const appEnv = currentAppEnv();
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(requestHeaders);
  const contractEnabled = isContractSalesAuthorizedServer(requestHeaders);
  const initialSource = resolveInitialPedidosSource(pick, contractEnabled);

  const initialContract = parseInitialContractQuery(pick);

  let labData: LabBootstrapState | null = null;
  let labError: string | null = null;

  if (!contractEnabled || initialSource === 'lab') {
    const queue = parseQueueParam(pick('queue'));
    const dispatch = parseDispatchParam(pick('dispatch'));
    const instructionStatus = parseInstructionStatusParam(pick('instructionStatus'));
    const q = pick('q') ?? '';
    const paymentStatus = pick('paymentStatus') ?? '';
    const personalizedRaw = pick('personalized');
    const personalized = parsePersonalizedParam(personalizedRaw);
    const selectedId = pick('selected');

    const [summaryRes, ordersRes, rulesRes] = await Promise.all([
      loadLabSummary(),
      loadLabOrders({
        queue,
        dispatch,
        instructionStatus,
        q,
        paymentStatus,
        personalized,
        limit: 20,
      }),
      loadLabListingRules(),
    ]);

    if (!summaryRes.ok || !ordersRes.ok) {
      const err = !summaryRes.ok
        ? summaryRes.error
        : !ordersRes.ok
          ? ordersRes.error
          : null;
      const errText = `${err?.message ?? 'Error de conexión con la API local.'}${
        err?.requestId ? ` · Correlación: ${err.requestId}` : ''
      }`;
      if (!contractEnabled) {
        return (
          <AppShell
            appEnv={appEnv}
            labEnabled
            mlIntegrationEnabled={mlIntegrationEnabled}
            variant="orders"
          >
            <div
              role="alert"
              className="rounded-xl border border-rose-600/50 bg-rose-50 p-6 text-rose-950 dark:bg-rose-950/50 dark:text-rose-100"
            >
              <h1 className="text-xl font-semibold">
                No se pudo cargar la bandeja de pedidos
              </h1>
              <p className="mt-2 text-sm">{errText}</p>
            </div>
          </AppShell>
        );
      }
      labError = errText;
    } else {
      labData = {
        summary: summaryRes.result.data,
        orders: ordersRes.result.data,
        source: ordersRes.result.source,
        listingRules: rulesRes.ok ? rulesRes.result.data : [],
        filters: {
          queue,
          dispatch,
          instructionStatus,
          q,
          paymentStatus,
          personalized:
            personalizedRaw === 'true'
              ? 'true'
              : personalizedRaw === 'false'
                ? 'false'
                : 'all',
        },
        selectedId,
      };
    }
  }

  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="orders"
    >
      {contractEnabled ? (
        <PedidosHubClient
          appEnv={appEnv}
          initialSource={initialSource}
          initialContractFilters={initialContract.filters}
          initialContractLimit={initialContract.limit}
          initialContractOffset={initialContract.offset}
          initialLabData={labData}
          initialLabError={labError}
        />
      ) : labData ? (
        <OrdersWorkspace
          appEnv={appEnv}
          initialSummary={labData.summary}
          initialOrders={labData.orders}
          initialSource={labData.source}
          initialListingRules={labData.listingRules}
          initialFilters={labData.filters}
          initialSelectedId={labData.selectedId}
        />
      ) : null}
    </AppShell>
  );
}
