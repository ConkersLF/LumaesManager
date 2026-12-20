'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type {
  ApiAuditComponent,
  ApiUsageClassification,
  ApiUsageLimit,
  ApiUsageMethod,
  ApiUsagePreset,
  ApiUsageReport,
} from '@lumaes/contracts';
import {
  API_USAGE_CLASSIFICATION_OPTIONS,
  API_USAGE_COMPONENT_OPTIONS,
  API_USAGE_PRESET_OPTIONS,
  buildApiUsageQueryUrl,
  EMPTY_API_USAGE_FILTER_DRAFT,
  fetchAdminApiUsageReport,
  formatLatencyMs,
  getClassificationTone,
  sanitizeUiEndpoint,
  type ApiUsageFilterDraft,
} from '../lib/api-usage-monitor';
import type { ContractSalesError } from '../lib/contract-sales';
import { formatMexicoDateTime, formatMexicoShortTime } from '../lib/format';
import { ApiUsageCharts } from './ApiUsageCharts';
import { CompactTag } from './StatusBadges';

function usageErrorHeading(err: ContractSalesError): string {
  switch (err.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Acceso denegado';
    case 'parameters':
      return 'Filtros de consulta inválidos';
    case 'not_found':
      return 'Ruta de consumo no disponible';
    case 'method_not_allowed':
      return 'Operación de solo lectura';
    case 'timeout':
      return 'Tiempo de espera agotado';
    case 'contract_error':
      return 'Respuesta de consumo no verificable';
    default:
      return 'Monitor de consumo no disponible';
  }
}

