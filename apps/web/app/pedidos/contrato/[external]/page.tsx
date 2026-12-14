import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { AppShell } from '../../../../components/AppShell';
import { ContractOrderDetailClient } from '../../../../components/ContractOrderDetailClient';
import { CompactTag } from '../../../../components/StatusBadges';
import { requireAdmin } from '../../../../lib/admin-session';
import { parseSafeContractReturnHref } from '../../../../lib/contract-sales';
import { isContractSalesAuthorizedServer } from '../../../../lib/contract-sales-server';
import { currentAppEnv, isLabAuthorizedEnv } from '../../../../lib/lab-client';
import { isMlIntegrationAuthorizedServer } from '../../../../lib/ml-integration-server';

export const dynamic = 'force-dynamic';

export default async function PedidoContratoDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ external: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  if (!isLabAuthorizedEnv()) {
    notFound();
  }

  const [{ external }, rawSearch, requestHeaders] = await Promise.all([
    params,
    searchParams,
    headers(),
  ]);

  const appEnv = currentAppEnv();
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(requestHeaders);
  const contractEnabled = isContractSalesAuthorizedServer(requestHeaders);

  const volverRaw = rawSearch.volver;
  const backHref = parseSafeContractReturnHref(
    typeof volverRaw === 'string' ? volverRaw : null,
  );
  const initialTab = rawSearch.vista === 'personalizacion' ? 'personalization' : 'general';

  let decodedExternal = external;
  try {
    decodedExternal = decodeURIComponent(external);
  } catch {
    /* Mantiene el segmento sin alterar si contiene secuencia inválida para validación cliente */
  }

  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="orders"
    >
      {contractEnabled ? (
        <ContractOrderDetailClient
          external={decodedExternal}
          backHref={backHref}
          initialTab={initialTab}
        />
      ) : (
        <section
          role="alert"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8"
        >
          <div className="flex justify-center">
            <CompactTag label="Ámbito no autorizado" tone="warning" showDot />
          </div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            Consulta de detalle de contrato no disponible
          </h1>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            El detalle de órdenes de contrato solo está habilitado dentro del perfil privado de testing autorizado. No se consultará el Laboratorio con este identificador.
          </p>
          <div className="pt-1">
            <Link
              href="/pedidos"
              className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
            >
              Volver a pedidos
            </Link>
          </div>
        </section>
      )}
    </AppShell>
  );
}
