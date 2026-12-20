'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import type { IntegrationMonitorTab } from '../lib/integration-monitor';
import { ApiUsageMonitorClient } from './ApiUsageMonitorClient';
import { ContractAutomationsView } from './ContractAutomationsView';
import { IntegrationMonitorClient } from './IntegrationMonitorClient';
import { MercadoLibreIntegrationClient } from './MercadoLibreIntegrationClient';

export function MercadoLibreIntegrationHub({
  appEnv,
  initialTab,
  labConnectionEnabled,
  contractMonitorEnabled,
}: {
  appEnv: string;
  initialTab: IntegrationMonitorTab;
  labConnectionEnabled: boolean;
  contractMonitorEnabled: boolean;
}) {
  const [activeTab, setActiveTab] = useState<IntegrationMonitorTab>(initialTab);
  const [monitorLoading, setMonitorLoading] = useState<boolean>(
    initialTab === 'monitor' && contractMonitorEnabled,
  );
  const [automationsLoading, setAutomationsLoading] = useState<boolean>(
    initialTab === 'automations' && contractMonitorEnabled,
  );
  const [apiUsageLoading, setApiUsageLoading] = useState<boolean>(
    initialTab === 'apiUsage' && contractMonitorEnabled,
  );
  const [monitorRefreshSignal, setMonitorRefreshSignal] = useState<number>(0);
  const [automationsRefreshSignal, setAutomationsRefreshSignal] = useState<number>(0);
  const [apiUsageRefreshSignal, setApiUsageRefreshSignal] = useState<number>(0);

  const connectionTabRef = useRef<HTMLButtonElement | null>(null);
  const monitorTabRef = useRef<HTMLButtonElement | null>(null);
  const automationsTabRef = useRef<HTMLButtonElement | null>(null);
  const apiUsageTabRef = useRef<HTMLButtonElement | null>(null);

  function selectTab(next: IntegrationMonitorTab) {
    if (next === activeTab) return;
    setActiveTab(next);
    const vistaParam =
      next === 'monitor'
        ? 'monitoreo'
        : next === 'automations'
          ? 'automatizaciones'
          : next === 'apiUsage'
            ? 'consumo'
            : 'conexion';
    window.history.replaceState(
      null,
      '',
      `/integracion/mercadolibre?vista=${vistaParam}`,
    );
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const order: IntegrationMonitorTab[] = ['connection', 'monitor', 'automations', 'apiUsage'];
    const currentIdx = order.indexOf(activeTab);
    let nextTab: IntegrationMonitorTab | null = null;

    if (e.key === 'ArrowRight') {
      nextTab = order[(currentIdx + 1) % order.length];
    } else if (e.key === 'ArrowLeft') {
      nextTab = order[(currentIdx - 1 + order.length) % order.length];
    } else if (e.key === 'Home') {
      nextTab = 'connection';
    } else if (e.key === 'End') {
      nextTab = 'apiUsage';
    }

    if (!nextTab) return;
    e.preventDefault();
    selectTab(nextTab);
    if (nextTab === 'connection') {
      connectionTabRef.current?.focus();
    } else if (nextTab === 'monitor') {
      monitorTabRef.current?.focus();
    } else if (nextTab === 'automations') {
      automationsTabRef.current?.focus();
    } else {
      apiUsageTabRef.current?.focus();
    }
  }

  const showRefreshButton =
    (activeTab === 'monitor' || activeTab === 'automations' || activeTab === 'apiUsage') &&
    contractMonitorEnabled;
  const activeRefreshLoading =
    activeTab === 'automations'
      ? automationsLoading
      : activeTab === 'apiUsage'
        ? apiUsageLoading
        : monitorLoading;

  const activeTabId =
    activeTab === 'connection'
      ? 'ml-tab-connection'
      : activeTab === 'monitor'
        ? 'ml-tab-monitor'
        : activeTab === 'automations'
          ? 'ml-tab-automations'
          : 'ml-tab-api-usage';

  return (
    <div className="space-y-3 md:space-y-4">
      {/* Barra superior discreta */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="hidden text-xs font-medium text-[var(--text-secondary)] md:inline">
          Sistema / Integración Mercado Libre
        </span>

        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)]">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
          <span>
            {activeTab === 'monitor' || activeTab === 'automations' || activeTab === 'apiUsage'
              ? 'Testing · comercial deshabilitado'
              : `Simulación · ${appEnv}`}
          </span>
        </span>
      </div>

      {/* Encabezado unificado */}
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[22px] lg:text-2xl">
            Integración Mercado Libre
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
            {activeTab === 'automations'
              ? 'Consulta las intenciones de envío, historial del proveedor privado y decisiones que requieren revisión.'
              : activeTab === 'apiUsage'
                ? 'Monitor administrativo de solo lectura del consumo API, bloqueos, resultados inciertos y latencias sintéticas.'
                : activeTab === 'monitor'
                  ? 'Consulta la instantánea persistida del contrato de prueba y sus proyecciones operativas.'
                  : 'Consulta la autorización de prueba y el estado de las credenciales en custodia.'}
          </p>
        </div>

        {showRefreshButton ? (
          <button
            type="button"
            disabled={activeRefreshLoading}
            onClick={() => {
              if (activeTab === 'automations') {
                setAutomationsRefreshSignal((prev) => prev + 1);
              } else if (activeTab === 'apiUsage') {
                setApiUsageRefreshSignal((prev) => prev + 1);
              } else {
                setMonitorRefreshSignal((prev) => prev + 1);
              }
            }}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors motion-reduce:transition-none hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[40px] sm:text-sm"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`h-3.5 w-3.5 shrink-0 ${activeRefreshLoading ? 'animate-spin motion-reduce:animate-none' : ''}`}
            >
              <path d="M13.5 8a5.5 5.5 0 1 1-1.35-3.61" />
              <path d="M13.5 2.5v2.6h-2.6" />
            </svg>
            <span>{activeRefreshLoading ? 'Actualizando…' : 'Actualizar consulta'}</span>
          </button>
        ) : null}
      </header>

      {/* Vistas internas inequívocamente separadas */}
      <div
        role="tablist"
        aria-label="Vistas de integración Mercado Libre"
        onKeyDown={handleTabKeyDown}
        className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-px"
      >
        <button
          ref={connectionTabRef}
          id="ml-tab-connection"
          type="button"
          role="tab"
          aria-selected={activeTab === 'connection'}
          aria-controls="ml-tabpanel"
          tabIndex={activeTab === 'connection' ? 0 : -1}
          onClick={() => selectTab('connection')}
          className={`min-h-[44px] rounded-t-[7px] px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
            activeTab === 'connection'
              ? 'border-b-2 border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
          }`}
        >
          Conexión de laboratorio
        </button>

        <button
          ref={monitorTabRef}
          id="ml-tab-monitor"
          type="button"
          role="tab"
          aria-selected={activeTab === 'monitor'}
          aria-controls="ml-tabpanel"
          tabIndex={activeTab === 'monitor' ? 0 : -1}
          onClick={() => selectTab('monitor')}
          className={`min-h-[44px] rounded-t-[7px] px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
            activeTab === 'monitor'
              ? 'border-b-2 border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
          }`}
        >
          Monitoreo de contrato
        </button>

        <button
          ref={automationsTabRef}
          id="ml-tab-automations"
          type="button"
          role="tab"
          aria-selected={activeTab === 'automations'}
          aria-controls="ml-tabpanel"
          tabIndex={activeTab === 'automations' ? 0 : -1}
          onClick={() => selectTab('automations')}
          className={`min-h-[44px] rounded-t-[7px] px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
            activeTab === 'automations'
              ? 'border-b-2 border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
          }`}
        >
          Automatizaciones
        </button>

        <button
          ref={apiUsageTabRef}
          id="ml-tab-api-usage"
          type="button"
          role="tab"
          aria-selected={activeTab === 'apiUsage'}
          aria-controls="ml-tabpanel"
          tabIndex={activeTab === 'apiUsage' ? 0 : -1}
          onClick={() => selectTab('apiUsage')}
          className={`min-h-[44px] rounded-t-[7px] px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
            activeTab === 'apiUsage'
              ? 'border-b-2 border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
          }`}
        >
          Consumo API
        </button>
      </div>

      <div id="ml-tabpanel" role="tabpanel" aria-labelledby={activeTabId}>
        {activeTab === 'connection' ? (
          labConnectionEnabled ? (
            <MercadoLibreIntegrationClient appEnv={appEnv} embedded />
          ) : (
            <section
              role="alert"
              className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-secondary)] sm:text-sm"
            >
              La conexión ficticia de laboratorio v06 no está habilitada en este perfil.
            </section>
          )
        ) : activeTab === 'monitor' ? (
          <IntegrationMonitorClient
            contractMonitorEnabled={contractMonitorEnabled}
            refreshSignal={monitorRefreshSignal}
            onLoadingChange={setMonitorLoading}
          />
        ) : activeTab === 'apiUsage' ? (
          <ApiUsageMonitorClient
            contractMonitorEnabled={contractMonitorEnabled}
            refreshSignal={apiUsageRefreshSignal}
            onLoadingChange={setApiUsageLoading}
          />
        ) : (
          <ContractAutomationsView
            contractMonitorEnabled={contractMonitorEnabled}
            refreshSignal={automationsRefreshSignal}
            onLoadingChange={setAutomationsLoading}
          />
        )}
      </div>
    </div>
  );
}
