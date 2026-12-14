'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import type { CatalogSourceTab } from '../lib/catalog-contract';
import type { LabDataSource, LabEnvelope, LabFetchError, LabListingRule } from '../lib/contracts';
import { dedupeListingRules } from '../lib/product-rules';
import { ContractCatalogView } from './ContractCatalogView';
import { ContractTemplatesView } from './ContractTemplatesView';
import { ProductsWorkspace } from './ProductsWorkspace';

export interface LabProductsBootstrapState {
  rules: LabListingRule[];
  source: LabDataSource | null;
  error: LabFetchError | null;
}

export function ProductsHubClient({
  appEnv,
  contractCatalogEnabled,
  initialTab,
  initialLabData,
}: {
  appEnv: string;
  contractCatalogEnabled: boolean;
  initialTab: CatalogSourceTab;
  initialLabData: LabProductsBootstrapState | null;
}) {
  const [activeTab, setActiveTab] = useState<CatalogSourceTab>(initialTab);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(
    initialTab === 'contract',
  );
  const [templatesLoading, setTemplatesLoading] = useState<boolean>(
    initialTab === 'templates',
  );
  const [refreshSignal, setRefreshSignal] = useState<number>(0);
  const [templatesRefreshSignal, setTemplatesRefreshSignal] = useState<number>(0);

  const [labData, setLabData] = useState<LabProductsBootstrapState | null>(
    initialLabData,
  );
  const [labLoading, setLabLoading] = useState<boolean>(false);

  const contractTabRef = useRef<HTMLButtonElement | null>(null);
  const templatesTabRef = useRef<HTMLButtonElement | null>(null);
  const labTabRef = useRef<HTMLButtonElement | null>(null);

  async function selectTab(next: CatalogSourceTab) {
    if (next === activeTab) return;
    setActiveTab(next);

    if (next === 'contract') {
      window.history.replaceState(null, '', '/productos?fuente=contrato');
      return;
    }

    if (next === 'templates') {
      window.history.replaceState(null, '', '/productos?fuente=contrato&vista=plantillas');
      return;
    }

    window.history.replaceState(null, '', '/productos?fuente=laboratorio');
    if (labData !== null || labLoading) {
      return;
    }

    setLabLoading(true);
    try {
      const response = await fetch('/api/lab/listing-rules', { cache: 'no-store' }).catch(
        () => null,
      );
      if (!response) {
        setLabData({
          rules: [],
          source: null,
          error: {
            message: 'Error de conexión al consultar reglas del Laboratorio.',
            statusCode: 503,
            requestId: null,
            lastUpdatedAt: null,
          },
        });
        return;
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as Partial<LabFetchError> | null;
        setLabData({
          rules: [],
          source: null,
          error: {
            message:
              body?.message ??
              `No se pudieron consultar las reglas del Laboratorio (${response.status}).`,
            statusCode: response.status,
            requestId: response.headers.get('x-request-id') ?? body?.requestId ?? null,
            lastUpdatedAt: null,
          },
        });
        return;
      }

      const env = (await response.json()) as LabEnvelope<LabListingRule[]>;
      setLabData({
        rules: dedupeListingRules(env.data ?? []),
        source: env.source,
        error: null,
      });
    } finally {
      setLabLoading(false);
    }
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const order: CatalogSourceTab[] = ['contract', 'templates', 'lab'];
    const currentIdx = order.indexOf(activeTab);
    let nextTab: CatalogSourceTab | null = null;

    if (e.key === 'ArrowRight') {
      nextTab = order[(currentIdx + 1) % order.length];
    } else if (e.key === 'ArrowLeft') {
      nextTab = order[(currentIdx - 1 + order.length) % order.length];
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
    } else if (nextTab === 'templates') {
      templatesTabRef.current?.focus();
    } else {
      labTabRef.current?.focus();
    }
  }

  const isContractScopeTab = activeTab === 'contract' || activeTab === 'templates';
  const currentRefreshBusy = activeTab === 'contract' ? catalogLoading : templatesLoading;

  return (
    <div className="space-y-3 md:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="hidden text-xs font-medium text-[var(--text-secondary)] md:inline">
          Administración / Productos
        </span>

        {isContractScopeTab ? (
          <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>Testing · comercial deshabilitado</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>Simulación · {appEnv}</span>
          </span>
        )}
      </div>

      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-[24px] font-bold leading-tight tracking-[-0.025em] text-[var(--text-primary)] md:text-[28px] xl:text-[30px]">
            Productos y personalización
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
            {activeTab === 'contract'
              ? 'Configura qué publicaciones y variantes requieren grabado en el contrato local.'
              : activeTab === 'templates'
                ? 'Administra las plantillas de solicitud de grabado y previsualiza su contenido.'
                : 'Administra reglas históricas de grabado, variantes y guías del Laboratorio.'}
          </p>
        </div>

        {isContractScopeTab ? (
          <button
            type="button"
            disabled={currentRefreshBusy}
            onClick={() => {
              if (activeTab === 'contract') {
                setRefreshSignal((prev) => prev + 1);
              } else {
                setTemplatesRefreshSignal((prev) => prev + 1);
              }
            }}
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
              className={`h-3.5 w-3.5 shrink-0 ${currentRefreshBusy ? 'animate-spin motion-reduce:animate-none' : ''}`}
            >
              <path d="M13.5 8a5.5 5.5 0 1 1-1.35-3.61" />
              <path d="M13.5 2.5v2.6h-2.6" />
            </svg>
            <span>{currentRefreshBusy ? 'Actualizando…' : 'Actualizar consulta'}</span>
          </button>
        ) : null}
      </header>

      <div
        role="tablist"
        aria-label="Secciones de Productos"
        onKeyDown={handleTabKeyDown}
        className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-px"
      >
        <button
          ref={contractTabRef}
          id="productos-tab-contract"
          type="button"
          role="tab"
          aria-selected={activeTab === 'contract'}
          aria-controls="productos-panel-contract"
          tabIndex={activeTab === 'contract' ? 0 : -1}
          onClick={() => void selectTab('contract')}
          className={`min-h-[44px] rounded-t-[7px] border-b-[3px] px-3.5 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] sm:text-sm ${
            activeTab === 'contract'
              ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Catálogo de contrato
        </button>

        <button
          ref={templatesTabRef}
          id="productos-tab-templates"
          type="button"
          role="tab"
          aria-selected={activeTab === 'templates'}
          aria-controls="productos-panel-templates"
          tabIndex={activeTab === 'templates' ? 0 : -1}
          onClick={() => void selectTab('templates')}
          className={`min-h-[44px] rounded-t-[7px] border-b-[3px] px-3.5 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] sm:text-sm ${
            activeTab === 'templates'
              ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Plantillas de mensajes
        </button>

        <button
          ref={labTabRef}
          id="productos-tab-lab"
          type="button"
          role="tab"
          aria-selected={activeTab === 'lab'}
          aria-controls="productos-panel-lab"
          tabIndex={activeTab === 'lab' ? 0 : -1}
          onClick={() => void selectTab('lab')}
          className={`min-h-[44px] rounded-t-[7px] border-b-[3px] px-3.5 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] sm:text-sm ${
            activeTab === 'lab'
              ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Reglas del laboratorio
        </button>
      </div>

      {activeTab === 'contract' ? (
        <div
          id="productos-panel-contract"
          role="tabpanel"
          aria-labelledby="productos-tab-contract"
        >
          <ContractCatalogView
            contractCatalogEnabled={contractCatalogEnabled}
            refreshSignal={refreshSignal}
            onLoadingChange={setCatalogLoading}
          />
        </div>
      ) : activeTab === 'templates' ? (
        <div
          id="productos-panel-templates"
          role="tabpanel"
          aria-labelledby="productos-tab-templates"
        >
          <ContractTemplatesView
            contractCatalogEnabled={contractCatalogEnabled}
            refreshSignal={templatesRefreshSignal}
            onLoadingChange={setTemplatesLoading}
          />
        </div>
      ) : (
        <div
          id="productos-panel-lab"
          role="tabpanel"
          aria-labelledby="productos-tab-lab"
        >
          {labLoading || labData === null ? (
            <section
              aria-busy="true"
              className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Cargando reglas históricas del Laboratorio…
              </p>
              <div className="h-20 animate-pulse rounded bg-[var(--bg-subtle)]" />
              <div className="h-44 animate-pulse rounded bg-[var(--bg-subtle)]" />
            </section>
          ) : (
            <ProductsWorkspace
              embedded
              appEnv={appEnv}
              initialRules={labData.rules}
              initialSource={labData.source}
              initialError={labData.error}
              initialFilters={{ q: '', personalization: 'all', guide: 'all' }}
              initialSelectedId={null}
            />
          )}
        </div>
      )}
    </div>
  );
}
