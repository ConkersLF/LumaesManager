'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { IntegrationSnapshot, SalesDashboard } from '@lumaes/contracts';
import {
  decodeAdminDashboardPayloadText,
  fetchAdminSalesDashboard,
  formatDashboardUnitsText,
  getMexicoCurrentYmd,
  isSecurityBarrierError,
  validateDashboardPeriodDraft,
  type AppliedDashboardPeriod,
  type DashboardPeriodDraft,
  type DashboardPeriodPreset,
} from '../lib/contract-dashboard';
import { formatDecimalAmountString, type ContractSalesError } from '../lib/contract-sales';
import { formatMexicoDateTime } from '../lib/format';
import {
  deriveObligationGroupSummary,
  fetchAdminIntegrationSnapshot,
  getSnapshotAlertPresentation,
  getSnapshotConnectionPresentation,
} from '../lib/integration-monitor';
import { CompactTag } from './StatusBadges';

interface SalesPanelState {
  status: 'loading' | 'ready' | 'error';
  data: SalesDashboard | null;
  appliedLabel: string;
  appliedStartYmd: string | null;
  appliedEndYmd: string | null;
  error: ContractSalesError | null;
}

interface IntegrationPanelState {
  status: 'loading' | 'ready' | 'error';
  data: IntegrationSnapshot | null;
  error: ContractSalesError | null;
}

const DEFAULT_APPLIED_PERIOD: AppliedDashboardPeriod = {
  preset: 'all',
  startYmd: null,
  endYmd: null,
};

function dashboardErrorHeading(error: ContractSalesError): string {
  switch (error.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Acceso denegado';
    case 'parameters':
      return 'Parámetros temporales inválidos';
    case 'not_found':
      return 'Ruta de resumen no disponible';
    case 'method_not_allowed':
      return 'Operación no admitida';
    case 'timeout':
      return 'Tiempo de espera agotado';
    case 'contract_error':
      return 'Respuesta no verificable';
    default:
      return 'Resumen de ventas no disponible';
  }
}

function integrationErrorHeading(error: ContractSalesError): string {
  switch (error.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Acceso denegado';
    case 'not_found':
      return 'Ruta de diagnóstico no disponible';
    case 'method_not_allowed':
      return 'Operación no admitida';
    case 'timeout':
      return 'Tiempo de espera agotado';
    case 'contract_error':
      return 'Diagnóstico no verificable';
    default:
      return 'Diagnóstico operativo no disponible';
  }
}

// Exposición controlada en dev/testing sólo imposible de usar para inyectar fakes;
// el componente consume exclusivamente GET real del BFF.
void decodeAdminDashboardPayloadText;

