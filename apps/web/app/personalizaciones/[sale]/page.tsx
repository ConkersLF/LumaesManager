import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { AppShell } from '../../../components/AppShell';
import { ContractPieceEditorClient } from '../../../components/ContractPieceEditorClient';
import { ContractWorkApprovalClient } from '../../../components/ContractWorkApprovalClient';
import { ContractWorkProductionClient } from '../../../components/ContractWorkProductionClient';
import { CompactTag } from '../../../components/StatusBadges';
import { requireAdmin } from '../../../lib/admin-session';
import { isContractSalesAuthorizedServer } from '../../../lib/contract-sales-server';
import { currentAppEnv, isLabAuthorizedEnv } from '../../../lib/lab-client';
import { isMlIntegrationAuthorizedServer } from '../../../lib/ml-integration-server';
import {
  parsePersonalizationDetailView,
  parseSafePersonalizationsReturnHref,
} from '../../../lib/personalization-board-contract';

export const dynamic = 'force-dynamic';

export default async function PersonalizacionDetalleEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ sale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  if (!isLabAuthorizedEnv()) {
    notFound();
  }

  const [{ sale }, rawSearch, requestHeaders] = await Promise.all([
    params,
    searchParams,
    headers(),
  ]);

  const appEnv = currentAppEnv();
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(requestHeaders);
  const contractEnabled = isContractSalesAuthorizedServer(requestHeaders);

  const rawDesdeBandeja = rawSearch.desdeBandeja;
  const backHref = parseSafePersonalizationsReturnHref(
    typeof rawDesdeBandeja === 'string' ? rawDesdeBandeja : null,
  );
  const safeBoardQuery = backHref.startsWith('/personalizaciones?')
    ? backHref.slice('/personalizaciones?'.length)
    : undefined;
  const rawVista = rawSearch.vista;
  const activeView = parsePersonalizationDetailView(
    typeof rawVista === 'string' ? rawVista : null,
  );

  let decodedSale = sale;
  try {
    decodedSale = decodeURIComponent(sale);
  } catch {
    /* Mantiene el parámetro literal para validación cliente en caso de secuencia inválida */
  }

  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="personalizations"
    >
      {contractEnabled ? (
        activeView === 'produccion' ? (
          <ContractWorkProductionClient
            sale={decodedSale}
            backHref={backHref}
            boardQuery={safeBoardQuery}
          />
        ) : activeView === 'aprobacion' ? (
          <ContractWorkApprovalClient
            sale={decodedSale}
            backHref={backHref}
            boardQuery={safeBoardQuery}
          />
        ) : (
          <ContractPieceEditorClient
            sale={decodedSale}
            backHref={backHref}
            boardQuery={safeBoardQuery}
          />
        )
      ) : (
        <section
          role="alert"
          aria-label="Editor de instrucciones restringido al perfil privado"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8"
        >
          <div className="flex justify-center">
            <CompactTag label="Ámbito no autorizado" tone="warning" showDot />
          </div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            Editor de instrucciones no disponible en este perfil
          </h1>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            La consulta y edición de instrucciones de personalización por pieza solo está habilitada en el perfil privado de testing autorizado.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Link
              href={backHref}
              className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
            >
              Volver a Personalizaciones
            </Link>
          </div>
        </section>
      )}
    </AppShell>
  );
}
