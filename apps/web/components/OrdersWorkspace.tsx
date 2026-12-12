'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  DispatchFilter,
  LabDashboardSummary,
  LabDataSource,
  LabEnvelope,
  LabFetchError,
  LabListingRule,
  LabOrderDetail,
  LabOrdersPage,
  LabOrderSummary,
  OrdersViewQueue,
  PersonalizationFilter,
} from '../lib/contracts';
import {
  computeUrgentOrdersCount,
  formatCompactDeadline,
  formatMXN,
  formatMexicoDateTime,
  getInstructionStatusMeta,
  getOrderAttentionLevel,
  getPaymentStatusMeta,
} from '../lib/format';
import {
  buildActiveFilterChips,
  countSecondaryActiveFilters,
  patchForRemovedChip,
  type ActiveChipKey,
  type OrdersFilterState,
} from '../lib/order-filters';
import { OrderDetailClient } from './OrderDetailClient';
import { CompactTag } from './StatusBadges';

type FilterState = OrdersFilterState;

interface PrimaryKpiCard {
  queue: OrdersViewQueue;
  label: string;
  tone: 'default' | 'blue' | 'amber' | 'neutral' | 'red';
  getValue: (counts: LabDashboardSummary['counts']) => number;
  getTitle?: (counts: LabDashboardSummary['counts']) => string;
}

const PRIMARY_KPI_CARDS: readonly PrimaryKpiCard[] = [
  {
    queue: 'all',
    label: 'Pendientes',
    tone: 'default',
    getValue: (counts) => counts.all,
  },
  {
    queue: 'awaiting_reply',
    label: 'Sin respuesta',
    tone: 'blue',
    getValue: (counts) => counts.awaitingReply,
  },
  {
    queue: 'needs_review',
    label: 'Por revisar',
    tone: 'amber',
    getValue: (counts) => counts.needsReview,
  },
  {
    queue: 'incomplete',
    label: 'Incompletos',
    tone: 'neutral',
    getValue: (counts) => counts.incomplete,
  },
  {
    queue: 'urgent',
    label: 'Urgentes',
    tone: 'red',
    getValue: (counts) => computeUrgentOrdersCount(counts),
    getTitle: (counts) =>
      `${counts.overdue} vencidos y ${counts.nearDeadline} próximos a vencer`,
  },
];

const KPI_NUM_CLASSES: Record<PrimaryKpiCard['tone'], string> = {
  default: 'text-[var(--text-primary)]',
  blue: 'text-[var(--num-blue)]',
  amber: 'text-[var(--num-amber)]',
  neutral: 'text-[var(--text-primary)]',
  red: 'text-[var(--num-red)]',
};

function buildOrdersQueryString(
  filters: FilterState,
  selectedId: string | null,
): string {
  const sp = new URLSearchParams();
  if (filters.queue !== 'all') sp.set('queue', filters.queue);
  if (filters.dispatch !== 'all') sp.set('dispatch', filters.dispatch);
  if (filters.instructionStatus) {
    sp.set('instructionStatus', filters.instructionStatus);
  }
  if (filters.q.trim()) sp.set('q', filters.q.trim());
  if (filters.paymentStatus) sp.set('paymentStatus', filters.paymentStatus);
  if (filters.personalized !== 'all') sp.set('personalized', filters.personalized);
  if (selectedId) sp.set('selected', selectedId);
  return sp.toString();
}

function getPersonalizationSelectValue(filters: FilterState): PersonalizationFilter {
  if (
    filters.instructionStatus === 'awaiting_request' ||
    filters.instructionStatus === 'confirmed' ||
    filters.instructionStatus === 'not_required'
  ) {
    return filters.instructionStatus;
  }
  return filters.personalized;
}

function summarizeOrderLines(order: LabOrderSummary): {
  primaryName: string;
  extraCount: number;
  extraPreview: string | null;
  skus: string;
} {
  if (order.linePreviews.length === 0) {
    return {
      primaryName: order.externalRef,
      extraCount: 0,
      extraPreview: null,
      skus: '—',
    };
  }
  const first = order.linePreviews[0];
  const extraCount = Math.max(0, order.totalLineCount - 1);
  const extraNames = order.linePreviews
    .slice(1, 3)
    .map((line) => `${line.quantity}× ${line.productName} (${line.variation})`);
  const skus = Array.from(new Set(order.linePreviews.map((l) => l.sku))).join(', ');

  return {
    primaryName: first.productName,
    extraCount,
    extraPreview: extraNames.length > 0 ? extraNames.join(' · ') : null,
    skus,
  };
}

