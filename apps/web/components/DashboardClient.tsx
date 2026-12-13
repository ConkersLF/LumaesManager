'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type {
  LabDashboardSummary,
  LabDataSource,
  LabEnvelope,
  LabFetchError,
  LabOrdersPage,
  LabOrderSummary,
} from '../lib/contracts';
import {
  formatUrgentBreakdown,
  buildPriorityFooterText,
  selectPriorityUrgentOrders,
  type OperationStatusSummary,
} from '../lib/dashboard';
import {
  computeUrgentOrdersCount,
  formatCompactDeadline,
  formatMexicoDateTime,
  getInstructionStatusMeta,
} from '../lib/format';
import { CompactTag } from './StatusBadges';

interface KpiLinkItem {
  id: 'all' | 'awaiting_reply' | 'needs_review' | 'urgent';
  label: string;
  href: string;
  value: number | null;
  hint: string;
  tone: 'default' | 'blue' | 'amber' | 'red';
  highlightUrgent?: boolean;
}

const KPI_VALUE_CLASSES: Record<KpiLinkItem['tone'], string> = {
  default: 'text-[var(--text-primary)]',
  blue: 'text-[var(--num-blue)]',
  amber: 'text-[var(--num-amber)]',
  red: 'text-[var(--num-red)]',
};

function summarizePriorityLines(order: LabOrderSummary): {
  primaryName: string;
  extraCount: number;
  skus: string;
} {
  if (order.linePreviews.length === 0) {
    return {
      primaryName: order.externalRef,
      extraCount: 0,
      skus: '—',
    };
  }
  const first = order.linePreviews[0];
  const extraCount = Math.max(0, order.totalLineCount - 1);
  const skus = Array.from(new Set(order.linePreviews.map((line) => line.sku))).join(
    ', ',
  );

  return {
    primaryName: first.productName,
    extraCount,
    skus,
  };
}

function getDataSourceLabel(source: LabDataSource | null): string {
  if (source === 'api') return 'API /api/v1/lab';
  if (source === 'demo-projection') return 'Proyección local de demostración';
  return 'No disponible';
}

function isLabEnvelope<T>(payload: unknown): payload is LabEnvelope<T> {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'data' in payload &&
    'source' in payload
  );
}

