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
import type {
  CatalogClass,
  LocalPreview,
  LocalTemplate,
  LocalTemplates,
} from '@lumaes/contracts';
import {
  getCatalogClassMeta,
  postCatalogPage,
  type CatalogClientError,
  type CatalogPageFilters,
  type LocalProductRow,
} from '../lib/catalog-contract';
import { formatDecimalAmountString } from '../lib/contract-sales';
import { formatMexicoDateTime } from '../lib/format';
import {
  buildTemplateCreateCommand,
  buildTemplatePreviewCommand,
  buildTemplateReviseCommand,
  buildTemplateToggleCommand,
  countCodePoints,
  getTemplateActionLabel,
  getTemplatePreviewErrorLabel,
  getTemplatePreviewWarningLabel,
  insertTemplateVariableOnce,
  postTemplateCreate,
  postTemplateDetail,
  postTemplateList,
  postTemplatePreview,
  postTemplateRevise,
  postTemplateToggle,
  TEMPLATE_CEILING_MAX,
  TEMPLATE_CEILING_MIN,
  TEMPLATE_DEFAULT_CEILING,
  TEMPLATE_DEFAULT_PAGE_SIZE,
  TEMPLATE_LABEL_MAX_CHARS,
  TEMPLATE_PAGE_SIZES,
  TEMPLATE_PREVIEW_MAX_LINES,
  type TemplateDetailResponse,
  type TemplatePageSize,
} from '../lib/template-contract';
import { CompactTag } from './StatusBadges';

interface TemplateEditorDraft {
  mode: 'create' | 'revise';
  targetSeries: string | null;
  targetRevisionId: string | null;
  targetWasActive: boolean;
  copiedFromVersion: number | null;
  openedAtHead: number;
  name: string;
  body: string;
  ceilingText: string;
  reason: string;
}

interface TemplateToggleDialogState {
  op: 'templateActivate' | 'templateDeactivate';
  targetSeries: string;
  targetRevisionId: string;
  templateName: string;
  templateVersion: number;
  openedAtHead: number;
  reason: string;
}

interface PreviewLineDraft {
  product: string;
  item: string;
  variation: string;
  sku: string | null;
  name: string;
  classification: CatalogClass;
  quantity: string;
}

interface OperationFeedback {
  tone: 'success' | 'warning' | 'danger';
  message: string;
}

function templateErrorHeading(err: CatalogClientError): string {
  switch (err.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Operación o acceso denegado';
    case 'conflict':
      return 'Conflicto de versión concurrente';
    case 'not_found':
      return 'Plantilla o producto no encontrado';
    case 'payload_too_large':
      return 'Solicitud demasiado grande';
    case 'parameters':
      return 'Parámetros inválidos';
    case 'contract_error':
      return 'Respuesta no verificable';
    default:
      return 'Plantillas no disponibles';
  }
}