export function ApiUsageMonitorClient({
  contractMonitorEnabled,
  refreshSignal,
  onLoadingChange,
}: {
  contractMonitorEnabled: boolean;
  refreshSignal: number;
  onLoadingChange: (loading: boolean) => void;
}) {
  const [draft, setDraft] = useState<ApiUsageFilterDraft>(EMPTY_API_USAGE_FILTER_DRAFT);
  const [applied, setApplied] = useState<ApiUsageFilterDraft>(EMPTY_API_USAGE_FILTER_DRAFT);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [report, setReport] = useState<ApiUsageReport | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(contractMonitorEnabled);
  const [errorState, setErrorState] = useState<ContractSalesError | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef<number>(0);
  const skipInitialSignalRef = useRef<boolean>(true);
  const errorHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const loadUsage = useCallback(
    async (target: ApiUsageFilterDraft) => {
      if (!contractMonitorEnabled) return;
      const built = buildApiUsageQueryUrl(target);
      if (!built.ok) {
        setValidationError(built.message);
        return;
      }

      setValidationError(null);
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++seqRef.current;

      setIsLoading(true);
      setErrorState(null);

      const res = await fetchAdminApiUsageReport(built.url, controller.signal);
      if (seq !== seqRef.current) return;

      if (!res.ok) {
        if ('aborted' in res) return;
        setIsLoading(false);
        setReport(null);
        setErrorState(res.error);
        setAnnouncement(res.error.message);
        window.requestAnimationFrame(() => errorHeadingRef.current?.focus());
        return;
      }

      setErrorState(null);
      setReport(res.data);
      setIsLoading(false);
      setAnnouncement('Consumo API actualizado en modo informativo.');
    },
    [contractMonitorEnabled],
  );

  useEffect(() => {
    onLoadingChange(isLoading);
  }, [isLoading, onLoadingChange]);

  useEffect(() => {
    if (!contractMonitorEnabled) return;
    void loadUsage(applied);
    return () => abortRef.current?.abort();
  }, [contractMonitorEnabled, applied, loadUsage]);

  useEffect(() => {
    if (skipInitialSignalRef.current) {
      skipInitialSignalRef.current = false;
      return;
    }
    void loadUsage(applied);
  }, [refreshSignal, applied, loadUsage]);

  function applyPreset(preset: ApiUsagePreset) {
    const next: ApiUsageFilterDraft = {
      ...draft,
      preset,
      page: 1,
      fromYmd: preset === 'custom' ? draft.fromYmd : '',
      toYmd: preset === 'custom' ? draft.toYmd : '',
    };
    setDraft(next);
    if (preset !== 'custom') {
      setValidationError(null);
      setApplied(next);
    }
  }

  function handleApplyFilters(e: FormEvent) {
    e.preventDefault();
    const next = { ...draft, page: 1 };
    const built = buildApiUsageQueryUrl(next);
    if (!built.ok) {
      setValidationError(built.message);
      return;
    }
    setValidationError(null);
    setDraft(next);
    setApplied(next);
  }

  function handleClearFilters() {
    setDraft(EMPTY_API_USAGE_FILTER_DRAFT);
    setValidationError(null);
    setApplied(EMPTY_API_USAGE_FILTER_DRAFT);
  }

  function changePage(nextPage: number) {
    const next = { ...applied, page: nextPage };
    setDraft(next);
    setApplied(next);
  }

  function changeLimit(nextLimit: ApiUsageLimit) {
    const next = { ...applied, limit: nextLimit, page: 1 };
    setDraft(next);
    setApplied(next);
  }

  const totalPages = report
    ? Math.max(1, Math.ceil(report.events.total / report.events.limit))
    : 1;

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Franja informativa de seguridad y datos sintéticos */}
      <section
        aria-label="Aviso de modo informativo de consumo API"
        className="flex flex-col gap-1.5 rounded-[9px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--bg-surface)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <CompactTag label="Solo informativo · Solo lectura" tone="warning" showDot />
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
            Datos sintéticos de laboratorio (lumaes_test)
          </span>
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
            Cero operaciones comerciales · Zona America/Mexico_City
          </span>
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">
          Entorno comercial real intacto · Sin llamadas a Mercado Libre
        </p>
      </section>

      {!contractMonitorEnabled ? (
        <section
          role="alert"
          className="space-y-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center"
        >
          <CompactTag label="Ámbito privado requerido" tone="warning" showDot />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Monitor de consumo API no disponible en este perfil
          </h2>
          <p className="mx-auto max-w-xl text-xs text-[var(--text-secondary)] sm:text-sm">
            Esta vista solo opera en el entorno privado de pruebas autorizado con sesión de
            propietario y base aislada.
          </p>
        </section>
      ) : errorState ? (
        <section
          role="alert"
          className="space-y-2.5 rounded-[9px] border border-rose-700/30 bg-[var(--tag-danger-bg)] p-5 text-[var(--tag-danger-ink)]"
        >
          <h2 ref={errorHeadingRef} tabIndex={-1} className="text-sm font-bold sm:text-base">
            {usageErrorHeading(errorState)}
          </h2>
          <p className="text-xs sm:text-sm">{errorState.message}</p>
          <div>
            <button
              type="button"
              onClick={() => void loadUsage(applied)}
              className="min-h-[40px] rounded-[7px] border border-current bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              Reintentar consulta
            </button>
          </div>
        </section>
      ) : null}

      {report ? (
        <>
          {/* Secciones 13 y 14: Estado de integración (solo lectura) y Límite del proveedor */}
          <section
            aria-labelledby="api-usage-posture-heading"
            className="grid grid-cols-1 gap-3 lg:grid-cols-3"
          >
            <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4 lg:col-span-2">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="api-usage-posture-heading"
                  className="text-xs font-bold text-[var(--text-primary)] sm:text-sm"
                >
                  Estado de integración (solo lectura)
                </h2>
                <CompactTag label={report.integrationState.mode} tone="warning" showDot />
              </div>
              <dl className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                  <dt className="text-[11px] text-[var(--text-secondary)]">Autorización</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                    {report.integrationState.authorized ? 'Autorizada' : 'Integración no autorizada'}
                  </dd>
                </div>
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                  <dt className="text-[11px] text-[var(--text-secondary)]">Custodia</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                    Ausencia de tokens custodiados ({report.integrationState.tokensCustodied})
                  </dd>
                </div>
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                  <dt className="text-[11px] text-[var(--text-secondary)]">Mediador de egreso</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                    Mediador detenido
                  </dd>
                </div>
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                  <dt className="text-[11px] text-[var(--text-secondary)]">Incidencia OAuth</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                    {report.integrationState.pendingOAuthIncident
                      ? `Pendiente (${report.integrationState.pendingOAuthIncident.code})`
                      : 'Sin incidencia activa'}
                  </dd>
                </div>
              </dl>
              {report.integrationState.pendingOAuthIncident ? (
                <p className="mt-2 text-[11px] text-[var(--tag-warning-ink)]">
                  {report.integrationState.pendingOAuthIncident.summary}
                </p>
              ) : null}
            </article>

            <article className="flex flex-col justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                    Cuota del proveedor
                  </h3>
                  <CompactTag label="No acreditado" tone="neutral" />
                </div>
                <p className="mt-2 text-sm font-bold text-[var(--text-primary)]">
                  {report.integrationState.providerQuota.message}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  No se muestran porcentajes ni cuotas disponibles estimadas mientras no existan
                  límites oficiales acreditados para esta aplicación.
                </p>
              </div>
              <p className="mt-2 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-secondary)]">
                {report.integrationState.dataNotice}
              </p>
            </article>
          </section>

          {/* Sección 9 y 11: Barra de filtros temporales y de eventos */}
          <section
            aria-label="Filtros temporales y de historial"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                    Distribución temporal y filtros
                  </h2>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Ventana activa: {report.filter.fromYmd} al {report.filter.toYmd} (
                    {report.timezone}) · Procesamiento UTC: {report.filter.fromUtc} →{' '}
                    {report.filter.toUtc}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Períodos predefinidos">
                {API_USAGE_PRESET_OPTIONS.map((opt) => {
                  const active = draft.preset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => applyPreset(opt.value)}
                      aria-pressed={active}
                      className={`min-h-[38px] rounded-[7px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleApplyFilters} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {draft.preset === 'custom' ? (
                  <>
                    <label className="flex flex-col gap-1 text-xs lg:col-span-2">
                      <span className="font-medium text-[var(--text-secondary)]">Desde (México)</span>
                      <input
                        type="date"
                        value={draft.fromYmd}
                        onChange={(e) => setDraft((d) => ({ ...d, fromYmd: e.target.value }))}
                        className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs lg:col-span-2">
                      <span className="font-medium text-[var(--text-secondary)]">Hasta (incl.)</span>
                      <input
                        type="date"
                        value={draft.toYmd}
                        onChange={(e) => setDraft((d) => ({ ...d, toYmd: e.target.value }))}
                        className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                  </>
                ) : null}

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Componente (detalle)</span>
                  <select
                    value={draft.component}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        component: e.target.value as '' | ApiAuditComponent,
                      }))
                    }
                    className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    {API_USAGE_COMPONENT_OPTIONS.map((o) => (
                      <option key={o.value || 'all'} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Clasificación</span>
                  <select
                    value={draft.classification}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        classification: e.target.value as '' | ApiUsageClassification,
                      }))
                    }
                    className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    {API_USAGE_CLASSIFICATION_OPTIONS.map((o) => (
                      <option key={o.value || 'all'} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Método</span>
                  <select
                    value={draft.method}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        method: e.target.value as '' | ApiUsageMethod,
                      }))
                    }
                    className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="">Todos</option>
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Código HTTP</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={3}
                    placeholder="p. ej. 200, 429"
                    value={draft.httpStatus}
                    onChange={(e) => setDraft((d) => ({ ...d, httpStatus: e.target.value }))}
                    className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  />
                </label>

                <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="min-h-[38px] rounded-[7px] bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
                  >
                    Aplicar filtros
                  </button>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    Limpiar
                  </button>
                </div>
              </form>

              {validationError ? (
                <p role="alert" className="text-xs font-semibold text-[var(--alert-danger-text)]">
                  {validationError}
                </p>
              ) : null}
            </div>
          </section>

          {/* Sección 8: Indicadores principales */}
          <section aria-labelledby="api-usage-kpis-heading" className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2
                id="api-usage-kpis-heading"
                className="text-sm font-bold text-[var(--text-primary)] sm:text-base"
              >
                Indicadores principales de consumo y salud
              </h2>
              <span className="text-[11px] text-[var(--text-secondary)]">
                Observaciones internas: {report.indicators.internalObservations} · Fallbacks:{' '}
                {report.indicators.fallbackCount}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Externas confirmadas
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
                  {report.indicators.confirmedExternal}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  egress_mediator con HTTP
                </p>
              </div>

              <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  HTTP exitosas (2xx)
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--accent-text)]">
                  {report.indicators.httpSuccess}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {report.indicators.httpSuccessWithLocalRejection} con rechazo local posterior
                </p>
              </div>

              <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Bloqueadas previas
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--num-amber)]">
                  {report.indicators.blocked}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Detenidas antes de salir
                </p>
              </div>

              <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Resultados inciertos
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--num-blue)]">
                  {report.indicators.uncertain}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Timeouts o fallo tras envío
                </p>
              </div>

              <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Errores HTTP (4xx/5xx)
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--num-red)]">
                  {report.indicators.httpErrors}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Auth 401: {report.indicators.authErrors} · 429: {report.indicators.rateLimitErrors}
                </p>
              </div>

              <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Permisos (ML vs. local)
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--num-red)]">
                  {report.indicators.permissionErrorsProvider} / {report.indicators.permissionErrorsLocal}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  403 proveedor · rechazos locales
                </p>
              </div>

              <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Errores proveedor (5xx)
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--num-red)]">
                  {report.indicators.providerErrors}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Errores locales totales: {report.indicators.localErrors}
                </p>
              </div>

              <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Latencias (Prom / Med / P95)
                </p>
                <p className="mt-1 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {formatLatencyMs(report.indicators.avgLatencyMs)}
                </p>
                <p className="text-[11px] tabular-nums text-[var(--text-secondary)]">
                  Med: {formatLatencyMs(report.indicators.medianLatencyMs)} · P95:{' '}
                  {formatLatencyMs(report.indicators.p95LatencyMs)}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="font-semibold text-[var(--text-primary)]">
                  Última operación observada:{' '}
                </span>
                {report.indicators.lastOperation ? (
                  <span className="text-[var(--text-secondary)]">
                    {formatMexicoDateTime(report.indicators.lastOperation.at, '—')} ·{' '}
                    <span className="font-mono">
                      {report.indicators.lastOperation.method}{' '}
                      {sanitizeUiEndpoint(report.indicators.lastOperation.normalizedPath)}
                    </span>{' '}
                    · {report.indicators.lastOperation.classificationLabel}
                  </span>
                ) : (
                  <span className="text-[var(--text-secondary)]">Sin actividad en el período</span>
                )}
              </div>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {report.indicators.reconciliationNote}
              </span>
            </div>
          </section>

          {/* Sección 10: Tabla agrupada por endpoint normalizado */}
          <section aria-labelledby="api-usage-endpoints-heading" className="space-y-2.5">
            <h2
              id="api-usage-endpoints-heading"
              className="text-sm font-bold text-[var(--text-primary)] sm:text-base"
            >
              Consumo por endpoint normalizado
            </h2>

            {report.byEndpoint.length === 0 ? (
              <div className="rounded-[9px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-center text-xs text-[var(--text-secondary)]">
                No hay consumo ni intentos registrados por endpoint en este rango.
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] md:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-secondary)]">
                        <th className="px-3 py-2.5">Endpoint</th>
                        <th className="px-3 py-2.5">Método</th>
                        <th className="px-3 py-2.5 text-right">Confirmadas</th>
                        <th className="px-3 py-2.5 text-right">Bloqueadas</th>
                        <th className="px-3 py-2.5 text-right">Inciertas</th>
                        <th className="px-3 py-2.5 text-right">Exitosas</th>
                        <th className="px-3 py-2.5 text-right">Errores HTTP</th>
                        <th className="px-3 py-2.5 text-right">Lat. prom.</th>
                        <th className="px-3 py-2.5 text-right">P95</th>
                        <th className="px-3 py-2.5">Última actividad</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {report.byEndpoint.map((ep) => (
                        <tr key={`${ep.method}:${ep.endpoint}`} className="hover:bg-[var(--bg-elevated)]">
                          <td className="px-3 py-2 font-mono font-semibold text-[var(--text-primary)]">
                            {sanitizeUiEndpoint(ep.endpoint)}
                          </td>
                          <td className="px-3 py-2 font-semibold text-[var(--text-secondary)]">
                            {ep.method}
                          </td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums text-[var(--text-primary)]">
                            {ep.confirmedExternal}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[var(--num-amber)]">
                            {ep.blocked}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[var(--num-blue)]">
                            {ep.uncertain}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[var(--accent-text)]">
                            {ep.httpSuccess}
                            {ep.localRejectionsAfter200 > 0
                              ? ` (${ep.localRejectionsAfter200} r.loc.)`
                              : ''}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[var(--num-red)]">
                            {ep.httpErrors}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[var(--text-secondary)]">
                            {formatLatencyMs(ep.avgLatencyMs)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[var(--text-secondary)]">
                            {formatLatencyMs(ep.p95LatencyMs)}
                          </td>
                          <td className="px-3 py-2 text-[var(--text-secondary)]">
                            {formatMexicoShortTime(ep.lastActivityAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Vista móvil adaptable para endpoints */}
                <div className="space-y-2 md:hidden">
                  {report.byEndpoint.map((ep) => (
                    <article
                      key={`m:${ep.method}:${ep.endpoint}`}
                      className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono font-bold text-[var(--text-primary)] [overflow-wrap:anywhere]">
                          {ep.method} {sanitizeUiEndpoint(ep.endpoint)}
                        </span>
                        <CompactTag label={`${ep.confirmedExternal} ext.`} tone="info" />
                      </div>
                      <dl className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                        <div>
                          <dt className="text-[var(--text-secondary)]">Exitosas</dt>
                          <dd className="font-semibold tabular-nums text-[var(--accent-text)]">
                            {ep.httpSuccess}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--text-secondary)]">HTTP Err.</dt>
                          <dd className="font-semibold tabular-nums text-[var(--num-red)]">
                            {ep.httpErrors}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--text-secondary)]">Blq / Inc</dt>
                          <dd className="font-semibold tabular-nums text-[var(--text-primary)]">
                            {ep.blocked} / {ep.uncertain}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--text-secondary)]">Prom.</dt>
                          <dd className="tabular-nums">{formatLatencyMs(ep.avgLatencyMs)}</dd>
                        </div>
                        <div>
                          <dt className="text-[var(--text-secondary)]">P95</dt>
                          <dd className="tabular-nums">{formatLatencyMs(ep.p95LatencyMs)}</dd>
                        </div>
                        <div>
                          <dt className="text-[var(--text-secondary)]">Última</dt>
                          <dd>{formatMexicoShortTime(ep.lastActivityAt)}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Sección 12: Gráficas */}
          <ApiUsageCharts report={report} />

          {/* Sección 11: Historial detallado paginado y filtrable */}
          <section aria-labelledby="api-usage-history-heading" className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="api-usage-history-heading"
                className="text-sm font-bold text-[var(--text-primary)] sm:text-base"
              >
                Historial detallado de eventos ({report.events.total})
              </h2>
              <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <span>Filas:</span>
                <select
                  aria-label="Tamaño de página del historial"
                  value={report.events.limit}
                  onChange={(e) => changeLimit(Number(e.target.value) as ApiUsageLimit)}
                  className="min-h-[34px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </label>
            </div>

            {report.events.rows.length === 0 ? (
              <div className="rounded-[9px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-center text-xs text-[var(--text-secondary)]">
                Sin eventos que coincidan con los filtros seleccionados.
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] xl:block">
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-secondary)]">
                        <th className="whitespace-nowrap px-2 py-2">Fecha (México)</th>
                        <th className="px-2 py-2">Operación</th>
                        <th className="px-2 py-2">Método</th>
                        <th className="px-2 py-2">Endpoint normalizado</th>
                        <th className="px-2 py-2">Componente</th>
                        <th className="px-2 py-2">Clasificación</th>
                        <th className="px-2 py-2 text-right">HTTP</th>
                        <th className="whitespace-nowrap px-2 py-2 text-right">Duración</th>
                        <th className="px-2 py-2 text-right">Int.</th>
                        <th className="px-2 py-2">Correlación</th>
                        <th className="px-2 py-2">Motivo / incidencia</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {report.events.rows.map((ev) => (
                        <tr key={ev.id} className="align-top hover:bg-[var(--bg-elevated)]">
                          <td className="whitespace-nowrap px-2 py-2 text-[var(--text-secondary)]">
                            {formatMexicoShortTime(ev.at)}
                          </td>
                          <td className="px-2 py-2 font-mono text-[var(--text-primary)] [overflow-wrap:anywhere]">
                            {ev.operation}
                          </td>
                          <td className="whitespace-nowrap px-2 py-2 font-semibold">{ev.method}</td>
                          <td className="max-w-[165px] px-2 py-2 font-mono text-[var(--text-primary)] [overflow-wrap:anywhere]">
                            {sanitizeUiEndpoint(ev.normalizedPath)}
                          </td>
                          <td className="max-w-[115px] px-2 py-2 font-mono text-[var(--text-secondary)] [overflow-wrap:anywhere]">
                            {ev.component}
                          </td>
                          <td className="px-2 py-2">
                            <CompactTag
                              label={ev.classificationLabel}
                              tone={getClassificationTone(ev.classification)}
                            />
                          </td>
                          <td className="whitespace-nowrap px-2 py-2 text-right font-semibold tabular-nums">
                            {ev.httpStatus ?? '—'}
                          </td>
                          <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">
                            {ev.durationMs} ms
                          </td>
                          <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{ev.attempt}</td>
                          <td className="max-w-[100px] px-2 py-2 font-mono text-[var(--text-secondary)] [overflow-wrap:anywhere]">
                            {ev.sanitizedCorrelation}
                          </td>
                          <td className="max-w-[160px] px-2 py-2 text-[var(--text-secondary)]">
                            {ev.reasonLabel ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Tarjetas responsivas para móvil y tableta */}
                <div className="space-y-2 xl:hidden">
                  {report.events.rows.map((ev) => (
                    <article
                      key={`card:${ev.id}`}
                      className="space-y-1.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]">
                          {ev.method} {sanitizeUiEndpoint(ev.normalizedPath)}
                        </span>
                        <CompactTag
                          label={ev.classificationLabel}
                          tone={getClassificationTone(ev.classification)}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {formatMexicoDateTime(ev.at, '—')} · {ev.operation} ·{' '}
                        <span className="font-mono">{ev.component}</span>
                      </p>
                      <p className="text-[11px] tabular-nums text-[var(--text-primary)]">
                        HTTP: {ev.httpStatus ?? 'Sin HTTP'} · Duración: {ev.durationMs} ms ·
                        Intento: {ev.attempt} · Corr: {ev.sanitizedCorrelation}
                      </p>
                      {ev.reasonLabel ? (
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Motivo: {ev.reasonLabel}
                        </p>
                      ) : null}
                    </article>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-[var(--text-secondary)]">
                    Página {report.events.page} de {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={report.events.page <= 1 || isLoading}
                      onClick={() => changePage(report.events.page - 1)}
                      className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-semibold text-[var(--text-primary)] disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={report.events.page >= totalPages || isLoading}
                      onClick={() => changePage(report.events.page + 1)}
                      className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-semibold text-[var(--text-primary)] disabled:opacity-40"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