export function OrdersWorkspace({
  appEnv,
  initialSummary,
  initialOrders,
  initialSource,
  initialFilters,
  initialSelectedId,
  initialListingRules = [],
}: {
  appEnv: string;
  initialSummary: LabDashboardSummary;
  initialOrders: LabOrdersPage;
  initialSource: LabDataSource;
  initialFilters: FilterState;
  initialSelectedId: string | null;
  initialListingRules?: readonly LabListingRule[];
}) {
  const [summary, setSummary] = useState<LabDashboardSummary>(initialSummary);
  const [items, setItems] = useState<LabOrderSummary[]>(initialOrders.items);
  const [nextCursor, setNextCursor] = useState<string | null>(initialOrders.nextCursor);
  const [source, setSource] = useState<LabDataSource>(initialSource);
  const [filters, setFilters] = useState<FilterState>(initialFilters);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [listingRules, setListingRules] = useState<readonly LabListingRule[]>(
    initialListingRules,
  );

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isSkeletonDemo, setIsSkeletonDemo] = useState(false);
  const [errorState, setErrorState] = useState<LabFetchError | null>(null);
  const [simulateMode, setSimulateMode] = useState<'normal' | 'empty' | 'error'>(
    'normal',
  );
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showSecondaryFilters, setShowSecondaryFilters] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  // Estado del panel lateral unificado
  const [detailOrder, setDetailOrder] = useState<LabOrderDetail | null>(null);
  const [detailSource, setDetailSource] = useState<LabDataSource>(initialSource);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const drawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const clearButtonRef = useRef<HTMLButtonElement | null>(null);
  const chipBarRef = useRef<HTMLDivElement | null>(null);
  const listAbortRef = useRef<AbortController | null>(null);
  const listReqSeqRef = useRef(0);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const detailReqSeqRef = useRef(0);
  const detailAbortRef = useRef<AbortController | null>(null);

  const selectedSummary = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );

  const selectedIndex = useMemo(
    () => (selectedId ? items.findIndex((item) => item.id === selectedId) : -1),
    [items, selectedId],
  );
  const prevOrderId = selectedIndex > 0 ? items[selectedIndex - 1]?.id ?? null : null;
  const nextOrderId =
    selectedIndex >= 0 && selectedIndex < items.length - 1
      ? items[selectedIndex + 1]?.id ?? null
      : null;

  useEffect(() => {
    const qs = buildOrdersQueryString(filters, selectedId);
    const nextUrl = qs ? `/pedidos?${qs}` : '/pedidos';
    window.history.replaceState(null, '', nextUrl);
  }, [filters, selectedId]);

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      listAbortRef.current?.abort();
      detailAbortRef.current?.abort();
    };
  }, []);

  const fetchOrderDetail = useCallback(
    async (orderId: string) => {
      detailAbortRef.current?.abort();
      const controller = new AbortController();
      detailAbortRef.current = controller;
      const reqId = ++detailReqSeqRef.current;

      setDetailLoading(true);
      setDetailError(null);

      try {
        const response = await fetch(`/api/lab/orders/${encodeURIComponent(orderId)}`, {
          cache: 'no-store',
          signal: controller.signal,
        });

        if (reqId !== detailReqSeqRef.current) return;

        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as {
            message?: string;
          } | null;
          setDetailOrder(null);
          setDetailError(
            body?.message ??
              'No se pudo cargar el detalle completo del pedido desde el servidor.',
          );
          return;
        }

        const payload = (await response.json()) as LabEnvelope<LabOrderDetail>;
        if (reqId !== detailReqSeqRef.current) return;
        setDetailOrder(payload.data);
        setDetailSource(payload.source);

        if (listingRules.length === 0) {
          void fetch('/api/lab/listing-rules', { cache: 'no-store' })
            .then((r) => (r.ok ? (r.json() as Promise<LabEnvelope<LabListingRule[]>>) : null))
            .then((rulesPayload) => {
              if (rulesPayload?.data) {
                setListingRules(rulesPayload.data);
              }
            })
            .catch(() => {
              /* El detalle continúa operativo sin catálogo de reglas */
            });
        }
      } catch (err) {
        if ((err as { name?: string }).name === 'AbortError') return;
        if (reqId !== detailReqSeqRef.current) return;
        setDetailOrder(null);
        setDetailError('Error de conexión al consultar el detalle del pedido.');
      } finally {
        if (reqId === detailReqSeqRef.current) {
          setDetailLoading(false);
        }
      }
    },
    [listingRules.length],
  );

  // Al cambiar selectedId, cargar detalle completo (incluye deep-link ?selected=...)
  useEffect(() => {
    if (!selectedId) {
      detailAbortRef.current?.abort();
      setDetailOrder(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }
    void fetchOrderDetail(selectedId);
  }, [selectedId, fetchOrderDetail]);

  useEffect(() => {
    if (!selectedId) return;
    drawerCloseRef.current?.focus({ preventScroll: true });
  }, [selectedId, detailOrder]);

  useEffect(() => {
    if (!selectedId) return;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return;
      setSelectedId(null);
      lastTriggerRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedId]);

  async function fetchOrders(
    nextFilters: FilterState,
    mode: 'normal' | 'empty' | 'error',
    cursor?: string,
  ) {
    const append = Boolean(cursor);
    if (!append) {
      listAbortRef.current?.abort();
    }
    const controller = new AbortController();
    if (!append) {
      listAbortRef.current = controller;
    }
    const reqSeq = ++listReqSeqRef.current;

    if (append) {
      setIsLoadingMore(true);
    } else {
      setIsRefreshing(true);
    }

    try {
      const sp = new URLSearchParams();
      if (nextFilters.queue !== 'all') sp.set('queue', nextFilters.queue);
      if (nextFilters.dispatch !== 'all') sp.set('dispatch', nextFilters.dispatch);
      if (nextFilters.instructionStatus) {
        sp.set('instructionStatus', nextFilters.instructionStatus);
      }
      if (nextFilters.q.trim()) sp.set('q', nextFilters.q.trim());
      if (nextFilters.paymentStatus) sp.set('paymentStatus', nextFilters.paymentStatus);
      if (nextFilters.personalized !== 'all') {
        sp.set('personalized', nextFilters.personalized);
      }
      sp.set('limit', '20');
      if (cursor) sp.set('cursor', cursor);
      if (mode !== 'normal') sp.set('simulate', mode);

      const response = await fetch(`/api/lab/orders?${sp.toString()}`, {
        cache: 'no-store',
        signal: controller.signal,
      });

      if (reqSeq !== listReqSeqRef.current) return;
      const serverRequestId = response.headers.get('x-request-id');

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as Partial<LabFetchError> | null;
        setErrorState({
          message:
            body?.message ?? 'No se pudo obtener la lista de pedidos desde el servidor.',
          statusCode: response.status,
          requestId: serverRequestId ?? body?.requestId ?? null,
          lastUpdatedAt: summary.generatedAt,
        });
        setAnnouncement('Error de conexión al actualizar la bandeja.');
        return;
      }

      const payload = (await response.json()) as LabEnvelope<LabOrdersPage>;
      if (reqSeq !== listReqSeqRef.current) return;

      setErrorState(null);
      setSource(payload.source);
      setNextCursor(payload.data.nextCursor);

      if (append) {
        setItems((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          const fresh = payload.data.items.filter((item) => !seen.has(item.id));
          return [...prev, ...fresh];
        });
      } else {
        setItems(payload.data.items);
      }
      setAnnouncement(`Mostrando ${payload.data.items.length} pedidos en la bandeja.`);
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') return;
      if (reqSeq !== listReqSeqRef.current) return;
      setErrorState({
        message: 'Sin conexión con el servidor local de Lumaes.',
        statusCode: 503,
        requestId: null,
        lastUpdatedAt: summary.generatedAt,
      });
      setAnnouncement('Sin conexión con el servidor.');
    } finally {
      if (reqSeq === listReqSeqRef.current) {
        setIsRefreshing(false);
        setIsLoadingMore(false);
      }
    }
  }

  async function refreshSummaryAndOrders(
    nextFilters: FilterState,
    mode: 'normal' | 'empty' | 'error',
  ) {
    if (mode === 'normal') {
      try {
        const res = await fetch('/api/lab/summary', { cache: 'no-store' });
        if (res.ok) {
          const payload = (await res.json()) as LabEnvelope<LabDashboardSummary>;
          setSummary(payload.data);
        }
      } catch {
        /* fetchOrders reportará el estado de desconexión */
      }
    }
    await fetchOrders(nextFilters, mode);
  }

  function applyFilters(patch: Partial<FilterState>, debounceSearch = false) {
    const next = { ...filters, ...patch };
    setFilters(next);

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }

    if (debounceSearch) {
      searchDebounceRef.current = setTimeout(() => {
        void fetchOrders(next, simulateMode);
      }, 180);
    } else {
      void fetchOrders(next, simulateMode);
    }
  }

  function clearAllFilters() {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
    const reset: FilterState = {
      queue: 'all',
      dispatch: 'all',
      instructionStatus: '',
      q: '',
      paymentStatus: '',
      personalized: 'all',
    };
    setSimulateMode('normal');
    setIsSkeletonDemo(false);
    setFilters(reset);
    void refreshSummaryAndOrders(reset, 'normal');
  }

  function returnToQuerySuffix(overrideSelectedId?: string | null): string {
    const qs = buildOrdersQueryString(
      filters,
      overrideSelectedId !== undefined ? overrideSelectedId : selectedId,
    );
    return qs ? `?returnTo=${encodeURIComponent(qs)}` : '';
  }

  function openOrderDrawer(orderId: string, trigger?: HTMLButtonElement | null) {
    if (trigger) lastTriggerRef.current = trigger;
    setSelectedId(orderId);
  }

  function closeDrawer() {
    setSelectedId(null);
    lastTriggerRef.current?.focus({ preventScroll: true });
  }

  function handleRemoveChip(key: ActiveChipKey, index: number) {
    const patch = patchForRemovedChip(key);
    const next = { ...filters, ...patch };
    const remaining = buildActiveFilterChips(next);

    if (simulateMode === 'error') {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = null;
      }
      setSimulateMode('normal');
      setFilters(next);
      void refreshSummaryAndOrders(next, 'normal');
    } else {
      applyFilters(patch);
    }

    requestAnimationFrame(() => {
      if (remaining.length === 0) {
        clearButtonRef.current?.focus();
        return;
      }
      const chipButtons = chipBarRef.current?.querySelectorAll<HTMLButtonElement>(
        'button[data-chip-key]',
      );
      if (chipButtons && chipButtons.length > 0) {
        const nextIndex = Math.min(index, chipButtons.length - 1);
        chipButtons[nextIndex]?.focus();
      }
    });
  }

  const disconnected = errorState !== null;
  const personalizationValue = getPersonalizationSelectValue(filters);
  const activeChips = useMemo(() => buildActiveFilterChips(filters), [filters]);
  const secondaryActiveCount = useMemo(
    () => countSecondaryActiveFilters(filters),
    [filters],
  );
  const hasAnyFilterActive = activeChips.length > 0;

  return (
    <div className="space-y-3 md:space-y-4 lg:space-y-5">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Franja superior: breadcrumb e indicador discreto de simulación */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="hidden text-xs font-medium text-[var(--text-secondary)] md:inline">
          Operación / Pedidos
        </span>

        <div className="flex w-full flex-wrap items-center justify-between gap-2 md:w-auto md:justify-end">
          <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>Simulación · {appEnv}</span>
          </span>

          <button
            type="button"
            aria-expanded={showDiagnostics}
            aria-controls="panel-diagnostico-pedidos"
            onClick={() => setShowDiagnostics((prev) => !prev)}
            className={`min-h-[34px] rounded-[5px] border px-2.5 py-1 text-xs font-medium transition-colors ${
              showDiagnostics
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]'
            }`}
          >
            Diagnóstico {showDiagnostics ? '▴' : '▾'}
          </button>
        </div>
      </div>

      {showDiagnostics ? (
        <section
          id="panel-diagnostico-pedidos"
          aria-label="Diagnóstico y controles de simulación"
          className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1 text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                {source === 'api'
                  ? 'API /api/v1/lab conectada'
                  : 'Proyección local de demostración'}
              </p>
              <p>
                Reloj de referencia:{' '}
                {formatMexicoDateTime(summary.referenceClock, '—')} (America/Mexico_City) ·
                Umbral próximo a vencer: ≤ {summary.nearDeadlineThresholdMinutes} min ·{' '}
                Actualizado: {formatMexicoDateTime(summary.generatedAt, '—')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[var(--text-secondary)]">Estado UI:</span>
              {(
                [
                  { id: 'normal', label: 'Normal' },
                  { id: 'skeleton', label: 'Carga inicial' },
                  { id: 'empty', label: 'Lista vacía' },
                  { id: 'error', label: 'Error conexión' },
                ] as const
              ).map((opt) => {
                const active =
                  opt.id === 'skeleton'
                    ? isSkeletonDemo
                    : opt.id === 'normal'
                      ? simulateMode === 'normal' && !isSkeletonDemo
                      : simulateMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (opt.id === 'skeleton') {
                        setErrorState(null);
                        setIsSkeletonDemo((prev) => !prev);
                      } else {
                        setIsSkeletonDemo(false);
                        setSimulateMode(opt.id);
                        if (opt.id === 'normal') {
                          void refreshSummaryAndOrders(filters, 'normal');
                        } else {
                          void fetchOrders(filters, opt.id);
                        }
                      }
                    }}
                    className={`min-h-[32px] rounded-[6px] border px-2.5 py-1 font-medium ${
                      active
                        ? opt.id === 'error'
                          ? 'border-rose-600 bg-[#fce5e8] text-[#a4262c] dark:bg-rose-950/60 dark:text-rose-200'
                          : 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}

              <Link
                href="/laboratorio"
                className="ml-1 inline-flex min-h-[32px] items-center rounded-[6px] border border-[var(--border-subtle)] px-2.5 font-semibold text-[var(--accent)] hover:border-[var(--accent)]"
              >
                Laboratorio →
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* Encabezado operativo limpio */}
      <header className="space-y-0.5 md:space-y-1">
        <h1 className="text-[24px] font-bold leading-tight tracking-[-0.025em] text-[var(--text-primary)] md:text-[28px] xl:text-[30px]">
          Pedidos pendientes
        </h1>
        <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
          Gestiona las personalizaciones antes de su despacho.
        </p>
      </header>

      {errorState ? (
        <section
          role="alert"
          className="rounded-[9px] border border-rose-600/45 bg-[#fce5e8]/80 p-4 text-sm text-[#a4262c] dark:bg-rose-950/50 dark:text-rose-100"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-semibold">{errorState.message}</p>
              <p className="text-xs opacity-90">
                Última lectura conocida:{' '}
                {formatMexicoDateTime(errorState.lastUpdatedAt, 'Sin registro previo')}.
                Mientras no haya conexión, las consultas nuevas quedan suspendidas.
                {errorState.requestId ? (
                  <>
                    {' '}
                    · Correlación:{' '}
                    <code className="font-mono font-semibold">{errorState.requestId}</code>
                  </>
                ) : null}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSimulateMode('normal');
                void refreshSummaryAndOrders(filters, 'normal');
              }}
              className="min-h-[40px] shrink-0 rounded-[7px] bg-[#a4262c] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              Reintentar
            </button>
          </div>
        </section>
      ) : null}

      {/* 5 tarjetas principales */}
      <section
        aria-label="Indicadores principales"
        className="grid grid-cols-6 gap-1.5 md:grid-cols-3 md:gap-2.5 lg:grid-cols-5 lg:gap-3"
      >
        {PRIMARY_KPI_CARDS.map((card, index) => {
          const isActive =
            card.queue === 'all'
              ? filters.queue === 'all' &&
                filters.dispatch === 'all' &&
                !filters.instructionStatus
              : filters.queue === card.queue;
          const count = card.getValue(summary.counts);
          const tooltip = card.getTitle?.(summary.counts);

          return (
            <button
              key={card.queue}
              type="button"
              disabled={disconnected}
              aria-pressed={isActive}
              title={tooltip}
              onClick={() =>
                applyFilters({
                  queue: card.queue,
                  dispatch: 'all',
                  instructionStatus: '',
                })
              }
              className={`flex min-h-[60px] flex-col justify-between rounded-[9px] border px-2.5 py-2 text-left transition-colors disabled:opacity-60 md:min-h-[66px] md:px-3 md:py-2.5 lg:min-h-[84px] lg:px-3.5 lg:py-3 ${
                index < 3 ? 'col-span-2 md:col-span-1' : 'col-span-3 md:col-span-1'
              } ${
                isActive
                  ? 'border-2 border-[var(--accent-border)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <span
                className={`text-[11px] font-semibold leading-tight md:text-xs ${
                  isActive ? 'text-[var(--accent-soft-ink)]' : 'text-[var(--text-primary)]'
                }`}
              >
                {card.label}
              </span>
              <span
                className={`mt-1 text-[22px] font-bold leading-none tracking-[-0.02em] tabular-nums md:text-[24px] lg:text-[29px] ${
                  isActive ? 'text-[var(--accent-soft-ink)]' : KPI_NUM_CLASSES[card.tone]
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </section>

      {/* Barra compacta de búsqueda, filtros y chips activos */}
      <section aria-label="Búsqueda y filtros" className="space-y-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (searchDebounceRef.current) {
              clearTimeout(searchDebounceRef.current);
              searchDebounceRef.current = null;
            }
            void fetchOrders(filters, simulateMode);
          }}
          className="grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] xl:grid-cols-[minmax(180px,1fr)_auto_auto_auto_auto]"
        >
          <label className="col-span-2 flex min-h-[40px] items-center gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 focus-within:border-[var(--accent)] lg:col-span-4 xl:col-span-1 xl:min-h-[42px]">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <circle cx="10" cy="10" r="6" />
              <path d="m15 15 5 5" />
            </svg>
            <input
              id="buscar-pedido"
              type="search"
              disabled={disconnected}
              value={filters.q}
              onChange={(e) => applyFilters({ q: e.target.value }, true)}
              placeholder="Buscar pedido, producto o SKU…"
              aria-label="Buscar por pedido, producto o SKU"
              className="w-full min-w-0 bg-transparent py-1.5 text-[16px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none disabled:opacity-60 md:text-sm"
            />
          </label>

          <select
            id="filtro-personalizacion"
            aria-label="Filtrar por estado de personalización"
            disabled={disconnected}
            value={personalizationValue}
            onChange={(e) => {
              const val = e.target.value as PersonalizationFilter;
              if (val === 'all' || val === 'true' || val === 'false') {
                applyFilters({ personalized: val, instructionStatus: '' });
              } else {
                applyFilters({
                  personalized: 'all',
                  instructionStatus: val,
                });
              }
            }}
            className="h-[40px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-60 md:text-sm xl:h-[42px] xl:px-3"
          >
            <option value="all">Personalización: Todas</option>
            <option value="true">Con grabado</option>
            <option value="false">Solo estándar</option>
            <option value="awaiting_request">Por solicitar</option>
            <option value="confirmed">Instrucciones listas</option>
            <option value="not_required">Sin personalización</option>
          </select>

          <select
            id="filtro-despacho"
            aria-label="Filtrar por estado de despacho"
            disabled={disconnected}
            value={filters.dispatch}
            onChange={(e) =>
              applyFilters({ dispatch: e.target.value as DispatchFilter })
            }
            className="h-[40px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[13px] text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-60 md:text-sm xl:h-[42px] xl:px-3"
          >
            <option value="all">Todos los despachos</option>
            <option value="overdue">Vencidos ({summary.counts.overdue})</option>
            <option value="near_deadline">
              Próximos a vencer ({summary.counts.nearDeadline})
            </option>
            <option value="on_time">En plazo</option>
            <option value="unknown">Sin fecha</option>
          </select>

          <button
            type="button"
            aria-expanded={showSecondaryFilters}
            aria-controls="filtros-secundarios-pedidos"
            onClick={() => setShowSecondaryFilters((prev) => !prev)}
            className={`inline-flex h-[40px] w-full items-center justify-center gap-1.5 rounded-[7px] border px-3 text-[13px] font-medium whitespace-nowrap transition-colors md:text-sm xl:h-[42px] xl:w-auto ${
              showSecondaryFilters || secondaryActiveCount > 0
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]'
            }`}
          >
            <span>
              {secondaryActiveCount > 0
                ? `Más filtros (${secondaryActiveCount})`
                : 'Más filtros'}
            </span>
          </button>

          <button
            ref={clearButtonRef}
            type="button"
            disabled={disconnected && simulateMode !== 'error'}
            onClick={clearAllFilters}
            className={`h-[40px] w-full rounded-[7px] border px-3 text-[13px] font-medium transition-colors md:text-sm xl:h-[42px] xl:w-auto ${
              hasAnyFilterActive
                ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]'
            }`}
          >
            Limpiar
          </button>
        </form>

        {showSecondaryFilters ? (
          <div
            id="filtros-secundarios-pedidos"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Vistas secundarias:
              </span>
              <button
                type="button"
                disabled={disconnected}
                aria-pressed={filters.queue === 'today'}
                onClick={() =>
                  applyFilters({
                    queue: filters.queue === 'today' ? 'all' : 'today',
                  })
                }
                className={`min-h-[38px] rounded-[6px] border px-3 text-xs font-semibold transition-colors ${
                  filters.queue === 'today'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                }`}
              >
                Ventas del día ({summary.counts.today})
              </button>
              <button
                type="button"
                disabled={disconnected}
                aria-pressed={filters.queue === 'exceptions'}
                onClick={() =>
                  applyFilters({
                    queue: filters.queue === 'exceptions' ? 'all' : 'exceptions',
                  })
                }
                className={`min-h-[38px] rounded-[6px] border px-3 text-xs font-semibold transition-colors ${
                  filters.queue === 'exceptions'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                }`}
              >
                Excepciones ({summary.counts.exceptions})
              </button>
            </div>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <label
                htmlFor="filtro-pago"
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                Pago:
              </label>
              <select
                id="filtro-pago"
                disabled={disconnected}
                value={filters.paymentStatus}
                onChange={(e) => applyFilters({ paymentStatus: e.target.value })}
                className="min-h-[38px] flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-[16px] font-medium text-[var(--text-primary)] md:text-xs sm:flex-none"
              >
                <option value="">Todos los pagos</option>
                <option value="confirmed">Pago confirmado</option>
                <option value="pending">Pago pendiente</option>
                <option value="unknown">Pago sin confirmar</option>
                <option value="unpaid">Sin pago acreditado</option>
              </select>
            </div>
          </div>
        ) : null}

        {activeChips.length > 0 ? (
          <div
            ref={chipBarRef}
            role="region"
            aria-label="Filtros activos"
            className="flex flex-wrap items-center gap-1.5 pt-0.5"
          >
            <span className="mr-0.5 text-xs font-medium text-[var(--text-secondary)]">
              Filtros activos:
            </span>
            {activeChips.map((chip, idx) => (
              <button
                key={chip.key}
                type="button"
                data-chip-key={chip.key}
                disabled={disconnected && simulateMode !== 'error'}
                aria-label={`Quitar filtro ${chip.label}`}
                onClick={() => handleRemoveChip(chip.key, idx)}
                className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-3 py-1.5 text-left text-xs font-medium text-[var(--accent-soft-ink)] transition-colors hover:border-[var(--accent)] md:min-h-[32px] md:py-1"
              >
                <span className="break-words [overflow-wrap:anywhere]">
                  {chip.label}
                </span>
                <strong aria-hidden="true" className="shrink-0 text-sm leading-none">
                  ×
                </strong>
              </button>
            ))}
            <button
              type="button"
              disabled={disconnected && simulateMode !== 'error'}
              onClick={clearAllFilters}
              className="min-h-[44px] px-2 text-xs font-semibold text-[var(--accent-text)] hover:underline md:min-h-[32px]"
            >
              Limpiar todo
            </button>
          </div>
        ) : null}
      </section>

      {/* Tabla principal o estados carga / vacío */}
      {isSkeletonDemo ? (
        <section
          aria-busy="true"
          aria-label="Cargando pedidos"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Cargando pedidos pendientes...
          </p>
          {[1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]"
            />
          ))}
        </section>
      ) : items.length === 0 ? (
        <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            No hay pedidos con estos filtros
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Ajusta la búsqueda o limpia los filtros activos para ver toda la bandeja.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={clearAllFilters}
              className="min-h-[40px] rounded-[7px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              Ver todos los pedidos
            </button>
            <Link
              href="/laboratorio"
              className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold hover:border-[var(--accent)]"
            >
              Ir al laboratorio
            </Link>
          </div>
        </section>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span>
              {items.length} {items.length === 1 ? 'pedido mostrado' : 'pedidos mostrados'}
              {filters.queue === 'all' &&
              filters.dispatch === 'all' &&
              !filters.instructionStatus &&
              !filters.q.trim() &&
              !filters.paymentStatus &&
              filters.personalized === 'all' &&
              summary.counts.all > items.length
                ? ` de ${summary.counts.all}`
                : ''}
              {isRefreshing ? ' · actualizando…' : ''}
            </span>
            <span>Prioridad de despacho ↓</span>
          </div>

          {/* Escritorio (>= 1024px): tabla compacta fija sin scroll interno */}
          <div className="hidden overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:block">
            <table className="w-full table-fixed border-collapse text-left text-sm">
              <colgroup>
                <col className="w-[37%] xl:w-[40%]" />
                <col className="w-[11%] xl:w-[10%]" />
                <col className="w-[23%]" />
                <col className="w-[18%]" />
                <col className="w-[11%] xl:w-[9%]" />
              </colgroup>
              <thead>
                <tr className="bg-[var(--bg-elevated)] text-[11px] font-semibold tracking-[0.03em] text-[var(--text-secondary)]">
                  <th className="px-2.5 py-2.5 whitespace-nowrap xl:px-4 xl:py-3">
                    Pedido / Producto
                  </th>
                  <th className="px-2.5 py-2.5 whitespace-nowrap xl:px-4 xl:py-3">
                    Piezas
                  </th>
                  <th className="px-2.5 py-2.5 whitespace-nowrap xl:px-4 xl:py-3">
                    Personalización
                  </th>
                  <th className="px-2.5 py-2.5 whitespace-nowrap xl:px-4 xl:py-3">
                    Despacho
                  </th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap xl:px-4 xl:py-3">
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((order) => {
                  const isSelected = order.id === selectedId;
                  const attention = getOrderAttentionLevel(order);
                  const productInfo = summarizeOrderLines(order);
                  const instrMeta = getInstructionStatusMeta(order.instructionStatus);
                  const deadlineInfo = formatCompactDeadline(
                    order.shipping.deadlineStatus,
                    order.shipping.deadlineAt,
                    summary.referenceClock,
                  );

                  const rowBorderClass =
                    attention === 'overdue'
                      ? 'border-l-[3px] border-l-[#b63040]'
                      : attention === 'urgent'
                        ? 'border-l-[3px] border-l-[var(--lumaes-orange)]'
                        : attention === 'attention'
                          ? 'border-l-[3px] border-l-amber-600/60'
                          : 'border-l-[3px] border-l-transparent';

                  return (
                    <tr
                      key={order.id}
                      className={`transition-colors ${rowBorderClass} ${
                        isSelected
                          ? 'bg-[var(--accent-soft)]/50'
                          : 'hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <td className="px-2.5 py-3 align-middle xl:px-4 xl:py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="break-words [overflow-wrap:anywhere] font-semibold text-[var(--text-primary)]">
                            {productInfo.primaryName}
                          </strong>
                          {productInfo.extraCount > 0 ? (
                            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                              +{productInfo.extraCount}{' '}
                              {productInfo.extraCount === 1 ? 'producto' : 'productos'}
                            </span>
                          ) : null}
                        </div>

                        {productInfo.extraPreview ? (
                          <div className="mt-0.5 break-words [overflow-wrap:anywhere] text-xs text-[var(--text-secondary)]">
                            {productInfo.extraPreview}
                          </div>
                        ) : null}

                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--text-secondary)]">
                          <span className="break-words [overflow-wrap:anywhere]">
                            {order.id}
                          </span>
                          <span>·</span>
                          <span className="font-medium">{productInfo.skus}</span>
                          <span>·</span>
                          <span className="whitespace-nowrap">{formatMXN(order.total)}</span>
                          {order.paymentStatus !== 'confirmed' ? (
                            <>
                              <span>·</span>
                              <span className="font-medium text-[var(--alert-warning-text)]">
                                {getPaymentStatusMeta(order.paymentStatus).label}
                              </span>
                            </>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-2.5 py-3 align-middle whitespace-nowrap xl:px-4 xl:py-3.5">
                        <strong className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                          {order.units.total}
                        </strong>
                        {order.units.personalized > 0 && order.units.standard > 0 ? (
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {order.units.personalized} grab · {order.units.standard} est
                          </div>
                        ) : null}
                      </td>

                      <td className="px-2.5 py-3 align-middle xl:px-4 xl:py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          {order.commercialStatus === 'cancelled' ? (
                            <CompactTag label="Cancelado" tone="danger" showDot />
                          ) : (
                            <CompactTag
                              label={instrMeta.label}
                              tone={instrMeta.tone}
                              showDot
                            />
                          )}
                          {order.hasUncertainSend ? (
                            <span className="text-[11px] font-medium text-[var(--alert-danger-text)]">
                              Entrega incierta · bloqueo
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-2.5 py-3 align-middle xl:px-4 xl:py-3.5">
                        <div className="flex flex-col items-start gap-0.5">
                          <CompactTag
                            label={deadlineInfo.label}
                            tone={deadlineInfo.tone}
                          />
                          {deadlineInfo.sublabel ? (
                            <span className="text-[11px] text-[var(--text-secondary)]">
                              {deadlineInfo.sublabel}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-2.5 py-3 text-right align-middle xl:px-4 xl:py-3.5">
                        <button
                          type="button"
                          onClick={(e) => openOrderDrawer(order.id, e.currentTarget)}
                          aria-expanded={isSelected}
                          className={`inline-flex min-h-[36px] items-center rounded-[6px] border px-2 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors xl:px-3 ${
                            isSelected
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-text)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]'
                          }`}
                        >
                          {isSelected ? 'Abierto' : 'Ver →'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]">
              <span>
                {source === 'api'
                  ? 'Lectura en tiempo real · API local'
                  : 'Proyección local de demostración'}
              </span>
              {nextCursor ? (
                <button
                  type="button"
                  disabled={isLoadingMore || disconnected}
                  onClick={() => void fetchOrders(filters, simulateMode, nextCursor)}
                  className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-semibold text-[var(--accent-text)] hover:border-[var(--accent)] disabled:opacity-60"
                >
                  {isLoadingMore ? 'Cargando más…' : 'Cargar más pedidos'}
                </button>
              ) : (
                <span>Sin conexión externa a Mercado Libre</span>
              )}
            </div>
          </div>

          {/* Tableta y Móvil (< 1024px): tarjetas táctiles a ancho completo sin scroll horizontal */}
          <div className="space-y-2.5 lg:hidden">
            {items.map((order) => {
              const attention = getOrderAttentionLevel(order);
              const productInfo = summarizeOrderLines(order);
              const instrMeta = getInstructionStatusMeta(order.instructionStatus);
              const deadlineInfo = formatCompactDeadline(
                order.shipping.deadlineStatus,
                order.shipping.deadlineAt,
                summary.referenceClock,
              );

              const cardBorderClass =
                attention === 'overdue'
                  ? 'border-l-[3px] border-l-[#b63040]'
                  : attention === 'urgent'
                    ? 'border-l-[3px] border-l-[var(--lumaes-orange)]'
                    : attention === 'attention'
                      ? 'border-l-[3px] border-l-amber-600/60'
                      : '';

              return (
                <article
                  key={order.id}
                  className={`min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 md:p-4 ${cardBorderClass}`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="break-words [overflow-wrap:anywhere] text-sm font-bold text-[var(--text-primary)]">
                          {productInfo.primaryName}
                        </p>
                        {productInfo.extraCount > 0 ? (
                          <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                            +{productInfo.extraCount}{' '}
                            {productInfo.extraCount === 1 ? 'producto' : 'productos'}
                          </span>
                        ) : null}
                      </div>

                      {productInfo.extraPreview ? (
                        <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-xs text-[var(--text-secondary)]">
                          {productInfo.extraPreview}
                        </p>
                      ) : null}

                      <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-xs text-[var(--text-secondary)]">
                        {order.id} · {productInfo.skus}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                        {order.units.total}{' '}
                        {order.units.total === 1 ? 'pza' : 'pzas'}
                      </span>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {formatMXN(order.total)}
                      </p>
                      {order.units.personalized > 0 && order.units.standard > 0 ? (
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {order.units.personalized} grab · {order.units.standard} est
                        </p>
                      ) : null}
                      {order.paymentStatus !== 'confirmed' ? (
                        <p className="text-[11px] font-medium text-[var(--alert-warning-text)]">
                          {getPaymentStatusMeta(order.paymentStatus).label}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {order.hasUncertainSend ? (
                    <p className="mt-1.5 text-xs font-medium text-[var(--alert-danger-text)]">
                      Entrega incierta · requiere revisión
                    </p>
                  ) : null}

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                      {order.commercialStatus === 'cancelled' ? (
                        <CompactTag label="Cancelado" tone="danger" showDot />
                      ) : (
                        <CompactTag
                          label={instrMeta.label}
                          tone={instrMeta.tone}
                          showDot
                        />
                      )}
                      <div className="inline-flex flex-wrap items-center gap-1.5">
                        <CompactTag label={deadlineInfo.label} tone={deadlineInfo.tone} />
                        {deadlineInfo.sublabel ? (
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            {deadlineInfo.sublabel}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => openOrderDrawer(order.id, e.currentTarget)}
                      className="ml-auto inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--accent-text)] whitespace-nowrap hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                    >
                      Ver pedido →
                    </button>
                  </div>
                </article>
              );
            })}

            {nextCursor ? (
              <div className="pt-1">
                <button
                  type="button"
                  disabled={isLoadingMore || disconnected}
                  onClick={() => void fetchOrders(filters, simulateMode, nextCursor)}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--accent-text)] disabled:opacity-60"
                >
                  {isLoadingMore ? 'Cargando más…' : 'Cargar más pedidos'}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Panel lateral unificado de detalle (pantalla completa en móvil) */}
      {selectedId ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-order-title"
            className="flex h-full w-full flex-col bg-[var(--bg-canvas)] shadow-2xl md:max-w-[740px] md:border-l md:border-[var(--border-subtle)] lg:max-w-[860px] xl:max-w-[940px]"
          >
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              {detailLoading ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                        Detalle del pedido
                      </p>
                      <h2
                        id="drawer-order-title"
                        className="mt-1 text-lg font-bold text-[var(--text-primary)]"
                      >
                        {selectedSummary
                          ? summarizeOrderLines(selectedSummary).primaryName
                          : selectedId}
                      </h2>
                      <p className="font-mono text-xs text-[var(--text-secondary)]">
                        {selectedId}
                      </p>
                    </div>
                    <button
                      ref={drawerCloseRef}
                      type="button"
                      onClick={closeDrawer}
                      className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:border-[var(--accent)]"
                    >
                      Cerrar ×
                    </button>
                  </div>

                  <div className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5" aria-busy="true">
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      Cargando conversación, guías y partidas…
                    </p>
                    <div className="h-24 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
                    <div className="h-32 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
                  </div>
                </div>
              ) : detailError ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <h2 id="drawer-order-title" className="text-base font-bold">
                      {selectedId}
                    </h2>
                    <button
                      ref={drawerCloseRef}
                      type="button"
                      onClick={closeDrawer}
                      className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
                    >
                      Cerrar ×
                    </button>
                  </div>
                  <div
                    role="alert"
                    className="rounded-[9px] border border-rose-600/45 bg-[#fce5e8]/80 p-5 text-sm text-[#a4262c] dark:bg-rose-950/50 dark:text-rose-100"
                  >
                    <p className="font-semibold">{detailError}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void fetchOrderDetail(selectedId)}
                        className="min-h-[38px] rounded-[6px] bg-[#a4262c] px-3.5 text-xs font-semibold text-white"
                      >
                        Reintentar
                      </button>
                      <Link
                        href={`/pedidos/${selectedId}${returnToQuerySuffix(selectedId)}`}
                        className="inline-flex min-h-[38px] items-center rounded-[6px] border border-rose-600/40 bg-white/80 px-3.5 text-xs font-semibold text-[#a4262c]"
                      >
                        Abrir vista completa ↗
                      </Link>
                    </div>
                  </div>
                </div>
              ) : detailOrder ? (
                <OrderDetailClient
                  key={detailOrder.id}
                  order={detailOrder}
                  source={detailSource}
                  backHref="/pedidos"
                  listingRules={listingRules}
                  mode="drawer"
                  appEnv={appEnv}
                  drawerTitleId="drawer-order-title"
                  closeButtonRef={drawerCloseRef}
                  prevOrderId={prevOrderId}
                  nextOrderId={nextOrderId}
                  fullPageHref={`/pedidos/${detailOrder.id}${returnToQuerySuffix(null)}`}
                  onSelectOrder={(nextId) => openOrderDrawer(nextId)}
                  onCloseDrawer={closeDrawer}
                />
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
