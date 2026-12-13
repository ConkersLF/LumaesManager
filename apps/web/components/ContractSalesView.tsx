'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { SalesList } from '@lumaes/contracts';
import {
  buildAdminSalesApiSearchParams,
  buildContractDetailHref,
  buildContractFilterChips,
  buildContractPageBrowserQuery,
  computePaginationBounds,
  CONTRACT_SALES_DEFAULT_LIMIT,
  CONTRACT_SALES_LIMIT_OPTIONS,
  countSecondaryContractFilters,
  EMPTY_CONTRACT_FILTERS,
  fetchAdminSales,
  formatContractMoney,
  getContractOrderStatusPresentation,
  getContractPaymentsSummary,
  getContractQualityPresentation,
  hasActiveContractFilters,
  validateContractFilterDraft,
  type ContractSaleRow,
  type ContractSalesError,
  type ContractSalesFilters,
  type ContractSalesLimit,
} from '../lib/contract-sales';
import { formatMexicoShortTime } from '../lib/format';
import { CompactTag } from './StatusBadges';

const KNOWN_ORDER_STATUS_OPTIONS = [
  { value: 'paid', label: 'Pagada (paid)' },
  { value: 'payment_required', label: 'Pago requerido (payment_required)' },
  { value: 'payment_in_process', label: 'Pago en proceso (payment_in_process)' },
  { value: 'cancelled', label: 'Cancelada (cancelled)' },
] as const;

const KNOWN_PAYMENT_STATUS_OPTIONS = [
  { value: 'approved', label: 'Aprobado (approved)' },
  { value: 'pending', label: 'Pendiente (pending)' },
  { value: 'rejected', label: 'Rechazado (rejected)' },
  { value: 'cancelled', label: 'Cancelado (cancelled)' },
  { value: 'in_process', label: 'En proceso (in_process)' },
  { value: 'refunded', label: 'Reembolsado (refunded)' },
  { value: 'charged_back', label: 'Contracargo (charged_back)' },
] as const;

function errorHeading(err: ContractSalesError): string {
  switch (err.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Acceso denegado';
    case 'not_found':
      return 'Consulta de contrato no disponible';
    case 'parameters':
      return 'Parámetros de consulta inválidos';
    case 'timeout':
      return 'Tiempo de espera agotado';
    case 'contract_error':
      return 'Respuesta de contrato no verificable';
    case 'method_not_allowed':
      return 'Operación no admitida';
    default:
      return 'No se pudieron consultar las ventas';
  }
}