export function DashboardClient({
  embedded = false,
  labEnabled,
  initialOperation,
  initialSummary,
  initialSummarySource,
  initialSummaryError,
  initialUrgentOrders,
  initialUrgentSource,
  initialUrgentError,
}: {
  embedded?: boolean;
  labEnabled: boolean;
  initialOperation: OperationStatusSummary;
  initialSummary: LabDashboardSummary | null;
  initialSummarySource: LabDataSource | null;
  initialSummaryError: LabFetchError | null;
  initialUrgentOrders: LabOrdersPage | null;
  initialUrgentSource: LabDataSource | null;
  initialUrgentError: LabFetchError | null;
}) {
  const router = useRouter();
  const [summary, setSummary] = useState<LabDashboardSummary | null>(initialSummary);
  const [summarySource, setSummarySource] = useState<LabDataSource | null>(
    initialSummarySource,
  );
  const [summaryError, setSummaryError] = useState<LabFetchError | null>(
    initialSummaryError,
  );

  const [urgentOrders, setUrgentOrders] = useState<LabOrdersPage | null>(
    initialUrgentOrders,
  );
  const [urgentSource, setUrgentSource] = useState<LabDataSource | null>(
    initialUrgentSource,
  );
  const [urgentError, setUrgentError] = useState<LabFetchError | null>(
    initialUrgentError,
  );

  const [clientBackendConnected, setClientBackendConnected] = useState<boolean>(
    initialOperation.backendConnected,
  );
  const [isRetrying, setIsRetrying] = useState(false);

  const summaryOk = summary !== null && summaryError === null;
  const urgentOk = urgentOrders !== null && urgentError === null;

  const priorityOrders = useMemo(
    () => (urgentOk ? selectPriorityUrgentOrders(urgentOrders.items, 5) : []),
    [urgentOk, urgentOrders],
  );

  const urgentTotal = summary ? computeUrgentOrdersCount(summary.counts) : null;
  const hasMoreUrgent = useMemo(() => {
    if (!urgentOk) return false;
    if (urgentOrders.items.length > priorityOrders.length) return true;
    if (urgentOrders.nextCursor) return true;
    if (urgentTotal !== null && urgentTotal > priorityOrders.length) return true;
    return false;
  }, [urgentOk, urgentOrders, priorityOrders.length, urgentTotal]);

  const effectiveBackendConnected = clientBackendConnected;
  const effectiveBackendLabel = effectiveBackendConnected
    ? 'Conectado'
    : 'No disponible';
  const effectiveAvailabilityText = effectiveBackendConnected
    ? 'Sistema disponible'
    : 'Disponibilidad limitada';
  const effectiveSource = summarySource ?? urgentSource ?? null;

  const kpiCards: readonly KpiLinkItem[] = [
    {
      id: 'all',
      label: 'Pendientes',
      href: '/pedidos',
      value: summary ? summary.counts.all : null,
      hint: 'Todos los pedidos activos',
      tone: 'default',
    },
    {
      id: 'awaiting_reply',
      label: 'Sin respuesta',
      href: '/pedidos?queue=awaiting_reply',
      value: summary ? summary.counts.awaitingReply : null,
      hint: 'Esperando datos del comprador',
      tone: 'blue',
    },
    {
      id: 'needs_review',
      label: 'Por revisar',
      href: '/pedidos?queue=needs_review',
      value: summary ? summary.counts.needsReview : null,
      hint: 'Requieren validación manual',
      tone: 'amber',
    },
    {
      id: 'urgent',
      label: 'Urgentes',
      href: '/pedidos?queue=urgent',
      value: urgentTotal,
      hint: summary
        ? formatUrgentBreakdown(summary.counts)
        : 'Vencidos y próximos a vencer',
      tone: 'red',
      highlightUrgent: urgentTotal !== null && urgentTotal > 0,
    },
  ];

  async function handleRetry() {
    if (isRetrying) return;
    setIsRetrying(true);
    try {
      if (!labEnabled) {
        router.refresh();
        return;
      }

      const [summaryRes, urgentRes] = await Promise.all([
        fetch('/api/lab/summary', { cache: 'no-store' }).catch(() => null),
        fetch('/api/lab/orders?queue=urgent&limit=6', { cache: 'no-store' }).catch(
          () => null,
        ),
      ]);

      let nextSummaryOk = false;
      let nextUrgentOk = false;

      if (summaryRes) {
        const payload = (await summaryRes.json().catch(() => null)) as
          | LabEnvelope<LabDashboardSummary>
          | LabFetchError
          | null;
        if (summaryRes.ok && isLabEnvelope<LabDashboardSummary>(payload)) {
          setSummary(payload.data);
          setSummarySource(payload.source);
          setSummaryError(null);
          nextSummaryOk = true;
        } else {
          setSummary(null);
          setSummaryError({
            message:
              payload && typeof payload === 'object' && 'message' in payload
                ? String(payload.message)
                : `No se pudo actualizar el resumen (${summaryRes.status}).`,
            statusCode: summaryRes.status || 502,
            requestId:
              payload && typeof payload === 'object' && 'requestId' in payload
                ? (payload.requestId ?? null)
                : null,
            lastUpdatedAt: null,
          });
        }
      } else {
        setSummary(null);
        setSummaryError({
          message: 'No fue posible conectar con el servicio local.',
          statusCode: 503,
          requestId: null,
          lastUpdatedAt: null,
        });
      }

      if (urgentRes) {
        const payload = (await urgentRes.json().catch(() => null)) as
          | LabEnvelope<LabOrdersPage>
          | LabFetchError
          | null;
        if (urgentRes.ok && isLabEnvelope<LabOrdersPage>(payload)) {
          setUrgentOrders(payload.data);
          setUrgentSource(payload.source);
          setUrgentError(null);
          nextUrgentOk = true;
        } else {
          setUrgentOrders(null);
          setUrgentError({
            message:
              payload && typeof payload === 'object' && 'message' in payload
                ? String(payload.message)
                : `No se pudo actualizar la lista de urgentes (${urgentRes.status}).`,
            statusCode: urgentRes.status || 502,
            requestId:
              payload && typeof payload === 'object' && 'requestId' in payload
                ? (payload.requestId ?? null)
                : null,
            lastUpdatedAt: null,
          });
        }
      } else {
        setUrgentOrders(null);
        setUrgentError({
          message: 'No fue posible conectar con el servicio local.',
          statusCode: 503,
          requestId: null,
          lastUpdatedAt: null,
        });
      }

      setClientBackendConnected(nextSummaryOk || nextUrgentOk);
      router.refresh();
    } finally {
      setIsRetrying(false);
    }
  }

  const footerText = !labEnabled
    ? 'Vista operativa restringida en este ambiente.'
    : !effectiveBackendConnected && !summaryOk && !urgentOk
      ? 'Sin conexión con el servidor local.'
      : !urgentOk
        ? 'No se pudo actualizar la cola prioritaria.'
        : buildPriorityFooterText({
            visibleCount: priorityOrders.length,
            urgentOk,
            hasMoreUrgent,
            summaryCounts: summary?.counts ?? null,
          });

  const lastUpdatedIso = summary?.generatedAt ?? urgentOrders?.generatedAt ?? null;
  const lastUpdatedLabel = lastUpdatedIso
    ? formatMexicoDateTime(lastUpdatedIso, '—')
    : '—';

  const isOffline =
    !labEnabled || (!effectiveBackendConnected && !summaryOk && !urgentOk);

  return (
    <div className="space-y-3 md:space-y-4">
      {!embedded ? (
        <header className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[22px] lg:text-2xl">
              Estado del sistema
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
              Resumen operativo de atención y pedidos pendientes.
            </p>
          </div>

          {initialOperation.isSimulation ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)] whitespace-nowrap">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
              <span>Simulación · {initialOperation.appEnv}</span>
            </span>
          ) : null}
        </header>
      ) : null}

      {/* Band 1: Estado de operación */}
      <section
        aria-label="Estado de operación"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <div className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                effectiveBackendConnected
                  ? 'bg-emerald-600 dark:bg-emerald-400'
                  : 'bg-rose-600 dark:bg-rose-400'
              }`}
            />
            <span className="text-[var(--text-secondary)]">
              Backend:{' '}
              <strong className="font-semibold text-[var(--text-primary)]">
                {effectiveBackendLabel}
              </strong>
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-[var(--text-secondary)]"
            />
            <span className="text-[var(--text-secondary)]">
              Mercado Libre:{' '}
              <strong className="font-semibold text-[var(--text-primary)]">
                {initialOperation.mlLabel}
              </strong>
            </span>
          </div>
        </div>

        {initialOperation.safetyNotice ? (
          <span className="text-[11px] font-medium text-[var(--text-secondary)] sm:text-xs">
            {initialOperation.safetyNotice}
          </span>
        ) : null}
      </section>

      {/* Aviso si falló solo el resumen de conteos mientras las demás vistas siguen activas */}
      {labEnabled && summaryError && urgentOk ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs sm:px-4"
        >
          <span className="text-[var(--alert-warning-text)]">
            No se pudo actualizar el resumen de conteos. {summaryError.message}
          </span>
          <button
            type="button"
            disabled={isRetrying}
            onClick={() => void handleRetry()}
            className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60"
          >
            {isRetrying ? 'Reintentando…' : 'Reintentar'}
          </button>
        </div>
      ) : null}

      {/* Band 2: 4 KPIs clicables */}
      <section
        aria-label="Indicadores operativos"
        className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 xl:gap-3"
      >
        {kpiCards.map((card) => {
          const valueText = card.value === null ? '—' : String(card.value);
          return (
            <Link
              key={card.id}
              href={card.href}
              className={`group flex min-h-[64px] min-w-0 flex-col justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)] md:min-h-[84px] md:px-3.5 md:py-3 lg:min-h-[92px] ${
                card.highlightUrgent
                  ? 'border-l-[3px] border-l-[var(--lumaes-orange)]'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {card.label}
                </span>
                <span
                  aria-hidden="true"
                  className="text-xs text-[var(--text-secondary)] opacity-75 transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-text)] group-hover:opacity-100"
                >
                  →
                </span>
              </div>

              <span
                className={`mt-1 text-[22px] font-bold leading-none tracking-[-0.02em] tabular-nums md:text-[26px] lg:text-[29px] ${KPI_VALUE_CLASSES[card.tone]}`}
              >
                {valueText}
              </span>

              <span className="mt-1 hidden text-[11px] leading-snug text-[var(--text-secondary)] md:block">
                {card.hint}
              </span>
            </Link>
          );
        })}
      </section>

      {/* Band 3: Contenido principal (Atención prioritaria + Accesos rápidos + Diagnóstico) */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,2.05fr)_minmax(280px,1fr)] xl:items-start xl:gap-4">
        {/* Columna principal: Atención prioritaria */}
        <section
          aria-label="Atención prioritaria"
          className="min-w-0 overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-3 sm:px-4">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                Atención prioritaria
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Pedidos vencidos o próximos a vencer que requieren revisión.
              </p>
            </div>

            {labEnabled && effectiveBackendConnected ? (
              <Link
                href="/pedidos?queue=urgent"
                className="inline-flex min-h-[34px] shrink-0 items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-text)] whitespace-nowrap transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                Ver urgentes →
              </Link>
            ) : null}
          </div>

          {isOffline ? (
            <div className="space-y-3 p-4 sm:p-5" role="alert">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {!labEnabled
                    ? 'Vista operativa no habilitada en este ambiente'
                    : 'No fue posible conectar con el backend'}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {!labEnabled
                    ? 'Esta instancia solo permite consultas operativas en ambientes autorizados.'
                    : (urgentError?.message ??
                      summaryError?.message ??
                      'Verifica que el servicio de API local esté activo e intenta nuevamente.')}
                </p>
              </div>

              {labEnabled ? (
                <button
                  type="button"
                  disabled={isRetrying}
                  onClick={() => void handleRetry()}
                  className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
                >
                  {isRetrying ? 'Reintentando…' : 'Reintentar'}
                </button>
              ) : null}
            </div>
          ) : !urgentOk ? (
            <div className="space-y-3 p-4 sm:p-5" role="alert">
              <div>
                <h3 className="text-sm font-semibold text-[var(--alert-danger-text)]">
                  No se pudieron cargar los pedidos urgentes
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {urgentError?.message ??
                    'Ocurrió un error al consultar la cola urgente.'}
                </p>
              </div>

              <button
                type="button"
                disabled={isRetrying}
                onClick={() => void handleRetry()}
                className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
              >
                {isRetrying ? 'Reintentando…' : 'Reintentar'}
              </button>
            </div>
          ) : priorityOrders.length === 0 ? (
            <div className="space-y-2.5 p-4 sm:p-5">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {summary && summary.counts.all > 0
                    ? 'Sin pedidos urgentes en este momento'
                    : 'No hay pedidos pendientes'}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {summary && summary.counts.all > 0
                    ? `Hay ${summary.counts.all} ${
                        summary.counts.all === 1 ? 'pedido activo' : 'pedidos activos'
                      } en bandeja sin alertas inmediatas de despacho.`
                    : 'La bandeja operativa no tiene pedidos pendientes ni alertas activas.'}
                </p>
              </div>

              <Link
                href="/pedidos"
                className="inline-flex min-h-[38px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                {summary && summary.counts.all > 0
                  ? 'Ver todos los pedidos →'
                  : 'Ir a Pedidos pendientes →'}
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {priorityOrders.map((order) => {
                const productInfo = summarizePriorityLines(order);
                const instrMeta = getInstructionStatusMeta(order.instructionStatus);
                const deadlineInfo = formatCompactDeadline(
                  order.shipping.deadlineStatus,
                  order.shipping.deadlineAt,
                  summary?.referenceClock,
                );
                const isOverdue = order.shipping.deadlineStatus === 'overdue';
                const rowBorderClass = isOverdue
                  ? 'border-l-[3px] border-l-[#b63040]'
                  : 'border-l-[3px] border-l-[var(--lumaes-orange)]';
                const detailHref = `/pedidos?queue=urgent&selected=${encodeURIComponent(order.id)}`;

                return (
                  <li
                    key={order.id}
                    className={`px-3.5 py-2.5 transition-colors hover:bg-[var(--bg-elevated)] sm:px-4 sm:py-3 ${rowBorderClass}`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <strong className="break-words [overflow-wrap:anywhere] text-sm font-semibold text-[var(--text-primary)]">
                            {productInfo.primaryName}
                          </strong>
                          {productInfo.extraCount > 0 ? (
                            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                              +{productInfo.extraCount}{' '}
                              {productInfo.extraCount === 1
                                ? 'producto'
                                : 'productos'}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--text-secondary)]">
                          <span className="break-words [overflow-wrap:anywhere] font-medium text-[var(--text-primary)]/85">
                            {order.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="break-words [overflow-wrap:anywhere]">
                            {productInfo.skus}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums whitespace-nowrap">
                            {order.units.total}{' '}
                            {order.units.total === 1 ? 'pieza' : 'piezas'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 sm:shrink-0 sm:justify-end">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CompactTag
                            label={deadlineInfo.label}
                            tone={deadlineInfo.tone}
                            showDot
                          />
                          {deadlineInfo.sublabel ? (
                            <span className="hidden text-[11px] whitespace-nowrap text-[var(--text-secondary)] md:inline">
                              {deadlineInfo.sublabel}
                            </span>
                          ) : null}
                          <span className="hidden sm:inline-flex">
                            {order.commercialStatus === 'cancelled' ? (
                              <CompactTag label="Cancelado" tone="danger" />
                            ) : (
                              <CompactTag
                                label={instrMeta.label}
                                tone={instrMeta.tone}
                              />
                            )}
                          </span>
                        </div>

                        <Link
                          href={detailHref}
                          aria-label={`Ver pedido ${order.id}`}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] whitespace-nowrap transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] sm:min-h-[36px]"
                        >
                          Ver →
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] sm:px-4">
            <span>{footerText}</span>
            {urgentOk && priorityOrders.length > 0 && hasMoreUrgent ? (
              <Link
                href="/pedidos?queue=urgent"
                className="font-semibold text-[var(--accent-text)] hover:underline"
              >
                Ver todos los urgentes →
              </Link>
            ) : null}
          </div>
        </section>

        {/* Columna secundaria: Accesos rápidos + Diagnóstico colapsable */}
        <aside className="flex min-w-0 flex-col gap-3 xl:gap-4" aria-label="Accesos y diagnóstico">
          <section
            aria-label="Accesos rápidos"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4"
          >
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Accesos rápidos
            </h2>

            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
              <Link
                href="/pedidos"
                className="group flex min-h-[52px] items-center justify-between gap-3 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-soft-ink)]">
                    Pedidos pendientes
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Bandeja completa, filtros y detalle lateral
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="shrink-0 text-sm font-semibold text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-text)]"
                >
                  →
                </span>
              </Link>

              {labEnabled ? (
                <Link
                  href="/laboratorio"
                  className="group flex min-h-[52px] items-center justify-between gap-3 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-soft-ink)]">
                      Laboratorio
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      Escenarios simulados, reglas y guías
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-sm font-semibold text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-text)]"
                  >
                    →
                  </span>
                </Link>
              ) : null}
            </div>
          </section>

          <details
            id="panel-diagnostico-sistema"
            className="group rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-[9px] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] sm:px-4 [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    effectiveBackendConnected
                      ? 'bg-emerald-600 dark:bg-emerald-400'
                      : 'bg-rose-600 dark:bg-rose-400'
                  }`}
                />
                <span>Diagnóstico del sistema</span>
              </span>

              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                <span>Detalles</span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  className="h-4 w-4 transition-transform group-open:rotate-180"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m5 8 5 5 5-5"
                  />
                </svg>
              </span>
            </summary>

            <div className="space-y-3 border-t border-[var(--border-subtle)] px-3.5 py-3 text-xs sm:px-4">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
                <dt className="text-[var(--text-secondary)]">Disponibilidad</dt>
                <dd className="text-right font-semibold text-[var(--text-primary)]">
                  {effectiveAvailabilityText}
                </dd>

                <dt className="text-[var(--text-secondary)]">API Backend</dt>
                <dd className="text-right font-medium text-[var(--text-primary)]">
                  {effectiveBackendLabel}
                </dd>

                <dt className="text-[var(--text-secondary)]">Ambiente</dt>
                <dd className="text-right font-medium text-[var(--text-primary)]">
                  {initialOperation.appEnv}
                </dd>

                <dt className="text-[var(--text-secondary)]">Versión</dt>
                <dd className="text-right font-medium text-[var(--text-primary)]">
                  {initialOperation.version}
                </dd>

                <dt className="text-[var(--text-secondary)]">Origen de datos</dt>
                <dd className="break-words text-right font-medium text-[var(--text-primary)]">
                  {getDataSourceLabel(effectiveSource)}
                </dd>

                <dt className="text-[var(--text-secondary)]">Zona horaria</dt>
                <dd className="text-right font-medium text-[var(--text-primary)]">
                  {summary?.timezone ?? 'America/Mexico_City'}
                </dd>

                <dt className="text-[var(--text-secondary)]">Reloj de referencia</dt>
                <dd className="text-right font-medium text-[var(--text-primary)]">
                  {summary
                    ? formatMexicoDateTime(summary.referenceClock, '—')
                    : '—'}
                </dd>

                <dt className="text-[var(--text-secondary)]">Umbral próximo</dt>
                <dd className="text-right font-medium text-[var(--text-primary)]">
                  {summary ? `≤ ${summary.nearDeadlineThresholdMinutes} min` : '—'}
                </dd>

                <dt className="text-[var(--text-secondary)]">Actualización</dt>
                <dd className="text-right font-medium text-[var(--text-primary)]">
                  {lastUpdatedLabel}
                </dd>
              </dl>

              {labEnabled ? (
                <div className="flex items-center justify-end border-t border-[var(--border-subtle)] pt-2.5">
                  <button
                    type="button"
                    disabled={isRetrying}
                    onClick={() => void handleRetry()}
                    className="inline-flex min-h-[36px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
                  >
                    {isRetrying ? 'Actualizando…' : 'Actualizar ahora'}
                  </button>
                </div>
              ) : null}
            </div>
          </details>
        </aside>
      </div>
    </div>
  );
}