export function ContractTemplatesView({
  contractCatalogEnabled,
  refreshSignal,
  onLoadingChange,
}: {
  contractCatalogEnabled: boolean;
  refreshSignal: number;
  onLoadingChange: (loading: boolean) => void;
}) {
  const [page, setPage] = useState<number>(1);
  const [size, setSize] = useState<TemplatePageSize>(TEMPLATE_DEFAULT_PAGE_SIZE);
  const [listData, setListData] = useState<LocalTemplates | null>(null);
  const [listStatus, setListStatus] = useState<'loading' | 'ready' | 'error'>(
    contractCatalogEnabled ? 'loading' : 'error',
  );
  const [listError, setListError] = useState<CatalogClientError | null>(null);
  const [securityBlocked, setSecurityBlocked] = useState<CatalogClientError | null>(null);
  const [globalFeedback, setGlobalFeedback] = useState<OperationFeedback | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  // Selección activa cuando `current` se encuentra fuera de la página visible
  const [resolvedCurrentRow, setResolvedCurrentRow] = useState<LocalTemplate | null>(null);
  const [resolvedCurrentLoading, setResolvedCurrentLoading] = useState<boolean>(false);

  // Detalle de plantilla seleccionada
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<TemplateDetailResponse | null>(null);
  const [detailStatus, setDetailStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [detailError, setDetailError] = useState<CatalogClientError | null>(null);

  // Selector de productos reales via catalogPage + vista previa persistida
  const [pickerSearchDraft, setPickerSearchDraft] = useState<string>('');
  const [pickerSearchApplied, setPickerSearchApplied] = useState<string>('');
  const [pickerPage, setPickerPage] = useState<number>(1);
  const [pickerProducts, setPickerProducts] = useState<LocalProductRow[]>([]);
  const [pickerTotal, setPickerTotal] = useState<number>(0);
  const [pickerLoading, setPickerLoading] = useState<boolean>(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [pickerChoiceId, setPickerChoiceId] = useState<string>('');
  const [previewLines, setPreviewLines] = useState<PreviewLineDraft[]>([]);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<LocalPreview | null>(null);

  // Drawer editor (crear / editar nueva revisión / copiar desde histórico)
  const [editorDraft, setEditorDraft] = useState<TemplateEditorDraft | null>(null);
  const [editorSaving, setEditorSaving] = useState<boolean>(false);
  const [editorFeedback, setEditorFeedback] = useState<{
    tone: 'warning' | 'danger';
    message: string;
    isConflict?: boolean;
    uncertain?: boolean;
    serverHead?: number;
    serverLatestRow?: LocalTemplate | null;
  } | null>(null);

  // Drawer de confirmación Activar / Desactivar
  const [toggleDialog, setToggleDialog] = useState<TemplateToggleDialogState | null>(null);
  const [toggleSaving, setToggleSaving] = useState<boolean>(false);
  const [toggleFeedback, setToggleFeedback] = useState<{
    tone: 'warning' | 'danger';
    message: string;
    isConflict?: boolean;
    uncertain?: boolean;
    serverHead?: number;
    serverLatestRow?: LocalTemplate | null;
  } | null>(null);

  const isMountedRef = useRef<boolean>(true);
  const listGenRef = useRef<number>(0);
  const listAbortRef = useRef<AbortController | null>(null);
  const detailGenRef = useRef<number>(0);
  const detailAbortRef = useRef<AbortController | null>(null);
  const currentGenRef = useRef<number>(0);
  const currentAbortRef = useRef<AbortController | null>(null);
  const previewGenRef = useRef<number>(0);
  const previewAbortRef = useRef<AbortController | null>(null);
  const pickerGenRef = useRef<number>(0);
  const pickerAbortRef = useRef<AbortController | null>(null);

  const selectedIdRef = useRef<string | null>(null);
  const selectedSeriesRef = useRef<string | null>(null);
  const pageRef = useRef<number>(1);
  const sizeRef = useRef<TemplatePageSize>(TEMPLATE_DEFAULT_PAGE_SIZE);

  const detailPanelRef = useRef<HTMLElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editorTriggerRef = useRef<HTMLButtonElement | null>(null);
  const editorCloseRef = useRef<HTMLButtonElement | null>(null);
  const toggleTriggerRef = useRef<HTMLButtonElement | null>(null);
  const toggleCloseRef = useRef<HTMLButtonElement | null>(null);

  const cancelAllReads = useCallback(() => {
    listGenRef.current += 1;
    detailGenRef.current += 1;
    currentGenRef.current += 1;
    previewGenRef.current += 1;
    pickerGenRef.current += 1;
    listAbortRef.current?.abort();
    detailAbortRef.current?.abort();
    currentAbortRef.current?.abort();
    previewAbortRef.current?.abort();
    pickerAbortRef.current?.abort();
  }, []);

  const triggerSecurityLockdown = useCallback(
    (err: CatalogClientError) => {
      cancelAllReads();
      selectedIdRef.current = null;
      selectedSeriesRef.current = null;
      setListData(null);
      setListError(err);
      setListStatus('error');
      setSecurityBlocked(err);
      setResolvedCurrentRow(null);
      setResolvedCurrentLoading(false);
      setSelectedId(null);
      setDetailData(null);
      setDetailStatus('idle');
      setDetailError(null);
      setPreviewResult(null);
      setPreviewError(null);
      setEditorDraft(null);
      setEditorFeedback(null);
      setToggleDialog(null);
      setToggleFeedback(null);
      setAnnouncement(err.message);
    },
    [cancelAllReads],
  );

  const loadTemplateDetail = useCallback(
    async (id: string, opts?: { clearPreview?: boolean; scrollIfCompact?: boolean }) => {
      if (!contractCatalogEnabled) return null;

      detailGenRef.current += 1;
      const myGen = detailGenRef.current;
      detailAbortRef.current?.abort();
      const ac = new AbortController();
      detailAbortRef.current = ac;

      selectedIdRef.current = id;
      setSelectedId(id);
      setDetailStatus('loading');
      setDetailError(null);
      if (opts?.clearPreview !== false) {
        previewGenRef.current += 1;
        previewAbortRef.current?.abort();
        setPreviewResult(null);
        setPreviewError(null);
      }

      if (opts?.scrollIfCompact && typeof window !== 'undefined' && window.innerWidth < 1024) {
        detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      const res = await postTemplateDetail(id, ac.signal);
      if (!isMountedRef.current || myGen !== detailGenRef.current) return null;
      if (!res.ok) {
        if (!('error' in res)) return null;
        if (res.error.securityBarrier) {
          triggerSecurityLockdown(res.error);
          return null;
        }
        setDetailData(null);
        setDetailStatus('error');
        setDetailError(res.error);
        return null;
      }

      setDetailData(res.data);
      selectedSeriesRef.current = res.data.row.series;
      setDetailStatus('ready');
      setDetailError(null);
      return res.data;
    },
    [contractCatalogEnabled, triggerSecurityLockdown],
  );

  const resolveOffPageCurrent = useCallback(
    async (currentId: string) => {
      currentGenRef.current += 1;
      const myGen = currentGenRef.current;
      currentAbortRef.current?.abort();
      const ac = new AbortController();
      currentAbortRef.current = ac;

      setResolvedCurrentLoading(true);
      const res = await postTemplateDetail(currentId, ac.signal);
      if (!isMountedRef.current || myGen !== currentGenRef.current) return;
      setResolvedCurrentLoading(false);
      if (!res.ok) {
        if ('error' in res && res.error.securityBarrier) {
          triggerSecurityLockdown(res.error);
        } else {
          setResolvedCurrentRow(null);
        }
        return;
      }
      setResolvedCurrentRow(res.data.row);
    },
    [triggerSecurityLockdown],
  );

  const loadTemplatesPage = useCallback(
    async (
      nextPage: number,
      nextSize: TemplatePageSize,
      preferredSelectId?: string | null,
    ): Promise<LocalTemplates | null> => {
      if (!contractCatalogEnabled) return null;

      listGenRef.current += 1;
      const myGen = listGenRef.current;
      listAbortRef.current?.abort();
      const ac = new AbortController();
      listAbortRef.current = ac;

      pageRef.current = nextPage;
      sizeRef.current = nextSize;
      setSecurityBlocked(null);
      setListStatus('loading');
      setListError(null);

      const res = await postTemplateList(nextPage, nextSize, ac.signal);
      if (!isMountedRef.current || myGen !== listGenRef.current) return null;
      if (!res.ok) {
        if (!('error' in res)) return null;
        if (res.error.securityBarrier) {
          triggerSecurityLockdown(res.error);
          return null;
        }
        setListData(null);
        setListError(res.error);
        setListStatus('error');
        setDetailData(null);
        setDetailStatus('idle');
        setDetailError(null);
        setResolvedCurrentRow(null);
        setAnnouncement(res.error.message);
        return null;
      }

      const data = res.data;
      setListData(data);
      setListStatus('ready');
      setListError(null);
      setAnnouncement(
        `Plantillas cargadas: ${data.total} series totales, head global v${data.head}.`,
      );

      // Resolver selección activa si está fuera de la página visible
      if (data.current) {
        const inPage = data.rows.find((r) => r.id === data.current) ?? null;
        if (inPage) {
          currentGenRef.current += 1;
          currentAbortRef.current?.abort();
          setResolvedCurrentRow(inPage);
          setResolvedCurrentLoading(false);
        } else {
          void resolveOffPageCurrent(data.current);
        }
      } else {
        currentGenRef.current += 1;
        currentAbortRef.current?.abort();
        setResolvedCurrentRow(null);
        setResolvedCurrentLoading(false);
      }

      // Seleccionar detalle inicial o mantener serie seleccionada actualizada
      if (data.rows.length === 0) {
        selectedIdRef.current = null;
        selectedSeriesRef.current = null;
        setSelectedId(null);
        setDetailData(null);
        setDetailStatus('idle');
        setDetailError(null);
      } else {
        const explicitMatch = preferredSelectId
          ? data.rows.find((r) => r.id === preferredSelectId) ?? null
          : null;
        const currentById =
          !explicitMatch && selectedIdRef.current
            ? data.rows.find((r) => r.id === selectedIdRef.current) ?? null
            : null;
        const currentBySeries =
          !explicitMatch && !currentById && selectedSeriesRef.current
            ? data.rows.find((r) => r.series === selectedSeriesRef.current) ?? null
            : null;
        const activeMatch = data.current
          ? data.rows.find((r) => r.id === data.current) ?? null
          : null;

        const targetToLoad =
          preferredSelectId ??
          explicitMatch?.id ??
          currentById?.id ??
          currentBySeries?.id ??
          selectedIdRef.current ??
          activeMatch?.id ??
          data.rows[0].id;

        if (targetToLoad) {
          void loadTemplateDetail(targetToLoad, {
            clearPreview: targetToLoad !== selectedIdRef.current,
          });
        }
      }

      return data;
    },
    [contractCatalogEnabled, loadTemplateDetail, resolveOffPageCurrent, triggerSecurityLockdown],
  );

  const loadPickerCatalogPage = useCallback(
    async (targetPage: number, search: string) => {
      if (!contractCatalogEnabled) return;
      pickerGenRef.current += 1;
      const myGen = pickerGenRef.current;
      pickerAbortRef.current?.abort();
      const ac = new AbortController();
      pickerAbortRef.current = ac;

      setPickerLoading(true);
      setPickerError(null);

      const filters: CatalogPageFilters = {
        search,
        classification: 'all',
        configuration: 'all',
        sort: 'item',
        direction: 'asc',
        page: targetPage,
        size: 10,
      };
      const res = await postCatalogPage(filters, ac.signal);
      if (!isMountedRef.current || myGen !== pickerGenRef.current) return;
      setPickerLoading(false);

      if (!res.ok) {
        if (!('error' in res)) return;
        if (res.error.securityBarrier) {
          triggerSecurityLockdown(res.error);
          return;
        }
        setPickerError(res.error.message);
        return;
      }

      setPickerProducts(res.data.products);
      setPickerTotal(res.data.total);
      setPickerPage(res.data.page);

      if (res.data.products.length > 0) {
        const defaultPick =
          res.data.products.find((p) => p.resolved.classification === 'engraving') ??
          res.data.products[0];
        setPickerChoiceId((prev) =>
          res.data.products.some((p) => p.id === prev) ? prev : defaultPick.id,
        );
        // Inicializar primera línea sugerida solo una vez si la lista de vista previa está vacía
        setPreviewLines((prev) => {
          if (prev.length > 0) return prev;
          return [
            {
              product: defaultPick.id,
              item: defaultPick.item,
              variation: defaultPick.variation,
              sku: defaultPick.sku,
              name: defaultPick.name,
              classification: defaultPick.resolved.classification,
              quantity: '20',
            },
          ];
        });
      } else {
        setPickerChoiceId('');
      }
    },
    [contractCatalogEnabled, triggerSecurityLockdown],
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cancelAllReads();
    };
  }, [cancelAllReads]);

  useEffect(() => {
    if (!contractCatalogEnabled) return;
    void loadTemplatesPage(pageRef.current, sizeRef.current);
  }, [contractCatalogEnabled, refreshSignal, loadTemplatesPage]);

  useEffect(() => {
    if (!contractCatalogEnabled) return;
    void loadPickerCatalogPage(1, '');
  }, [contractCatalogEnabled, loadPickerCatalogPage]);

  useEffect(() => {
    onLoadingChange(listStatus === 'loading' || detailStatus === 'loading');
  }, [listStatus, detailStatus, onLoadingChange]);

  // Accesibilidad editor modal/drawer
  const editorVisible = Boolean(editorDraft);
  useEffect(() => {
    if (!editorVisible) return;
    editorCloseRef.current?.focus({ preventScroll: true });
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || editorSaving) return;
      setEditorDraft(null);
      setEditorFeedback(null);
      editorTriggerRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [editorVisible, editorSaving]);

  // Accesibilidad diálogo activar/desactivar
  const toggleVisible = Boolean(toggleDialog);
  useEffect(() => {
    if (!toggleVisible) return;
    toggleCloseRef.current?.focus({ preventScroll: true });
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || toggleSaving) return;
      setToggleDialog(null);
      setToggleFeedback(null);
      toggleTriggerRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toggleVisible, toggleSaving]);

  function openCreateDrawer(trigger?: HTMLButtonElement | null) {
    if (!listData) return;
    if (trigger) editorTriggerRef.current = trigger;
    setEditorFeedback(null);
    setEditorDraft({
      mode: 'create',
      targetSeries: null,
      targetRevisionId: null,
      targetWasActive: false,
      copiedFromVersion: null,
      openedAtHead: listData.head,
      name: '',
      body: '',
      ceilingText: String(TEMPLATE_DEFAULT_CEILING),
      reason: '',
    });
  }

  function openReviseDrawer(
    sourceRow: LocalTemplate,
    copiedFromVersion: number | null,
    trigger?: HTMLButtonElement | null,
  ) {
    if (!detailData || !listData) return;
    if (trigger) editorTriggerRef.current = trigger;
    // Siempre edita sobre la última revisión vigente de la serie (`detailData.history[0]` / `detailData.row`), nunca mutando históricos.
    const latestRow = detailData.history[0] ?? detailData.row;
    const isActuallyActive =
      (listData.current ?? detailData.current) === latestRow.id || latestRow.active;
    const freshHead = Math.max(listData.head, detailData.head);

    setEditorFeedback(null);
    setEditorDraft({
      mode: 'revise',
      targetSeries: latestRow.series,
      targetRevisionId: latestRow.id,
      targetWasActive: isActuallyActive,
      copiedFromVersion,
      openedAtHead: freshHead,
      name: sourceRow.name,
      body: sourceRow.body,
      ceilingText: String(sourceRow.ceiling),
      reason: '',
    });
  }

  function openToggleDrawer(
    row: LocalTemplate,
    isCurrentlyActive: boolean,
    trigger?: HTMLButtonElement | null,
  ) {
    if (!listData && !detailData) return;
    if (trigger) toggleTriggerRef.current = trigger;
    const latestRow = detailData?.history[0] ?? row;
    const freshHead = Math.max(listData?.head ?? 0, detailData?.head ?? 0);

    setToggleFeedback(null);
    setToggleDialog({
      op: isCurrentlyActive ? 'templateDeactivate' : 'templateActivate',
      targetSeries: latestRow.series,
      targetRevisionId: latestRow.id,
      templateName: latestRow.name,
      templateVersion: latestRow.version,
      openedAtHead: freshHead,
      reason: '',
    });
  }

  function handleInsertVariable() {
    if (!editorDraft) return;
    const el = bodyTextareaRef.current;
    const res = insertTemplateVariableOnce(
      editorDraft.body,
      el?.selectionStart ?? null,
      el?.selectionEnd ?? null,
    );
    if (res.alreadyPresent) {
      setEditorFeedback({
        tone: 'warning',
        message: 'La variable {productos} ya se encuentra en el texto; solo se admite una vez.',
      });
      return;
    }
    setEditorFeedback(null);
    setEditorDraft((prev) => (prev ? { ...prev, body: res.body } : prev));
    window.requestAnimationFrame(() => {
      bodyTextareaRef.current?.focus();
    });
  }

  async function submitEditor(overrideHead?: number, overrideRevisionId?: string) {
    if (!editorDraft || editorSaving) return;

    const effectiveHead = overrideHead ?? editorDraft.openedAtHead;
    const effectiveId = overrideRevisionId ?? editorDraft.targetRevisionId ?? '';

    const built =
      editorDraft.mode === 'create'
        ? buildTemplateCreateCommand({
            expected: effectiveHead,
            name: editorDraft.name,
            body: editorDraft.body,
            ceiling: editorDraft.ceilingText,
            reason: editorDraft.reason,
          })
        : buildTemplateReviseCommand({
            expected: effectiveHead,
            id: effectiveId,
            name: editorDraft.name,
            body: editorDraft.body,
            ceiling: editorDraft.ceilingText,
            reason: editorDraft.reason,
          });

    if (!built.ok) {
      setEditorFeedback({ tone: 'danger', message: built.message });
      return;
    }

    setEditorSaving(true);
    setEditorFeedback(null);

    const res =
      built.command.op === 'templateCreate'
        ? await postTemplateCreate(built.command)
        : await postTemplateRevise(built.command);

    if (!isMountedRef.current) return;
    setEditorSaving(false);

    if (!res.ok) {
      if (!('error' in res)) return;
      if (res.error.securityBarrier) {
        triggerSecurityLockdown(res.error);
        return;
      }

      if (res.error.isConflict) {
        // 409: conservar borrador local del operador y reconsultar estado vigente (head global + última revisión de la serie)
        const refreshed = await loadTemplatesPage(pageRef.current, sizeRef.current);
        if (!isMountedRef.current) return;
        const freshHead = refreshed?.head ?? effectiveHead;
        const matchingSeriesRow =
          editorDraft.targetSeries && refreshed
            ? refreshed.rows.find((r) => r.series === editorDraft.targetSeries) ?? null
            : null;
        let freshDetailRow = matchingSeriesRow;
        if (matchingSeriesRow) {
          const det = await loadTemplateDetail(matchingSeriesRow.id, { clearPreview: false });
          if (det) freshDetailRow = det.row;
        }

        setEditorFeedback({
          tone: 'warning',
          isConflict: true,
          serverHead: freshHead,
          serverLatestRow: freshDetailRow,
          message: `Conflicto de versión (409): el head global en el servidor cambió a v${freshHead}${freshDetailRow ? ` (última revisión de la serie: v${freshDetailRow.version})` : ''}. Tu borrador local se conservó intacto; revísalo antes de confirmar.`,
        });
        setAnnouncement(`Conflicto 409 al guardar plantilla. Head vigente: v${freshHead}.`);
        return;
      }

      setEditorFeedback({
        tone: 'danger',
        uncertain: res.error.kind === 'unavailable' || res.error.kind === 'network',
        message: res.error.message,
      });
      return;
    }

    // Éxito 200: cerrar editor, refrescar listado y seleccionar la nueva revisión
    const savedId = res.data.id;
    const savedHead = res.data.head;
    const savedAffected = res.data.affected;
    const wasActiveEdit = editorDraft.mode === 'revise' && editorDraft.targetWasActive;

    setEditorDraft(null);
    setEditorFeedback(null);
    setGlobalFeedback({
      tone: 'success',
      message: `${
        editorDraft.mode === 'create'
          ? 'Plantilla creada como revisión inactiva'
          : wasActiveEdit
            ? 'Nueva revisión guardada; la plantilla activa anterior quedó desactivada'
            : 'Nueva revisión guardada (inactiva)'
      } · head global v${savedHead}. Borradores vigentes alcanzados por invalidación (affected): ${savedAffected} (no representa mensajes cancelados ni envíos revertidos).`,
    });
    setAnnouncement(`Plantilla guardada en v${savedHead}. Borradores afectados: ${savedAffected}.`);
    await loadTemplatesPage(1, sizeRef.current, savedId);
  }

  async function submitToggle(overrideHead?: number, overrideRevisionId?: string) {
    if (!toggleDialog || toggleSaving) return;
    const effectiveHead = overrideHead ?? toggleDialog.openedAtHead;
    const effectiveId = overrideRevisionId ?? toggleDialog.targetRevisionId;

    const built = buildTemplateToggleCommand({
      op: toggleDialog.op,
      expected: effectiveHead,
      id: effectiveId,
      reason: toggleDialog.reason,
    });
    if (!built.ok) {
      setToggleFeedback({ tone: 'danger', message: built.message });
      return;
    }

    setToggleSaving(true);
    setToggleFeedback(null);

    const res = await postTemplateToggle(built.command);
    if (!isMountedRef.current) return;
    setToggleSaving(false);

    if (!res.ok) {
      if (!('error' in res)) return;
      if (res.error.securityBarrier) {
        triggerSecurityLockdown(res.error);
        return;
      }

      if (res.error.isConflict) {
        const refreshed = await loadTemplatesPage(pageRef.current, sizeRef.current);
        if (!isMountedRef.current) return;
        const freshHead = refreshed?.head ?? effectiveHead;
        const freshRow = refreshed?.rows.find((r) => r.series === toggleDialog.targetSeries) ?? null;
        if (freshRow) {
          await loadTemplateDetail(freshRow.id, { clearPreview: false });
        }
        const conflictDetail = freshRow
          ? freshRow.active && toggleDialog.op === 'templateActivate'
            ? 'La plantilla ya aparece activa en el servidor.'
            : !freshRow.active && toggleDialog.op === 'templateDeactivate'
              ? 'La plantilla ya aparece inactiva en el servidor.'
              : `Revisión vigente en serie: v${freshRow.version}.`
          : 'Consulta el listado actualizado.';

        setToggleFeedback({
          tone: 'warning',
          isConflict: true,
          serverHead: freshHead,
          serverLatestRow: freshRow,
          message: `Conflicto de versión (409): el estado vigente cambió en el servidor (head v${freshHead}). ${conflictDetail} Tu motivo se conservó; revisa antes de confirmar.`,
        });
        return;
      }

      setToggleFeedback({
        tone: 'danger',
        uncertain: res.error.kind === 'unavailable' || res.error.kind === 'network',
        message: res.error.message,
      });
      return;
    }

    const nextId = res.data.id;
    const nextHead = res.data.head;
    const affected = res.data.affected;
    const actionLabel =
      toggleDialog.op === 'templateActivate'
        ? 'Plantilla activada como selección efectiva para grabado'
        : 'Plantilla desactivada (ámbito sin plantilla activa)';

    setToggleDialog(null);
    setToggleFeedback(null);
    setGlobalFeedback({
      tone: 'success',
      message: `${actionLabel} · head global v${nextHead}. Borradores vigentes alcanzados por invalidación (affected): ${affected} (no equivale a habilitar automatización ni a cancelar transmisiones).`,
    });
    setAnnouncement(`${actionLabel}. Head v${nextHead}, borradores afectados: ${affected}.`);
    await loadTemplatesPage(pageRef.current, sizeRef.current, nextId);
  }

  function handleAddSelectedProductLine() {
    if (previewLines.length >= TEMPLATE_PREVIEW_MAX_LINES) return;
    const picked = pickerProducts.find((p) => p.id === pickerChoiceId);
    if (!picked) return;
    setPreviewResult(null);
    setPreviewError(null);
    setPreviewLines((prev) => [
      ...prev,
      {
        product: picked.id,
        item: picked.item,
        variation: picked.variation,
        sku: picked.sku,
        name: picked.name,
        classification: picked.resolved.classification,
        quantity: '10',
      },
    ]);
  }

  async function handleRunTemplatePreview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!detailData || previewLoading) return;

    const built = buildTemplatePreviewCommand({
      id: detailData.row.id,
      lines: previewLines.map((l) => ({ product: l.product, quantity: l.quantity })),
    });
    if (!built.ok) {
      setPreviewResult(null);
      setPreviewError(built.message);
      return;
    }

    previewGenRef.current += 1;
    const myGen = previewGenRef.current;
    previewAbortRef.current?.abort();
    const ac = new AbortController();
    previewAbortRef.current = ac;

    setPreviewLoading(true);
    setPreviewError(null);

    const res = await postTemplatePreview(built.command, ac.signal);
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

    setPreviewResult(res.data);
  }

  const totalSeries = listData?.total ?? 0;
  const currentPageNum = listData?.page ?? page;
  const currentSizeNum = listData?.size ?? size;
  const maxPages = Math.max(1, Math.ceil(totalSeries / currentSizeNum));
  const rangeStart = listData && listData.rows.length > 0 ? (currentPageNum - 1) * currentSizeNum + 1 : 0;
  const rangeEnd = listData && listData.rows.length > 0 ? rangeStart + listData.rows.length - 1 : 0;
  const effectiveCurrentId = detailData?.current ?? listData?.current ?? null;
  const effectiveHead = Math.max(listData?.head ?? 0, detailData?.head ?? 0);

  const activeBannerRow = useMemo(() => {
    if (!listData?.current) return null;
    return (
      listData.rows.find((r) => r.id === listData.current) ??
      (resolvedCurrentRow?.id === listData.current ? resolvedCurrentRow : null)
    );
  }, [listData, resolvedCurrentRow]);

  const pickerMaxPage = Math.max(1, Math.ceil(pickerTotal / 10));

  if (!contractCatalogEnabled) {
    return (
      <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-center sm:p-6">
        <CompactTag label="Acceso restringido" tone="warning" showDot />
        <h2 className="mt-2.5 text-base font-bold text-[var(--text-primary)]">
          Plantillas de mensajes no disponibles
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-xs text-[var(--text-secondary)] sm:text-sm">
          Esta sección está restringida al perfil privado de testing en un origen autorizado.
        </p>
      </section>
    );
  }

  const editorBodyCodePoints = editorDraft ? countCodePoints(editorDraft.body) : 0;
  const editorCeilingParsed = editorDraft ? Number(editorDraft.ceilingText) : TEMPLATE_DEFAULT_CEILING;
  const editorDisplayLimit =
    Number.isInteger(editorCeilingParsed) && editorCeilingParsed >= TEMPLATE_CEILING_MIN
      ? editorCeilingParsed
      : TEMPLATE_CEILING_MAX;

  const isSelectedActive =
    Boolean(detailData) &&
    (detailData!.row.id === effectiveCurrentId || detailData!.row.active);

  return (
    <div className="space-y-3 md:space-y-3.5">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Franja permanente de contexto */}
      <section
        aria-label="Contexto de plantillas de mensajes"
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

      {globalFeedback ? (
        <div
          role="status"
          data-testid="templates-global-feedback"
          className={`flex flex-wrap items-start justify-between gap-2 rounded-[8px] border px-3.5 py-2.5 text-xs font-medium ${
            globalFeedback.tone === 'success'
              ? 'border-emerald-700/25 bg-[var(--tag-success-bg)] text-[var(--tag-success-ink)]'
              : globalFeedback.tone === 'warning'
                ? 'border-amber-700/25 bg-[var(--tag-warning-bg)] text-[var(--tag-warning-ink)]'
                : 'border-rose-700/25 bg-[var(--tag-danger-bg)] text-[var(--tag-danger-ink)]'
          }`}
        >
          <p className="min-w-0 flex-1 break-words">{globalFeedback.message}</p>
          <button
            type="button"
            onClick={() => setGlobalFeedback(null)}
            className="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold underline-offset-2 hover:underline"
          >
            Ocultar
          </button>
        </div>
      ) : null}

      {securityBlocked ? (
        <section
          role="alert"
          className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-7 text-center sm:px-6"
        >
          <CompactTag label="Acceso restringido" tone="danger" showDot />
          <h2 className="mt-2.5 text-base font-bold text-[var(--text-primary)] sm:text-lg">
            {templateErrorHeading(securityBlocked)}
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
                onClick={() => void loadTemplatesPage(pageRef.current, sizeRef.current)}
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[40px] sm:text-sm"
              >
                Reintentar consulta
              </button>
            )}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:items-start">
          {/* Columna izquierda: Bandeja de plantillas */}
          <section
            aria-labelledby="templates-list-heading"
            className="min-w-0 overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 pt-3.5 pb-2.5 sm:px-4">
              <div className="min-w-0">
                <h2
                  id="templates-list-heading"
                  className="text-sm font-bold text-[var(--text-primary)] sm:text-base"
                >
                  Plantillas de mensajes
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Una versión activa efectiva por ámbito de grabado. Head global:{' '}
                  <span data-testid="templates-global-head" className="font-mono font-semibold text-[var(--text-primary)]">
                    {listData ? `v${listData.head}` : '—'}
                  </span>
                </p>
              </div>

              <button
                type="button"
                disabled={listStatus !== 'ready' || !listData}
                onClick={(e) => openCreateDrawer(e.currentTarget)}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[40px] sm:text-sm"
              >
                + Nueva plantilla
              </button>
            </div>

            {/* Banner de selección activa efectiva */}
            <div
              data-testid="templates-active-banner"
              className={`flex flex-wrap items-center justify-between gap-2 border-y border-[var(--border-subtle)] px-3.5 py-2.5 text-xs sm:px-4 ${
                listData?.current ? 'bg-[var(--accent-soft)]' : 'bg-[var(--bg-elevated)]'
              }`}
            >
              <div className="min-w-0">
                <span className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Plantilla activa efectiva
                </span>
                {listStatus === 'error' ? (
                  <strong className="text-[var(--text-primary)]">Estado no disponible</strong>
                ) : listData?.current ? (
                  activeBannerRow ? (
                    <strong className="break-words text-sm text-[var(--text-primary)]">
                      {activeBannerRow.name} · v{activeBannerRow.version}
                    </strong>
                  ) : resolvedCurrentLoading ? (
                    <strong className="text-[var(--text-primary)]">
                      Consultando plantilla activa…
                    </strong>
                  ) : (
                    <strong className="break-all font-mono text-xs text-[var(--text-primary)]">
                      Selección activa vigente ({listData.current.slice(0, 8)}…) fuera de esta página
                    </strong>
                  )
                ) : (
                  <strong className="text-sm text-[var(--text-primary)]">
                    Ninguna plantilla activa
                  </strong>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {listData?.current && activeBannerRow && selectedId !== listData.current ? (
                  <button
                    type="button"
                    onClick={() =>
                      void loadTemplateDetail(listData.current!, { scrollIfCompact: true })
                    }
                    className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    Ver activa
                  </button>
                ) : null}
                {listStatus !== 'error' ? (
                  <CompactTag
                    label={listData?.current ? 'Activa' : 'Sin selección'}
                    tone={listData?.current ? 'success' : 'neutral'}
                    showDot
                  />
                ) : null}
              </div>
            </div>

            {/* Meta rango filtrado */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--text-secondary)] sm:px-4">
              <span data-testid="templates-range-summary" aria-live="polite">
                {listStatus === 'error'
                  ? 'Listado no disponible'
                  : listStatus === 'loading' && !listData
                    ? 'Consultando plantillas…'
                    : `${formatDecimalAmountString(String(totalSeries))} series · ${rangeStart}–${rangeEnd} de ${formatDecimalAmountString(String(totalSeries))}`}
              </span>
              <span>Última revisión por serie</span>
            </div>

            {/* Estado: carga inicial / error / vacío / listado */}
            {listStatus === 'loading' && !listData ? (
              <div className="space-y-2.5 p-4" role="status" aria-busy="true">
                <span className="sr-only">Consultando plantillas de mensajes…</span>
                {[1, 2, 3, 4].map((slot) => (
                  <div
                    key={slot}
                    className="h-12 animate-pulse rounded bg-[var(--bg-subtle)]"
                  />
                ))}
              </div>
            ) : listStatus === 'error' && listError ? (
              <div role="alert" className="space-y-3 px-4 py-8 text-center sm:px-6">
                <CompactTag label="Error de consulta" tone="danger" showDot />
                <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                  {templateErrorHeading(listError)}
                </h3>
                <p className="mx-auto max-w-md text-xs text-[var(--text-secondary)] sm:text-sm">
                  {listError.message}
                </p>
                <button
                  type="button"
                  onClick={() => void loadTemplatesPage(pageRef.current, sizeRef.current)}
                  className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[40px]"
                >
                  Reintentar consulta
                </button>
              </div>
            ) : !listData || listData.rows.length === 0 ? (
              <div className="space-y-3 px-4 py-8 text-center sm:px-6">
                <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                  Sin plantillas registradas
                </h3>
                <p className="mx-auto max-w-md text-xs text-[var(--text-secondary)] sm:text-sm">
                  El perfil autorizado no contiene plantillas locales para grabado. Crea la primera
                  revisión para habilitar pruebas de vista previa.
                </p>
                <button
                  type="button"
                  onClick={(e) => openCreateDrawer(e.currentTarget)}
                  className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:min-h-[38px]"
                >
                  + Crear primera plantilla
                </button>
              </div>
            ) : (
              <>
                {/* Tabla escritorio/tableta grande (>= 768px) */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full table-fixed border-collapse text-left text-[13px]">
                    <colgroup>
                      <col style={{ width: '38%' }} />
                      <col style={{ width: '12%' }} />
                      <col style={{ width: '22%' }} />
                      <col style={{ width: '28%' }} />
                    </colgroup>
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-secondary)]">
                        <th className="py-2.5 pl-3.5 pr-2">Plantilla</th>
                        <th className="px-2 py-2.5">Versión</th>
                        <th className="px-2 py-2.5">Estado efectivo</th>
                        <th className="py-2.5 pl-2 pr-3.5 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {listData.rows.map((row) => {
                        const rowActive = row.id === listData.current || row.active;
                        const isSelected =
                          selectedId === row.id || detailData?.row.series === row.series;
                        return (
                          <tr
                            key={row.id}
                            data-testid={`template-row-${row.series}`}
                            className={`transition-colors ${
                              isSelected
                                ? 'bg-[var(--accent-soft)]'
                                : 'hover:bg-[var(--bg-elevated)]'
                            }`}
                          >
                            <td className="py-3 pl-3.5 pr-2 align-middle">
                              <span className="block break-words font-semibold text-[var(--text-primary)]">
                                {row.name}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-[var(--text-secondary)]">
                                {formatMexicoDateTime(row.created, 'Fecha no disponible')} · Actor:{' '}
                                <span className="font-mono">{row.actor.slice(0, 8)}</span>
                              </span>
                            </td>
                            <td className="px-2 py-3 align-middle font-mono text-xs font-semibold text-[var(--text-primary)]">
                              v{row.version}
                            </td>
                            <td className="px-2 py-3 align-middle">
                              <CompactTag
                                label={rowActive ? 'Activa' : 'Inactiva'}
                                tone={rowActive ? 'success' : 'neutral'}
                                showDot
                              />
                            </td>
                            <td className="py-3 pl-2 pr-3.5 text-right align-middle">
                              <button
                                type="button"
                                data-template-id={row.id}
                                onClick={() =>
                                  void loadTemplateDetail(row.id, { scrollIfCompact: true })
                                }
                                className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                              >
                                Ver plantilla
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Tarjetas responsivas móviles (< 768px) */}
                <ul className="divide-y divide-[var(--border-subtle)] md:hidden">
                  {listData.rows.map((row) => {
                    const rowActive = row.id === listData.current || row.active;
                    const isSelected =
                      selectedId === row.id || detailData?.row.series === row.series;
                    return (
                      <li
                        key={row.id}
                        className={`space-y-2 px-3.5 py-3 ${
                          isSelected ? 'bg-[var(--accent-soft)]' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-[var(--text-primary)]">
                            {row.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {formatMexicoDateTime(row.created, 'Fecha no disponible')} · Actor:{' '}
                            <span className="font-mono">{row.actor.slice(0, 8)}</span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <CompactTag
                              label={rowActive ? 'Activa' : 'Inactiva'}
                              tone={rowActive ? 'success' : 'neutral'}
                              showDot
                            />
                            <span className="font-mono text-xs font-semibold text-[var(--text-secondary)]">
                              v{row.version}
                            </span>
                          </div>
                          <button
                            type="button"
                            data-template-id={row.id}
                            onClick={() =>
                              void loadTemplateDetail(row.id, { scrollIfCompact: true })
                            }
                            className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                          >
                            Ver plantilla
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            {/* Paginación */}
            <footer className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] sm:px-4">
              <label className="inline-flex items-center gap-1.5">
                <span>Filas</span>
                <select
                  id="templates-page-size"
                  value={size}
                  onChange={(e) => {
                    const nextSz = Number(e.target.value) as TemplatePageSize;
                    setSize(nextSz);
                    setPage(1);
                    void loadTemplatesPage(1, nextSz);
                  }}
                  className="min-h-[44px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs font-semibold text-[var(--text-primary)] sm:min-h-[36px]"
                >
                  {TEMPLATE_PAGE_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <span data-testid="templates-page-indicator">
                  {listStatus === 'error'
                    ? 'Página no disponible'
                    : `Página ${currentPageNum} de ${maxPages}`}
                </span>
                <button
                  type="button"
                  disabled={listStatus === 'loading' || listStatus === 'error' || currentPageNum <= 1}
                  onClick={() => {
                    const prev = Math.max(1, currentPageNum - 1);
                    setPage(prev);
                    void loadTemplatesPage(prev, size);
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[36px]"
                >
                  ← Anterior
                </button>
                <button
                  type="button"
                  disabled={
                    listStatus === 'loading' || listStatus === 'error' || currentPageNum >= maxPages
                  }
                  onClick={() => {
                    const next = Math.min(maxPages, currentPageNum + 1);
                    setPage(next);
                    void loadTemplatesPage(next, size);
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[36px]"
                >
                  Siguiente →
                </button>
              </div>
            </footer>

            <p className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] sm:px-4">
              El estado activo configura únicamente el motor de prueba local; no habilita el envío ni
              la transmisión de mensajes.
            </p>
          </section>

          {/* Columna derecha: Detalle, previsualización persistida e historial */}
          <section
            ref={detailPanelRef}
            data-testid="template-detail-panel"
            aria-label="Detalle de plantilla seleccionada"
            className="min-w-0 space-y-4 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4"
          >
            {detailStatus === 'loading' && !detailData ? (
              <div className="space-y-3 py-4" role="status" aria-busy="true">
                <span className="sr-only">Cargando detalle de plantilla…</span>
                <div className="h-7 w-2/3 animate-pulse rounded bg-[var(--bg-subtle)]" />
                <div className="h-24 animate-pulse rounded bg-[var(--bg-subtle)]" />
                <div className="h-44 animate-pulse rounded bg-[var(--bg-subtle)]" />
              </div>
            ) : detailStatus === 'error' && detailError ? (
              <div role="alert" className="space-y-3 py-6 text-center">
                <CompactTag label="Error al cargar detalle" tone="danger" showDot />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {templateErrorHeading(detailError)}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">{detailError.message}</p>
                {selectedId ? (
                  <button
                    type="button"
                    onClick={() => void loadTemplateDetail(selectedId)}
                    className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[38px]"
                  >
                    Reintentar detalle
                  </button>
                ) : null}
              </div>
            ) : !detailData ? (
              <div className="py-10 text-center text-xs text-[var(--text-secondary)]">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {listStatus === 'error' ? 'Detalle no disponible' : 'Selecciona una plantilla'}
                </p>
                <p className="mt-1">
                  {listStatus === 'error'
                    ? 'La consulta del listado no pudo completarse. Reintenta antes de editar o previsualizar.'
                    : 'Consulta su texto registrado, historial inmutable y vista previa persistida, o crea una nueva serie.'}
                </p>
              </div>
            ) : (
              <>
                {/* Cabecera del detalle */}
                <header className="space-y-2.5 border-b border-[var(--border-subtle)] pb-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-[11px] font-medium text-[var(--text-secondary)]">
                        Detalle de plantilla · última revisión de serie
                      </span>
                      <h2
                        data-testid="template-detail-title"
                        className="mt-0.5 break-words text-lg font-bold text-[var(--text-primary)] sm:text-xl"
                      >
                        {detailData.row.name}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <CompactTag
                        label={isSelectedActive ? 'Activa' : 'Inactiva'}
                        tone={isSelectedActive ? 'success' : 'neutral'}
                        showDot
                      />
                      <CompactTag label={`v${detailData.row.version}`} tone="info" />
                    </div>
                  </div>

                  <p className="font-mono text-[11px] text-[var(--text-secondary)] break-all">
                    Serie: {detailData.row.series.slice(0, 8)}… · Revisión:{' '}
                    {detailData.row.id.slice(0, 8)}… · Head global: v{effectiveHead}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={(e) => openReviseDrawer(detailData.row, null, e.currentTarget)}
                      className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[38px]"
                    >
                      Editar versión
                    </button>
                    <button
                      type="button"
                      onClick={(e) =>
                        openToggleDrawer(detailData.row, isSelectedActive, e.currentTarget)
                      }
                      className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[38px]"
                    >
                      {isSelectedActive ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                </header>

                {/* Texto registrado y metadatos */}
                <section className="space-y-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">Texto registrado</h3>
                  <div
                    data-testid="template-detail-body"
                    className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-sm leading-relaxed whitespace-pre-wrap break-words text-[var(--text-primary)]"
                  >
                    {detailData.row.body}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <span>
                      Variable admitida:{' '}
                      <code className="rounded bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[11px] text-[var(--text-primary)]">
                        {detailData.row.variables.map((v) => `{${v}}`).join(', ') || '{productos}'}
                      </code>
                    </span>
                    <span className="font-mono text-[11px]">
                      {countCodePoints(detailData.row.body)} / {detailData.row.ceiling} puntos de
                      código
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Límite interno configurable ({detailData.row.ceiling} puntos de código); no
                    representa un límite comercial universal de Mercado Libre. Modificado:{' '}
                    {formatMexicoDateTime(detailData.row.created, 'Fecha no disponible')} · Actor:{' '}
                    <span className="font-mono">{detailData.row.actor.slice(0, 8)}</span>
                    {detailData.row.reason ? ` · Motivo: ${detailData.row.reason}` : ''}
                  </p>
                </section>

                {/* Bloque de previsualización persistida */}
                <section
                  data-testid="template-preview-section"
                  className="space-y-3 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
                >
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Previsualizar mensaje
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      Evalúa la revisión guardada v{detailData.row.version} con productos del
                      catálogo autorizado. No crea borradores ni envía solicitudes.
                    </p>
                  </div>

                  {/* Buscador paginado de productos autorizados (catalogPage) */}
                  <div className="space-y-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="block min-w-0 flex-1">
                        <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                          Buscar producto en catálogo autorizado
                        </span>
                        <input
                          id="template-picker-search"
                          type="search"
                          maxLength={80}
                          value={pickerSearchDraft}
                          onChange={(e) => setPickerSearchDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            setPickerSearchApplied(pickerSearchDraft);
                            void loadPickerCatalogPage(1, pickerSearchDraft);
                          }}
                          placeholder="MLM101, SKU BAMBU-1 o nombre…"
                          className="min-h-[44px] w-full min-w-0 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-primary)] sm:min-h-[36px]"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setPickerSearchApplied(pickerSearchDraft);
                          void loadPickerCatalogPage(1, pickerSearchDraft);
                        }}
                        className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[36px]"
                      >
                        Buscar catálogo
                      </button>
                    </div>

                    {pickerError ? (
                      <p className="text-xs font-medium text-[var(--tag-danger-ink)]">
                        {pickerError}
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-end gap-2">
                        <label className="block min-w-0 flex-1">
                          <span className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                            <span>Referencia de catálogo (pág. {pickerPage}/{pickerMaxPage})</span>
                            <span>{pickerLoading ? 'Consultando…' : `${pickerTotal} filas`}</span>
                          </span>
                          <select
                            id="template-picker-select"
                            value={pickerChoiceId}
                            disabled={pickerProducts.length === 0}
                            onChange={(e) => setPickerChoiceId(e.target.value)}
                            className="min-h-[44px] w-full min-w-0 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-primary)] sm:min-h-[36px]"
                          >
                            {pickerProducts.length === 0 ? (
                              <option value="">Sin productos coincidentes</option>
                            ) : (
                              pickerProducts.map((p) => {
                                const clsLabel = getCatalogClassMeta(
                                  p.resolved.classification,
                                ).label;
                                const varText = p.variation ? `var. ${p.variation}` : 'Base';
                                const skuText = p.sku ?? 'Sin SKU';
                                return (
                                  <option key={p.id} value={p.id}>
                                    {p.item} · {varText} · {skuText} — {p.name} ({clsLabel})
                                  </option>
                                );
                              })
                            )}
                          </select>
                        </label>

                        <button
                          type="button"
                          disabled={
                            !pickerChoiceId ||
                            previewLines.length >= TEMPLATE_PREVIEW_MAX_LINES
                          }
                          onClick={handleAddSelectedProductLine}
                          className="inline-flex min-h-[44px] shrink-0 items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50 sm:min-h-[36px]"
                        >
                          + Producto
                        </button>
                      </div>
                    )}

                    {pickerMaxPage > 1 ? (
                      <div className="flex items-center justify-end gap-2 text-[11px] text-[var(--text-secondary)]">
                        <button
                          type="button"
                          disabled={pickerLoading || pickerPage <= 1}
                          onClick={() =>
                            void loadPickerCatalogPage(Math.max(1, pickerPage - 1), pickerSearchApplied)
                          }
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 font-semibold text-[var(--text-primary)] disabled:opacity-50"
                        >
                          ← Cat. ant.
                        </button>
                        <button
                          type="button"
                          disabled={pickerLoading || pickerPage >= pickerMaxPage}
                          onClick={() =>
                            void loadPickerCatalogPage(
                              Math.min(pickerMaxPage, pickerPage + 1),
                              pickerSearchApplied,
                            )
                          }
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 font-semibold text-[var(--text-primary)] disabled:opacity-50"
                        >
                          Cat. sig. →
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {/* Líneas seleccionadas (1..20) */}
                  <form onSubmit={handleRunTemplatePreview} noValidate className="space-y-2.5">
                    {previewLines.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Agrega entre 1 y {TEMPLATE_PREVIEW_MAX_LINES} líneas de catálogo para generar
                        una vista previa.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {previewLines.map((line, idx) => {
                          const clsMeta = getCatalogClassMeta(line.classification);
                          return (
                            <li
                              key={`${line.product}-${idx}`}
                              data-testid={`template-preview-line-${idx}`}
                              className="grid grid-cols-1 gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 sm:grid-cols-[minmax(0,1fr)_88px_auto] sm:items-end"
                            >
                              <div className="min-w-0">
                                <p className="break-words text-xs font-semibold text-[var(--text-primary)]">
                                  {idx + 1}. {line.name}
                                </p>
                                <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)] break-words">
                                  {line.item} · {line.variation ? `var. ${line.variation}` : 'Base'}{' '}
                                  · {line.sku ?? 'Sin SKU'}
                                </p>
                                <div className="mt-1">
                                  <CompactTag
                                    label={clsMeta.label}
                                    tone={clsMeta.tone}
                                    showDot
                                  />
                                </div>
                              </div>

                              <label className="block">
                                <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                                  Cantidad
                                </span>
                                <input
                                  id={`template-preview-qty-${idx}`}
                                  type="text"
                                  inputMode="numeric"
                                  value={line.quantity}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setPreviewResult(null);
                                    setPreviewError(null);
                                    setPreviewLines((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, quantity: val } : item,
                                      ),
                                    );
                                  }}
                                  className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--text-primary)] sm:min-h-[36px]"
                                />
                              </label>

                              <button
                                type="button"
                                aria-label={`Quitar línea ${idx + 1}`}
                                disabled={previewLines.length <= 1}
                                onClick={() => {
                                  setPreviewResult(null);
                                  setPreviewError(null);
                                  setPreviewLines((prev) => prev.filter((_, i) => i !== idx));
                                }}
                                className="inline-flex min-h-[44px] items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45 sm:min-h-[36px]"
                              >
                                ×
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        {previewLines.length} / {TEMPLATE_PREVIEW_MAX_LINES} líneas
                      </span>
                      <button
                        type="submit"
                        disabled={previewLoading || previewLines.length === 0}
                        className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[38px]"
                      >
                        {previewLoading ? 'Generando vista previa…' : 'Generar vista previa'}
                      </button>
                    </div>

                    {previewError ? (
                      <p
                        role="alert"
                        data-testid="template-preview-error"
                        className="rounded-[6px] bg-[var(--tag-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--tag-danger-ink)]"
                      >
                        {previewError}
                      </p>
                    ) : null}

                    {previewResult ? (
                      <div
                        data-testid="template-preview-output"
                        aria-live="polite"
                        className="space-y-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs"
                      >
                        {previewResult.errors.length > 0 ? (
                          <div
                            role="alert"
                            className="space-y-1 rounded-[6px] bg-[var(--tag-danger-bg)] px-3 py-2 font-medium text-[var(--tag-danger-ink)]"
                          >
                            {previewResult.errors.map((errCode, i) => (
                              <p key={`${errCode}-${i}`}>{getTemplatePreviewErrorLabel(errCode)}</p>
                            ))}
                          </div>
                        ) : null}

                        {previewResult.text !== null ? (
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                              <span className="font-semibold text-[var(--text-primary)]">
                                Mensaje de ejemplo
                              </span>
                              <span className="font-mono">
                                {previewResult.length ?? countCodePoints(previewResult.text)} /{' '}
                                {previewResult.limit} puntos de código
                              </span>
                            </div>
                            <p
                              data-testid="template-preview-text"
                              className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words text-[var(--text-primary)]"
                            >
                              {previewResult.text}
                            </p>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              Variables declaradas:{' '}
                              <span className="font-mono">
                                {previewResult.variables.map((v) => `{${v}}`).join(', ') ||
                                  '{productos}'}
                              </span>{' '}
                              · Sin envío, borrador ni persistencia de evaluación.
                            </p>
                          </div>
                        ) : null}

                        {previewResult.instructions.length > 0 ? (
                          <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                            <p className="font-semibold text-[var(--text-primary)]">
                              Instrucciones de reglas aplicables
                            </p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[var(--text-secondary)]">
                              {previewResult.instructions.map((inst, i) => (
                                <li key={`${inst}-${i}`} className="break-words">
                                  {inst}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        {previewResult.warnings.length > 0 ? (
                          <div className="space-y-1 rounded-[6px] bg-[var(--tag-warning-bg)] px-3 py-2 text-[11px] font-medium text-[var(--tag-warning-ink)]">
                            <p className="font-semibold">Advertencias de clasificación:</p>
                            <ul className="list-disc space-y-0.5 pl-4">
                              {previewResult.warnings.map((w, i) => (
                                <li key={`${w}-${i}`}>{getTemplatePreviewWarningLabel(w)}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </form>
                </section>

                {/* Historial inmutable */}
                <section
                  data-testid="template-history-section"
                  className="space-y-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
                >
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Historial de versiones
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      Los registros anteriores son inmutables (numeración global del ámbito). Puedes
                      copiar su texto para crear una nueva revisión.
                    </p>
                  </div>

                  <ul className="divide-y divide-[var(--border-subtle)] text-xs">
                    {detailData.history.map((h, idx) => {
                      const isLatest = idx === 0;
                      const isCurrentEffective = h.id === effectiveCurrentId || h.active;
                      return (
                        <li key={h.id} className="space-y-1.5 py-2.5 first:pt-1 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-bold text-[var(--text-primary)]">
                                v{h.version}
                              </span>
                              <strong className="font-semibold text-[var(--text-primary)]">
                                {getTemplateActionLabel(h.action)}
                              </strong>
                              {isLatest ? <CompactTag label="Última" tone="info" /> : null}
                              {isCurrentEffective ? (
                                <CompactTag label="Activa efectiva" tone="success" />
                              ) : null}
                            </div>

                            {!isLatest ? (
                              <button
                                type="button"
                                onClick={(e) => openReviseDrawer(h, h.version, e.currentTarget)}
                                className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                              >
                                Copiar texto a nueva revisión
                              </button>
                            ) : null}
                          </div>

                          <p className="break-words text-[var(--text-primary)]">
                            Motivo: {h.reason ?? 'Sin motivo registrado'}
                          </p>
                          <p className="rounded bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] whitespace-pre-wrap break-words text-[var(--text-secondary)]">
                            {h.body}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            Límite: {h.ceiling} pts ·{' '}
                            {formatMexicoDateTime(h.created, 'Fecha no disponible')} · Actor:{' '}
                            <span className="font-mono">{h.actor.slice(0, 8)}</span>
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <p className="rounded-[7px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--tag-warning-bg)] px-3 py-2 text-[11px] font-medium text-[var(--tag-warning-ink)]">
                  Editar, crear o activar una plantilla puede invalidar borradores vigentes del
                  ámbito. Nunca envía ni reintenta mensajes comerciales.
                </p>
              </>
            )}
          </section>
        </div>
      )}

      {/* Drawer lateral Crear / Editar revisión (z-50 para cubrir barra inferior móvil) */}
      {editorDraft ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div
            className="fixed inset-0"
            aria-hidden="true"
            onClick={() => {
              if (editorSaving) return;
              setEditorDraft(null);
              setEditorFeedback(null);
              editorTriggerRef.current?.focus({ preventScroll: true });
            }}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="template-editor-title"
            data-testid="template-editor-drawer"
            className="relative z-10 flex h-full w-full max-w-[590px] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-2xl"
          >
            <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5">
              <div className="min-w-0">
                <span className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Configuración local · expected global v{editorDraft.openedAtHead}
                </span>
                <h2
                  id="template-editor-title"
                  className="mt-0.5 text-base font-bold text-[var(--text-primary)] sm:text-lg"
                >
                  {editorDraft.mode === 'create'
                    ? 'Nueva plantilla de mensajes'
                    : editorDraft.copiedFromVersion !== null
                      ? `Nueva revisión desde v${editorDraft.copiedFromVersion}`
                      : 'Editar nueva revisión'}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Cada guardado agrega una nueva revisión global inmutable sin borrar historial.
                </p>
              </div>
              <button
                ref={editorCloseRef}
                type="button"
                disabled={editorSaving}
                aria-label="Cerrar editor de plantilla"
                onClick={() => {
                  setEditorDraft(null);
                  setEditorFeedback(null);
                  editorTriggerRef.current?.focus({ preventScroll: true });
                }}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50 sm:min-h-[38px]"
              >
                Cerrar ×
              </button>
            </header>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitEditor();
              }}
              noValidate
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-5">
                <div className="rounded-[7px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--tag-warning-bg)] px-3 py-2.5 text-xs font-medium text-[var(--tag-warning-ink)]">
                  {editorDraft.mode === 'create' ? (
                    'La nueva plantilla quedará inactiva (no sustituye la selección actual) y puede invalidar borradores vigentes del ámbito.'
                  ) : editorDraft.targetWasActive ? (
                    'Atención: esta plantilla es la selección activa vigente. Al guardar una nueva revisión quedará inactiva y el ámbito perderá la selección activa hasta volver a activarla. También puede invalidar borradores vigentes.'
                  ) : (
                    'La nueva revisión quedará inactiva; no habilita otra plantilla y puede invalidar borradores vigentes del ámbito.'
                  )}
                  {editorDraft.copiedFromVersion !== null
                    ? ` El contenido copiado de v${editorDraft.copiedFromVersion} creará una nueva revisión después de la última versión vigente, sin eliminar versiones intermedias.`
                    : ''}
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Nombre de la plantilla (obligatorio, máx. {TEMPLATE_LABEL_MAX_CHARS} caracteres)
                  </span>
                  <input
                    id="template-editor-name"
                    type="text"
                    maxLength={TEMPLATE_LABEL_MAX_CHARS}
                    value={editorDraft.name}
                    onChange={(e) =>
                      setEditorDraft((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                    }
                    placeholder="Ej. Solicitud de grabado"
                    className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] sm:min-h-[40px]"
                  />
                </label>

                <div className="space-y-1.5">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                      Texto de la plantilla (texto plano y {'{productos}'})
                    </span>
                    <textarea
                      ref={bodyTextareaRef}
                      id="template-editor-body"
                      rows={4}
                      value={editorDraft.body}
                      onChange={(e) =>
                        setEditorDraft((prev) => (prev ? { ...prev, body: e.target.value } : prev))
                      }
                      placeholder="Hola, gracias por tu compra. Comparte los datos de {productos}."
                      className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      data-testid="template-editor-codepoints"
                      className={`font-mono text-xs ${
                        editorBodyCodePoints > editorDisplayLimit ||
                        editorBodyCodePoints > TEMPLATE_CEILING_MAX
                          ? 'font-bold text-[var(--tag-danger-ink)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {editorBodyCodePoints} / {editorDisplayLimit} puntos de código
                    </span>

                    <button
                      type="button"
                      onClick={handleInsertVariable}
                      className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      Insertar {'{productos}'}
                    </button>
                  </div>

                  <p className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11px] text-[var(--text-secondary)]">
                    Variable obligatoria:{' '}
                    <code className="font-mono font-semibold text-[var(--text-primary)]">
                      {'{productos}'}
                    </code>{' '}
                    exactamente una vez. Solo texto plano con letras, números, espacios y signos{' '}
                    <code className="font-mono">. , ¡ ! ¿ ? : ; ( ) -</code> (sin saltos de línea,
                    HTML ni llaves extra). No trunca texto automáticamente.
                  </p>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Límite interno (entero de {TEMPLATE_CEILING_MIN} a {TEMPLATE_CEILING_MAX} puntos
                    de código)
                  </span>
                  <input
                    id="template-editor-ceiling"
                    type="number"
                    min={TEMPLATE_CEILING_MIN}
                    max={TEMPLATE_CEILING_MAX}
                    value={editorDraft.ceilingText}
                    onChange={(e) =>
                      setEditorDraft((prev) =>
                        prev ? { ...prev, ceilingText: e.target.value } : prev,
                      )
                    }
                    className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] sm:min-h-[40px]"
                  />
                  <span className="mt-1 block text-[11px] text-[var(--text-secondary)]">
                    Límite interno de validación y vista previa; no representa un tope universal del
                    proveedor comercial.
                  </span>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Motivo de modificación (obligatorio, máx. {TEMPLATE_LABEL_MAX_CHARS} caracteres)
                  </span>
                  <input
                    id="template-editor-reason"
                    type="text"
                    maxLength={TEMPLATE_LABEL_MAX_CHARS}
                    value={editorDraft.reason}
                    onChange={(e) =>
                      setEditorDraft((prev) => (prev ? { ...prev, reason: e.target.value } : prev))
                    }
                    placeholder="Ej. Ajuste de claridad en solicitud"
                    className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] sm:min-h-[40px]"
                  />
                </label>

                {editorFeedback ? (
                  <div
                    role="alert"
                    data-testid="template-editor-feedback"
                    className={`space-y-2 rounded-[7px] px-3 py-2.5 text-xs font-medium ${
                      editorFeedback.tone === 'warning'
                        ? 'bg-[var(--tag-warning-bg)] text-[var(--tag-warning-ink)]'
                        : 'bg-[var(--tag-danger-bg)] text-[var(--tag-danger-ink)]'
                    }`}
                  >
                    <p className="break-words">{editorFeedback.message}</p>
                    {editorFeedback.isConflict && editorFeedback.serverLatestRow ? (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            const srv = editorFeedback.serverLatestRow!;
                            const headNow = editorFeedback.serverHead ?? editorDraft.openedAtHead;
                            setEditorFeedback(null);
                            setEditorDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    openedAtHead: headNow,
                                    targetRevisionId: srv.id,
                                    targetWasActive: srv.active,
                                    name: srv.name,
                                    body: srv.body,
                                    ceilingText: String(srv.ceiling),
                                  }
                                : prev,
                            );
                          }}
                          className="inline-flex min-h-[36px] items-center rounded-[6px] border border-current/30 bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
                        >
                          Descartar borrador y cargar versión vigente
                        </button>
                      </div>
                    ) : null}
                    {editorFeedback.uncertain ? (
                      <div className="pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            void loadTemplatesPage(pageRef.current, sizeRef.current);
                          }}
                          className="inline-flex min-h-[36px] items-center rounded-[6px] border border-current/30 bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
                        >
                          Consultar estado actual
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5">
                <button
                  type="button"
                  disabled={editorSaving}
                  onClick={() => {
                    setEditorDraft(null);
                    setEditorFeedback(null);
                    editorTriggerRef.current?.focus({ preventScroll: true });
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50 sm:min-h-[40px]"
                >
                  Cancelar
                </button>

                {editorFeedback?.isConflict && editorFeedback.serverHead !== undefined ? (
                  <button
                    type="button"
                    disabled={editorSaving}
                    onClick={() =>
                      void submitEditor(
                        editorFeedback.serverHead,
                        editorFeedback.serverLatestRow?.id ?? editorDraft.targetRevisionId ?? undefined,
                      )
                    }
                    className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[40px] sm:text-sm"
                  >
                    {editorSaving
                      ? 'Guardando…'
                      : `Confirmar sobre head v${editorFeedback.serverHead}`}
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={editorSaving}
                    className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[40px] sm:text-sm"
                  >
                    {editorSaving ? 'Guardando revisión…' : 'Guardar nueva revisión'}
                  </button>
                )}
              </footer>
            </form>
          </aside>
        </div>
      ) : null}

      {/* Drawer de confirmación explícita Activar / Desactivar (z-50) */}
      {toggleDialog ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div
            className="fixed inset-0"
            aria-hidden="true"
            onClick={() => {
              if (toggleSaving) return;
              setToggleDialog(null);
              setToggleFeedback(null);
              toggleTriggerRef.current?.focus({ preventScroll: true });
            }}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="template-toggle-title"
            data-testid="template-toggle-drawer"
            className="relative z-10 flex h-full w-full max-w-[520px] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-2xl"
          >
            <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5">
              <div className="min-w-0">
                <span className="block text-[11px] font-medium text-[var(--text-secondary)]">
                  Selección efectiva · head global v{toggleDialog.openedAtHead}
                </span>
                <h2
                  id="template-toggle-title"
                  className="mt-0.5 text-base font-bold text-[var(--text-primary)] sm:text-lg"
                >
                  {toggleDialog.op === 'templateActivate'
                    ? 'Activar plantilla'
                    : 'Desactivar plantilla'}
                </h2>
              </div>
              <button
                ref={toggleCloseRef}
                type="button"
                disabled={toggleSaving}
                aria-label="Cerrar confirmación"
                onClick={() => {
                  setToggleDialog(null);
                  setToggleFeedback(null);
                  toggleTriggerRef.current?.focus({ preventScroll: true });
                }}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50 sm:min-h-[38px]"
              >
                Cerrar ×
              </button>
            </header>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitToggle();
              }}
              noValidate
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-5">
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
                  <p className="font-semibold text-[var(--text-primary)]">
                    {toggleDialog.templateName} · v{toggleDialog.templateVersion}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                    Serie: {toggleDialog.targetSeries.slice(0, 8)}… · Revisión:{' '}
                    {toggleDialog.targetRevisionId.slice(0, 8)}…
                  </p>
                </div>

                <div className="rounded-[7px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--tag-warning-bg)] px-3 py-2.5 text-xs font-medium text-[var(--tag-warning-ink)]">
                  {toggleDialog.op === 'templateActivate'
                    ? 'Activar esta plantilla sustituirá la selección efectiva anterior y será la única plantilla activa para grabado. Puede invalidar borradores vigentes del ámbito. No activa automatizaciones comerciales ni habilita envíos.'
                    : 'Desactivar la plantilla activa dejará el ámbito de grabado sin ninguna plantilla activa efectiva hasta seleccionar otra. Puede invalidar borradores vigentes del ámbito.'}
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Motivo obligatorio (máx. {TEMPLATE_LABEL_MAX_CHARS} caracteres)
                  </span>
                  <input
                    id="template-toggle-reason"
                    type="text"
                    maxLength={TEMPLATE_LABEL_MAX_CHARS}
                    value={toggleDialog.reason}
                    onChange={(e) =>
                      setToggleDialog((prev) =>
                        prev ? { ...prev, reason: e.target.value } : prev,
                      )
                    }
                    placeholder="Ej. Aprobación local de texto vigente"
                    className="min-h-[44px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] sm:min-h-[40px]"
                  />
                </label>

                {toggleFeedback ? (
                  <div
                    role="alert"
                    data-testid="template-toggle-feedback"
                    className={`rounded-[7px] px-3 py-2.5 text-xs font-medium ${
                      toggleFeedback.tone === 'warning'
                        ? 'bg-[var(--tag-warning-bg)] text-[var(--tag-warning-ink)]'
                        : 'bg-[var(--tag-danger-bg)] text-[var(--tag-danger-ink)]'
                    }`}
                  >
                    <p className="break-words">{toggleFeedback.message}</p>
                    {toggleFeedback.uncertain ? (
                      <button
                        type="button"
                        onClick={() => {
                          void loadTemplatesPage(pageRef.current, sizeRef.current);
                        }}
                        className="mt-2 inline-flex min-h-[36px] items-center rounded-[6px] border border-current/30 bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
                      >
                        Consultar estado actual
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5">
                <button
                  type="button"
                  disabled={toggleSaving}
                  onClick={() => {
                    setToggleDialog(null);
                    setToggleFeedback(null);
                    toggleTriggerRef.current?.focus({ preventScroll: true });
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50 sm:min-h-[40px]"
                >
                  Cancelar
                </button>

                {toggleFeedback?.isConflict &&
                toggleFeedback.serverHead !== undefined &&
                toggleFeedback.serverLatestRow &&
                ((toggleDialog.op === 'templateActivate' &&
                  !toggleFeedback.serverLatestRow.active) ||
                  (toggleDialog.op === 'templateDeactivate' &&
                    toggleFeedback.serverLatestRow.active)) ? (
                  <button
                    type="button"
                    disabled={toggleSaving}
                    onClick={() =>
                      void submitToggle(
                        toggleFeedback.serverHead,
                        toggleFeedback.serverLatestRow!.id,
                      )
                    }
                    className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[40px]"
                  >
                    {toggleSaving
                      ? 'Confirmando…'
                      : `Confirmar sobre head v${toggleFeedback.serverHead}`}
                  </button>
                ) : !toggleFeedback?.isConflict ? (
                  <button
                    type="submit"
                    disabled={toggleSaving}
                    className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[40px]"
                  >
                    {toggleSaving ? 'Confirmando cambio…' : 'Confirmar cambio local'}
                  </button>
                ) : null}
              </footer>
            </form>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