export function ContractSalesView({
  initialFilters = EMPTY_CONTRACT_FILTERS,
  initialLimit = CONTRACT_SALES_DEFAULT_LIMIT,
  initialOffset = 0,
  initialShowMoreFilters,
  refreshSignal = 0,
  onLoadingChange,
}: {
  initialFilters?: ContractSalesFilters;
  initialLimit?: ContractSalesLimit;
  initialOffset?: number;
  initialShowMoreFilters?: boolean;
  refreshSignal?: number;
  onLoadingChange?: (loading: boolean) => void;
}) {
  const [appliedFilters, setAppliedFilters] = useState<ContractSalesFilters>(initialFilters);
  const [draftFilters, setDraftFilters] = useState<ContractSalesFilters>(initialFilters);
  const [limit, setLimit] = useState<ContractSalesLimit>(initialLimit);
  const [offset, setOffset] = useState<number>(initialOffset);

  const [data, setData] = useState<SalesList | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorState, setErrorState] = useState<ContractSalesError | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [copiedExternal, setCopiedExternal] = useState<string | null>(null);
  const [outOfRangeNotice, setOutOfRangeNotice] = useState<string | null>(null);
  const [showMoreFilters, setShowMoreFilters] = useState<boolean>(
    initialShowMoreFilters ?? countSecondaryContractFilters(initialFilters) > 0,
  );
  const [announcement, setAnnouncement] = useState<string>('');

  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef<number>(0);
  const rangeRecoveryAttemptedRef = useRef<boolean>(false);
  const skipFirstRefreshSignalRef = useRef<boolean>(true);
  const initialMountQueryRef = useRef({
    filters: initialFilters,
    limit: initialLimit,
    offset: initialOffset,
  });
  const latestQueryRef = useRef({
    filters: appliedFilters,
    limit,
    offset,
  });
  latestQueryRef.current = { filters: appliedFilters, limit, offset };
  const externalInputRef = useRef<HTMLInputElement | null>(null);
  const fromInputRef = useRef<HTMLInputElement | null>(null);
  const clearBtnRef = useRef<HTMLButtonElement | null>(null);
  const chipRegionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const qs = buildContractPageBrowserQuery(appliedFilters, limit, offset);
    window.history.replaceState(null, '', `/pedidos?${qs}`);
  }, [appliedFilters, limit, offset]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const executeQuery = useCallback(
    async (
      nextFilters: ContractSalesFilters,
      nextLimit: ContractSalesLimit,
      nextOffset: number,
      isRecoveryRetry = false,
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++reqSeqRef.current;

      setIsLoading(true);
      setOutOfRangeNotice(null);
      if (!isRecoveryRetry) {
        rangeRecoveryAttemptedRef.current = false;
      }

      const apiParams = buildAdminSalesApiSearchParams(
        nextFilters,
        nextLimit,
        nextOffset,
      );
      const result = await fetchAdminSales(apiParams, controller.signal);

      if (seq !== reqSeqRef.current) return;

      if (!result.ok) {
        if ('aborted' in result) return;
        setIsLoading(false);
        setErrorState(result.error);
        if (result.error.clearStaleData) {
          setData(null);
        }
        setAnnouncement(result.error.message);
        return;
      }

      const payload = result.data;
      const bounds = computePaginationBounds({
        limit: payload.limit,
        offset: payload.offset,
        total: payload.total,
        rowCount: payload.rows.length,
      });

      if (
        bounds.suggestedRecoveryOffset !== null &&
        !rangeRecoveryAttemptedRef.current
      ) {
        rangeRecoveryAttemptedRef.current = true;
        const recoveredOffset = bounds.suggestedRecoveryOffset;
        setOffset(recoveredOffset);
        setOutOfRangeNotice(
          'El total de órdenes se redujo; se ajustó automáticamente la página al último rango disponible.',
        );
        void executeQuery(nextFilters, nextLimit, recoveredOffset, true);
        return;
      }

      setErrorState(null);
      setData(payload);
      setIsLoading(false);
      setAnnouncement(
        `Mostrando ${payload.rows.length} de ${payload.total} órdenes filtradas.`,
      );
    },
    [],
  );

  useEffect(() => {
    onLoadingChange?.(isLoading);
  }, [isLoading, onLoadingChange]);

  useEffect(() => {
    const initial = initialMountQueryRef.current;
    void executeQuery(initial.filters, initial.limit, initial.offset);
  }, [executeQuery]);

  useEffect(() => {
    if (skipFirstRefreshSignalRef.current) {
      skipFirstRefreshSignalRef.current = false;
      return;
    }
    const current = latestQueryRef.current;
    void executeQuery(current.filters, current.limit, current.offset);
  }, [refreshSignal, executeQuery]);

  function applyDraftFilters(
    candidateDraft: ContractSalesFilters,
    nextLimit: ContractSalesLimit = limit,
    nextOffset = 0,
  ) {
    const check = validateContractFilterDraft(candidateDraft);
    if (!check.valid) {
      setValidationError(check.message);
      if (check.field === 'external') {
        externalInputRef.current?.focus();
      } else if (check.field === 'from' || check.field === 'to') {
        setShowMoreFilters(true);
        fromInputRef.current?.focus();
      }
      return;
    }

    setValidationError(null);
    setDraftFilters(check.normalized);
    setAppliedFilters(check.normalized);
    setLimit(nextLimit);
    setOffset(nextOffset);
    void executeQuery(check.normalized, nextLimit, nextOffset);
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    applyDraftFilters(draftFilters, limit, 0);
  }

  function handleClearFilters() {
    setValidationError(null);
    setDraftFilters(EMPTY_CONTRACT_FILTERS);
    setAppliedFilters(EMPTY_CONTRACT_FILTERS);
    setOffset(0);
    void executeQuery(EMPTY_CONTRACT_FILTERS, limit, 0);
  }

  function handleRemoveChip(key: keyof ContractSalesFilters, idx: number) {
    const nextFilters: ContractSalesFilters = { ...appliedFilters, [key]: '' };
    const remaining = buildContractFilterChips(nextFilters);
    setValidationError(null);
    setDraftFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setOffset(0);
    void executeQuery(nextFilters, limit, 0);

    window.requestAnimationFrame(() => {
      if (remaining.length === 0) {
        clearBtnRef.current?.focus();
        return;
      }
      const btns = chipRegionRef.current?.querySelectorAll<HTMLButtonElement>(
        'button[data-contract-chip]',
      );
      if (btns && btns.length > 0) {
        btns[Math.min(idx, btns.length - 1)]?.focus();
      }
    });
  }

  async function handleCopyExternal(external: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(external);
        setCopiedExternal(external);
        setAnnouncement(`Identificador ${external} copiado.`);
        window.setTimeout(() => {
          setCopiedExternal((prev) => (prev === external ? null : prev));
        }, 1600);
      }
    } catch {
      /* El texto permanece seleccionable en la fila si el portapapeles no está disponible */
    }
  }

  const activeChips = useMemo(
    () => buildContractFilterChips(appliedFilters),
    [appliedFilters],
  );
  const secondaryActiveCount = useMemo(
    () => countSecondaryContractFilters(appliedFilters),
    [appliedFilters],
  );
  const hasFilters = useMemo(
    () => hasActiveContractFilters(appliedFilters),
    [appliedFilters],
  );

  const currentBrowserQuery = useMemo(
    () => buildContractPageBrowserQuery(appliedFilters, limit, offset),
    [appliedFilters, limit, offset],
  );

  const bounds = useMemo(
    () =>
      data
        ? computePaginationBounds({
            limit: data.limit,
            offset: data.offset,
            total: data.total,
            rowCount: data.rows.length,
          })
        : null,
    [data],
  );

  const isStaleAfterError = errorState !== null && data !== null;
  const customStatusInDraft =
    draftFilters.status &&
    !KNOWN_ORDER_STATUS_OPTIONS.some((o) => o.value === draftFilters.status)
      ? draftFilters.status
      : null;
  const customPaymentInDraft =
    draftFilters.payment &&
    !KNOWN_PAYMENT_STATUS_OPTIONS.some((o) => o.value === draftFilters.payment)
      ? draftFilters.payment
      : null;

  return (
    <div className="space-y-3 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Band permanente de seguridad y naturaleza ficticia */}
      <section
        aria-label="Advertencia de contrato de prueba"
        className="flex flex-col gap-1.5 rounded-[9px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--bg-surface)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <CompactTag label="Solo lectura" tone="warning" showDot />
          <strong className="font-semibold text-[var(--text-primary)]">
            Contrato de prueba
          </strong>
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            Testing
          </span>
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            Comercial deshabilitado
          </span>
        </div>

        <p className="text-[11px] text-[var(--text-secondary)] sm:text-xs">
          Proyecciones sintéticas locales sin cuenta vinculada, mensajería ni sincronización externa.
        </p>
      </section>

      {/* Tarjeta principal: Filtros + Resultados + Paginación */}
      <section
        aria-label="Ventas registradas de contrato"
        className="overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-3 sm:px-4">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
              Ventas registradas
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Una fila por orden · paquetes y envíos pueden compartirse entre órdenes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isStaleAfterError ? (
              <CompactTag label="Lectura previa no vigente" tone="warning" showDot />
            ) : data ? (
              <CompactTag label={`Fuente: ${data.source}`} tone="neutral" />
            ) : (
              <CompactTag label="Fuente: contract" tone="neutral" />
            )}
          </div>
        </header>

        {/* Barra de filtros */}
        <form onSubmit={handleFormSubmit} className="space-y-2.5 border-b border-[var(--border-subtle)] p-3.5 sm:p-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(190px,1.45fr)_minmax(145px,1fr)_minmax(155px,1fr)_auto_auto] lg:items-end">
            <div className="min-w-0 sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="contract-external"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Identificador exacto
              </label>
              <input
                ref={externalInputRef}
                id="contract-external"
                type="text"
                inputMode="numeric"
                maxLength={30}
                value={draftFilters.external}
                onChange={(e) => {
                  setValidationError(null);
                  setDraftFilters((prev) => ({ ...prev, external: e.target.value }));
                }}
                placeholder="Ej. 9007199254740993123"
                className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none sm:h-[40px] md:text-sm"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="contract-status"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Estado de la orden
              </label>
              <select
                id="contract-status"
                value={draftFilters.status}
                onChange={(e) => {
                  const nextDraft = { ...draftFilters, status: e.target.value };
                  setDraftFilters(nextDraft);
                  applyDraftFilters(nextDraft, limit, 0);
                }}
                className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[14px] text-[var(--text-primary)] hover:border-[var(--border-strong)] sm:h-[40px]"
              >
                <option value="">Todos</option>
                {KNOWN_ORDER_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {customStatusInDraft ? (
                  <option value={customStatusInDraft}>{customStatusInDraft}</option>
                ) : null}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="contract-payment"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Estado de algún pago
              </label>
              <select
                id="contract-payment"
                value={draftFilters.payment}
                onChange={(e) => {
                  const nextDraft = { ...draftFilters, payment: e.target.value };
                  setDraftFilters(nextDraft);
                  applyDraftFilters(nextDraft, limit, 0);
                }}
                className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[14px] text-[var(--text-primary)] hover:border-[var(--border-strong)] sm:h-[40px]"
              >
                <option value="">Todos</option>
                {KNOWN_PAYMENT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {customPaymentInDraft ? (
                  <option value={customPaymentInDraft}>{customPaymentInDraft}</option>
                ) : null}
              </select>
            </div>

            <button
              type="button"
              aria-expanded={showMoreFilters}
              aria-controls="contract-extra-filters"
              onClick={() => setShowMoreFilters((prev) => !prev)}
              className={`inline-flex h-[44px] items-center justify-center rounded-[7px] border px-3 text-xs font-medium whitespace-nowrap transition-colors sm:h-[40px] sm:text-sm ${
                showMoreFilters || secondaryActiveCount > 0
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]'
              }`}
            >
              {secondaryActiveCount > 0
                ? `Más filtros (${secondaryActiveCount})`
                : 'Más filtros'}
            </button>

            <button
              type="submit"
              className="inline-flex h-[44px] items-center justify-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] whitespace-nowrap transition-colors hover:bg-[var(--accent-hover)] sm:h-[40px] sm:text-sm"
            >
              Buscar
            </button>
          </div>

          {showMoreFilters ? (
            <div
              id="contract-extra-filters"
              className="grid grid-cols-1 gap-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="min-w-0">
                <label
                  htmlFor="contract-review"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Revisión
                </label>
                <select
                  id="contract-review"
                  value={draftFilters.review}
                  onChange={(e) => {
                    const nextDraft = {
                      ...draftFilters,
                      review: e.target.value as '' | 'true' | 'false',
                    };
                    setDraftFilters(nextDraft);
                    applyDraftFilters(nextDraft, limit, 0);
                  }}
                  className="h-[40px] w-full min-w-0 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] sm:text-sm"
                >
                  <option value="">Todas</option>
                  <option value="true">Requiere revisión</option>
                  <option value="false">Sin revisión</option>
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="contract-incomplete"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Calidad de datos
                </label>
                <select
                  id="contract-incomplete"
                  value={draftFilters.incomplete}
                  onChange={(e) => {
                    const nextDraft = {
                      ...draftFilters,
                      incomplete: e.target.value as '' | 'true' | 'false',
                    };
                    setDraftFilters(nextDraft);
                    applyDraftFilters(nextDraft, limit, 0);
                  }}
                  className="h-[40px] w-full min-w-0 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] sm:text-sm"
                >
                  <option value="">Todas</option>
                  <option value="true">Incompleta / desconocida</option>
                  <option value="false">Válida</option>
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="contract-from"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Observada desde
                </label>
                <input
                  ref={fromInputRef}
                  id="contract-from"
                  type="date"
                  value={draftFilters.from}
                  onChange={(e) => {
                    setValidationError(null);
                    setDraftFilters((prev) => ({ ...prev, from: e.target.value }));
                  }}
                  className="h-[40px] w-full min-w-0 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] sm:text-sm"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="contract-to"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Observada hasta (incl.)
                </label>
                <input
                  id="contract-to"
                  type="date"
                  value={draftFilters.to}
                  onChange={(e) => {
                    setValidationError(null);
                    setDraftFilters((prev) => ({ ...prev, to: e.target.value }));
                  }}
                  className="h-[40px] w-full min-w-0 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)] sm:text-sm"
                />
              </div>
            </div>
          ) : null}

          {validationError ? (
            <div
              role="alert"
              className="rounded-[7px] border border-rose-700/35 bg-[var(--tag-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--tag-danger-ink)]"
            >
              {validationError}
            </div>
          ) : null}

          {activeChips.length > 0 ? (
            <div
              ref={chipRegionRef}
              role="region"
              aria-label="Filtros activos de contrato"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Filtros activos:
              </span>
              {activeChips.map((chip, idx) => (
                <button
                  key={chip.key}
                  type="button"
                  data-contract-chip={chip.key}
                  aria-label={`Quitar filtro ${chip.label}`}
                  onClick={() => handleRemoveChip(chip.key, idx)}
                  className="inline-flex min-h-[36px] max-w-full items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-3 py-1 text-left text-xs font-medium text-[var(--accent-soft-ink)] hover:border-[var(--accent)] md:min-h-[30px]"
                >
                  <span className="break-words [overflow-wrap:anywhere]">{chip.label}</span>
                  <strong aria-hidden="true" className="shrink-0 text-sm leading-none">
                    ×
                  </strong>
                </button>
              ))}
              <button
                type="button"
                onClick={handleClearFilters}
                className="min-h-[36px] px-2 text-xs font-semibold text-[var(--accent-text)] hover:underline md:min-h-[30px]"
              >
                Limpiar todo
              </button>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span>
              Período por observación local (America/Mexico_City), no fecha de compra. Orden fijo: observación descendente.
            </span>
            <button
              ref={clearBtnRef}
              type="button"
              onClick={handleClearFilters}
              className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              Limpiar
            </button>
          </div>
        </form>

        {/* Aviso si una actualización falló conservando la lectura previa */}
        {isStaleAfterError && errorState ? (
          <div
            role="alert"
            className="flex flex-col gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--tag-danger-bg)] px-4 py-3 text-xs text-[var(--tag-danger-ink)] sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <strong className="font-semibold">{errorHeading(errorState)}:</strong>{' '}
              <span>
                {errorState.message} Se muestra la lectura anterior únicamente como referencia no vigente.
              </span>
            </div>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void executeQuery(appliedFilters, limit, offset)}
              className="min-h-[40px] shrink-0 rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--tag-danger-ink)] hover:opacity-90 disabled:opacity-60"
            >
              {isLoading ? 'Consultando…' : 'Reintentar consulta'}
            </button>
          </div>
        ) : null}

        {/* Aviso si al refrescar el offset quedó fuera del total reducido */}
        {outOfRangeNotice ? (
          <div
            role="status"
            className="border-b border-[var(--border-subtle)] bg-[var(--tag-info-bg)] px-4 py-2.5 text-xs font-medium text-[var(--tag-info-ink)]"
          >
            {outOfRangeNotice}
          </div>
        ) : null}

        {/* Contenido principal: Carga inicial / Error sin datos / Vacío / Tabla+Tarjetas */}
        {isLoading && !data && !errorState ? (
          <div
            aria-busy="true"
            aria-label="Cargando ventas de contrato"
            className="space-y-3 p-5"
          >
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Consultando ventas proyectadas de contrato…
            </p>
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-12 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : errorState && !data ? (
          <div role="alert" className="space-y-3 p-6 text-center sm:p-8">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {errorHeading(errorState)}
            </h3>
            <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
              {errorState.message}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              {errorState.needsLogin ? (
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:text-sm"
                >
                  Ir a iniciar sesión
                </Link>
              ) : (
                <>
                  {errorState.kind === 'parameters' && hasFilters ? (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="min-h-[44px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
                    >
                      Limpiar filtros
                    </button>
                  ) : null}
                  {errorState.kind !== 'forbidden' && errorState.kind !== 'method_not_allowed' ? (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => void executeQuery(appliedFilters, limit, offset)}
                      className="min-h-[44px] rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:text-sm"
                    >
                      {isLoading ? 'Consultando…' : 'Reintentar consulta'}
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </div>
        ) : data && data.rows.length === 0 ? (
          <div className="space-y-3 p-6 text-center sm:p-8">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {hasFilters ? 'No hay coincidencias' : 'No hay ventas registradas'}
            </h3>
            <p className="mx-auto max-w-lg text-xs text-[var(--text-secondary)] sm:text-sm">
              {hasFilters
                ? 'Ninguna orden del contrato coincide con los filtros aplicados. Ajusta criterios o limpia los filtros activos.'
                : 'El contrato de prueba no contiene órdenes persistidas en este momento.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              {hasFilters ? (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="min-h-[44px] rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:text-sm"
                >
                  Limpiar filtros
                </button>
              ) : null}
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void executeQuery(appliedFilters, limit, offset)}
                className="min-h-[44px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60 sm:text-sm"
              >
                {isLoading ? 'Consultando…' : 'Actualizar consulta'}
              </button>
            </div>
          </div>
        ) : data && bounds ? (
          <div>
            {/* Escritorio / Portátil (>= 1024px): tabla compacta */}
            <div className="hidden lg:block">
              <table className="w-full table-fixed border-collapse text-left text-[13px]">
                <colgroup>
                  <col className="w-[24%] xl:w-[22%]" />
                  <col className="w-[14%] xl:w-[13%]" />
                  <col className="w-[14%] xl:w-[13%]" />
                  <col className="w-[10%] xl:w-[9%]" />
                  <col className="hidden xl:table-column xl:w-[13%]" />
                  <col className="w-[12%] xl:w-[11%]" />
                  <col className="w-[18%] xl:w-[13%]" />
                  <col className="w-[8%] xl:w-[6%]" />
                </colgroup>
                <thead>
                  <tr className="bg-[var(--bg-elevated)] text-[11px] font-semibold tracking-[0.02em] text-[var(--text-secondary)]">
                    <th className="px-3 py-2.5 xl:px-4">Orden / observación</th>
                    <th className="px-2.5 py-2.5">Estado de orden</th>
                    <th className="px-2.5 py-2.5">Pago registrado</th>
                    <th className="px-2.5 py-2.5">Líneas / unidades</th>
                    <th className="hidden px-2.5 py-2.5 xl:table-cell">
                      Paquete / envío
                    </th>
                    <th className="px-2.5 py-2.5">Total de orden</th>
                    <th className="px-2.5 py-2.5">Revisión / calidad</th>
                    <th className="px-3 py-2.5 text-right xl:px-4">Ver</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {data.rows.map((row) => {
                    const orderMeta = getContractOrderStatusPresentation(row.status);
                    const paymentSummary = getContractPaymentsSummary(row.payments);
                    const money = formatContractMoney(row.total, row.currency);
                    const quality = getContractQualityPresentation(row.quality);
                    const detailHref = buildContractDetailHref(
                      row.external,
                      currentBrowserQuery,
                    );

                    return (
                      <FragmentRow
                        key={row.external}
                        row={row}
                        orderMeta={orderMeta}
                        paymentSummary={paymentSummary}
                        money={money}
                        quality={quality}
                        detailHref={detailHref}
                        isCopied={copiedExternal === row.external}
                        onCopy={() => void handleCopyExternal(row.external)}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tableta y Móvil (< 1024px): tarjetas responsivas sin scroll horizontal */}
            <div className="divide-y divide-[var(--border-subtle)] lg:hidden">
              {data.rows.map((row) => {
                const orderMeta = getContractOrderStatusPresentation(row.status);
                const paymentSummary = getContractPaymentsSummary(row.payments);
                const money = formatContractMoney(row.total, row.currency);
                const quality = getContractQualityPresentation(row.quality);
                const detailHref = buildContractDetailHref(
                  row.external,
                  currentBrowserQuery,
                );

                return (
                  <article
                    key={row.external}
                    className={`min-w-0 p-3.5 sm:p-4 ${
                      row.reconcile
                        ? 'border-l-[3px] border-l-[var(--lumaes-orange)]'
                        : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="break-all font-mono text-sm font-bold tabular-nums text-[var(--accent-text)]">
                            {row.external}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyExternal(row.external)}
                            aria-label={`Copiar identificador ${row.external}`}
                            className="inline-flex min-h-[26px] items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)]"
                          >
                            {copiedExternal === row.external ? 'Copiado' : 'Copiar'}
                          </button>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          Obs. {formatMexicoShortTime(row.observed)}
                        </p>
                      </div>

                      <div className="text-right">
                        <strong className="block text-sm font-bold tabular-nums text-[var(--text-primary)]">
                          {money.primary}
                        </strong>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {money.secondary}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="block text-[11px] text-[var(--text-secondary)]">
                          Estado de orden
                        </span>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1">
                          <CompactTag
                            label={orderMeta.label}
                            tone={orderMeta.tone}
                            showDot
                            wrap={orderMeta.isUnknown}
                          />
                          {orderMeta.isUnknown ? (
                            <span className="text-[11px] text-[var(--text-secondary)]">
                              No reconocido
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="min-w-0">
                        <span className="block text-[11px] text-[var(--text-secondary)]">
                          Pago registrado
                        </span>
                        <div className="mt-0.5 space-y-0.5">
                          <CompactTag
                            label={paymentSummary.badgeLabel}
                            tone={paymentSummary.tone}
                            showDot
                            wrap={paymentSummary.isUnknown}
                          />
                          {paymentSummary.sublabel ? (
                            <p className="break-words [overflow-wrap:anywhere] text-[11px] text-[var(--text-secondary)]">
                              {paymentSummary.sublabel}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="min-w-0">
                        <span className="block text-[11px] text-[var(--text-secondary)]">
                          Líneas / unidades
                        </span>
                        <strong className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                          {row.lineCount} / {row.units !== null ? row.units : 'No disponible'}
                        </strong>
                      </div>

                      <div className="min-w-0">
                        <span className="block text-[11px] text-[var(--text-secondary)]">
                          Paquete / envío
                        </span>
                        <p className="break-words [overflow-wrap:anywhere] text-xs text-[var(--text-primary)]">
                          {row.pack ? `Paq. ${row.pack}` : 'Sin referencia'}
                        </p>
                        <p className="break-words [overflow-wrap:anywhere] text-[11px] text-[var(--text-secondary)]">
                          {row.shipment ? `Envío ${row.shipment}` : 'Sin ref. de envío'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <CompactTag
                          label={row.reconcile ? 'Por revisar' : 'Sin revisión'}
                          tone={row.reconcile ? 'warning' : 'neutral'}
                          showDot
                        />
                        <p
                          className={`text-[11px] ${
                            quality.isAlert
                              ? 'font-medium text-[var(--alert-warning-text)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {quality.label}
                        </p>
                      </div>

                      <Link
                        href={detailHref}
                        aria-label={`Ver detalle de orden ${row.external}`}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--accent-text)] hover:border-[var(--accent)]"
                      >
                        Ver
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {bounds.blockedByMaxOffset ? (
              <div
                role="status"
                className="border-t border-[var(--border-subtle)] bg-[var(--tag-warning-bg)] px-4 py-2.5 text-xs font-medium text-[var(--tag-warning-ink)]"
              >
                Se alcanzó el límite máximo de paginación (offset 10,000). Acota el período de observación o aplica filtros adicionales para consultar registros anteriores.
              </div>
            ) : null}

            {/* Paginación backend */}
            <footer className="flex flex-col gap-2.5 border-t border-[var(--border-subtle)] px-3.5 py-3 text-xs text-[var(--text-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-4">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="font-semibold text-[var(--text-primary)]">
                  {bounds.startIndex}–{bounds.endIndex} de {data.total}{' '}
                  {data.total === 1 ? 'orden filtrada' : 'órdenes filtradas'}
                </strong>
                {isLoading ? <span>· actualizando…</span> : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5">
                  <span>Por página</span>
                  <select
                    aria-label="Órdenes por página"
                    disabled={isLoading}
                    value={limit}
                    onChange={(e) => {
                      const nextLimit = Number(e.target.value) as ContractSalesLimit;
                      setLimit(nextLimit);
                      setOffset(0);
                      void executeQuery(appliedFilters, nextLimit, 0);
                    }}
                    className="h-[38px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-60"
                  >
                    {CONTRACT_SALES_LIMIT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  disabled={!bounds.hasPrev || isLoading}
                  onClick={() => {
                    const nextOffset = Math.max(0, offset - limit);
                    setOffset(nextOffset);
                    void executeQuery(appliedFilters, limit, nextOffset);
                  }}
                  className="min-h-[40px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[36px]"
                >
                  ← Anterior
                </button>

                <button
                  type="button"
                  disabled={!bounds.hasNext || isLoading}
                  onClick={() => {
                    const nextOffset = offset + data.rows.length;
                    setOffset(nextOffset);
                    void executeQuery(appliedFilters, limit, nextOffset);
                  }}
                  className="min-h-[40px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[36px]"
                >
                  Siguiente →
                </button>
              </div>
            </footer>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function FragmentRow({
  row,
  orderMeta,
  paymentSummary,
  money,
  quality,
  detailHref,
  isCopied,
  onCopy,
}: {
  row: ContractSaleRow;
  orderMeta: ReturnType<typeof getContractOrderStatusPresentation>;
  paymentSummary: ReturnType<typeof getContractPaymentsSummary>;
  money: ReturnType<typeof formatContractMoney>;
  quality: ReturnType<typeof getContractQualityPresentation>;
  detailHref: string;
  isCopied: boolean;
  onCopy: () => void;
}) {
  return (
    <tr
      className={`transition-colors hover:bg-[var(--bg-elevated)] ${
        row.reconcile
          ? 'border-l-[3px] border-l-[var(--lumaes-orange)]'
          : 'border-l-[3px] border-l-transparent'
      }`}
    >
      <td className="px-3 py-2.5 align-middle xl:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="break-all font-mono text-[13px] font-bold tabular-nums text-[var(--accent-text)]">
            {row.external}
          </span>
          <button
            type="button"
            onClick={onCopy}
            aria-label={`Copiar identificador ${row.external}`}
            className="inline-flex min-h-[24px] items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 text-[10px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)]"
          >
            {isCopied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
        <span className="mt-0.5 block text-[11px] text-[var(--text-secondary)]">
          Obs. {formatMexicoShortTime(row.observed)}
        </span>
        <span className="mt-0.5 block break-words text-[11px] text-[var(--text-secondary)] xl:hidden">
          {row.pack ? `Paq. ${row.pack}` : 'Sin ref. paq.'} ·{' '}
          {row.shipment ? `Envío ${row.shipment}` : 'Sin ref. envío'}
        </span>
      </td>

      <td className="px-2.5 py-2.5 align-middle">
        <div className="flex flex-col items-start gap-0.5">
          <CompactTag
            label={orderMeta.label}
            tone={orderMeta.tone}
            showDot
            wrap={orderMeta.isUnknown}
          />
          {orderMeta.isUnknown ? (
            <span className="text-[11px] text-[var(--text-secondary)]">
              No reconocido
            </span>
          ) : null}
        </div>
      </td>

      <td className="px-2.5 py-2.5 align-middle">
        <div className="flex flex-col items-start gap-0.5">
          <CompactTag
            label={paymentSummary.badgeLabel}
            tone={paymentSummary.tone}
            showDot
            wrap={paymentSummary.isUnknown}
          />
          {paymentSummary.sublabel ? (
            <span className="break-words [overflow-wrap:anywhere] text-[11px] text-[var(--text-secondary)]">
              {paymentSummary.sublabel}
            </span>
          ) : null}
        </div>
      </td>

      <td className="px-2.5 py-2.5 align-middle whitespace-nowrap">
        <strong className="font-semibold tabular-nums text-[var(--text-primary)]">
          {row.lineCount} / {row.units !== null ? row.units : 'No disponible'}
        </strong>
      </td>

      <td className="hidden px-2.5 py-2.5 align-middle xl:table-cell">
        <span className="block break-words [overflow-wrap:anywhere] text-[var(--text-primary)]">
          {row.pack ? `Paq. ${row.pack}` : 'Sin referencia'}
        </span>
        <span className="mt-0.5 block break-words [overflow-wrap:anywhere] text-[11px] text-[var(--text-secondary)]">
          {row.shipment ? `Envío ${row.shipment}` : 'Sin ref. de envío'}
        </span>
      </td>

      <td className="px-2.5 py-2.5 align-middle">
        <strong className="block tabular-nums text-[var(--text-primary)]">
          {money.primary}
        </strong>
        <span className="block text-[11px] text-[var(--text-secondary)]">
          {money.secondary}
        </span>
      </td>

      <td className="px-2.5 py-2.5 align-middle">
        <div className="flex flex-col items-start gap-0.5">
          <CompactTag
            label={row.reconcile ? 'Por revisar' : 'Sin revisión'}
            tone={row.reconcile ? 'warning' : 'neutral'}
            showDot
          />
          <span
            className={`text-[11px] ${
              quality.isAlert
                ? 'font-medium text-[var(--alert-warning-text)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {quality.label}
          </span>
        </div>
      </td>

      <td className="px-3 py-2.5 text-right align-middle xl:px-4">
        <Link
          href={detailHref}
          aria-label={`Ver detalle de orden ${row.external}`}
          className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:border-[var(--accent)]"
        >
          Ver
        </Link>
      </td>
    </tr>
  );
}
