'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import type { CatalogClass, LocalProducts, RuleStatus } from '@lumaes/contracts';
import {
  buildCatalogReviseCommand,
  buildPreviewCommand,
  CATALOG_PAGE_SIZES,
  DEFAULT_CATALOG_FILTERS,
  generateCatalogRequestUuid,
  getCatalogClassMeta,
  getEngravingDesignLabel,
  getResolutionReasonLabel,
  getRuleStatusMeta,
  postCatalogPage,
  postCatalogPreview,
  postCatalogRevise,
  resolveRowHistoryContext,
  type CatalogClientError,
  type CatalogPageFilters,
  type CatalogPageSize,
  type CatalogSortDirection,
  type CatalogSortField,
  type EngravingDesign,
  type LocalPreviewResponse,
  type LocalProductRow,
} from '../lib/catalog-contract';
import { formatDecimalAmountString } from '../lib/contract-sales';
import { formatMexicoDateTime } from '../lib/format';
import { CompactTag } from './StatusBadges';

interface RuleDraftState {
  slot: 1 | 2;
  kind: 'standard' | 'engraving';
  design: EngravingDesign;
  active: boolean;
  additional: boolean;
  unknownVariants: boolean;
  instructions: string;
  template: string;
  reason: string;
}

interface PendingIntentRef {
  fingerprint: string;
  requestUuid: string;
}

function buildRuleDraftFromRow(
  row: LocalProductRow,
  catalogData: LocalProducts,
  slot: 1 | 2 = 1,
): RuleDraftState {
  const ctx = resolveRowHistoryContext(row, catalogData.history);
  const slotRule = ctx.latestBySlot[slot];
  const fallbackSource = slotRule ?? ctx.appliedRule;

  const initialKind: 'standard' | 'engraving' =
    slotRule?.kind ??
    (row.resolved.classification === 'standard' ? 'standard' : 'engraving');

  const rawDesign = slotRule?.design ?? fallbackSource?.design;
  const design: EngravingDesign =
    rawDesign === 'text' || rawDesign === 'logo' || rawDesign === 'design' || rawDesign === 'name'
      ? rawDesign
      : 'name';

  return {
    slot,
    kind: initialKind,
    design,
    active: slotRule ? slotRule.active : true,
    additional: slotRule ? slotRule.additional : initialKind === 'engraving',
    unknownVariants: row.variation === '' ? Boolean(slotRule?.unknownVariants) : false,
    instructions: slotRule?.instructions ?? '',
    template: slotRule?.template ?? '',
    reason: '',
  };
}

function buildRuleRuleDescriptor(
  row: LocalProductRow,
  catalogData: LocalProducts,
): string {
  const ctx = resolveRowHistoryContext(row, catalogData.history);
  if (row.state === 'conflict') {
    const count = row.resolved.candidates.length;
    return count > 0 ? `Múltiples series activas (${count})` : 'Conflicto entre series activas';
  }
  if (row.state === 'unconfigured') {
    return 'Sin regla propia';
  }
  if (row.state === 'inactive') {
    const latest = ctx.latestBySlot[1];
    return latest ? `Desactivada · v${latest.version}` : 'Regla desactivada';
  }
  const applied = ctx.appliedRule;
  if (row.state === 'inherited') {
    const kindText =
      applied?.kind === 'engraving'
        ? `Base · ${getEngravingDesignLabel(applied.design)}`
        : 'Predeterminada de base';
    return row.resolved.version !== null ? `${kindText} · v${row.resolved.version}` : kindText;
  }
  const own = ctx.latestBySlot[1];
  const ref = applied ?? own;
  if (!ref) {
    return row.resolved.version !== null ? `Regla activa · v${row.resolved.version}` : 'Regla activa';
  }
  const prefix = row.variation === '' ? 'Regla base' : 'Específica';
  const suffix =
    ref.kind === 'standard'
      ? 'estándar'
      : getEngravingDesignLabel(ref.design).toLowerCase();
  const ver = row.resolved.version ?? ref.version;
  return `${prefix} · ${suffix} · v${ver}`;
}

function computeDraftFingerprint(
  rowId: string,
  expected: number,
  draft: RuleDraftState,
  isBase: boolean,
): string {
  return JSON.stringify({
    product: rowId,
    slot: draft.slot,
    expected,
    kind: draft.kind,
    active: draft.active,
    unknownVariants: isBase ? draft.unknownVariants : false,
    design: draft.kind === 'engraving' ? draft.design : null,
    additional: draft.kind === 'engraving' ? draft.additional : false,
    instructions: draft.kind === 'engraving' ? draft.instructions.trim() : null,
    template: draft.kind === 'engraving' ? draft.template.trim() : null,
    reason: draft.reason.trim(),
  });
}

function catalogErrorHeading(err: CatalogClientError): string {
  switch (err.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Operación o acceso denegado';
    case 'conflict':
      return 'Conflicto de versión concurrente';
    case 'not_found':
      return 'Referencia no encontrada';
    case 'payload_too_large':
      return 'Solicitud demasiado grande';
    case 'parameters':
      return 'Parámetros inválidos';
    case 'contract_error':
      return 'Respuesta no verificable';
    default:
      return 'Catálogo no disponible';
  }
}

