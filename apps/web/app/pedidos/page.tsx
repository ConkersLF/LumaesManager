import { headers } from 'next/headers';
import { requireAdmin } from '../../lib/admin-session';
import { notFound } from 'next/navigation';
import { AppShell } from '../../components/AppShell';
import { isMlIntegrationAuthorizedServer } from '../../lib/ml-integration-server';
import { OrdersWorkspace } from '../../components/OrdersWorkspace';
import {
  parseDispatchParam,
  parseInstructionStatusParam,
  parsePersonalizedParam,
  parseQueueParam,
} from '../../lib/bff-guards';
import {
  currentAppEnv,
  isLabAuthorizedEnv,
  loadLabListingRules,
  loadLabOrders,
  loadLabSummary,
} from '../../lib/lab-client';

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

  const raw = await searchParams;
  const pick = (key: string): string | null => {
    const val = raw[key];
    return typeof val === 'string' ? val : null;
  };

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

  const appEnv = currentAppEnv();
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(await headers());

  if (!summaryRes.ok || !ordersRes.ok) {
    const err = !summaryRes.ok ? summaryRes.error : !ordersRes.ok ? ordersRes.error : null;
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
          <p className="mt-2 text-sm">
            {err?.message ?? 'Error de conexión con la API local.'}
            {err?.requestId ? ` · Correlación: ${err.requestId}` : ''}
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="orders"
    >
      <OrdersWorkspace
        appEnv={appEnv}
        initialSummary={summaryRes.result.data}
        initialOrders={ordersRes.result.data}
        initialSource={ordersRes.result.source}
        initialListingRules={rulesRes.ok ? rulesRes.result.data : []}
        initialFilters={{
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
        }}
        initialSelectedId={selectedId}
      />
    </AppShell>
  );
}
