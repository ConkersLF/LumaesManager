'use client';

import { useState } from 'react';
import type {
  LabDashboardSummary,
  LabDataSource,
  LabEnvelope,
  LabListingRule,
  LabOrdersPage,
} from '../lib/contracts';
import type { ContractSalesFilters, ContractSalesLimit } from '../lib/contract-sales';
import type { OrdersFilterState } from '../lib/order-filters';
import { ContractSalesView } from './ContractSalesView';
import { OrdersWorkspace } from './OrdersWorkspace';

export interface LabBootstrapState {
  summary: LabDashboardSummary;
  orders: LabOrdersPage;
  source: LabDataSource;
  listingRules: readonly LabListingRule[];
  filters: OrdersFilterState;
  selectedId: string | null;
}

export function PedidosHubClient({
  appEnv,
  initialSource,
  initialContractFilters,
  initialContractLimit,
  initialContractOffset,
  initialLabData,
  initialLabError,
}: {
  appEnv: string;
  initialSource: 'contract' | 'lab';
  initialContractFilters: ContractSalesFilters;
  initialContractLimit: ContractSalesLimit;
  initialContractOffset: number;
  initialLabData: LabBootstrapState | null;
  initialLabError: string | null;
}) {
  const [activeSource, setActiveSource] = useState<'contract' | 'lab'>(initialSource);
  const [labData, setLabData] = useState<LabBootstrapState | null>(initialLabData);
  const [labError, setLabError] = useState<string | null>(initialLabError);
  const [labLoading, setLabLoading] = useState(false);
  const [contractLoading, setContractLoading] = useState(true);
  const [refreshSignal, setRefreshSignal] = useState(0);

  async function switchSource(target: 'contract' | 'lab') {
    if (target === activeSource) return;
    setActiveSource(target);

    if (target === 'contract') {
      return;
    }

    window.history.replaceState(null, '', '/pedidos?fuente=laboratorio');
    if (labData || labLoading) return;

    setLabLoading(true);
    setLabError(null);
    try {
      const [sumRes, ordRes, ruleRes] = await Promise.all([
        fetch('/api/lab/summary', { cache: 'no-store' }),
        fetch('/api/lab/orders?limit=20', { cache: 'no-store' }),
        fetch('/api/lab/listing-rules', { cache: 'no-store' }).catch(() => null),
      ]);

      if (!sumRes.ok || !ordRes.ok) {
        setLabError('No se pudo cargar la bandeja histórica del Laboratorio.');
        return;
      }

      const sumEnv = (await sumRes.json()) as LabEnvelope<LabDashboardSummary>;
      const ordEnv = (await ordRes.json()) as LabEnvelope<LabOrdersPage>;
      const ruleEnv =
        ruleRes && ruleRes.ok
          ? ((await ruleRes.json().catch(() => null)) as LabEnvelope<LabListingRule[]> | null)
          : null;

      setLabData({
        summary: sumEnv.data,
        orders: ordEnv.data,
        source: ordEnv.source,
        listingRules: ruleEnv?.data ?? [],
        filters: {
          queue: 'all',
          dispatch: 'all',
          instructionStatus: '',
          q: '',
          paymentStatus: '',
          personalized: 'all',
        },
        selectedId: null,
      });
    } catch {
      setLabError('Error de conexión al cargar la bandeja histórica del Laboratorio.');
    } finally {
      setLabLoading(false);
    }
  }

  return (
    <div className="space-y-3 md:space-y-4">
      {activeSource === 'contract' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="hidden text-xs font-medium text-[var(--text-secondary)] md:inline">
              Operación / Pedidos
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
              <span>Testing · comercial deshabilitado</span>
            </span>
          </div>

          <header className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="min-w-0">
              <h1 className="text-[24px] font-bold leading-tight tracking-[-0.025em] text-[var(--text-primary)] md:text-[28px] xl:text-[30px]">
                Pedidos
              </h1>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
                Consulta las ventas registradas de contrato y detecta información que requiere revisión.
              </p>
            </div>

            <button
              type="button"
              disabled={contractLoading}
              onClick={() => setRefreshSignal((prev) => prev + 1)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors motion-reduce:transition-none hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[40px] sm:text-sm"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`h-3.5 w-3.5 shrink-0 ${contractLoading ? 'animate-spin motion-reduce:animate-none' : ''}`}
              >
                <path d="M13.5 8a5.5 5.5 0 1 1-1.35-3.61" />
                <path d="M13.5 2.5v2.6h-2.6" />
              </svg>
              <span>{contractLoading ? 'Actualizando…' : 'Actualizar consulta'}</span>
            </button>
          </header>
        </>
      ) : null}

      {/* Selector de fuente independiente */}
      <div
        role="group"
        aria-label="Fuente de pedidos"
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          aria-pressed={activeSource === 'contract'}
          onClick={() => void switchSource('contract')}
          className={`min-h-[40px] rounded-[7px] border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
            activeSource === 'contract'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
          }`}
        >
          Contrato de prueba
        </button>

        <button
          type="button"
          aria-pressed={activeSource === 'lab'}
          onClick={() => void switchSource('lab')}
          className={`min-h-[40px] rounded-[7px] border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
            activeSource === 'lab'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
          }`}
        >
          Laboratorio
        </button>
      </div>

      {activeSource === 'contract' ? (
        <ContractSalesView
          initialFilters={initialContractFilters}
          initialLimit={initialContractLimit}
          initialOffset={initialContractOffset}
          refreshSignal={refreshSignal}
          onLoadingChange={setContractLoading}
        />
      ) : labLoading ? (
        <section
          aria-busy="true"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Cargando bandeja histórica del Laboratorio…
          </p>
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]"
            />
          ))}
        </section>
      ) : labError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-600/50 bg-rose-50 p-6 text-rose-950 dark:bg-rose-950/50 dark:text-rose-100"
        >
          <h2 className="text-lg font-semibold">
            No se pudo cargar la bandeja del Laboratorio
          </h2>
          <p className="mt-1.5 text-sm">{labError}</p>
        </div>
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
    </div>
  );
}