export function ContractCatalogView({
  contractCatalogEnabled,
  refreshSignal,
  onLoadingChange,
}: {
  contractCatalogEnabled: boolean;
  refreshSignal: number;
  onLoadingChange: (loading: boolean) => void;
}) {
  const [filters, setFilters] = useState<CatalogPageFilters>(DEFAULT_CATALOG_FILTERS);
  const [searchDraft, setSearchDraft] = useState<string>('');
  const [catalogData, setCatalogData] = useState<LocalProducts | null>(null);
  const [pageStatus, setPageStatus] = useState<'loading' | 'ready' | 'error'>(
    contractCatalogEnabled ? 'loading' : 'error',
  );
  const [pageError, setPageError] = useState<CatalogClientError | null>(null);
  const [securityBlocked, setSecurityBlocked] = useState<CatalogClientError | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  // Drawer & guía
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [pinnedRow, setPinnedRow] = useState<LocalProductRow | null>(null);
  const [pinnedHistory, setPinnedHistory] = useState<LocalProducts['history']>([]);
  const [pinnedDetached, setPinnedDetached] = useState<boolean>(false);
  const [ruleDraft, setRuleDraft] = useState<RuleDraftState | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [editFeedback, setEditFeedback] = useState<{
    tone: 'success' | 'warning' | 'danger';
    message: string;
    isConflict?: boolean;
    hiddenByFilter?: boolean;
  } | null>(null);

  // Vista previa en el panel lateral
  const [previewQty, setPreviewQty] = useState<string>('20');
  const [previewVariation, setPreviewVariation] = useState<string>('');
  const [previewSku, setPreviewSku] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<LocalPreviewResponse['line'] | null>(null);

  // Diálogo informativo "¿Cómo se clasifican?"
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  const pageAbortRef = useRef<AbortController | null>(null);
  const pageGenRef = useRef<number>(0);
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewGenRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const appliedFiltersRef = useRef<CatalogPageFilters>(DEFAULT_CATALOG_FILTERS);
  const pendingIntentRef = useRef<PendingIntentRef | null>(null);
  const preserveDraftOnNextRefreshRef = useRef<boolean>(false);
  const selectedRowIdRef = useRef<string | null>(null);

  const drawerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const drawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const guideTriggerRef = useRef<HTMLButtonElement | null>(null);
  const guideCloseRef = useRef<HTMLButtonElement | null>(null);

  const triggerSecurityLockdown = useCallback((err: CatalogClientError) => {
    pageGenRef.current += 1;
    previewGenRef.current += 1;
    pageAbortRef.current?.abort();
    previewAbortRef.current?.abort();
    pendingIntentRef.current = null;
    preserveDraftOnNextRefreshRef.current = false;
    selectedRowIdRef.current = null;
    setCatalogData(null);
    setSelectedRowId(null);
    setPinnedRow(null);
    setPinnedHistory([]);
    setPinnedDetached(false);
    setRuleDraft(null);
    setPreviewResult(null);
    setSecurityBlocked(err);
    setPageError(err);
    setPageStatus('error');
    setAnnouncement(err.message);
  }, []);

  const loadCatalogPage = useCallback(
    async (nextFilters: CatalogPageFilters): Promise<LocalProducts | null> => {
      if (!contractCatalogEnabled) return null;

      pageGenRef.current += 1;
      const myGen = pageGenRef.current;
      pageAbortRef.current?.abort();
      const ac = new AbortController();
      pageAbortRef.current = ac;

      setSecurityBlocked(null);
      setPageStatus('loading');
      setPageError(null);

      const res = await postCatalogPage(nextFilters, ac.signal);
      if (!isMountedRef.current || myGen !== pageGenRef.current) return null;
      if (!res.ok) {
        if (!('error' in res)) return null;
        if (res.error.securityBarrier) {
          triggerSecurityLockdown(res.error);
          return null;
        }
        setCatalogData(null);
        selectedRowIdRef.current = null;
        setSelectedRowId(null);
        setPinnedRow(null);
        setPinnedHistory([]);
        setPinnedDetached(false);
        setPageError(res.error);
        setPageStatus('error');
        setAnnouncement(res.error.message);
        return null;
      }

      setCatalogData(res.data);
      const openId = selectedRowIdRef.current;
      const foundOpen = openId
        ? res.data.products.find((p) => p.id === openId) ?? null
        : null;
      if (foundOpen) {
        setPinnedRow(foundOpen);
        setPinnedHistory(res.data.history);
        setPinnedDetached(false);
        if (preserveDraftOnNextRefreshRef.current) {
          preserveDraftOnNextRefreshRef.current = false;
        } else {
          const freshCtx = resolveRowHistoryContext(foundOpen, res.data.history);
          setRuleDraft((prev) => {
            const slot =
              prev && freshCtx.slotsPresent.includes(prev.slot) ? prev.slot : 1;
            return buildRuleDraftFromRow(foundOpen, res.data, slot);
          });
        }
      } else if (preserveDraftOnNextRefreshRef.current) {
        preserveDraftOnNextRefreshRef.current = false;
      }
      setPageStatus('ready');
      setPageError(null);
      setAnnouncement(
        `Catálogo cargado: ${res.data.total} filas totales, ${res.data.products.length} visibles en la página ${res.data.page}.`,
      );
      return res.data;
    },
    [contractCatalogEnabled, triggerSecurityLockdown],
  );

  // Ciclo de vida y limpieza de lecturas (NO aborta escrituras)
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      pageGenRef.current += 1;
      previewGenRef.current += 1;
      pageAbortRef.current?.abort();
      previewAbortRef.current?.abort();
    };
  }, []);

  // Carga inicial y refresco externo ("Actualizar consulta")
  useEffect(() => {
    if (!contractCatalogEnabled) return;
    void loadCatalogPage(appliedFiltersRef.current);
  }, [contractCatalogEnabled, refreshSignal, loadCatalogPage]);

  useEffect(() => {
    onLoadingChange(pageStatus === 'loading');
  }, [pageStatus, onLoadingChange]);

  // Debounce controlado en búsqueda por texto
  useEffect(() => {
    if (!contractCatalogEnabled) return;
    if (searchDraft === appliedFiltersRef.current.search) return;
    const handle = window.setTimeout(() => {
      const next: CatalogPageFilters = {
        ...appliedFiltersRef.current,
        search: searchDraft,
        page: 1,
      };
      appliedFiltersRef.current = next;
      setFilters(next);
      void loadCatalogPage(next);
    }, 260);
    return () => window.clearTimeout(handle);
  }, [searchDraft, contractCatalogEnabled, loadCatalogPage]);

  const selectedRow = useMemo(
    () =>
      selectedRowId && catalogData
        ? catalogData.products.find((p) => p.id === selectedRowId) ??
          (pinnedRow?.id === selectedRowId ? pinnedRow : null)
        : null,
    [selectedRowId, catalogData, pinnedRow],
  );

  const selectedContext = useMemo(
    () =>
      selectedRow && catalogData
        ? resolveRowHistoryContext(
            selectedRow,
            pinnedDetached ? pinnedHistory : catalogData.history,
          )
        : null,
    [selectedRow, catalogData, pinnedDetached, pinnedHistory],
  );

  // Accesibilidad del drawer (Escape, scroll lock y foco)
  const drawerVisible = Boolean(selectedRowId && selectedRow && catalogData && ruleDraft);
  useEffect(() => {
    if (!drawerVisible) return;
    drawerCloseRef.current?.focus({ preventScroll: true });
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (guideOpen) return;
      selectedRowIdRef.current = null;
      setSelectedRowId(null);
      setPinnedRow(null);
      setPinnedHistory([]);
      setPinnedDetached(false);
      drawerTriggerRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerVisible, guideOpen]);

  // Accesibilidad del diálogo "Cómo se clasifican"
  useEffect(() => {
    if (!guideOpen) return;
    guideCloseRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setGuideOpen(false);
      guideTriggerRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  function applyFilterPatch(patch: Partial<CatalogPageFilters>, resetPage = true) {
    const next: CatalogPageFilters = {
      ...appliedFiltersRef.current,
      ...patch,
      page: resetPage ? 1 : (patch.page ?? appliedFiltersRef.current.page),
    };
    appliedFiltersRef.current = next;
    setFilters(next);
    void loadCatalogPage(next);
  }

  function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (searchDraft === appliedFiltersRef.current.search) {
      void loadCatalogPage(appliedFiltersRef.current);
      return;
    }
    applyFilterPatch({ search: searchDraft }, true);
  }

  function clearFilters() {
    setSearchDraft('');
    appliedFiltersRef.current = DEFAULT_CATALOG_FILTERS;
    setFilters(DEFAULT_CATALOG_FILTERS);
    void loadCatalogPage(DEFAULT_CATALOG_FILTERS);
  }

  function openRowDrawer(row: LocalProductRow, trigger?: HTMLButtonElement | null) {
    if (!catalogData) return;
    if (trigger) drawerTriggerRef.current = trigger;

    previewGenRef.current += 1;
    previewAbortRef.current?.abort();
    pendingIntentRef.current = null;
    preserveDraftOnNextRefreshRef.current = false;

    setEditFeedback(null);
    setPreviewError(null);
    setPreviewResult(null);
    setPreviewQty('20');
    setPreviewVariation(row.variation);
    setPreviewSku(row.sku ?? '');
    setRuleDraft(buildRuleDraftFromRow(row, catalogData, 1));
    selectedRowIdRef.current = row.id;
    setPinnedRow(row);
    setPinnedHistory(catalogData.history);
    setPinnedDetached(false);
    setSelectedRowId(row.id);
  }

  function closeRowDrawer() {
    previewGenRef.current += 1;
    previewAbortRef.current?.abort();
    preserveDraftOnNextRefreshRef.current = false;
    selectedRowIdRef.current = null;
    setSelectedRowId(null);
    setPinnedRow(null);
    setPinnedHistory([]);
    setPinnedDetached(false);
    drawerTriggerRef.current?.focus({ preventScroll: true });
  }

  function handleSlotChange(nextSlot: 1 | 2) {
    if (!selectedRow || !catalogData) return;
    setEditFeedback(null);
    pendingIntentRef.current = null;
    setRuleDraft(buildRuleDraftFromRow(selectedRow, catalogData, nextSlot));
  }

  async function handleRunPreview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedRow) return;

    const built = buildPreviewCommand({
      item: selectedRow.item,
      variationText: previewVariation,
      skuText: previewSku,
      quantityText: previewQty,
    });
    if (!built.ok) {
      setPreviewError(built.message);
      setPreviewResult(null);
      return;
    }

    previewGenRef.current += 1;
    const myGen = previewGenRef.current;
    previewAbortRef.current?.abort();
    const ac = new AbortController();
    previewAbortRef.current = ac;

    setPreviewLoading(true);
    setPreviewError(null);

    const res = await postCatalogPreview(built.command, ac.signal);
    if (!isMountedRef.current || myGen !== previewGenRef.current) return;
    setPreviewLoading(false);
    if (!res.ok) {
      if (!('error' in res)) return;
      if (res.error.securityBarrier) {
        triggerSecurityLockdown(res.error);
        return;
      }
      setPreviewResult(null);
      setPreviewError(res.error.message);
      return;
    }

    setPreviewResult(res.data.line);
  }

  async function handleSaveRevision(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSaving || !selectedRow || !catalogData || !selectedContext || !ruleDraft) return;

    const currentSlotRule = selectedContext.latestBySlot[ruleDraft.slot];
    const expectedVersion = currentSlotRule ? currentSlotRule.version : 0;
    const isBase = selectedRow.variation === '';
    const slot2Exists = selectedContext.slotsPresent.includes(2);

    const fingerprint = computeDraftFingerprint(
      selectedRow.id,
      expectedVersion,
      ruleDraft,
      isBase,
    );
    const stableRequest =
      pendingIntentRef.current && pendingIntentRef.current.fingerprint === fingerprint
        ? pendingIntentRef.current.requestUuid
        : generateCatalogRequestUuid();

    const built = buildCatalogReviseCommand({
      row: selectedRow,
      slot: ruleDraft.slot,
      expected: expectedVersion,
      request: stableRequest,
      kind: ruleDraft.kind,
      active: ruleDraft.active,
      unknownVariants: ruleDraft.unknownVariants,
      design: ruleDraft.design,
      additional: ruleDraft.additional,
      instructions: ruleDraft.instructions,
      template: ruleDraft.template,
      reason: ruleDraft.reason,
      slot2Exists,
    });

    if (!built.ok) {
      setEditFeedback({ tone: 'danger', message: built.message });
      return;
    }

    pendingIntentRef.current = { fingerprint, requestUuid: stableRequest };
    setIsSaving(true);
    setEditFeedback(null);

    const saveRes = await postCatalogRevise(built.command);
    if (!isMountedRef.current) return;
    setIsSaving(false);

    if (!saveRes.ok) {
      if (!('error' in saveRes)) return;
      if (saveRes.error.securityBarrier) {
        triggerSecurityLockdown(saveRes.error);
        return;
      }

      if (saveRes.error.isConflict) {
        // 409: conservar borrador editable del usuario, recargar versión vigente del servidor y NO reintentar automáticamente.
        pendingIntentRef.current = null;
        preserveDraftOnNextRefreshRef.current = true;
        const reloaded = await loadCatalogPage(appliedFiltersRef.current);
        if (!isMountedRef.current) return;
        const freshRow = reloaded?.products.find((p) => p.id === selectedRow.id) ?? null;
        const freshCtx =
          freshRow && reloaded
            ? resolveRowHistoryContext(freshRow, reloaded.history)
            : null;
        const freshSlotVer = freshCtx?.latestBySlot[ruleDraft.slot]?.version ?? 0;

        setEditFeedback({
          tone: 'warning',
          isConflict: true,
          message: `Conflicto de versión (409): la regla cambió en el servidor (versión vigente en slot ${ruleDraft.slot}: v${freshSlotVer}). Se conservó tu propuesta local; revísala y vuelve a guardar explícitamente.`,
        });
        setAnnouncement(
          `Conflicto 409 en ${selectedRow.item}. Versión recargada: v${freshSlotVer}.`,
        );
        return;
      }

      // 400 / 413 / 503 / red: conservar intentUuid idempotente si coincide exactamente
      setEditFeedback({ tone: 'danger', message: saveRes.error.message });
      return;
    }

    // Éxito confirmado por el BFF: limpiar intent, refrescar tabla e informar si quedó fuera del filtro actual
    pendingIntentRef.current = null;
    preserveDraftOnNextRefreshRef.current = false;
    const savedVersion = saveRes.data.version;
    const refreshed = await loadCatalogPage(appliedFiltersRef.current);
    if (!isMountedRef.current) return;

    const updatedVisible = refreshed?.products.find((p) => p.id === selectedRow.id) ?? null;
    const hiddenByFilter = Boolean(refreshed && !updatedVisible);
    setPinnedDetached(hiddenByFilter);

    setEditFeedback({
      tone: 'success',
      hiddenByFilter,
      message: hiddenByFilter
        ? `Revisión v${savedVersion} guardada. La fila salió de los filtros o página actuales.`
        : `Revisión v${savedVersion} guardada y sincronizada desde el servidor.`,
    });
    setAnnouncement(`Revisión v${savedVersion} guardada correctamente.`);
  }

  if (!contractCatalogEnabled) {
    return (
      <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-center sm:p-6">
        <CompactTag label="Acceso restringido" tone="warning" showDot />
        <h2 className="mt-2.5 text-base font-bold text-[var(--text-primary)]">
          Catálogo de contrato no disponible
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-xs text-[var(--text-secondary)] sm:text-sm">
          Esta vista está restringida al perfil privado de testing en un origen autorizado.
        </p>
      </section>
    );
  }

  const totalRows = catalogData?.total ?? 0;
  const visibleCount = catalogData?.products.length ?? 0;
  const currentPage = catalogData?.page ?? filters.page;
  const currentSize = catalogData?.size ?? filters.size;
  const maxPage = Math.max(1, Math.ceil(totalRows / currentSize));
  const rangeStart = visibleCount > 0 ? (currentPage - 1) * currentSize + 1 : 0;
  const rangeEnd = visibleCount > 0 ? rangeStart + visibleCount - 1 : 0;
  const unknownOnPage = catalogData
    ? catalogData.products.filter((p) => p.resolved.classification === 'unknown').length
    : 0;
  const ambiguousOnPage = catalogData ? catalogData.conflicts.length : 0;
  const sortSelectValue = `${filters.sort}:${filters.direction}`;
  const isBaseSelected = selectedRow?.variation === '';
  const slotExpectedVersion =
    selectedContext && ruleDraft
      ? (selectedContext.latestBySlot[ruleDraft.slot]?.version ?? 0)
      : 0;

  return (
    <div className="space-y-3 md:space-y-3.5">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Franja permanente de contexto (NO rotular toda la vista como Solo lectura) */}
      <section
        aria-label="Contexto del catálogo de contrato"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <CompactTag label="Contrato de prueba" tone="info" showDot />
          <strong className="font-semibold text-[var(--text-primary)]">
            Configuración local
          </strong>
          <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            Testing
          </span>
          <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            Comercial y automatización deshabilitados
          </span>
        </div>
        <span className="text-[11px] font-medium text-[var(--text-secondary)] sm:text-xs">
          Sin conexión ni cambios en Mercado Libre
        </span>
      </section>

      {securityBlocked ? (
        <section
          role="alert"
          className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-7 text-center sm:px-6"
        >
          <CompactTag label="Acceso restringido" tone="danger" showDot />
          <h2 className="mt-2.5 text-base font-bold text-[var(--text-primary)] sm:text-lg">
            {catalogErrorHeading(securityBlocked)}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--text-secondary)] sm:text-sm">
            {securityBlocked.message}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {securityBlocked.needsLogin ? (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:min-h-[40px] sm:text-sm"
              >
                Volver al login
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void loadCatalogPage(appliedFiltersRef.current)}
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[40px] sm:text-sm"
              >
                Reintentar consulta
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          <section
            aria-labelledby="contract-catalog-heading"
            className="min-w-0 overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            {/* Cabecera de panel + botón guía */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 pt-3.5 pb-2.5 sm:px-4">
              <div className="min-w-0">
                <h2
                  id="contract-catalog-heading"
                  className="text-sm font-bold text-[var(--text-primary)] sm:text-base"
                >
                  Publicaciones y variantes
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Cada fila corresponde a una publicación base o a una variante. Selecciona una para
                  revisar o versionar su regla.
                </p>
              </div>

              <button
                ref={guideTriggerRef}
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] sm:min-h-[38px]"
              >
                Cómo se clasifican
              </button>
            </div>

            {/* Barra de filtros server-side */}
            <form
              onSubmit={handleSearchSubmit}
              className="grid grid-cols-1 gap-2 px-3.5 pb-3 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1.5fr)_minmax(130px,0.85fr)_minmax(140px,0.9fr)_minmax(145px,0.9fr)_auto] lg:items-end sm:px-4"
            >
              <label className="block min-w-0 sm:col-span-2 lg:col-span-1">
                <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                  Buscar
                </span>
                <input
                  id="catalog-search"
                  type="search"
                  maxLength={80}
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Nombre, publicación o SKU…"
                  className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] sm:min-h-[40px]"
                />
              </label>

              <label className="block min-w-0">
                <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                  Clasificación
                </span>
                <select
                  id="catalog-filter-classification"
                  value={filters.classification}
                  onChange={(e) =>
                    applyFilterPatch({
                      classification: e.target.value as CatalogClass | 'all',
                    })
                  }
                  className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] sm:min-h-[40px] sm:text-sm"
                >
                  <option value="all">Todas</option>
                  <option value="engraving">Con grabado</option>
                  <option value="standard">Estándar</option>
                  <option value="unknown">Desconocida</option>
                  <option value="ambiguous">Ambigua</option>
                </select>
              </label>

              <label className="block min-w-0">
                <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                  Configuración
                </span>
                <select
                  id="catalog-filter-configuration"
                  value={filters.configuration}
                  onChange={(e) =>
                    applyFilterPatch({
                      configuration: e.target.value as RuleStatus | 'all',
                    })
                  }
                  className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] sm:min-h-[40px] sm:text-sm"
                >
                  <option value="all">Todas</option>
                  <option value="active">Activa</option>
                  <option value="inherited">Heredada</option>
                  <option value="inactive">Inactiva</option>
                  <option value="conflict">Conflicto</option>
                  <option value="unconfigured">Sin configurar</option>
                </select>
              </label>

              <label className="block min-w-0">
                <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                  Orden
                </span>
                <select
                  id="catalog-sort"
                  value={sortSelectValue}
                  onChange={(e) => {
                    const [rawField, rawDir] = e.target.value.split(':');
                    const sort: CatalogSortField =
                      rawField === 'sku' || rawField === 'name' ? rawField : 'item';
                    const direction: CatalogSortDirection = rawDir === 'desc' ? 'desc' : 'asc';
                    applyFilterPatch({ sort, direction });
                  }}
                  className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] sm:min-h-[40px] sm:text-sm"
                >
                  <option value="item:asc">Publicación ↑</option>
                  <option value="item:desc">Publicación ↓</option>
                  <option value="name:asc">Nombre A–Z</option>
                  <option value="name:desc">Nombre Z–A</option>
                  <option value="sku:asc">SKU A–Z</option>
                  <option value="sku:desc">SKU Z–A</option>
                </select>
              </label>

              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)] sm:col-span-2 lg:col-span-1 sm:min-h-[40px]"
              >
                Limpiar
              </button>
            </form>

            {/* Banda de conteo filtrado del servidor e incidencias únicamente de esta página */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--text-secondary)] sm:px-4">
              <span data-testid="catalog-range-summary" aria-live="polite">
                {pageStatus === 'error'
                  ? 'Resultado no disponible'
                  : pageStatus === 'loading' && !catalogData
                    ? 'Consultando catálogo…'
                    : `${formatDecimalAmountString(String(totalRows))} filas · ${rangeStart}–${rangeEnd} de ${formatDecimalAmountString(String(totalRows))}`}
              </span>
              <span data-testid="catalog-page-scope-notes">
                {pageStatus === 'error' || !catalogData
                  ? 'Alcance desconocido'
                  : `En esta página: ${unknownOnPage} desconocidas · ${ambiguousOnPage} ambiguas`}
              </span>
            </div>

            {/* Estados de carga, error, vacío o resultados */}
            {pageStatus === 'loading' && !catalogData ? (
              <div className="space-y-2.5 p-4 sm:p-5" role="status" aria-busy="true">
                <span className="sr-only">Consultando catálogo de contrato…</span>
                {[1, 2, 3, 4].map((slot) => (
                  <div
                    key={slot}
                    className="h-12 animate-pulse rounded bg-[var(--bg-subtle)]"
                  />
                ))}
              </div>
            ) : pageStatus === 'error' && pageError ? (
              <div role="alert" className="space-y-3 px-4 py-8 text-center sm:px-6">
                <CompactTag label="Error de consulta" tone="danger" showDot />
                <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                  {catalogErrorHeading(pageError)}
                </h3>
                <p className="mx-auto max-w-lg text-xs text-[var(--text-secondary)] sm:text-sm">
                  {pageError.message}
                </p>
                <button
                  type="button"
                  onClick={() => void loadCatalogPage(appliedFiltersRef.current)}
                  className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[40px]"
                >
                  Reintentar consulta
                </button>
              </div>
            ) : !catalogData || catalogData.products.length === 0 ? (
              <div className="space-y-3 px-4 py-8 text-center sm:px-6">
                <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                  {totalRows === 0 &&
                  !filters.search &&
                  filters.classification === 'all' &&
                  filters.configuration === 'all'
                    ? 'Sin productos en catálogo'
                    : 'Sin coincidencias en el catálogo'}
                </h3>
                <p className="mx-auto max-w-md text-xs text-[var(--text-secondary)] sm:text-sm">
                  {totalRows === 0 &&
                  !filters.search &&
                  filters.classification === 'all' &&
                  filters.configuration === 'all'
                    ? 'El perfil autorizado no contiene filas de catálogo registradas.'
                    : 'Ninguna fila coincide con la búsqueda o filtros activos.'}
                </p>
                {filters.search ||
                filters.classification !== 'all' ||
                filters.configuration !== 'all' ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[38px]"
                  >
                    Limpiar filtros
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                {/* Tabla escritorio (>= 1024px) */}
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full table-fixed border-collapse text-left text-[13px]">
                    <colgroup>
                      <col style={{ width: '27%' }} />
                      <col style={{ width: '11%' }} />
                      <col style={{ width: '14%' }} />
                      <col style={{ width: '18%' }} />
                      <col style={{ width: '18%' }} />
                      <col style={{ width: '12%' }} />
                    </colgroup>
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-secondary)]">
                        <th className="py-2.5 pl-4 pr-2.5">Producto / publicación</th>
                        <th className="px-2.5 py-2.5">Variante</th>
                        <th className="px-2.5 py-2.5">SKU</th>
                        <th className="px-2.5 py-2.5">Clasificación</th>
                        <th className="px-2.5 py-2.5">Regla / configuración</th>
                        <th className="py-2.5 pl-2.5 pr-4 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {catalogData.products.map((row) => {
                        const clsMeta = getCatalogClassMeta(row.resolved.classification);
                        const cfgMeta = getRuleStatusMeta(row.state);
                        const ruleDescriptor = buildRuleRuleDescriptor(row, catalogData);
                        const actionText =
                          row.state === 'unconfigured' ? 'Configurar →' : 'Ver regla →';

                        return (
                          <tr
                            key={row.id}
                            data-testid={`catalog-row-${row.item}-${row.variation || 'base'}`}
                            className="transition-colors hover:bg-[var(--bg-elevated)]"
                          >
                            <td className="py-2.5 pl-4 pr-2.5 align-middle">
                              <span className="block break-words font-semibold text-[var(--text-primary)]">
                                {row.name}
                              </span>
                              <span className="mt-0.5 block font-mono text-xs text-[var(--text-secondary)]">
                                {row.item}
                              </span>
                            </td>
                            <td className="px-2.5 py-2.5 align-middle">
                              {row.variation ? (
                                <span className="font-mono text-xs text-[var(--text-primary)]">
                                  {row.variation}
                                </span>
                              ) : (
                                <span className="text-xs font-medium text-[var(--text-secondary)]">
                                  Base
                                </span>
                              )}
                            </td>
                            <td className="px-2.5 py-2.5 align-middle font-mono text-xs text-[var(--text-primary)] break-words">
                              {row.sku ?? '—'}
                            </td>
                            <td className="px-2.5 py-2.5 align-middle">
                              <CompactTag label={clsMeta.label} tone={clsMeta.tone} showDot />
                              {!row.variation &&
                              row.resolved.classification === 'unknown' &&
                              row.resolved.reason === 'missing_variant' ? (
                                <span className="mt-1 block text-[11px] text-[var(--text-secondary)]">
                                  Seleccionar variante
                                </span>
                              ) : null}
                            </td>
                            <td className="px-2.5 py-2.5 align-middle">
                              <CompactTag label={cfgMeta.label} tone={cfgMeta.tone} showDot />
                              <span className="mt-1 block text-[11px] text-[var(--text-secondary)] break-words">
                                {ruleDescriptor}
                              </span>
                            </td>
                            <td className="py-2.5 pl-2.5 pr-4 text-right align-middle">
                              <button
                                type="button"
                                data-row-id={row.id}
                                onClick={(e) => openRowDrawer(row, e.currentTarget)}
                                className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-soft-ink)]"
                              >
                                {actionText}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Tarjetas responsivas tableta / móvil (< 1024px) */}
                <ul className="divide-y divide-[var(--border-subtle)] lg:hidden">
                  {catalogData.products.map((row) => {
                    const clsMeta = getCatalogClassMeta(row.resolved.classification);
                    const cfgMeta = getRuleStatusMeta(row.state);
                    const ruleDescriptor = buildRuleRuleDescriptor(row, catalogData);
                    const actionText =
                      row.state === 'unconfigured' ? 'Configurar →' : 'Ver regla →';

                    return (
                      <li key={row.id} className="space-y-2 px-3.5 py-3 sm:px-4">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-[var(--text-primary)]">
                            {row.name}
                          </p>
                          <p className="mt-0.5 break-all font-mono text-xs text-[var(--text-secondary)]">
                            {row.item} ·{' '}
                            {row.variation ? `Variante ${row.variation}` : 'Base'} ·{' '}
                            {row.sku ?? 'Sin SKU'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <CompactTag label={clsMeta.label} tone={clsMeta.tone} showDot />
                          <CompactTag label={cfgMeta.label} tone={cfgMeta.tone} showDot />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <span className="min-w-0 break-words text-xs text-[var(--text-secondary)]">
                            {ruleDescriptor}
                          </span>
                          <button
                            type="button"
                            data-row-id={row.id}
                            onClick={(e) => openRowDrawer(row, e.currentTarget)}
                            className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] sm:min-h-[38px]"
                          >
                            {actionText}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            {/* Pie de paginación */}
            <footer className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] sm:px-4">
              <span data-testid="catalog-page-indicator">
                {pageStatus === 'error'
                  ? 'Página no disponible'
                  : `Página ${currentPage} de ${maxPage}`}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5">
                  <span>Filas</span>
                  <select
                    id="catalog-page-size"
                    value={filters.size}
                    onChange={(e) =>
                      applyFilterPatch({
                        size: Number(e.target.value) as CatalogPageSize,
                      })
                    }
                    className="min-h-[44px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs font-semibold text-[var(--text-primary)] sm:min-h-[36px]"
                  >
                    {CATALOG_PAGE_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  disabled={pageStatus === 'loading' || pageStatus === 'error' || currentPage <= 1}
                  onClick={() => applyFilterPatch({ page: currentPage - 1 }, false)}
                  className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[36px]"
                >
                  ← Anterior
                </button>
                <button
                  type="button"
                  disabled={
                    pageStatus === 'loading' || pageStatus === 'error' || currentPage >= maxPage
                  }
                  onClick={() => applyFilterPatch({ page: currentPage + 1 }, false)}
                  className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[36px]"
                >
                  Siguiente →
                </button>
              </div>
            </footer>
          </section>

          <p className="text-xs text-[var(--text-secondary)]">
            La clasificación evalúa únicamente las reglas locales persistidas en contrato; nunca
            autoriza mensajes ni realiza cambios en Mercado Libre. Desconocida y ambigua requieren
            revisión explícita del operador.
          </p>
        </>
      )}

      {/* Drawer lateral accesible de detalle, previsualización y edición versionada */}
      {selectedRowId && selectedRow && catalogData && selectedContext && ruleDraft ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div
            className="fixed inset-0"
            aria-hidden="true"
            onClick={closeRowDrawer}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="catalog-drawer-title"
            data-testid="catalog-detail-drawer"
            className="relative z-10 flex h-full w-full max-w-[600px] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-2xl"
          >
            <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5">
              <div className="min-w-0">
                <p className="break-all font-mono text-xs text-[var(--text-secondary)]">
                  {selectedRow.item} ·{' '}
                  {selectedRow.variation
                    ? `Variante ${selectedRow.variation}`
                    : 'Publicación base'}{' '}
                  · {selectedRow.sku ?? 'Sin SKU'}
                </p>
                <h2
                  id="catalog-drawer-title"
                  className="mt-1 break-words text-base font-bold text-[var(--text-primary)] sm:text-lg"
                >
                  {selectedRow.name}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <CompactTag
                    label={getCatalogClassMeta(selectedRow.resolved.classification).label}
                    tone={getCatalogClassMeta(selectedRow.resolved.classification).tone}
                    showDot
                  />
                  <CompactTag
                    label={getRuleStatusMeta(selectedRow.state).label}
                    tone={getRuleStatusMeta(selectedRow.state).tone}
                    showDot
                  />
                </div>
              </div>

              <button
                ref={drawerCloseRef}
                type="button"
                onClick={closeRowDrawer}
                aria-label="Cerrar panel de regla"
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[38px]"
              >
                Cerrar ×
              </button>
            </header>

            <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-5">
              {/* Bloque 1: Resolución vigente */}
              <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Resolución vigente
                </h3>
                <dl className="mt-2 divide-y divide-[var(--border-subtle)] text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <dt className="text-[var(--text-secondary)]">Regla aplicada</dt>
                    <dd className="text-right font-semibold text-[var(--text-primary)] break-words">
                      {buildRuleRuleDescriptor(selectedRow, catalogData)}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <dt className="text-[var(--text-secondary)]">Origen de la regla</dt>
                    <dd className="text-right font-semibold text-[var(--text-primary)]">
                      {selectedContext.appliedRule
                        ? selectedContext.appliedRule.product === selectedRow.id
                          ? 'Regla propia de esta fila'
                          : 'Heredada de publicación base'
                        : 'Sin regla aplicada'}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <dt className="text-[var(--text-secondary)]">Revisión propia en slot {ruleDraft.slot}</dt>
                    <dd data-testid="drawer-own-version" className="font-semibold text-[var(--text-primary)]">
                      {slotExpectedVersion > 0 ? `v${slotExpectedVersion}` : 'Sin revisión propia'}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <dt className="text-[var(--text-secondary)]">Motivo de clasificación</dt>
                    <dd className="text-right text-[var(--text-primary)] break-words">
                      {getResolutionReasonLabel(selectedRow.resolved.reason)}{' '}
                      <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                        ({selectedRow.resolved.reason})
                      </span>
                    </dd>
                  </div>
                  {selectedRow.resolved.candidates.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <dt className="text-[var(--text-secondary)]">Candidatas evaluadas</dt>
                      <dd className="text-right font-mono text-[11px] text-[var(--text-primary)]">
                        {selectedRow.resolved.candidates
                          .map((c) => `v${c.version} (${c.id.slice(0, 8)})`)
                          .join(', ')}
                      </dd>
                    </div>
                  ) : null}
                </dl>
                {selectedRow.resolved.review ? (
                  <p className="mt-2 rounded-[6px] bg-[var(--tag-warning-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--tag-warning-ink)]">
                    La clasificación actual requiere revisión del operador; una regla activa tampoco
                    autoriza el envío automático a compradores.
                  </p>
                ) : null}
              </section>

              {/* Bloque 2: Vista previa de clasificación (regla persistida vigente) */}
              <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Vista previa de clasificación
                </h3>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  Evalúa en el servidor la regla persistida vigente; no simula cambios sin guardar ni
                  persiste evaluaciones.
                </p>

                <form onSubmit={handleRunPreview} noValidate className="mt-3 space-y-2.5">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <label className="block min-w-0">
                      <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                        Cantidad
                      </span>
                      <input
                        id="catalog-preview-qty"
                        type="text"
                        inputMode="numeric"
                        value={previewQty}
                        onChange={(e) => {
                          setPreviewError(null);
                          setPreviewQty(e.target.value);
                        }}
                        className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-sm text-[var(--text-primary)] sm:min-h-[38px]"
                      />
                    </label>

                    <label className="block min-w-0">
                      <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                        Variante (vacío = base)
                      </span>
                      <input
                        id="catalog-preview-variation"
                        type="text"
                        inputMode="numeric"
                        value={previewVariation}
                        onChange={(e) => {
                          setPreviewError(null);
                          setPreviewVariation(e.target.value);
                        }}
                        placeholder="Base"
                        className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-mono text-sm text-[var(--text-primary)] sm:min-h-[38px]"
                      />
                    </label>

                    <label className="block min-w-0">
                      <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                        SKU (opcional)
                      </span>
                      <input
                        id="catalog-preview-sku"
                        type="text"
                        value={previewSku}
                        onChange={(e) => {
                          setPreviewError(null);
                          setPreviewSku(e.target.value);
                        }}
                        placeholder="Opcional"
                        className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-mono text-sm text-[var(--text-primary)] sm:min-h-[38px]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="submit"
                      disabled={previewLoading}
                      className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60 sm:min-h-[38px]"
                    >
                      {previewLoading ? 'Previsualizando…' : 'Previsualizar'}
                    </button>
                  </div>

                  {previewError ? (
                    <p
                      role="alert"
                      data-testid="catalog-preview-error"
                      className="rounded-[6px] bg-[var(--tag-danger-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--tag-danger-ink)]"
                    >
                      {previewError}
                    </p>
                  ) : null}

                  {previewResult ? (
                    <div
                      data-testid="catalog-preview-result"
                      aria-live="polite"
                      className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <CompactTag
                          label={getCatalogClassMeta(previewResult.classification).label}
                          tone={getCatalogClassMeta(previewResult.classification).tone}
                          showDot
                        />
                        <span className="font-semibold text-[var(--text-primary)]">
                          Cantidad evaluada: {previewResult.quantity ?? 'No informada'}
                        </span>
                        {previewResult.version !== null ? (
                          <span className="text-[var(--text-secondary)]">
                            · Regla v{previewResult.version}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1.5 text-[var(--text-secondary)]">
                        Motivo: {getResolutionReasonLabel(previewResult.reason)} (
                        <code className="font-mono">{previewResult.reason}</code>)
                      </p>
                    </div>
                  ) : null}
                </form>
              </section>

              {/* Bloque 3: Configuración y guardado versionado (op: revise) */}
              <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {slotExpectedVersion > 0
                        ? 'Revisar configuración local'
                        : 'Configurar regla local'}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      Cada guardado crea una nueva versión sin borrar historial ni disparar envíos.
                    </p>
                  </div>
                  <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                    expected: {slotExpectedVersion}
                  </span>
                </div>

                <form onSubmit={handleSaveRevision} noValidate className="mt-3 space-y-3">
                  {selectedContext.slotsPresent.includes(2) ? (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                        Serie existente a revisar (conflicto multi-slot)
                      </span>
                      <select
                        id="catalog-edit-slot"
                        value={ruleDraft.slot}
                        onChange={(e) =>
                          handleSlotChange(Number(e.target.value) === 2 ? 2 : 1)
                        }
                        className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-sm font-medium text-[var(--text-primary)] sm:min-h-[38px]"
                      >
                        <option value={1}>Slot 1</option>
                        <option value={2}>Slot 2</option>
                      </select>
                    </label>
                  ) : null}

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                        Tipo de regla
                      </span>
                      <select
                        id="catalog-edit-kind"
                        value={ruleDraft.kind}
                        onChange={(e) => {
                          const nextKind =
                            e.target.value === 'standard' ? 'standard' : 'engraving';
                          setEditFeedback(null);
                          setRuleDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  kind: nextKind,
                                  additional:
                                    nextKind === 'engraving' ? prev.additional : false,
                                }
                              : prev,
                          );
                        }}
                        className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-sm font-medium text-[var(--text-primary)] sm:min-h-[38px]"
                      >
                        <option value="engraving">Con grabado</option>
                        <option value="standard">Estándar</option>
                      </select>
                    </label>

                    {ruleDraft.kind === 'engraving' ? (
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Tipo de grabado
                        </span>
                        <select
                          id="catalog-edit-design"
                          value={ruleDraft.design}
                          onChange={(e) => {
                            const val = e.target.value as EngravingDesign;
                            setEditFeedback(null);
                            setRuleDraft((prev) => (prev ? { ...prev, design: val } : prev));
                          }}
                          className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-sm font-medium text-[var(--text-primary)] sm:min-h-[38px]"
                        >
                          <option value="name">Nombre</option>
                          <option value="text">Texto</option>
                          <option value="logo">Logotipo</option>
                          <option value="design">Diseño</option>
                        </select>
                      </label>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <label className="flex min-h-[36px] items-start gap-2.5 text-xs text-[var(--text-primary)]">
                      <input
                        id="catalog-edit-active"
                        type="checkbox"
                        checked={ruleDraft.active}
                        onChange={(e) => {
                          setEditFeedback(null);
                          setRuleDraft((prev) =>
                            prev ? { ...prev, active: e.target.checked } : prev,
                          );
                        }}
                        className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                      />
                      <span>
                        <strong className="font-semibold">Regla activa</strong>
                        <span className="block text-[11px] text-[var(--text-secondary)]">
                          Si desactivas la regla propia de una variante, esta quedará inactiva y no
                          heredará accidentalmente la regla base.
                        </span>
                      </span>
                    </label>

                    {ruleDraft.kind === 'engraving' ? (
                      <label className="flex min-h-[36px] items-start gap-2.5 text-xs text-[var(--text-primary)]">
                        <input
                          id="catalog-edit-additional"
                          type="checkbox"
                          checked={ruleDraft.additional}
                          onChange={(e) => {
                            setEditFeedback(null);
                            setRuleDraft((prev) =>
                              prev ? { ...prev, additional: e.target.checked } : prev,
                            );
                          }}
                          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                        />
                        <span>
                          <strong className="font-semibold">
                            Requiere información adicional
                          </strong>
                          <span className="block text-[11px] text-[var(--text-secondary)]">
                            Desmarcarlo no acredita que el comprador ya haya entregado instrucciones.
                          </span>
                        </span>
                      </label>
                    ) : null}

                    {isBaseSelected ? (
                      <label className="flex min-h-[36px] items-start gap-2.5 text-xs text-[var(--text-primary)]">
                        <input
                          id="catalog-edit-unknown-variants"
                          type="checkbox"
                          checked={ruleDraft.unknownVariants}
                          onChange={(e) => {
                            setEditFeedback(null);
                            setRuleDraft((prev) =>
                              prev ? { ...prev, unknownVariants: e.target.checked } : prev,
                            );
                          }}
                          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                        />
                        <span>
                          <strong className="font-semibold">
                            Aplicar regla base a variantes no registradas
                          </strong>
                          <span className="block text-[11px] text-[var(--text-secondary)]">
                            La regla base actúa como predeterminada; cualquier variante nueva sin fila
                            requiere este permiso explícito.
                          </span>
                        </span>
                      </label>
                    ) : null}
                  </div>

                  {ruleDraft.kind === 'engraving' ? (
                    <div className="space-y-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Instrucciones locales (opcional, máx. 120 caracteres)
                        </span>
                        <textarea
                          id="catalog-edit-instructions"
                          rows={2}
                          maxLength={120}
                          value={ruleDraft.instructions}
                          onChange={(e) => {
                            setEditFeedback(null);
                            setRuleDraft((prev) =>
                              prev ? { ...prev, instructions: e.target.value } : prev,
                            );
                          }}
                          placeholder="Ej. Tipografia manuscrita centrada"
                          className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                          Referencia de plantilla (opcional, máx. 120 caracteres)
                        </span>
                        <input
                          id="catalog-edit-template"
                          type="text"
                          maxLength={120}
                          value={ruleDraft.template}
                          onChange={(e) => {
                            setEditFeedback(null);
                            setRuleDraft((prev) =>
                              prev ? { ...prev, template: e.target.value } : prev,
                            );
                          }}
                          placeholder="Referencia local de plantilla"
                          className="min-h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
                        />
                      </label>

                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Las reglas con instrucciones especiales o referencia de plantilla pueden
                        derivar en revisión manual. La administración y edición de plantillas se
                        incorporará en UI v12.
                      </p>
                    </div>
                  ) : null}

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      Motivo del cambio (obligatorio, máx. 120 caracteres)
                    </span>
                    <input
                      id="catalog-edit-reason"
                      type="text"
                      maxLength={120}
                      value={ruleDraft.reason}
                      onChange={(e) => {
                        setEditFeedback(null);
                        setRuleDraft((prev) =>
                          prev ? { ...prev, reason: e.target.value } : prev,
                        );
                      }}
                      placeholder="Ej. Ajuste de variante o desactivacion"
                      className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-sm text-[var(--text-primary)] sm:min-h-[40px]"
                    />
                    <span className="mt-1 block text-[11px] text-[var(--text-secondary)]">
                      Solo texto plano con letras, números, espacios y signos . , _ -
                    </span>
                  </label>

                  {editFeedback ? (
                    <div
                      role="alert"
                      data-testid="catalog-edit-feedback"
                      className={`rounded-[7px] px-3 py-2 text-xs font-medium ${
                        editFeedback.tone === 'success'
                          ? 'bg-[var(--tag-success-bg)] text-[var(--tag-success-ink)]'
                          : editFeedback.tone === 'warning'
                            ? 'bg-[var(--tag-warning-bg)] text-[var(--tag-warning-ink)]'
                            : 'bg-[var(--tag-danger-bg)] text-[var(--tag-danger-ink)]'
                      }`}
                    >
                      <p>{editFeedback.message}</p>
                      {editFeedback.hiddenByFilter ? (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="mt-1.5 inline-flex min-h-[32px] items-center rounded border border-current/30 bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
                        >
                          Limpiar filtros para verla
                        </button>
                      ) : null}
                      {editFeedback.tone === 'danger' ? (
                        <button
                          type="button"
                          onClick={() => void loadCatalogPage(appliedFiltersRef.current)}
                          className="mt-1.5 inline-flex min-h-[32px] items-center rounded border border-current/30 bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
                        >
                          Refrescar catálogo
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {editFeedback?.isConflict ? (
                      <button
                        type="button"
                        onClick={() => {
                          preserveDraftOnNextRefreshRef.current = false;
                          pendingIntentRef.current = null;
                          setEditFeedback(null);
                          setRuleDraft(
                            buildRuleDraftFromRow(selectedRow, catalogData, ruleDraft.slot),
                          );
                        }}
                        className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[40px]"
                      >
                        Cargar versión vigente
                      </button>
                    ) : null}

                    <button
                      type="submit"
                      disabled={isSaving || pageStatus === 'loading' || pinnedDetached}
                      className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[40px] sm:text-sm"
                    >
                      {isSaving ? 'Guardando revisión…' : 'Guardar nueva revisión'}
                    </button>
                  </div>
                </form>
              </section>

              {/* Bloque 4: Historial de revisiones de la página */}
              <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Historial de revisiones (alcance actual)
                </h3>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  Revisiones registradas en la respuesta vigente de la página para esta fila o regla
                  heredada.
                </p>

                {selectedContext.ownHistory.length === 0 ? (
                  <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
                    Sin revisiones propias registradas para esta fila.
                  </p>
                ) : (
                  <ul
                    data-testid="catalog-own-history"
                    className="mt-2.5 divide-y divide-[var(--border-subtle)] text-xs"
                  >
                    {selectedContext.ownHistory.map((h) => (
                      <li key={h.id} className="space-y-1 py-2 first:pt-1 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <strong className="font-semibold text-[var(--text-primary)]">
                            v{h.version} · Slot {h.slot} ·{' '}
                            {h.kind === 'engraving'
                              ? `Con grabado (${getEngravingDesignLabel(h.design)})`
                              : 'Estándar'}
                          </strong>
                          <div className="flex flex-wrap gap-1">
                            <CompactTag
                              label={h.active ? 'Activa' : 'Inactiva'}
                              tone={h.active ? 'success' : 'neutral'}
                            />
                            {h.current ? (
                              <CompactTag label="Vigente" tone="info" />
                            ) : null}
                          </div>
                        </div>
                        <p className="break-words text-[var(--text-primary)]">
                          Motivo: {h.reason}
                        </p>
                        {h.instructions || h.template ? (
                          <p className="break-words text-[11px] text-[var(--text-secondary)]">
                            {h.instructions ? `Instrucciones: ${h.instructions}` : ''}
                            {h.instructions && h.template ? ' · ' : ''}
                            {h.template ? `Plantilla ref.: ${h.template}` : ''}
                          </p>
                        ) : null}
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {formatMexicoDateTime(h.created, 'Fecha no disponible')} · Actor:{' '}
                          <span className="font-mono">{h.actor.slice(0, 8)}</span>
                        </p>
                      </li>
                    ))}
                  </ul>
                )}

                {selectedContext.appliedRule &&
                selectedContext.appliedRule.product !== selectedRow.id ? (
                  <div className="mt-3 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs">
                    <p className="font-semibold text-[var(--text-primary)]">
                      Regla heredada aplicada de la publicación base
                    </p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">
                      v{selectedContext.appliedRule.version} ·{' '}
                      {selectedContext.appliedRule.kind === 'standard'
                        ? 'Estándar'
                        : `Con grabado (${getEngravingDesignLabel(selectedContext.appliedRule.design)})`}{' '}
                      · Motivo: {selectedContext.appliedRule.reason}
                    </p>
                  </div>
                ) : null}
              </section>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Modal guía "¿Cómo se clasifican?" */}
      {guideOpen ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-3 sm:p-4">
          <div
            className="fixed inset-0"
            aria-hidden="true"
            onClick={() => {
              setGuideOpen(false);
              guideTriggerRef.current?.focus({ preventScroll: true });
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="catalog-guide-title"
            className="relative z-10 max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <h2
                id="catalog-guide-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                Cómo se clasifican publicaciones y variantes
              </h2>
              <button
                ref={guideCloseRef}
                type="button"
                onClick={() => {
                  setGuideOpen(false);
                  guideTriggerRef.current?.focus({ preventScroll: true });
                }}
                className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
              >
                Cerrar ×
              </button>
            </div>

            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                <p className="font-semibold text-[var(--text-primary)]">
                  Regla específica de variante
                </p>
                <p className="mt-0.5">
                  Tiene prioridad sobre la regla base de la publicación. Si una variante desactiva su
                  regla propia, queda inactiva y nunca hereda automáticamente la regla base.
                </p>
              </div>
              <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                <p className="font-semibold text-[var(--text-primary)]">
                  Regla base predeterminada
                </p>
                <p className="mt-0.5">
                  Aplica a variantes sin regla propia cuando existen filas hijas registradas. Si una
                  variante no registrada llega en una orden, solo hereda la base cuando se autorizó
                  explícitamente en la base.
                </p>
              </div>
              <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                <p className="font-semibold text-[var(--text-primary)]">
                  Desconocida o ambigua
                </p>
                <p className="mt-0.5">
                  Nunca se convierten en estándar. Múltiples series activas o inconsistencias de SKU
                  marcan ambigüedad y requieren revisión del operador.
                </p>
              </div>
              <p className="rounded-[6px] bg-[var(--tag-warning-bg)] px-3 py-2 font-medium text-[var(--tag-warning-ink)]">
                Clasificar un producto como «Con grabado» nunca equivale por sí solo a una autorización
                para enviar mensajes al comprador.
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
