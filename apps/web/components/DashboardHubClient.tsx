'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import type { DashboardSourceTab } from '../lib/contract-dashboard';
import type {
  LabDashboardSummary,
  LabDataSource,
  LabEnvelope,
  LabFetchError,
  LabOrdersPage,
} from '../lib/contracts';
import type { OperationStatusSummary } from '../lib/dashboard';
import { ContractDashboardClient } from './ContractDashboardClient';
import { DashboardClient } from './DashboardClient';

export interface LabDashboardBootstrapState {
  summary: LabDashboardSummary | null;
  summarySource: LabDataSource | null;
  summaryError: LabFetchError | null;
  urgentOrders: LabOrdersPage | null;
  urgentSource: LabDataSource | null;
  urgentError: LabFetchError | null;
}

export function DashboardHubClient({
  labEnabled,
  contractDashboardEnabled,
  initialTab,
  initialOperation,
  initialLabData,
}: {
  labEnabled: boolean;
  contractDashboardEnabled: boolean;
  initialTab: DashboardSourceTab;
  initialOperation: OperationStatusSummary;
  initialLabData: LabDashboardBootstrapState | null;
}) {
  const [activeTab, setActiveTab] = useState<DashboardSourceTab>(initialTab);
  const [contractLoading, setContractLoading] = useState<boolean>(
    initialTab === 'contract',
  );
  const [refreshSignal, setRefreshSignal] = useState<number>(0);

  const [labData, setLabData] = useState<LabDashboardBootstrapState | null>(
    initialLabData,
  );
  const [labLoading, setLabLoading] = useState<boolean>(false);

  const contractTabRef = useRef<HTMLButtonElement | null>(null);
  const labTabRef = useRef<HTMLButtonElement | null>(null);

  async function selectTab(next: DashboardSourceTab) {
    if (next === activeTab) return;
    setActiveTab(next);

    const urlTarget = next === 'lab' ? '/?fuente=laboratorio' : '/?fuente=contrato';
    window.history.replaceState(null, '', urlTarget);

    if (next === 'contract') {
      return;
    }

    if (!labEnabled || labData !== null || labLoading) {
      return;
    }

    setLabLoading(true);
    try {
      const [summaryRes, urgentRes] = await Promise.all([
        fetch('/api/lab/summary', { cache: 'no-store' }).catch(() => null),
        fetch('/api/lab/orders?queue=urgent&limit=6', { cache: 'no-store' }).catch(
          () => null,
        ),
      ]);

      let summary: LabDashboardSummary | null = null;
      let summarySource: LabDataSource | null = null;
      let summaryError: LabFetchError | null = null;
      if (summaryRes) {
        const body = (await summaryRes.json().catch(() => null)) as
          | LabEnvelope<LabDashboardSummary>
          | LabFetchError
          | null;
        if (summaryRes.ok && body && typeof body === 'object' && 'data' in body) {
          summary = body.data;
          summarySource = body.source;
        } else {
          summaryError = {
            message:
              body && typeof body === 'object' && 'message' in body
                ? String(body.message)
                : `No se pudo consultar el resumen (${summaryRes.status}).`,
            statusCode: summaryRes.status || 502,
            requestId:
              body && typeof body === 'object' && 'requestId' in body
                ? (body.requestId ?? null)
                : null,
            lastUpdatedAt: null,
          };
        }
      } else {
        summaryError = {
          message: 'No fue posible conectar con el servicio local.',
          statusCode: 503,
          requestId: null,
          lastUpdatedAt: null,
        };
      }

      let urgentOrders: LabOrdersPage | null = null;
      let urgentSource: LabDataSource | null = null;
      let urgentError: LabFetchError | null = null;
      if (urgentRes) {
        const body = (await urgentRes.json().catch(() => null)) as
          | LabEnvelope<LabOrdersPage>
          | LabFetchError
          | null;
        if (urgentRes.ok && body && typeof body === 'object' && 'data' in body) {
          urgentOrders = body.data;
          urgentSource = body.source;
        } else {
          urgentError = {
            message:
              body && typeof body === 'object' && 'message' in body
                ? String(body.message)
                : `No se pudo consultar la lista urgente (${urgentRes.status}).`,
            statusCode: urgentRes.status || 502,
            requestId:
              body && typeof body === 'object' && 'requestId' in body
                ? (body.requestId ?? null)
                : null,
            lastUpdatedAt: null,
          };
        }
      } else {
        urgentError = {
          message: 'No fue posible conectar con el servicio local.',
          statusCode: 503,
          requestId: null,
          lastUpdatedAt: null,
        };
      }

      setLabData({
        summary,
        summarySource,
        summaryError,
        urgentOrders,
        urgentSource,
        urgentError,
      });
    } finally {
      setLabLoading(false);
    }
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const order: DashboardSourceTab[] = ['contract', 'lab'];
    const currentIdx = order.indexOf(activeTab);
    let nextTab: DashboardSourceTab | null = null;

    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      nextTab = order[(currentIdx + 1) % order.length];
    } else if (e.key === 'Home') {
      nextTab = 'contract';
    } else if (e.key === 'End') {
      nextTab = 'lab';
    }

    if (!nextTab) return;
    e.preventDefault();
    void selectTab(nextTab);
    if (nextTab === 'contract') {
      contractTabRef.current?.focus();
    } else {
      labTabRef.current?.focus();
    }
  }

  return (
    <div className="space-y-3 md:space-y-4">
      {/* Barra superior discreta */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="hidden text-xs font-medium text-[var(--text-secondary)] md:inline">
          Operación / Inicio
        </span>

        {activeTab === 'contract' ? (
          <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>Testing · comercial deshabilitado</span>
          </span>
        ) : initialOperation.isSimulation ? (
          <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>Simulación · {initialOperation.appEnv}</span>
          </span>
        ) : null}
      </div>

      {/* Encabezado unificado */}
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-[24px] font-bold leading-tight tracking-[-0.025em] text-[var(--text-primary)] md:text-[28px] xl:text-[30px]">
            Estado del sistema
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
            {activeTab === 'contract'
              ? 'Resumen de ventas registradas y supervisión operativa.'
              : 'Resumen operativo de atención y pedidos pendientes.'}
          </p>
        </div>

        {activeTab === 'contract' ? (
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
        ) : null}
      </header>

      {/* Selector de fuente accesible */}
      <div
        role="tablist"
        aria-label="Fuente de Inicio"
        onKeyDown={handleTabKeyDown}
        className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-px"
      >
        <button
          ref={contractTabRef}
          id="inicio-tab-contract"
          type="button"
          role="tab"
          aria-selected={activeTab === 'contract'}
          aria-controls="inicio-panel-contract"
          tabIndex={activeTab === 'contract' ? 0 : -1}
          onClick={() => void selectTab('contract')}
          className={`min-h-[44px] rounded-t-[7px] border-b-[3px] px-3.5 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] sm:text-sm ${
            activeTab === 'contract'
              ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Resumen de contrato
        </button>

        <button
          ref={labTabRef}
          id="inicio-tab-lab"
          type="button"
          role="tab"
          aria-selected={activeTab === 'lab'}
          aria-controls="inicio-panel-lab"
          tabIndex={activeTab === 'lab' ? 0 : -1}
          onClick={() => void selectTab('lab')}
          className={`min-h-[44px] rounded-t-[7px] border-b-[3px] px-3.5 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] sm:text-sm ${
            activeTab === 'lab'
              ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Resumen de laboratorio
        </button>
      </div>

      {activeTab === 'contract' ? (
        <div
          id="inicio-panel-contract"
          role="tabpanel"
          aria-labelledby="inicio-tab-contract"
        >
          <ContractDashboardClient
            contractDashboardEnabled={contractDashboardEnabled}
            refreshSignal={refreshSignal}
            onLoadingChange={setContractLoading}
          />
        </div>
      ) : (
        <div
          id="inicio-panel-lab"
          role="tabpanel"
          aria-labelledby="inicio-tab-lab"
        >
          {labLoading || (labEnabled && labData === null) ? (
            <section
              aria-busy="true"
              className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Cargando resumen histórico del Laboratorio…
              </p>
              <div className="h-20 animate-pulse rounded bg-[var(--bg-subtle)]" />
              <div className="h-36 animate-pulse rounded bg-[var(--bg-subtle)]" />
            </section>
          ) : (
            <DashboardClient
              embedded
              labEnabled={labEnabled}
              initialOperation={initialOperation}
              initialSummary={labData?.summary ?? null}
              initialSummarySource={labData?.summarySource ?? null}
              initialSummaryError={labData?.summaryError ?? null}
              initialUrgentOrders={labData?.urgentOrders ?? null}
              initialUrgentSource={labData?.urgentSource ?? null}
              initialUrgentError={labData?.urgentError ?? null}
            />
          )}
        </div>
      )}
    </div>
  );
}
