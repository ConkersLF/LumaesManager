'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import type { BoardResponse, BoardRow, BoardState } from '@lumaes/contracts';
import type { CatalogClientError } from '../lib/catalog-contract';
import { formatDecimalAmountString, sanitizeDisplayToken } from '../lib/contract-sales';
import { formatMexicoDateTime, formatMexicoShortTime } from '../lib/format';
import {
  APPROVAL_STATES,
  BOARD_DEFAULT_SIZE,
  BOARD_PAGE_SIZES,
  BOARD_STATES,
  buildBoardApprovalHref,
  buildBoardBrowserQuery,
  buildBoardCommand,
  buildBoardEditorHref,
  buildBoardFilterChips,
  buildBoardOrderDetailHref,
  buildBoardPersonalizationHref,
  buildBoardProductionHref,
  clearBoardFilterKey,
  countActiveBoardFilters,
  countAdvancedBoardFilters,
  EMPTY_BOARD_FILTERS,
  formatBoardCount,
  formatBoardPercent,
  formatBoardReason,
  getBoardApprovalMeta,
  getBoardAssessmentMeta,
  getBoardCategoryMeta,
  getBoardCommercialStatusMeta,
  getBoardReplyStateLabel,
  getBoardUnitStateMeta,
  getBoardWorkStageMeta,
  getCatalogClassMeta,
  KNOWN_BOARD_COMMERCIAL_STATUSES,
  postBoardAssessmentCurrent,
  postBoardWorkMessages,
  postBoardWorkReleases,
  postBoardWorkStatus,
  postPersonalizationBoard,
  resolveBoardRowOnDemandPolicy,
  summarizeUnitStatesList,
  UNIT_STATES,
  type BoardBrowserState,
  type BoardPageSize,
  type BoardRowOnDemandDetail,
  type BoardSortDirection,
  type BoardUiFilters,
} from '../lib/personalization-board-contract';
import { CompactTag } from './StatusBadges';

function errorHeading(err: CatalogClientError): string {
  switch (err.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Acceso o ámbito no autorizado';
    case 'parameters':
      return 'Parámetros de consulta inválidos';
    case 'payload_too_large':
      return 'Solicitud demasiado extensa';
    case 'not_found':
      return 'Registro no encontrado en el ámbito';
    case 'contract_error':
      return 'Respuesta administrativa no verificable';
    case 'unavailable':
      return 'Servicio temporalmente no disponible';
    default:
      return 'No se pudo consultar la bandeja';
  }
}

function ratioWidth(part: number | null | undefined, total: number | null | undefined): string {
  if (
    typeof part !== 'number' ||
    typeof total !== 'number' ||
    !Number.isFinite(part) ||
    !Number.isFinite(total) ||
    total <= 0
  ) {
    return '0%';
  }
  const pct = Math.max(0, Math.min(100, (part / total) * 100));
  return `${pct.toFixed(1)}%`;
}

function RowLinesPreview({
  row,
  expanded,
  onToggleExpand,
}: {
  row: BoardRow;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const first = row.lines[0];
  if (!first) {
    return (
      <span className="text-xs italic text-[var(--text-secondary)]">
        Sin líneas activas registradas
      </span>
    );
  }
  const cls = getCatalogClassMeta(first.classification);
  const title = first.product?.trim() || first.sku?.trim() || first.item;

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-[var(--text-primary)]">{title}</span>
        <CompactTag label={cls.label} tone={cls.tone} />
      </div>
      <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
        <span className="font-mono">{first.item}</span>
        {first.variation ? ` · Var. ${first.variation}` : ''}
        {first.sku ? ` · SKU ${first.sku}` : ''}
        {' · '}Cant. {first.quantity ?? 'Desconocida'}
        {first.version !== null ? ` · Plan v${first.version}` : ''}
      </p>
      {row.lines.length > 1 ? (
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          className="inline-flex min-h-[30px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[11px] font-semibold text-[var(--accent-text)] hover:border-[var(--accent)]"
        >
          {expanded
            ? 'Ocultar líneas adicionales'
            : `+ ${row.lines.length - 1} ${row.lines.length - 1 === 1 ? 'línea más' : 'líneas más'} (${row.lines.length} total)`}
        </button>
      ) : null}
    </div>
  );
}