export function ContractDashboardClient({
  contractDashboardEnabled,
  refreshSignal,
  onLoadingChange,
}: {
  contractDashboardEnabled: boolean;
  refreshSignal: number;
  onLoadingChange: (loading: boolean) => void;
}) {
  const [draft, setDraft] = useState<DashboardPeriodDraft>(() => ({
    preset: 'all',
    startYmd: '',
    endYmd: '',
  }));
  const [draftError, setDraftError] = useState<string | null>(null);
  const [appliedPeriod, setAppliedPeriod] =
    useState<AppliedDashboardPeriod>(DEFAULT_APPLIED_PERIOD);

  const [salesState, setSalesState] = useState<SalesPanelState>({
    status: contractDashboardEnabled ? 'loading' : 'error',
    data: null,
    appliedLabel: 'Todo el ámbito autorizado',
    appliedStartYmd: null,
    appliedEndYmd: null,
    error: null,
  });

  const [integrationState, setIntegrationState] = useState<IntegrationPanelState>({
    status: contractDashboardEnabled ? 'loading' : 'error',
    data: null,
    error: null,
  });

  const [securityError, setSecurityError] = useState<ContractSalesError | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  const appliedPeriodRef = useRef<AppliedDashboardPeriod>(DEFAULT_APPLIED_PERIOD);
  const salesAbortRef = useRef<AbortController | null>(null);
  const integrationAbortRef = useRef<AbortController | null>(null);
  const salesGenRef = useRef<number>(0);
  const integrationGenRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);

  const cancelAllRequests = useCallback(() => {
    salesGenRef.current += 1;
    integrationGenRef.current += 1;
    salesAbortRef.current?.abort();
    salesAbortRef.current = null;
    integrationAbortRef.current?.abort();
    integrationAbortRef.current = null;
  }, []);

  const enforceSecurityBarrier = useCallback(
    (err: ContractSalesError) => {
      cancelAllRequests();
      setSecurityError(err);
      setSalesState((prev) => ({
        status: 'error',
        data: null,
        appliedLabel: prev.appliedLabel,
        appliedStartYmd: prev.appliedStartYmd,
        appliedEndYmd: prev.appliedEndYmd,
        error: err,
      }));
      setIntegrationState({
        status: 'error',
        data: null,
        error: err,
      });
      setAnnouncement(err.message);
    },
    [cancelAllRequests],
  );

  const loadDashboardOnly = useCallback(
    async (periodToFetch: AppliedDashboardPeriod) => {
      if (!contractDashboardEnabled) return;

      salesGenRef.current += 1;
      const myGen = salesGenRef.current;
      salesAbortRef.current?.abort();
      const ac = new AbortController();
      salesAbortRef.current = ac;

      setSecurityError(null);
      setSalesState((prev) => ({
        ...prev,
        status: 'loading',
        error: null,
      }));

      const res = await fetchAdminSalesDashboard(periodToFetch, ac.signal);
      if (!isMountedRef.current || myGen !== salesGenRef.current) return;
      if (!res.ok) {
        if (!('error' in res)) return;

        if (isSecurityBarrierError(res.error)) {
          enforceSecurityBarrier(res.error);
          return;
        }

        setSalesState((prev) => ({
          status: 'error',
          data: null,
          appliedLabel: prev.appliedLabel,
          appliedStartYmd: prev.appliedStartYmd,
          appliedEndYmd: prev.appliedEndYmd,
          error: res.error,
        }));
        setAnnouncement(res.error.message);
        return;
      }

      setSalesState({
        status: 'ready',
        data: res.data,
        appliedLabel: res.resolvedRange.label,
        appliedStartYmd: res.resolvedRange.startYmd,
        appliedEndYmd: res.resolvedRange.endYmd,
        error: null,
      });
      setAnnouncement(
        `Resumen de ventas actualizado: ${res.data.orders} órdenes registradas (${res.resolvedRange.label}).`,
      );
    },
    [contractDashboardEnabled, enforceSecurityBarrier],
  );

  const loadIntegrationOnly = useCallback(async () => {
    if (!contractDashboardEnabled) return;

    integrationGenRef.current += 1;
    const myGen = integrationGenRef.current;
    integrationAbortRef.current?.abort();
    const ac = new AbortController();
    integrationAbortRef.current = ac;

    setSecurityError(null);
    setIntegrationState((prev) => ({
      ...prev,
      status: 'loading',
      error: null,
    }));

    const res = await fetchAdminIntegrationSnapshot(ac.signal);
    if (!isMountedRef.current || myGen !== integrationGenRef.current) return;
    if (!res.ok) {
      if (!('error' in res)) return;

      if (isSecurityBarrierError(res.error)) {
        enforceSecurityBarrier(res.error);
        return;
      }

      setIntegrationState({
        status: 'error',
        data: null,
        error: res.error,
      });
      return;
    }

    setIntegrationState({
      status: 'ready',
      data: res.data,
      error: null,
    });
  }, [contractDashboardEnabled, enforceSecurityBarrier]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cancelAllRequests();
    };
  }, [cancelAllRequests]);

  useEffect(() => {
    if (!contractDashboardEnabled) return;
    void loadDashboardOnly(appliedPeriodRef.current);
    void loadIntegrationOnly();
  }, [contractDashboardEnabled, refreshSignal, loadDashboardOnly, loadIntegrationOnly]);

  useEffect(() => {
    const busy =
      salesState.status === 'loading' || integrationState.status === 'loading';
    onLoadingChange(busy);
  }, [salesState.status, integrationState.status, onLoadingChange]);

  function handlePresetChange(nextPreset: DashboardPeriodPreset) {
    setDraftError(null);
    if (nextPreset === 'custom') {
      const todayFallback = getMexicoCurrentYmd();
      setDraft((prev) => ({
        preset: 'custom',
        startYmd: prev.startYmd || todayFallback,
        endYmd: prev.endYmd || todayFallback,
      }));
      return;
    }
    setDraft((prev) => ({
      ...prev,
      preset: nextPreset,
    }));
  }

  function handleApplyPeriod(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const validated = validateDashboardPeriodDraft(draft);
    if (!validated.valid) {
      setDraftError(validated.message);
      return;
    }
    setDraftError(null);
    setAppliedPeriod(validated.period);
    appliedPeriodRef.current = validated.period;
    // Aplicar período vuelve a consultar exclusivamente el dashboard comercial;
    // el estado operativo global permanece sin filtro temporal.
    void loadDashboardOnly(validated.period);
  }

  if (!contractDashboardEnabled) {
    return (
      <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-center sm:p-6">
        <CompactTag label="Acceso restringido" tone="warning" showDot />
        <h2 className="mt-2.5 text-base font-bold text-[var(--text-primary)]">
          Resumen de contrato no disponible
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-xs text-[var(--text-secondary)] sm:text-sm">
          Esta vista está restringida al perfil privado de testing en un origen autorizado.
        </p>
      </section>
    );
  }

  const integrationSnapshot = integrationState.data;
  const obligationSummary = integrationSnapshot
    ? deriveObligationGroupSummary(integrationSnapshot.summary)
    : null;
  const connectionPresentation = integrationSnapshot
    ? getSnapshotConnectionPresentation(integrationSnapshot.connection)
    : null;
  const pendingWorkDisplay =
    !integrationSnapshot || !obligationSummary
      ? 'No disponible'
      : obligationSummary.unavailable || obligationSummary.workPending === null
        ? 'No disponible'
        : formatDecimalAmountString(String(obligationSummary.workPending));

  const salesData = salesState.data;
  const unitsInfo = salesData ? formatDashboardUnitsText(salesData.units) : null;

  return (
    <div className="space-y-3 md:space-y-3.5">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Banda permanente de solo lectura / seguridad */}
      <section
        aria-label="Restricciones del resumen de contrato"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <CompactTag label="Solo lectura" tone="warning" showDot />
          <strong className="font-semibold text-[var(--text-primary)]">
            Contrato de prueba
          </strong>
          <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            Testing
          </span>
          <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            Comercial deshabilitado
          </span>
          <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            Automatización deshabilitada
          </span>
        </div>
        <span className="text-[11px] font-medium text-[var(--text-secondary)] sm:text-xs">
          Datos persistidos · no son ventas reales
        </span>
      </section>

      {/* Error global de sesión / autorización / contrato inválido */}
      {securityError ? (
        <section
          role="alert"
          className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-7 text-center sm:px-6"
        >
          <CompactTag label="Consulta bloqueada" tone="danger" showDot />
          <h2 className="mt-2.5 text-base font-bold text-[var(--text-primary)] sm:text-lg">
            {dashboardErrorHeading(securityError)}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--text-secondary)] sm:text-sm">
            {securityError.message}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {securityError.needsLogin ? (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] sm:min-h-[40px] sm:text-sm"
              >
                Volver al login
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void loadDashboardOnly(appliedPeriod);
                  void loadIntegrationOnly();
                }}
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] sm:min-h-[40px] sm:text-sm"
              >
                Reintentar consulta
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* Filtro temporal de ventas (solo observed; NO afecta Estado operativo) */}
          <form
            onSubmit={handleApplyPeriod}
            noValidate
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 sm:px-4"
            aria-label="Período de observación de ventas"
          >
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2.5">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]">
                  <span>Período de observación</span>
                  <select
                    id="contract-period-preset"
                    aria-label="Período de observación"
                    value={draft.preset}
                    onChange={(e) =>
                      handlePresetChange(e.target.value as DashboardPeriodPreset)
                    }
                    className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] sm:min-h-[40px] sm:w-auto sm:text-sm"
                  >
                    <option value="all">Todo el período</option>
                    <option value="today">Hoy</option>
                    <option value="week">Últimos 7 días</option>
                    <option value="custom">Personalizado</option>
                  </select>
                </label>

                {draft.preset === 'custom' ? (
                  <>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]">
                      <span>Desde</span>
                      <input
                        id="contract-period-from"
                        type="date"
                        value={draft.startYmd}
                        onChange={(e) => {
                          setDraftError(null);
                          const val = e.target.value;
                          setDraft((prev) => ({ ...prev, startYmd: val }));
                        }}
                        className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] sm:min-h-[40px] sm:w-auto sm:text-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]">
                      <span>Hasta (inclusivo)</span>
                      <input
                        id="contract-period-to"
                        type="date"
                        value={draft.endYmd}
                        onChange={(e) => {
                          setDraftError(null);
                          const val = e.target.value;
                          setDraft((prev) => ({ ...prev, endYmd: val }));
                        }}
                        className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] sm:min-h-[40px] sm:w-auto sm:text-sm"
                      />
                    </label>
                  </>
                ) : null}

                <button
                  type="submit"
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[7px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] sm:min-h-[40px] sm:text-sm"
                >
                  Aplicar período
                </button>
              </div>

              <div className="min-w-0 text-xs text-[var(--text-secondary)] lg:text-right">
                <p className="font-semibold text-[var(--text-primary)]" data-testid="dashboard-applied-period">
                  {salesState.appliedLabel} · America/Mexico_City
                </p>
                <p className="mt-0.5 text-[11px]">
                  Por observación, no por fecha de compra.
                </p>
              </div>
            </div>

            {draftError ? (
              <p
                role="alert"
                className="mt-2 rounded-[6px] bg-[var(--tag-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--tag-danger-ink)]"
              >
                {draftError}
              </p>
            ) : null}
          </form>

          {/* Banda 1: Ventas registradas (GET /api/admin/dashboard) */}
          <section aria-label="Ventas registradas" aria-live="polite" className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                Ventas registradas
              </h2>
              <span className="text-xs text-[var(--text-secondary)]">
                {salesState.appliedLabel}
              </span>
            </div>

            {salesState.status === 'loading' ? (
              <div
                role="status"
                aria-busy="true"
                className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 xl:gap-3"
              >
                <span className="sr-only">Consultando resumen de ventas…</span>
                {[1, 2, 3, 4].map((slot) => (
                  <div
                    key={slot}
                    className="h-24 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  />
                ))}
              </div>
            ) : salesState.status === 'error' || !salesData ? (
              <div
                role="alert"
                className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-5 text-center sm:px-6"
              >
                <CompactTag label="Ventas no disponibles" tone="warning" showDot />
                <h3 className="mt-2 text-sm font-bold text-[var(--text-primary)] sm:text-base">
                  {salesState.error
                    ? dashboardErrorHeading(salesState.error)
                    : 'Resumen de ventas no disponible'}
                </h3>
                <p className="mx-auto mt-1 max-w-lg text-xs text-[var(--text-secondary)]">
                  {salesState.error?.message ??
                    'No se muestran indicadores cuando la consulta de ventas no está disponible.'}
                </p>
                <button
                  type="button"
                  onClick={() => void loadDashboardOnly(appliedPeriod)}
                  className="mt-3 inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] sm:min-h-[38px]"
                >
                  Reintentar consulta
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 xl:gap-3">
                <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] border-t-[3px] border-t-[var(--accent)] bg-[var(--bg-surface)] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Órdenes registradas
                  </p>
                  <p
                    data-testid="kpi-orders"
                    className="mt-1 text-2xl font-bold leading-none tabular-nums text-[var(--text-primary)] sm:text-[28px]"
                  >
                    {formatDecimalAmountString(String(salesData.orders))}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                    Todas las órdenes del período
                  </p>
                </article>

                <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] border-t-[3px] border-t-[#36936c] bg-[var(--bg-surface)] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Pagadas
                  </p>
                  <p
                    data-testid="kpi-paid"
                    className="mt-1 text-2xl font-bold leading-none tabular-nums text-[var(--tag-success-ink)] sm:text-[28px]"
                  >
                    {formatDecimalAmountString(String(salesData.paid))}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                    Estado: paid (no liquidación)
                  </p>
                </article>

                <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] border-t-[3px] border-t-[#d29a42] bg-[var(--bg-surface)] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Pendientes de pago
                  </p>
                  <p
                    data-testid="kpi-pending-payment"
                    className="mt-1 text-2xl font-bold leading-none tabular-nums text-[var(--num-amber)] sm:text-[28px]"
                  >
                    {formatDecimalAmountString(String(salesData.pendingPayment))}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                    payment_required / payment_in_process
                  </p>
                </article>

                <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] border-t-[3px] border-t-[#c36c77] bg-[var(--bg-surface)] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Canceladas
                  </p>
                  <p
                    data-testid="kpi-cancelled"
                    className="mt-1 text-2xl font-bold leading-none tabular-nums text-[var(--num-red)] sm:text-[28px]"
                  >
                    {formatDecimalAmountString(String(salesData.cancelled))}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                    Estado de orden: cancelled
                  </p>
                </article>
              </div>
            )}
          </section>

          {/* Dos columnas: izquierda (Revisión e integridad + Accesos rápidos), derecha (Estado operativo + Incidencias globales) */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start xl:gap-4">
            {/* Columna izquierda: período filtrado */}
            <div className="min-w-0 space-y-3">
              {salesState.status === 'ready' && salesData && unitsInfo ? (
                <section
                  aria-label="Revisión e integridad"
                  className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                        Revisión e integridad
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Mismo período de observación ({salesState.appliedLabel})
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <div className="min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5">
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Órdenes en revisión
                      </p>
                      <p
                        data-testid="metric-review"
                        className="mt-1 text-xl font-bold tabular-nums text-[var(--num-amber)] sm:text-2xl"
                      >
                        {formatDecimalAmountString(String(salesData.review))}
                      </p>
                    </div>

                    <div className="min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5">
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Órdenes incompletas
                      </p>
                      <p
                        data-testid="metric-incomplete"
                        className="mt-1 text-xl font-bold tabular-nums text-[var(--num-red)] sm:text-2xl"
                      >
                        {formatDecimalAmountString(String(salesData.incomplete))}
                      </p>
                    </div>

                    <div className="col-span-2 min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 sm:col-span-1">
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Unidades registradas
                      </p>
                      <p
                        data-testid="metric-units"
                        className={`mt-1 font-bold tabular-nums ${
                          unitsInfo.isUnavailable
                            ? 'text-base text-[var(--text-secondary)] sm:text-lg'
                            : 'text-xl text-[var(--text-primary)] sm:text-2xl'
                        }`}
                      >
                        {unitsInfo.text}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    Los conteos pueden solaparse y coexistir con otros estados. Las unidades
                    incluyen líneas activas de órdenes canceladas; no representan ventas netas,
                    piezas fabricadas ni grabados pendientes.
                  </p>

                  <div className="mt-3 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs">
                    <span className="text-[var(--text-secondary)]">
                      Última sincronización del conjunto:{' '}
                    </span>
                    <strong
                      data-testid="metric-last-sync"
                      className="font-semibold text-[var(--text-primary)]"
                    >
                      {salesData.lastSync === null
                        ? 'Sin sincronización registrada para este conjunto'
                        : formatMexicoDateTime(salesData.lastSync, 'No disponible')}
                    </strong>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      Corresponde al máximo synced del conjunto filtrado (America/Mexico_City); no
                      equivale a fecha de compra ni próxima ejecución.
                    </p>
                  </div>

                  {salesData.orders === 0 ? (
                    <p className="mt-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                      Sin órdenes registradas en el período seleccionado (conjunto vacío válido, no
                      es un fallo).
                    </p>
                  ) : null}
                </section>
              ) : null}

              {/* Accesos rápidos */}
              <section
                aria-label="Accesos rápidos de contrato"
                className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
              >
                <div className="border-b border-[var(--border-subtle)] pb-2.5">
                  <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                    Accesos rápidos
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Consulta de módulos existentes
                  </p>
                </div>

                <div className="divide-y divide-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                        Pedidos de contrato
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Bandeja y filtros de ventas registradas
                      </p>
                    </div>
                    <Link
                      href="/pedidos?fuente=contrato"
                      className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] sm:min-h-[38px]"
                    >
                      Abrir →
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                        Monitoreo de contrato
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Incidencias, obligaciones, servicios y cursores
                      </p>
                    </div>
                    <Link
                      href="/integracion/mercadolibre?vista=monitoreo"
                      className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] sm:min-h-[38px]"
                    >
                      Abrir →
                    </Link>
                  </div>
                </div>
              </section>
            </div>

            {/* Columna derecha: Estado operativo e Incidencias (Ámbito global · sin filtro temporal) */}
            <aside
              aria-label="Supervisión operativa global"
              aria-live="polite"
              className="min-w-0 space-y-3"
            >
              {integrationState.status === 'loading' ? (
                <section
                  role="status"
                  aria-busy="true"
                  className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                    Estado operativo
                  </h2>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    Ámbito global · sin filtro temporal
                  </p>
                  <div className="mt-3 space-y-2">
                    <div className="h-5 animate-pulse rounded bg-[var(--bg-subtle)]" />
                    <div className="h-5 animate-pulse rounded bg-[var(--bg-subtle)]" />
                    <div className="h-5 animate-pulse rounded bg-[var(--bg-subtle)]" />
                  </div>
                </section>
              ) : integrationState.status === 'error' || !integrationSnapshot ? (
                <section
                  role="alert"
                  className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="border-b border-[var(--border-subtle)] pb-2.5">
                    <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                      Estado operativo
                    </h2>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      Ámbito global · sin filtro temporal
                    </p>
                  </div>

                  <div className="mt-3 space-y-2 text-center sm:text-left">
                    <CompactTag label="Diagnóstico no disponible" tone="warning" showDot />
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {integrationState.error
                        ? integrationErrorHeading(integrationState.error)
                        : 'Diagnóstico operativo no disponible'}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {integrationState.error?.message ??
                        'No se puede confirmar el estado operativo en este momento.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void loadIntegrationOnly()}
                      className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] sm:min-h-[38px]"
                    >
                      Reintentar consulta
                    </button>
                  </div>
                </section>
              ) : (
                <>
                  <section
                    aria-label="Estado operativo global"
                    className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                      <div>
                        <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                          Estado operativo
                        </h2>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                          Ámbito global · sin filtro temporal
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                        Instantánea persistida
                      </span>
                      <span className="rounded-[5px] bg-[var(--tag-warning-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--tag-warning-ink)]">
                        Comercial deshabilitado
                      </span>
                    </div>

                    <dl className="mt-3 divide-y divide-[var(--border-subtle)] text-xs">
                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="text-[var(--text-secondary)]">Conexión de contrato</dt>
                        <dd data-testid="op-connection">
                          {connectionPresentation ? (
                            <CompactTag
                              label={connectionPresentation.label}
                              tone={connectionPresentation.tone}
                              showDot={!connectionPresentation.isUnknown}
                              wrap
                            />
                          ) : (
                            'No disponible'
                          )}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="text-[var(--text-secondary)]">
                          Trabajo pendiente (PENDING + LEASED)
                        </dt>
                        <dd
                          data-testid="op-work-pending"
                          className="font-bold tabular-nums text-[var(--text-primary)]"
                        >
                          {pendingWorkDisplay}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="text-[var(--text-secondary)]">Interruptor local</dt>
                        <dd data-testid="op-stopped">
                          <CompactTag
                            label={integrationSnapshot.stopped ? 'Corte activo' : 'No activo'}
                            tone={integrationSnapshot.stopped ? 'danger' : 'neutral'}
                            showDot={integrationSnapshot.stopped}
                          />
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="text-[var(--text-secondary)]">Receptor</dt>
                        <dd>
                          <CompactTag label="Deshabilitado" tone="neutral" />
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="text-[var(--text-secondary)]">Integración comercial</dt>
                        <dd>
                          <CompactTag label="Deshabilitada" tone="neutral" />
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="text-[var(--text-secondary)]">Automatización</dt>
                        <dd>
                          <CompactTag label="Deshabilitada" tone="neutral" />
                        </dd>
                      </div>
                    </dl>

                    {connectionPresentation ? (
                      <p className="mt-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {connectionPresentation.note} No acredita actividad en vivo ni garantiza
                        disponibilidad actual.
                      </p>
                    ) : null}
                  </section>

                  <section
                    aria-label="Incidencias globales de la instantánea"
                    className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                      <div>
                        <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                          Incidencias de la instantánea
                        </h2>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                          Ámbito global · sin filtro temporal
                        </p>
                      </div>
                      <Link
                        href="/integracion/mercadolibre?vista=monitoreo"
                        className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                      >
                        Ver monitoreo →
                      </Link>
                    </div>

                    {integrationSnapshot.alerts.length === 0 ? (
                      <div className="mt-3 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs">
                        <p className="font-semibold text-[var(--text-primary)]">
                          Sin alertas registradas en la instantánea.
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                          No acredita disponibilidad en vivo ni garantiza que todo el sistema opere
                          sin incidencias fuera de esta lectura.
                        </p>
                      </div>
                    ) : (
                      <ul className="mt-3 space-y-2" data-testid="op-alerts-list">
                        {integrationSnapshot.alerts.map((code, idx) => {
                          const info = getSnapshotAlertPresentation(code);
                          return (
                            <li
                              key={`${info.code}-${idx}`}
                              className="rounded-[7px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <strong className="font-semibold text-[var(--text-primary)]">
                                  {info.title}
                                </strong>
                                <span className="rounded bg-[var(--tag-warning-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--tag-warning-ink)]">
                                  {info.code}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                                {info.description}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                </>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
