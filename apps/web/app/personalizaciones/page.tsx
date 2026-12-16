import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { AppShell } from '../../components/AppShell';
import { ContractPersonalizationsBoard } from '../../components/ContractPersonalizationsBoard';
import { CompactTag } from '../../components/StatusBadges';
import { requireAdmin } from '../../lib/admin-session';
import { isContractSalesAuthorizedServer } from '../../lib/contract-sales-server';
import { currentAppEnv, isLabAuthorizedEnv } from '../../lib/lab-client';
import { isMlIntegrationAuthorizedServer } from '../../lib/ml-integration-server';
import { parseInitialBoardBrowserState } from '../../lib/personalization-board-contract';

export const dynamic = 'force-dynamic';

export default async function PersonalizacionesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  if (!isLabAuthorizedEnv()) {
    notFound();
  }

  const [rawSearch, requestHeaders] = await Promise.all([searchParams, headers()]);
  const pick = (key: string): string | null => {
    const val = rawSearch[key];
    return typeof val === 'string' ? val : null;
  };
  const initialState = parseInitialBoardBrowserState(pick);

  const appEnv = currentAppEnv();
  const mlIntegrationEnabled = isMlIntegrationAuthorizedServer(requestHeaders);
  const contractEnabled = isContractSalesAuthorizedServer(requestHeaders);

  return (
    <AppShell
      appEnv={appEnv}
      labEnabled
      mlIntegrationEnabled={mlIntegrationEnabled}
      variant="personalizations"
    >
      {contractEnabled ? (
        <ContractPersonalizationsBoard initialState={initialState} />
      ) : (
        <section
          role="alert"
          aria-label="Módulo restringido al perfil privado de testing"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8"
        >
          <div className="flex justify-center">
            <CompactTag label="Ámbito no autorizado" tone="warning" showDot />
          </div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            Bandeja de personalizaciones no disponible en este perfil
          </h1>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            La bandeja agregada de personalizaciones de contrato está habilitada únicamente dentro del perfil privado de testing autorizado.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Link
              href="/pedidos"
              className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
            >
              Ir a Pedidos
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
            >
              Volver al Inicio
            </Link>
          </div>
        </section>
      )}
    </AppShell>
  );
}