function RowExpandedLines({ row }: { row: BoardRow }) {
  return (
    <div className="mt-2 space-y-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
        Detalle de líneas de la venta {row.sale} ({row.lines.length})
      </p>
      <ul className="space-y-1.5">
        {row.lines.map((line) => {
          const cls = getCatalogClassMeta(line.classification);
          return (
            <li
              key={line.line}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
            >
              <div className="min-w-0">
                <p className="font-semibold text-[var(--text-primary)]">
                  {line.product ?? 'Sin producto nominal en catálogo'}
                </p>
                <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                  {line.item}
                  {line.variation ? ` · var ${line.variation}` : ' · base'}
                  {line.sku ? ` · ${line.sku}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-[5px] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                  Cant. {line.quantity ?? 'Desconocida'}
                </span>
                <CompactTag label={cls.label} tone={cls.tone} />
                {line.version !== null ? (
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    Plan v{line.version}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ContractPersonalizationsBoard({
  initialState,
}: {
  initialState?: BoardBrowserState;
} = {}) {
  const initial = initialState ?? {
    filters: EMPTY_BOARD_FILTERS,
    sort: 'desc' as BoardSortDirection,
    page: 1,
    size: BOARD_DEFAULT_SIZE,
  };
  const initialMountRef = useRef<BoardBrowserState>(initial);
  const [draftFilters, setDraftFilters] = useState<BoardUiFilters>(initial.filters);
  const [appliedFilters, setAppliedFilters] = useState<BoardUiFilters>(initial.filters);
  const [sort, setSort] = useState<BoardSortDirection>(initial.sort);
  const [page, setPage] = useState<number>(initial.page);
  const [size, setSize] = useState<BoardPageSize>(initial.size);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(
    () => countAdvancedBoardFilters(initial.filters) > 0,
  );

  const [data, setData] = useState<BoardResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorState, setErrorState] = useState<CatalogClientError | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');
  const [expandedSales, setExpandedSales] = useState<Record<string, boolean>>({});
  const [copiedSale, setCopiedSale] = useState<string | null>(null);

  const [selectedRow, setSelectedRow] = useState<BoardRow | null>(null);
  const [detailBySale, setDetailBySale] = useState<Record<string, BoardRowOnDemandDetail>>({});
  const [detailLoadingSale, setDetailLoadingSale] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<CatalogClientError | null>(null);

  const boardAbortRef = useRef<AbortController | null>(null);
  const detailAbortRef = useRef<AbortController | null>(null);
  const boardSeqRef = useRef<number>(0);
  const detailSeqRef = useRef<number>(0);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const drawerCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerReturnFocusRef = useRef<HTMLElement | null>(null);
  const saleInputRef = useRef<HTMLInputElement | null>(null);

  const clearProtectedState = useCallback(() => {
    setData(null);
    setSelectedRow(null);
    setDetailBySale({});
    setDetailLoadingSale(null);
    setDetailError(null);
  }, []);

  const executeBoardFetch = useCallback(
    async (
      nextFilters: BoardUiFilters,
      nextSort: BoardSortDirection,
      nextPage: number,
      nextSize: BoardPageSize,
    ) => {
      const built = buildBoardCommand(nextFilters, {
        sort: nextSort,
        page: nextPage,
        size: nextSize,
      });
      if (!built.ok) {
        setValidationError(built.message);
        setAnnouncement(built.message);
        return;
      }

      setValidationError(null);
      setErrorState(null);
      setAppliedFilters(built.normalizedFilters);
      setSort(nextSort);
      setPage(nextPage);
      setSize(nextSize);
      setIsLoading(true);
      if (typeof window !== 'undefined') {
        const qs = buildBoardBrowserQuery({
          filters: built.normalizedFilters,
          sort: nextSort,
          page: nextPage,
          size: nextSize,
        });
        window.history.replaceState(null, '', qs ? `/personalizaciones?${qs}` : '/personalizaciones');
      }

      boardAbortRef.current?.abort();
      const controller = new AbortController();
      boardAbortRef.current = controller;
      const seq = boardSeqRef.current + 1;
      boardSeqRef.current = seq;

      const result = await postPersonalizationBoard(built.command, controller.signal);
      if (seq !== boardSeqRef.current) return;

      if (!result.ok) {
        if ('aborted' in result && result.aborted) return;
        if ('error' in result) {
          if (result.error.securityBarrier) {
            clearProtectedState();
          }
          setErrorState(result.error);
          setAnnouncement(result.error.message);
        }
        setIsLoading(false);
        return;
      }

      setData(result.data);
      setIsLoading(false);
      setAnnouncement(
        `Bandeja de personalizaciones actualizada: ${result.data.total} ${result.data.total === 1 ? 'orden' : 'órdenes'} encontradas.`,
      );
    },
    [clearProtectedState],
  );

  useEffect(() => {
    const init = initialMountRef.current;
    void executeBoardFetch(init.filters, init.sort, init.page, init.size);
    return () => {
      boardAbortRef.current?.abort();
      detailAbortRef.current?.abort();
    };
  }, [executeBoardFetch]);

  const activeFiltersCount = useMemo(() => countActiveBoardFilters(appliedFilters), [appliedFilters]);
  const advancedFiltersCount = useMemo(
    () => countAdvancedBoardFilters(draftFilters),
    [draftFilters],
  );
  const filterChips = useMemo(() => buildBoardFilterChips(appliedFilters), [appliedFilters]);

  const totalPages = useMemo(() => {
    if (!data) return 1;
    return Math.max(1, Math.ceil(data.total / Math.max(1, data.size)));
  }, [data]);

  const isOutOfRangePage = Boolean(data && data.total > 0 && data.rows.length === 0);
  const isStaleAfterError = Boolean(errorState && data);

  const visibleRows = data?.rows ?? [];
  const activeDrawerRow = useMemo(() => {
    if (!selectedRow) return null;
    return visibleRows.find((r) => r.sale === selectedRow.sale) ?? selectedRow;
  }, [selectedRow, visibleRows]);

  const openDrawer = useCallback((row: BoardRow, triggerEl: HTMLElement | null) => {
    drawerReturnFocusRef.current = triggerEl;
    setDetailError(null);
    setSelectedRow(row);
  }, []);

  const closeDrawer = useCallback(() => {
    detailAbortRef.current?.abort();
    detailSeqRef.current += 1;
    setDetailLoadingSale(null);
    setDetailError(null);
    setSelectedRow(null);
    const prevEl = drawerReturnFocusRef.current;
    if (prevEl && typeof prevEl.focus === 'function') {
      window.requestAnimationFrame(() => prevEl.focus());
    }
  }, []);

  useEffect(() => {
    if (!activeDrawerRow) return;
    drawerCloseBtnRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDrawerRow, closeDrawer]);

  function handleDrawerKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Tab' || !drawerRef.current) return;
    const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  async function handleLoadOnDemandDetail(row: BoardRow) {
    const policy = resolveBoardRowOnDemandPolicy(row);
    if (policy.kind === 'none') return;

    detailAbortRef.current?.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;
    const seq = detailSeqRef.current + 1;
    detailSeqRef.current = seq;
    setDetailError(null);
    setDetailLoadingSale(row.sale);

    const handleFailure = (err: CatalogClientError) => {
      if (seq !== detailSeqRef.current) return;
      if (err.securityBarrier) {
        clearProtectedState();
        setErrorState(err);
      } else {
        setDetailError(err);
      }
      setDetailLoadingSale(null);
    };

    if (policy.kind === 'assessment') {
      const res = await postBoardAssessmentCurrent(row.sale, controller.signal);
      if (seq !== detailSeqRef.current) return;
      if (!res.ok) {
        if ('aborted' in res && res.aborted) return;
        if ('error' in res) handleFailure(res.error);
        return;
      }
      setDetailBySale((prev) => ({
        ...prev,
        [row.sale]: { ...prev[row.sale], sale: row.sale, assessment: res.data },
      }));
      setDetailLoadingSale(null);
      return;
    }

    if (policy.kind === 'work_pre_release') {
      const [statusRes, msgRes] = await Promise.all([
        postBoardWorkStatus(row.sale, controller.signal),
        postBoardWorkMessages(row.sale, controller.signal),
      ]);
      if (seq !== detailSeqRef.current) return;
      for (const r of [statusRes, msgRes]) {
        if (!r.ok) {
          if ('aborted' in r && r.aborted) return;
          if ('error' in r) {
            handleFailure(r.error);
            return;
          }
        }
      }
      if (statusRes.ok && msgRes.ok) {
        setDetailBySale((prev) => ({
          ...prev,
          [row.sale]: {
            ...prev[row.sale],
            sale: row.sale,
            workStatus: statusRes.data,
            workMessages: msgRes.data,
          },
        }));
      }
      setDetailLoadingSale(null);
      return;
    }

    const [statusRes, releasesRes] = await Promise.all([
      postBoardWorkStatus(row.sale, controller.signal),
      postBoardWorkReleases(row.sale, controller.signal),
    ]);
    if (seq !== detailSeqRef.current) return;
    for (const r of [statusRes, releasesRes]) {
      if (!r.ok) {
        if ('aborted' in r && r.aborted) return;
        if ('error' in r) {
          handleFailure(r.error);
          return;
        }
      }
    }
    if (statusRes.ok && releasesRes.ok) {
      setDetailBySale((prev) => ({
        ...prev,
        [row.sale]: {
          ...prev[row.sale],
          sale: row.sale,
          workStatus: statusRes.data,
          workReleases: releasesRes.data,
        },
      }));
    }
    setDetailLoadingSale(null);
  }

  function handleApplySubmit(e: FormEvent) {
    e.preventDefault();
    void executeBoardFetch(draftFilters, sort, 1, size);
  }

  function handleQuickFilterPatch(patch: Partial<BoardUiFilters>) {
    const nextDraft = { ...draftFilters, ...patch };
    setDraftFilters(nextDraft);
    void executeBoardFetch(nextDraft, sort, 1, size);
  }

  function handleToggleCategory(category: BoardState) {
    const nextCategory = appliedFilters.category === category ? '' : category;
    handleQuickFilterPatch({ category: nextCategory });
  }

  function handleResetAllFilters() {
    setDraftFilters(EMPTY_BOARD_FILTERS);
    void executeBoardFetch(EMPTY_BOARD_FILTERS, 'desc', 1, size);
    saleInputRef.current?.focus();
  }

  async function handleCopySale(sale: string) {
    try {
      await navigator.clipboard.writeText(sale);
      setCopiedSale(sale);
      setAnnouncement(`Identificador ${sale} copiado al portapapeles.`);
      window.setTimeout(() => {
        setCopiedSale((curr) => (curr === sale ? null : curr));
      }, 2200);
    } catch {
      setAnnouncement(`No se pudo copiar automáticamente el identificador ${sale}.`);
    }
  }

  if (errorState && errorState.securityBarrier) {
    return (
      <div className="space-y-4">
        <section
          role="alert"
          aria-label="Restricción de seguridad en personalizaciones"
          className="space-y-3 rounded-[9px] border border-[var(--alert-danger-text)] bg-[var(--bg-surface)] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center gap-2">
            <CompactTag
              label={errorState.statusCode ? `HTTP ${errorState.statusCode}` : 'Bloqueado'}
              tone="danger"
              showDot
            />
            <h1 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
              {errorHeading(errorState)}
            </h1>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            {errorState.message}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {errorState.needsLogin ? (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:text-sm"
              >
                Iniciar sesión nuevamente
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void executeBoardFetch(appliedFilters, sort, page, size)}
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
              >
                Reintentar consulta
              </button>
            )}
            <Link
              href="/pedidos?fuente=contrato"
              className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
            >
              Ir a Pedidos
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const indicators = data?.indicators ?? null;
  const waitingReadyTotal = indicators
    ? indicators.categories.WAITING + indicators.categories.READY
    : null;

  const nonZeroCategories = indicators
    ? BOARD_STATES.filter((c) => indicators.categories[c] > 0)
    : [];

  return (
    <div className="space-y-3.5 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Banda permanente de ambiente y contrato */}
      <section
        aria-label="Advertencia permanente del módulo de personalizaciones"
        className="flex flex-col gap-1.5 rounded-[9px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--bg-surface)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <CompactTag label="Solo lectura" tone="warning" showDot />
          <strong className="font-semibold text-[var(--text-primary)]">Contrato de prueba</strong>
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            Testing
          </span>
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            Comercial deshabilitado
          </span>
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            Automatización deshabilitada
          </span>
        </div>
        <p className="text-[11px] text-[var(--text-secondary)] sm:text-xs">
          Proyección agregada por orden · sin acceso a contenido privado ni acciones de edición en esta vista.
        </p>
      </section>

      {/* Encabezado operativo */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-[var(--lumaes-petroleum)] sm:text-2xl">
            Personalizaciones
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
            Supervisa cobertura, suficiencia, aprobación, liberación, taller, calidad e incidencias antes del despacho.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isStaleAfterError ? (
            <CompactTag label="Lectura previa no vigente" tone="warning" showDot />
          ) : (
            <CompactTag label={`Fuente: ${data?.source ?? 'contract'}`} tone="neutral" />
          )}
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void executeBoardFetch(appliedFilters, sort, page, size)}
            className="inline-flex min-h-[42px] items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] disabled:opacity-60 sm:text-sm"
          >
            {isLoading ? 'Consultando…' : 'Actualizar consulta'}
          </button>
        </div>
      </header>

      {/* 6 Tarjetas KPI globales (exclusivamente desde indicators del servidor) */}
      <section aria-label="Indicadores globales del conjunto filtrado" className="space-y-2">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {/* 1. Esperando datos / Listas */}
          <article className="flex flex-col justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Esperando / Listas
              </p>
              <p
                data-testid="kpi-waiting-ready"
                className="text-xl font-bold tabular-nums text-[var(--text-primary)]"
              >
                {waitingReadyTotal === null ? '—' : formatDecimalAmountString(String(waitingReadyTotal))}
              </p>
            </div>
            <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => handleToggleCategory('WAITING')}
                className={`rounded-[4px] px-1.5 py-0.5 font-medium transition-colors ${
                  appliedFilters.category === 'WAITING'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Esperando: {indicators ? indicators.categories.WAITING : '—'}
              </button>
              <button
                type="button"
                onClick={() => handleToggleCategory('READY')}
                className={`rounded-[4px] px-1.5 py-0.5 font-medium transition-colors ${
                  appliedFilters.category === 'READY'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Listas: {indicators ? indicators.categories.READY : '—'}
              </button>
            </div>
          </article>

          {/* 2. Por revisar / Avisos */}
          <article className="flex flex-col justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Por revisar
              </p>
              <p
                data-testid="kpi-review-orders"
                className="text-xl font-bold tabular-nums text-[var(--num-amber)]"
              >
                {indicators ? formatDecimalAmountString(String(indicators.reviewOrders)) : '—'}
              </p>
            </div>
            <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => handleToggleCategory('REVIEW')}
                className={`rounded-[4px] px-1.5 py-0.5 font-medium transition-colors ${
                  appliedFilters.category === 'REVIEW'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Revisión: {indicators ? indicators.categories.REVIEW : '—'}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleQuickFilterPatch({
                    pendingMessage: appliedFilters.pendingMessage === 'true' ? '' : 'true',
                  })
                }
                className={`rounded-[4px] px-1.5 py-0.5 font-medium transition-colors ${
                  appliedFilters.pendingMessage === 'true'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Avisos: {indicators ? indicators.withPendingMessage : '—'}
              </button>
            </div>
          </article>

          {/* 3. Aprobadas / Liberadas */}
          <article className="flex flex-col justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Aprobadas / Liberadas
              </p>
              <p
                data-testid="kpi-approved-released"
                className="text-xl font-bold tabular-nums text-[var(--text-primary)]"
              >
                {indicators
                  ? `${indicators.approvedOrders} / ${indicators.releasedOrders}`
                  : '—'}
              </p>
            </div>
            <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  handleQuickFilterPatch({
                    approval: appliedFilters.approval === 'APPROVED' ? '' : 'APPROVED',
                  })
                }
                className={`rounded-[4px] px-1.5 py-0.5 font-medium transition-colors ${
                  appliedFilters.approval === 'APPROVED'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Aprobadas: {indicators ? indicators.approvedOrders : '—'}
              </button>
            </div>
          </article>

          {/* 4. En producción */}
          <article className="flex flex-col justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                En producción
              </p>
              <p
                data-testid="kpi-in-production"
                className="text-xl font-bold tabular-nums text-[var(--num-blue)]"
              >
                {indicators ? formatDecimalAmountString(String(indicators.inProduction)) : '—'}
              </p>
            </div>
            <p className="mt-2 text-[11px] leading-tight text-[var(--text-secondary)]">
              Preparadas, en grabado o grabadas ({indicators ? indicators.categories.ENGRAVING : '—'} en taller activo)
            </p>
          </article>

          {/* 5. Con incidencia (exact filter match!) */}
          <button
            type="button"
            onClick={() =>
              handleQuickFilterPatch({
                incident: appliedFilters.incident === 'true' ? '' : 'true',
              })
            }
            className={`flex flex-col justify-between rounded-[9px] border p-3 text-left transition-colors ${
              appliedFilters.incident === 'true'
                ? 'border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Con incidencia
              </p>
              <p
                data-testid="kpi-with-incident"
                className="text-xl font-bold tabular-nums text-[var(--num-red)]"
              >
                {indicators ? formatDecimalAmountString(String(indicators.withIncident)) : '—'}
              </p>
            </div>
            <p className="mt-2 text-[11px] leading-tight text-[var(--text-secondary)]">
              {appliedFilters.incident === 'true'
                ? 'Filtro activo · clic para quitar'
                : 'Filtrar incidencias abiertas (incluso suspendidas)'}
            </p>
          </button>

          {/* 6. Incompletas */}
          <button
            type="button"
            onClick={() => handleToggleCategory('INCOMPLETE')}
            className={`flex flex-col justify-between rounded-[9px] border p-3 text-left transition-colors ${
              appliedFilters.category === 'INCOMPLETE'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Incompletas
              </p>
              <p
                data-testid="kpi-incomplete-orders"
                className="text-xl font-bold tabular-nums text-[var(--num-red)]"
              >
                {indicators ? formatDecimalAmountString(String(indicators.incompleteOrders)) : '—'}
              </p>
            </div>
            <p className="mt-2 text-[11px] leading-tight text-[var(--text-secondary)]">
              {appliedFilters.category === 'INCOMPLETE'
                ? 'Filtro INCOMPLETE activo'
                : 'Déficit conocido vs elegibles'}
            </p>
          </button>
        </div>

        {/* Franja global de unidades del conjunto filtrado */}
        <section
          aria-label="Totales globales de unidades del conjunto filtrado"
          data-testid="board-units-strip"
          className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 sm:px-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2 text-xs">
            <span className="font-semibold text-[var(--text-primary)]">
              Unidades acumuladas del conjunto filtrado (antes de paginar)
            </span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Excluyen productos estándar · cualquier magnitud desconocida conserva «Desconocido»
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <div>
              <p className="text-[11px] text-[var(--text-secondary)]">Elegibles</p>
              <p className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                {indicators ? formatBoardCount(indicators.eligible) : '—'}
              </p>
            </div>

            <div>
              <p className="text-[11px] text-[var(--text-secondary)]">Asignadas</p>
              <p className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                {indicators ? formatBoardCount(indicators.assigned) : '—'}
              </p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full bg-[var(--accent)]"
                  style={{ width: ratioWidth(indicators?.assigned, indicators?.eligible) }}
                />
              </div>
            </div>

            <div>
              <p className="text-[11px] text-[var(--text-secondary)]">Completas</p>
              <p className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                {indicators ? formatBoardCount(indicators.complete) : '—'}
              </p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full bg-[var(--lumaes-orange)]"
                  style={{ width: ratioWidth(indicators?.complete, indicators?.eligible) }}
                />
              </div>
            </div>

            <div>
              <p className="text-[11px] text-[var(--text-secondary)]">Liberadas</p>
              <p className="text-sm font-bold tabular-nums text-[var(--num-blue)]">
                {indicators ? formatBoardCount(indicators.released) : '—'}
              </p>
            </div>

            <div>
              <p className="text-[11px] text-[var(--text-secondary)]">Verificadas</p>
              <p className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                {indicators ? formatBoardCount(indicators.verified) : '—'}
              </p>
            </div>

            <div>
              <p className="text-[11px] text-[var(--text-secondary)]">Pendientes</p>
              <p className="text-sm font-bold tabular-nums text-[var(--num-amber)]">
                {indicators ? formatBoardCount(indicators.pending) : '—'}
              </p>
            </div>

            <div>
              <p className="text-[11px] text-[var(--text-secondary)]">Incidencias abiertas</p>
              <p className="text-sm font-bold tabular-nums text-[var(--num-red)]">
                {indicators ? formatBoardCount(indicators.incidents) : '—'}
              </p>
            </div>
          </div>

          {nonZeroCategories.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                Categorías en conjunto:
              </span>
              {nonZeroCategories.map((cat) => {
                const meta = getBoardCategoryMeta(cat);
                const selected = appliedFilters.category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleToggleCategory(cat)}
                    className={`inline-flex min-h-[28px] items-center gap-1 rounded-[5px] border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span>{meta.label}</span>
                    <span className="tabular-nums opacity-85">
                      {indicators?.categories[cat]}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>
      </section>

      {/* Tarjeta principal: Filtros + Resultados + Tabla/Tarjetas + Paginación */}
      <section
        aria-label="Listado de personalizaciones por venta"
        className="overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <form
          onSubmit={handleApplySubmit}
          className="space-y-2.5 border-b border-[var(--border-subtle)] p-3.5 sm:p-4"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5 2xl:grid-cols-[minmax(160px,1.15fr)_minmax(150px,1fr)_minmax(145px,1fr)_minmax(130px,0.85fr)_minmax(130px,0.85fr)_auto] lg:items-end">
            <div className="min-w-0">
              <label
                htmlFor="board-filter-sale"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Venta exacta
              </label>
              <input
                ref={saleInputRef}
                id="board-filter-sale"
                type="text"
                inputMode="numeric"
                maxLength={30}
                value={draftFilters.sale}
                onChange={(e) => {
                  setValidationError(null);
                  setDraftFilters((prev) => ({ ...prev, sale: e.target.value }));
                }}
                placeholder="Ej. 86010"
                className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[16px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none sm:h-[40px] md:text-sm"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="board-filter-category"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Categoría
              </label>
              <select
                id="board-filter-category"
                value={draftFilters.category}
                onChange={(e) =>
                  handleQuickFilterPatch({
                    category: e.target.value as BoardState | '',
                  })
                }
                className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[14px] text-[var(--text-primary)] hover:border-[var(--border-strong)] sm:h-[40px]"
              >
                <option value="">Todas</option>
                {BOARD_STATES.map((st) => (
                  <option key={st} value={st}>
                    {getBoardCategoryMeta(st).label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="board-filter-status"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Estado comercial
              </label>
              <select
                id="board-filter-status"
                value={draftFilters.status}
                onChange={(e) => handleQuickFilterPatch({ status: e.target.value })}
                className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[14px] text-[var(--text-primary)] hover:border-[var(--border-strong)] sm:h-[40px]"
              >
                <option value="">Todos</option>
                {KNOWN_BOARD_COMMERCIAL_STATUSES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="board-filter-from"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Desde (CDMX)
              </label>
              <input
                id="board-filter-from"
                type="date"
                value={draftFilters.fromDate}
                onChange={(e) => {
                  setValidationError(null);
                  setDraftFilters((prev) => ({ ...prev, fromDate: e.target.value }));
                }}
                className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none sm:h-[40px]"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="board-filter-to"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Hasta incl. (CDMX)
              </label>
              <input
                id="board-filter-to"
                type="date"
                value={draftFilters.toDate}
                onChange={(e) => {
                  setValidationError(null);
                  setDraftFilters((prev) => ({ ...prev, toDate: e.target.value }));
                }}
                className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none sm:h-[40px]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-5 2xl:col-span-1 2xl:flex-nowrap 2xl:justify-end">
              <button
                type="button"
                aria-expanded={showAdvanced}
                aria-controls="board-advanced-filters"
                onClick={() => setShowAdvanced((prev) => !prev)}
                className={`inline-flex h-[44px] items-center justify-center rounded-[7px] border px-3 text-xs font-semibold whitespace-nowrap transition-colors sm:h-[40px] sm:text-sm ${
                  showAdvanced || advancedFiltersCount > 0
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                }`}
              >
                {advancedFiltersCount > 0
                  ? `Filtros avanzados (${advancedFiltersCount})`
                  : 'Filtros avanzados'}
              </button>

              <button
                type="submit"
                className="inline-flex h-[44px] items-center justify-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] whitespace-nowrap transition-colors hover:bg-[var(--accent-hover)] sm:h-[40px] sm:text-sm"
              >
                Aplicar
              </button>

              <button
                type="button"
                disabled={activeFiltersCount === 0 && countActiveBoardFilters(draftFilters) === 0}
                onClick={handleResetAllFilters}
                className="inline-flex h-[44px] items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap transition-colors hover:border-[var(--accent)] disabled:opacity-50 sm:h-[40px] sm:text-sm"
              >
                Limpiar filtros
              </button>
            </div>
          </div>

          {showAdvanced ? (
            <div
              id="board-advanced-filters"
              className="grid grid-cols-1 gap-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
            >
              <div className="min-w-0">
                <label
                  htmlFor="board-filter-item"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Publicación (MLM)
                </label>
                <input
                  id="board-filter-item"
                  type="text"
                  maxLength={33}
                  value={draftFilters.item}
                  onChange={(e) => {
                    setValidationError(null);
                    setDraftFilters((prev) => ({ ...prev, item: e.target.value }));
                  }}
                  placeholder="Ej. MLM101"
                  className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none sm:h-[40px]"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="board-filter-sku"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  SKU exacto
                </label>
                <input
                  id="board-filter-sku"
                  type="text"
                  maxLength={100}
                  value={draftFilters.sku}
                  onChange={(e) => {
                    setValidationError(null);
                    setDraftFilters((prev) => ({ ...prev, sku: e.target.value }));
                  }}
                  placeholder="Ej. BAMBU-1"
                  className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none sm:h-[40px]"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="board-filter-approval"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Aprobación
                </label>
                <select
                  id="board-filter-approval"
                  value={draftFilters.approval}
                  onChange={(e) =>
                    handleQuickFilterPatch({
                      approval: e.target.value as BoardUiFilters['approval'],
                    })
                  }
                  className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] sm:h-[40px]"
                >
                  <option value="">Todas</option>
                  {APPROVAL_STATES.map((st) => (
                    <option key={st} value={st}>
                      {getBoardApprovalMeta(st).label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="board-filter-production"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Producción efectiva
                </label>
                <select
                  id="board-filter-production"
                  value={draftFilters.production}
                  onChange={(e) =>
                    handleQuickFilterPatch({
                      production: e.target.value as BoardUiFilters['production'],
                    })
                  }
                  className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] sm:h-[40px]"
                >
                  <option value="">Todas</option>
                  {UNIT_STATES.map((st) => (
                    <option key={st} value={st}>
                      {getBoardUnitStateMeta(st).label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="board-filter-incident"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Incidencia física
                </label>
                <select
                  id="board-filter-incident"
                  value={draftFilters.incident}
                  onChange={(e) =>
                    handleQuickFilterPatch({
                      incident: e.target.value as BoardUiFilters['incident'],
                    })
                  }
                  className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] sm:h-[40px]"
                >
                  <option value="">Todas</option>
                  <option value="true">Con incidencia física</option>
                  <option value="false">Sin incidencia física</option>
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="board-filter-pending-message"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Mensaje pendiente
                </label>
                <select
                  id="board-filter-pending-message"
                  value={draftFilters.pendingMessage}
                  onChange={(e) =>
                    handleQuickFilterPatch({
                      pendingMessage: e.target.value as BoardUiFilters['pendingMessage'],
                    })
                  }
                  className="h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] sm:h-[40px]"
                >
                  <option value="">Todos</option>
                  <option value="true">Con aviso pendiente</option>
                  <option value="false">Sin aviso pendiente</option>
                </select>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
            <span>
              Fechas civiles en <code className="font-mono">America/Mexico_City</code> (desde 00:00 incl. hasta día siguiente excl. vía <code className="font-mono">mexicoMidnight</code>). Publicación + SKU se validan sobre la misma línea.
            </span>
          </div>

          {validationError ? (
            <div
              role="alert"
              className="rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--tag-danger-ink)]"
            >
              {validationError}
            </div>
          ) : null}

          {filterChips.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                Filtros activos:
              </span>
              {filterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => {
                    const next = clearBoardFilterKey(appliedFilters, chip.key);
                    setDraftFilters(next);
                    void executeBoardFetch(next, sort, 1, size);
                  }}
                  aria-label={`Quitar filtro ${chip.label}`}
                  className="inline-flex min-h-[30px] items-center gap-1.5 rounded-[5px] border border-[var(--accent)] bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-soft-ink)] hover:opacity-90"
                >
                  <span>{chip.label}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          ) : null}
        </form>

        {/* Barra superior de resultados, orden y paginación */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--text-secondary)] sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <span data-testid="board-total-summary" aria-live="polite">
              {isLoading && !data
                ? 'Consultando personalizaciones…'
                : data
                  ? `${formatDecimalAmountString(String(data.total))} ${data.total === 1 ? 'orden encontrada' : 'órdenes encontradas'} · Página ${data.page} de ${totalPages}`
                  : 'Consulta no disponible'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5">
              <span>Orden:</span>
              <select
                aria-label="Orden por fecha observada"
                value={sort}
                onChange={(e) => {
                  const nextSort: BoardSortDirection = e.target.value === 'asc' ? 'asc' : 'desc';
                  void executeBoardFetch(appliedFilters, nextSort, 1, size);
                }}
                className="min-h-[34px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value="desc">Observación más reciente</option>
                <option value="asc">Observación más antigua</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5">
              <span>Por página:</span>
              <select
                aria-label="Filas por página"
                value={size}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  const nextSize: BoardPageSize =
                    raw === 10 || raw === 50 ? raw : 20;
                  void executeBoardFetch(appliedFilters, sort, 1, nextSize);
                }}
                className="min-h-[34px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--text-primary)]"
              >
                {BOARD_PAGE_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Error no bloqueante (503 / 400 / 404 / red) */}
        {errorState && !errorState.securityBarrier ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-4 py-3 text-xs text-[var(--tag-danger-ink)]"
          >
            <div className="space-y-0.5">
              <p className="font-bold">{errorHeading(errorState)}</p>
              <p>{errorState.message}</p>
            </div>
            <button
              type="button"
              onClick={() => void executeBoardFetch(appliedFilters, sort, page, size)}
              className="inline-flex min-h-[38px] items-center rounded-[7px] border border-current bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90"
            >
              Reintentar
            </button>
          </div>
        ) : null}

        {/* Estados vacíos o fuera de rango */}
        {isOutOfRangePage && data ? (
          <div className="space-y-2 p-6 text-center">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              La página {data.page} no tiene filas porque el conjunto filtrado total es {data.total}.
            </p>
            <button
              type="button"
              onClick={() => void executeBoardFetch(appliedFilters, sort, totalPages, size)}
              className="inline-flex min-h-[42px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              Volver a página válida ({totalPages})
            </button>
          </div>
        ) : data && data.total === 0 ? (
          <div className="space-y-2.5 p-8 text-center">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              No se encontraron órdenes de personalización con los criterios actuales.
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {activeFiltersCount > 0
                ? 'Prueba limpiando los filtros aplicados para ver todas las ventas del perfil.'
                : 'Este perfil no contiene órdenes registradas actualmente.'}
            </p>
            {activeFiltersCount > 0 ? (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="inline-flex min-h-[42px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                >
                  Limpiar filtros
                </button>
              </div>
            ) : null}
          </div>
        ) : visibleRows.length > 0 ? (
          <>
            {/* Tabla compacta escritorio (>= lg) */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    <th className="px-3.5 py-2.5">Venta y observación</th>
                    <th className="px-3 py-2.5">Comercial y pago</th>
                    <th className="px-3 py-2.5">Líneas y catálogo</th>
                    <th className="px-3 py-2.5">Categoría y motivos</th>
                    <th className="px-3 py-2.5">Cobertura y suficiencia</th>
                    <th className="px-3 py-2.5">Aprobación y taller</th>
                    <th className="px-3.5 py-2.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visibleRows.map((row) => {
                    const catMeta = getBoardCategoryMeta(row.category);
                    const commMeta = getBoardCommercialStatusMeta(row.status);
                    const apprMeta = getBoardApprovalMeta(row.approval);
                    const stageMeta = getBoardWorkStageMeta(row.stage);
                    const expanded = Boolean(expandedSales[row.sale]);
                    const physList = summarizeUnitStatesList(row.physical);

                    return (
                      <tr
                        key={row.sale}
                        data-sale={row.sale}
                        className="align-top transition-colors hover:bg-[var(--bg-elevated)]"
                      >
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
                              {row.sale}
                            </span>
                            {row.pendingMessage ? (
                              <CompactTag label="Aviso pendiente" tone="warning" showDot />
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            Observada: {formatMexicoShortTime(row.observed)}
                          </p>
                          {row.messages > 0 ? (
                            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                              {row.messages} {row.messages === 1 ? 'aviso registrado' : 'avisos registrados'}
                            </p>
                          ) : null}
                        </td>

                        <td className="px-3 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <CompactTag label={commMeta.label} tone={commMeta.tone} />
                            <CompactTag
                              label={row.paid ? 'Pago acreditado' : 'Sin pago acreditado'}
                              tone={row.paid ? 'success' : 'danger'}
                              showDot={!row.paid}
                            />
                          </div>
                        </td>

                        <td className="max-w-[290px] px-3 py-3">
                          <RowLinesPreview
                            row={row}
                            expanded={expanded}
                            onToggleExpand={() =>
                              setExpandedSales((prev) => ({ ...prev, [row.sale]: !prev[row.sale] }))
                            }
                          />
                          {expanded ? <RowExpandedLines row={row} /> : null}
                        </td>

                        <td className="max-w-[230px] px-3 py-3">
                          <div className="space-y-1">
                            <CompactTag label={catMeta.label} tone={catMeta.tone} showDot />
                            {row.reasons.length > 0 ? (
                              <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                                {formatBoardReason(row.reasons[0])}
                                {row.reasons.length > 1
                                  ? ` (+${row.reasons.length - 1} más)`
                                  : ''}
                              </p>
                            ) : (
                              <p className="text-[11px] text-[var(--text-secondary)]">
                                Sin alertas registradas
                              </p>
                            )}
                          </div>
                        </td>

                        <td className="min-w-[165px] px-3 py-3">
                          {row.eligible === 0 && row.category === 'STANDARD' ? (
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              Estándar (0 elegibles)
                            </p>
                          ) : (
                            <div className="space-y-1.5 text-[11px]">
                              <div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-[var(--text-secondary)]">Cobertura</span>
                                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                                    {formatBoardCount(row.assigned)} / {formatBoardCount(row.eligible)} (
                                    {formatBoardPercent(row.coverage, '—')})
                                  </span>
                                </div>
                                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                                  <div
                                    className="h-full bg-[var(--accent)]"
                                    style={{ width: ratioWidth(row.assigned, row.eligible) }}
                                  />
                                </div>
                              </div>
                              <div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-[var(--text-secondary)]">Suficiencia</span>
                                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                                    {formatBoardCount(row.complete)} / {formatBoardCount(row.eligible)} (
                                    {formatBoardPercent(row.sufficiency, '—')})
                                  </span>
                                </div>
                                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                                  <div
                                    className="h-full bg-[var(--lumaes-orange)]"
                                    style={{ width: ratioWidth(row.complete, row.eligible) }}
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="min-w-[175px] px-3 py-3">
                          <div className="space-y-1 text-[11px]">
                            <div className="flex flex-wrap gap-1">
                              <CompactTag label={apprMeta.label} tone={apprMeta.tone} />
                              <CompactTag label={stageMeta.label} tone={stageMeta.tone} />
                            </div>
                            <p className="tabular-nums text-[var(--text-secondary)]">
                              Liberadas: {row.released} · Verificadas: {row.verified}
                            </p>
                            {row.incidents > 0 ? (
                              <p className="font-semibold text-[var(--alert-danger-text)]">
                                {row.incidents} {row.incidents === 1 ? 'incidencia abierta' : 'incidencias abiertas'}
                              </p>
                            ) : null}
                            {row.stage === 'SUSPENDED' && physList.length > 0 ? (
                              <p className="text-[11px] font-medium text-[var(--alert-warning-text)]">
                                Físico: {physList.map((p) => `${p.count} ${p.label}`).join(', ')}
                              </p>
                            ) : null}
                          </div>
                        </td>

                        <td className="px-3.5 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => openDrawer(row, e.currentTarget)}
                            className="inline-flex min-h-[38px] items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                          >
                            Ver resumen
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tarjetas tablet/móvil (< lg) */}
            <div className="grid grid-cols-1 gap-3 p-3.5 md:grid-cols-2 lg:hidden">
              {visibleRows.map((row) => {
                const catMeta = getBoardCategoryMeta(row.category);
                const commMeta = getBoardCommercialStatusMeta(row.status);
                const apprMeta = getBoardApprovalMeta(row.approval);
                const stageMeta = getBoardWorkStageMeta(row.stage);
                const expanded = Boolean(expandedSales[row.sale]);
                const physList = summarizeUnitStatesList(row.physical);

                return (
                  <article
                    key={row.sale}
                    data-sale={row.sale}
                    className="flex flex-col justify-between gap-2.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm font-bold text-[var(--text-primary)]">
                            {row.sale}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            Observada: {formatMexicoShortTime(row.observed)}
                          </p>
                        </div>
                        <CompactTag label={catMeta.label} tone={catMeta.tone} showDot />
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <CompactTag label={commMeta.label} tone={commMeta.tone} />
                        <CompactTag
                          label={row.paid ? 'Pago acreditado' : 'Sin pago acreditado'}
                          tone={row.paid ? 'success' : 'danger'}
                        />
                        {row.pendingMessage ? (
                          <CompactTag label="Aviso pendiente" tone="warning" showDot />
                        ) : null}
                      </div>

                      <RowLinesPreview
                        row={row}
                        expanded={expanded}
                        onToggleExpand={() =>
                          setExpandedSales((prev) => ({ ...prev, [row.sale]: !prev[row.sale] }))
                        }
                      />
                      {expanded ? <RowExpandedLines row={row} /> : null}

                      <div className="grid grid-cols-2 gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 text-[11px]">
                        <div>
                          <span className="text-[var(--text-secondary)]">Cobertura: </span>
                          <strong className="tabular-nums text-[var(--text-primary)]">
                            {formatBoardCount(row.assigned)}/{formatBoardCount(row.eligible)} (
                            {formatBoardPercent(row.coverage, '—')})
                          </strong>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Suficiencia: </span>
                          <strong className="tabular-nums text-[var(--text-primary)]">
                            {formatBoardCount(row.complete)}/{formatBoardCount(row.eligible)} (
                            {formatBoardPercent(row.sufficiency, '—')})
                          </strong>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Aprobación: </span>
                          <strong className="text-[var(--text-primary)]">{apprMeta.label}</strong>
                        </div>
                        <div>
                          <span className="text-[var(--text-secondary)]">Taller: </span>
                          <strong className="text-[var(--text-primary)]">{stageMeta.label}</strong>
                        </div>
                      </div>

                      {row.incidents > 0 ? (
                        <p className="text-xs font-semibold text-[var(--alert-danger-text)]">
                          {row.incidents} {row.incidents === 1 ? 'incidencia abierta' : 'incidencias abiertas'}
                        </p>
                      ) : null}
                      {row.stage === 'SUSPENDED' && physList.length > 0 ? (
                        <p className="text-[11px] font-medium text-[var(--alert-warning-text)]">
                          Estado físico conservado: {physList.map((p) => `${p.count} ${p.label}`).join(', ')}
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => openDrawer(row, e.currentTarget)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      Ver resumen
                    </button>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
            Cargando órdenes de personalización…
          </div>
        )}

        {/* Paginación de servidor */}
        {data && data.total > 0 ? (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs sm:px-4">
            <span className="text-[var(--text-secondary)]">
              Página <strong className="text-[var(--text-primary)]">{data.page}</strong> de{' '}
              <strong className="text-[var(--text-primary)]">{totalPages}</strong> (
              {formatDecimalAmountString(String(data.total))} total)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isLoading || data.page <= 1}
                onClick={() => void executeBoardFetch(appliedFilters, sort, Math.max(1, data.page - 1), size)}
                className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={isLoading || data.page >= totalPages}
                onClick={() => void executeBoardFetch(appliedFilters, sort, data.page + 1, size)}
                className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </footer>
        ) : null}
      </section>

      {/* Panel lateral de resumen (solo lectura) */}
      {activeDrawerRow ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="board-drawer-title"
            onKeyDown={handleDrawerKeyDown}
            className="flex h-full w-full max-w-[600px] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl"
          >
            <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3.5 sm:px-5">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CompactTag label="Solo lectura" tone="warning" />
                  <CompactTag
                    label={getBoardCategoryMeta(activeDrawerRow.category).label}
                    tone={getBoardCategoryMeta(activeDrawerRow.category).tone}
                    showDot
                  />
                </div>
                <h2
                  id="board-drawer-title"
                  className="font-mono text-base font-bold text-[var(--text-primary)] sm:text-lg"
                >
                  Venta {activeDrawerRow.sale}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Observada: {formatMexicoDateTime(activeDrawerRow.observed, '—')}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopySale(activeDrawerRow.sale)}
                  className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  {copiedSale === activeDrawerRow.sale ? 'Copiado' : 'Copiar ID'}
                </button>
                <button
                  ref={drawerCloseBtnRef}
                  type="button"
                  onClick={closeDrawer}
                  aria-label="Cerrar panel de resumen"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  Cerrar
                </button>
              </div>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs sm:p-5">
              {/* 1. Estado comercial, pago, evaluación y taller */}
              <section className="space-y-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                  Estado operativo
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] text-[var(--text-secondary)]">Estado comercial</p>
                    <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
                      {getBoardCommercialStatusMeta(activeDrawerRow.status).label} (
                      <code className="font-mono">{sanitizeDisplayToken(activeDrawerRow.status)}</code>)
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--text-secondary)]">Evidencia de pago</p>
                    <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
                      {activeDrawerRow.paid
                        ? 'Pago aprobado y monto cubierto'
                        : 'Sin acreditación completa de pago'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--text-secondary)]">Suficiencia / Evaluación</p>
                    <div className="mt-0.5">
                      <CompactTag
                        label={getBoardAssessmentMeta(activeDrawerRow.assessment).label}
                        tone={getBoardAssessmentMeta(activeDrawerRow.assessment).tone}
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--text-secondary)]">Aprobación</p>
                    <div className="mt-0.5">
                      <CompactTag
                        label={getBoardApprovalMeta(activeDrawerRow.approval).label}
                        tone={getBoardApprovalMeta(activeDrawerRow.approval).tone}
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--text-secondary)]">Etapa de taller</p>
                    <div className="mt-0.5">
                      <CompactTag
                        label={getBoardWorkStageMeta(activeDrawerRow.stage).label}
                        tone={getBoardWorkStageMeta(activeDrawerRow.stage).tone}
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--text-secondary)]">Mensajes y avisos</p>
                    <p className="mt-0.5 font-semibold text-[var(--text-primary)]">
                      {activeDrawerRow.messages} {activeDrawerRow.messages === 1 ? 'aviso' : 'avisos'} ·{' '}
                      {activeDrawerRow.pendingMessage ? 'Con pendiente de revisión' : 'Sin aviso pendiente'}
                    </p>
                  </div>
                </div>
              </section>

              {/* 2. Cobertura vs Suficiencia */}
              <section className="space-y-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                  Cobertura y suficiencia de piezas
                </h3>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
                    <p className="text-[11px] text-[var(--text-secondary)]">Elegibles</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                      {formatBoardCount(activeDrawerRow.eligible)}
                    </p>
                  </div>
                  <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
                    <p className="text-[11px] text-[var(--text-secondary)]">Asignadas (Cob.)</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                      {formatBoardCount(activeDrawerRow.assigned)} ·{' '}
                      {formatBoardPercent(activeDrawerRow.coverage, 'N/A')}
                    </p>
                  </div>
                  <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
                    <p className="text-[11px] text-[var(--text-secondary)]">Completas (Suf.)</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                      {formatBoardCount(activeDrawerRow.complete)} ·{' '}
                      {formatBoardPercent(activeDrawerRow.sufficiency, 'N/A')}
                    </p>
                  </div>
                </div>
              </section>

              {/* 3. Estado físico vs Estado efectivo y contadores de taller */}
              <section className="space-y-2.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                  Taller: estado físico conservado vs estado efectivo
                </h3>
                <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                  <div className="rounded-[6px] bg-[var(--bg-elevated)] p-2">
                    <p className="text-[11px] text-[var(--text-secondary)]">Liberadas</p>
                    <p className="font-bold tabular-nums text-[var(--text-primary)]">
                      {activeDrawerRow.released}
                    </p>
                  </div>
                  <div className="rounded-[6px] bg-[var(--bg-elevated)] p-2">
                    <p className="text-[11px] text-[var(--text-secondary)]">Verificadas</p>
                    <p className="font-bold tabular-nums text-[var(--text-primary)]">
                      {activeDrawerRow.verified}
                    </p>
                  </div>
                  <div className="rounded-[6px] bg-[var(--bg-elevated)] p-2">
                    <p className="text-[11px] text-[var(--text-secondary)]">Pendientes</p>
                    <p className="font-bold tabular-nums text-[var(--text-primary)]">
                      {formatBoardCount(activeDrawerRow.pending)}
                    </p>
                  </div>
                  <div className="rounded-[6px] bg-[var(--bg-elevated)] p-2">
                    <p className="text-[11px] text-[var(--text-secondary)]">Incidencias</p>
                    <p className="font-bold tabular-nums text-[var(--num-red)]">
                      {activeDrawerRow.incidents}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                    <p className="mb-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                      Estado físico en última liberación
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {summarizeUnitStatesList(activeDrawerRow.physical).length > 0 ? (
                        summarizeUnitStatesList(activeDrawerRow.physical).map((u) => (
                          <CompactTag
                            key={u.state}
                            label={`${u.label}: ${u.count}`}
                            tone={u.tone}
                          />
                        ))
                      ) : (
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          Sin unidades en taller
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                    <p className="mb-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                      Estado efectivo vigente
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {summarizeUnitStatesList(activeDrawerRow.effective).length > 0 ? (
                        summarizeUnitStatesList(activeDrawerRow.effective).map((u) => (
                          <CompactTag
                            key={u.state}
                            label={`${u.label}: ${u.count}`}
                            tone={u.tone}
                          />
                        ))
                      ) : (
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          Sin unidades liberadas activas
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* 4. Motivos registrados */}
              <section className="space-y-1.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                  Motivos y señales vigentes
                </h3>
                {activeDrawerRow.reasons.length > 0 ? (
                  <ul className="space-y-1">
                    {activeDrawerRow.reasons.map((r) => (
                      <li
                        key={r}
                        className="flex items-start justify-between gap-2 rounded-[6px] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                      >
                        <span className="text-[var(--text-primary)]">{formatBoardReason(r)}</span>
                        <code className="shrink-0 font-mono text-[10px] text-[var(--text-secondary)]">
                          {sanitizeDisplayToken(r)}
                        </code>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[var(--text-secondary)]">
                    Sin motivos de revisión ni bloqueo activos.
                  </p>
                )}
              </section>

              {/* 5. Líneas activas */}
              <section className="space-y-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                  Líneas de esta orden ({activeDrawerRow.lines.length})
                </h3>
                <ul className="space-y-2">
                  {activeDrawerRow.lines.map((line) => {
                    const cls = getCatalogClassMeta(line.classification);
                    return (
                      <li
                        key={line.line}
                        className="space-y-1 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {line.product ?? 'Sin producto nominal en catálogo'}
                          </span>
                          <CompactTag label={cls.label} tone={cls.tone} />
                        </div>
                        <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                          Publicación: {line.item} · Variante: {line.variation ?? 'Base'} · SKU:{' '}
                          {line.sku ?? 'Sin SKU'}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Cantidad adquirida: <strong>{line.quantity ?? 'Desconocida'}</strong> ·
                          Plan de piezas: {line.version !== null ? `v${line.version}` : 'Sin plan'}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* 6. Consulta adicional bajo demanda (solo lectura autorizada por categoría) */}
              <section className="space-y-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                  Detalle operativo bajo demanda (solo lectura)
                </h3>
                {(() => {
                  const policy = resolveBoardRowOnDemandPolicy(activeDrawerRow);
                  if (policy.kind === 'none') {
                    return <p className="text-[var(--text-secondary)]">{policy.note}</p>;
                  }
                  const loaded = detailBySale[activeDrawerRow.sale];
                  const loadingThis = detailLoadingSale === activeDrawerRow.sale;

                  return (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        disabled={loadingThis}
                        onClick={() => void handleLoadOnDemandDetail(activeDrawerRow)}
                        className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60"
                      >
                        {loadingThis ? 'Consultando…' : policy.label}
                      </button>

                      {detailError ? (
                        <div
                          role="alert"
                          className="rounded-[6px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-2.5 py-2 text-[11px] text-[var(--tag-danger-ink)]"
                        >
                          {detailError.message}
                        </div>
                      ) : null}

                      {loaded?.assessment ? (
                        <div className="space-y-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                          <p className="font-semibold text-[var(--text-primary)]">
                            Evaluación vigente:{' '}
                            {getBoardAssessmentMeta(loaded.assessment.status).label} (
                            {loaded.assessment.summary.complete}/
                            {loaded.assessment.summary.eligible} completas · sin asignar:{' '}
                            {loaded.assessment.summary.unassigned})
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {loaded.assessment.saved
                              ? `Guardada el ${formatMexicoDateTime(loaded.assessment.saved.created, '—')}`
                              : 'Evaluación calculada sin guardado vigente para la revisión actual.'}
                          </p>
                        </div>
                      ) : null}

                      {loaded?.workStatus ? (
                        <div className="space-y-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                          <p className="font-semibold text-[var(--text-primary)]">
                            Diario de taller v{loaded.workStatus.version} · Intentos totales:{' '}
                            {loaded.workStatus.attempts} · Adicionales:{' '}
                            {loaded.workStatus.additionalAttempts}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            Aprobadas: {loaded.workStatus.approved} · Liberadas:{' '}
                            {loaded.workStatus.released} · Incidencias:{' '}
                            {loaded.workStatus.incidents}
                          </p>
                        </div>
                      ) : null}

                      {loaded?.workMessages ? (
                        <div className="space-y-1 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                          <p className="font-semibold text-[var(--text-primary)]">
                            Metadatos de avisos ({loaded.workMessages.total})
                          </p>
                          {loaded.workMessages.rows.length === 0 ? (
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              Sin avisos vinculados en esta venta.
                            </p>
                          ) : (
                            <ul className="space-y-1">
                              {loaded.workMessages.rows.map((m) => (
                                <li
                                  key={m.notice}
                                  className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                >
                                  <span className="font-mono text-[var(--text-secondary)]">
                                    {m.notice.slice(0, 8)}… · {getBoardReplyStateLabel(m.state)}
                                  </span>
                                  <span className="text-[var(--text-primary)]">
                                    {m.accessible ? 'Fuente accesible' : 'Fuente restringida'}
                                    {m.resolution ? ` · ${m.resolution}` : ''}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ) : null}

                      {loaded?.workReleases ? (
                        <div className="space-y-1 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                          <p className="font-semibold text-[var(--text-primary)]">
                            Liberaciones emitidas ({loaded.workReleases.total})
                          </p>
                          {loaded.workReleases.rows.length === 0 ? (
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              Sin liberaciones emitidas aún.
                            </p>
                          ) : (
                            <ul className="space-y-1">
                              {loaded.workReleases.rows.map((rel) => (
                                <li
                                  key={rel.id}
                                  className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                >
                                  <span className="font-medium text-[var(--text-primary)]">
                                    Liberación v{rel.version} ·{' '}
                                    {formatMexicoShortTime(rel.created)}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <CompactTag
                                      label={rel.current ? 'Vigente' : 'No vigente'}
                                      tone={rel.current ? 'success' : 'neutral'}
                                    />
                                    {rel.stops.length > 0 ? (
                                      <CompactTag
                                        label={`Detenida: ${rel.stops.join(', ')}`}
                                        tone="danger"
                                      />
                                    ) : null}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })()}
              </section>
            </div>

            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 sm:px-5">
              <Link
                href={buildBoardOrderDetailHref(activeDrawerRow.sale)}
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Ver pedido completo
              </Link>
              <Link
                href={buildBoardPersonalizationHref(activeDrawerRow.sale)}
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Personalización e historial
              </Link>
              <Link
                href={buildBoardEditorHref(
                  activeDrawerRow.sale,
                  buildBoardBrowserQuery({ filters: appliedFilters, sort, page, size }),
                )}
                className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
              >
                Editar instrucciones
              </Link>
              <Link
                href={buildBoardApprovalHref(
                  activeDrawerRow.sale,
                  buildBoardBrowserQuery({ filters: appliedFilters, sort, page, size }),
                )}
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 text-xs font-semibold text-[var(--accent-soft-ink)] hover:border-[var(--accent-hover)]"
              >
                Aprobación y preparación
              </Link>
              <Link
                href={buildBoardProductionHref(
                  activeDrawerRow.sale,
                  buildBoardBrowserQuery({ filters: appliedFilters, sort, page, size }),
                )}
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Producción
              </Link>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
}
