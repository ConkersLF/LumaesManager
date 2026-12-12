import { headers } from 'next/headers';
import { requireAdmin } from '../../../lib/admin-session';
import { notFound } from 'next/navigation';
import { AppShell } from '../../../components/AppShell';
import { isMlIntegrationAuthorizedServer } from '../../../lib/ml-integration-server';
import { OrderDetailClient } from '../../../components/OrderDetailClient';
import {
  currentAppEnv,
  isLabAuthorizedEnv,
  loadLabListingRules,
  loadLabOrderDetail,
} from '../../../lib/lab-client';

export const dynamic = 'force-dynamic';

export default async function PedidoDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  if (!isLabAuthorizedEnv()) {
    notFound();
  }

  const { id } = await params;
  const rawSearch = await searchParams;
  const returnToRaw = rawSearch.returnTo;
  const normalizedReturn =
    typeof returnToRaw === 'string' && returnToRaw.length > 0
      ? new URLSearchParams(returnToRaw).toString()
      : '';
  const returnTo = normalizedReturn ? `/pedidos?${normalizedReturn}` : '/pedidos';

  const [detailRes, rulesRes, requestHeaders] = await Promise.all([
    loadLabOrderDetail(id),
    loadLabListingRules(),
    headers(),
  ]);
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(requestHeaders);

  if (!detailRes.ok) {
    if (detailRes.notFound) {
      notFound();
    }
    return (
      <AppShell
        appEnv={currentAppEnv()}
        labEnabled
        mlIntegrationEnabled={mlIntegrationEnabled}
        variant="orders"
      >
        <div
          role="alert"
          className="rounded-xl border border-rose-600/50 bg-rose-50 p-6 text-rose-950 dark:bg-rose-950/50 dark:text-rose-100"
        >
          <h1 className="text-xl font-semibold">Error al consultar el pedido</h1>
          <p className="mt-2 text-sm">
            {detailRes.error.message}
            {detailRes.error.requestId
              ? ` · Correlación: ${detailRes.error.requestId}`
              : ''}
          </p>
        </div>
      </AppShell>
    );
  }

  const appEnv = currentAppEnv();
  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="orders"
    >
      <OrderDetailClient
        order={detailRes.result.data}
        source={detailRes.result.source}
        backHref={returnTo}
        listingRules={rulesRes.ok ? rulesRes.result.data : []}
        mode="page"
        appEnv={appEnv}
      />
    </AppShell>
  );
}
