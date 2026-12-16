'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AssessmentLine,
  PieceInfo,
  PiecePlan,
  ReplyPage,
} from '@lumaes/contracts';
import {
  postCatalogPage,
  type CatalogClientError,
  type LocalProductRow,
} from '../lib/catalog-contract';
import {
  formatDecimalAmountString,
  sanitizeDisplayToken,
} from '../lib/contract-sales';
import { formatMexicoDateTime, formatMexicoShortTime } from '../lib/format';
import {
  buildBoardApprovalHref,
  buildBoardEditorHref,
  buildBoardOrderDetailHref,
  buildBoardPersonalizationHref,
  buildBoardProductionHref,
  formatBoardCount,
  formatBoardPercent,
  getBoardAssessmentMeta,
  getBoardCommercialStatusMeta,
  getBoardReplyStateLabel,
  getCatalogClassMeta,
} from '../lib/personalization-board-contract';
import {
  createEmptyEditorDraft,
  doesPieceReadMatchSelection,
  editorDraftFromReadResult,
  formatAssessmentReasonLabel,
  getAllowedFieldsForRule,
  getAssessmentStatusShortNote,
  getFieldOriginLabel,
  getPieceFieldLabel,
  getPieceStateMeta,
  getUnitFilterLabel,
  isStaleReasonPresent,
  PIECE_FIELD_KEYS,
  PIECE_UNITS_PAGE_SIZES,
  postAssessmentCurrentForEditor,
  postAssessmentHistory,
  postAssessmentPreview,
  postAssessmentUnits,
  postPieceHistory,
  postPieceList,
  postPieceRead,
  postReplyContent,
  postReplyFiles,
  postReplyPageForSale,
  type AssessmentCurrentResponse,
  type AssessmentHistoryResponse,
  type AssessmentPreviewResponse,
  type AssessmentUnitsResponse,
  type PieceEditorDraft,
  type PieceReadCacheEntry,
  type PieceReadOkResult,
  type PieceUnitsFilter,
  type PieceUnitsPageSize,
  type ReplyContentResponse,
  type ReplyFilesResponse,
} from '../lib/piece-editor-contract';
import {
  ImportNamesDialog,
  PlanEditDialog,
  SharedRequirementsDialog,
  type CorrelatedNoticeOption,
} from './PieceEditorDialogs';
import { CompactTag } from './StatusBadges';

function renderFieldsSummary(fields: Record<string, string | undefined>): string[] {
  const entries: string[] = [];
  for (const key of PIECE_FIELD_KEYS) {
    const val = fields[key];
    if (typeof val === 'string' && val.length > 0) {
      entries.push(`${getPieceFieldLabel(key)}: ${val}`);
    }
  }
  return entries;
}

export function ContractPieceEditorClient({
  sale,
  backHref,
  boardQuery,
}: {
  sale: string;
  backHref: string;
  boardQuery?: string;
}) {
  const [assessment, setAssessment] = useState<AssessmentPreviewResponse | null>(null);
  const [pieceListRows, setPieceListRows] = useState<PieceInfo[]>([]);
  const [pieceListOutcome, setPieceListOutcome] = useState<'OK' | 'DAMAGED' | 'UNAVAILABLE'>('OK');
  const [replyPage, setReplyPage] = useState<ReplyPage | null>(null);
  const [ruleMetaByRuleId, setRuleMetaByRuleId] = useState<
    Record<string, { design: string | null; additional: boolean }>
  >({});

  const [selectedLineUuid, setSelectedLineUuid] = useState<string | null>(null);
  const [activePlanTab, setActivePlanTab] = useState<'common' | 'groups' | 'units'>('common');
  const [unitsShowAllPage, setUnitsShowAllPage] = useState<number>(1);
  const [viewingVersion, setViewingVersion] = useState<number | null>(null);
  const [selectedOrdinal, setSelectedOrdinal] = useState<number>(1);
  const [ordinalJumpInput, setOrdinalJumpInput] = useState<string>('1');

  const [unitFilter, setUnitFilter] = useState<PieceUnitsFilter>('all');
  const [unitPage, setUnitPage] = useState<number>(1);
  const [unitSize, setUnitSize] = useState<PieceUnitsPageSize>(20);
  const [unitsEntry, setUnitsEntry] = useState<{
    sale: string;
    line: string;
    data: AssessmentUnitsResponse;
  } | null>(null);
  const [unitsLoading, setUnitsLoading] = useState<boolean>(false);

  const [pieceReadEntry, setPieceReadEntry] = useState<PieceReadCacheEntry | null>(null);
  const [latestOkReadEntry, setLatestOkReadEntry] = useState<{
    sale: string;
    line: string;
    data: PieceReadOkResult;
  } | null>(null);
  const [lineHistoryRows, setLineHistoryRows] = useState<PieceInfo[]>([]);
  const [lineHistoryHasMore, setLineHistoryHasMore] = useState<boolean>(false);

  const [currentAssessment, setCurrentAssessment] = useState<AssessmentCurrentResponse | null>(null);
  const [assessmentHistory, setAssessmentHistory] = useState<AssessmentHistoryResponse | null>(null);
  const [persistedLoading, setPersistedLoading] = useState<boolean>(false);

  const [replyContentByNotice, setReplyContentByNotice] = useState<
    Record<string, ReplyContentResponse>
  >({});
  const [replyFilesByNotice, setReplyFilesByNotice] = useState<
    Record<string, ReplyFilesResponse>
  >({});
  const [noticeBusy, setNoticeBusy] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorState, setErrorState] = useState<CatalogClientError | null>(null);
  const [lineError, setLineError] = useState<CatalogClientError | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  // Diálogos (nunca almacenados en storage persistente)
  const [openModal, setOpenModal] = useState<'edit' | 'import' | 'requirements' | null>(null);
  const [editDraft, setEditDraft] = useState<PieceEditorDraft>(createEmptyEditorDraft);
  const [hasServerConflict, setHasServerConflict] = useState<boolean>(false);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const saleAbortRef = useRef<AbortController | null>(null);
  const lineAbortRef = useRef<AbortController | null>(null);
  const saleSeqRef = useRef<number>(0);
  const lineSeqRef = useRef<number>(0);
  const loadedRuleSearchItemsRef = useRef<Set<string>>(new Set());

  const clearProtectedMemory = useCallback(() => {
    saleAbortRef.current?.abort();
    lineAbortRef.current?.abort();
    setAssessment(null);
    setPieceListRows([]);
    setReplyPage(null);
    setRuleMetaByRuleId({});
    setSelectedLineUuid(null);
    setUnitsEntry(null);
    setPieceReadEntry(null);
    setLatestOkReadEntry(null);
    setLineHistoryRows([]);
    setCurrentAssessment(null);
    setAssessmentHistory(null);
    setReplyContentByNotice({});
    setReplyFilesByNotice({});
    setEditDraft(createEmptyEditorDraft());
    setOpenModal(null);
  }, []);

  const handleSecurityError = useCallback(
    (err: CatalogClientError) => {
      clearProtectedMemory();
      setErrorState(err);
      setAnnouncement(err.message);
    },
    [clearProtectedMemory],
  );

  const resolveCatalogRuleMeta = useCallback(
    async (lines: readonly AssessmentLine[], signal: AbortSignal) => {
      const itemsToFetch = [...new Set(lines.map((l) => l.item))].filter(
        (item) => !loadedRuleSearchItemsRef.current.has(item),
      );
      if (itemsToFetch.length === 0) return;

      for (const item of itemsToFetch) {
        const res = await postCatalogPage(
          {
            search: item,
            classification: 'all',
            configuration: 'all',
            sort: 'item',
            direction: 'asc',
            page: 1,
            size: 50,
          },
          signal,
        );
        if (!res.ok) {
          if ('error' in res && res.error.securityBarrier) {
            handleSecurityError(res.error);
            return;
          }
          continue;
        }
        loadedRuleSearchItemsRef.current.add(item);
        const mapped: Record<string, { design: string | null; additional: boolean }> = {};
        for (const h of res.data.history) {
          mapped[h.id] = { design: h.design, additional: h.additional };
        }
        for (const p of res.data.products as LocalProductRow[]) {
          if (p.resolved.rule && !(p.resolved.rule in mapped)) {
            const match = res.data.history.find((h) => h.id === p.resolved.rule);
            if (match) {
              mapped[p.resolved.rule] = { design: match.design, additional: match.additional };
            }
          }
        }
        setRuleMetaByRuleId((prev) => ({ ...prev, ...mapped }));
      }
    },
    [handleSecurityError],
  );

  const loadSaleContext = useCallback(
    async (preferredLine?: string | null) => {
      saleAbortRef.current?.abort();
      const controller = new AbortController();
      saleAbortRef.current = controller;
      const seq = saleSeqRef.current + 1;
      saleSeqRef.current = seq;

      setIsLoading(true);
      setErrorState(null);

      const [listRes, assessRes, repliesRes] = await Promise.all([
        postPieceList(sale, controller.signal),
        postAssessmentPreview({ sale, page: 1, size: 50 }, controller.signal),
        postReplyPageForSale({ sale, page: 1, size: 20 }, controller.signal),
      ]);
      if (seq !== saleSeqRef.current) return;

      for (const res of [listRes, assessRes, repliesRes]) {
        if (!res.ok) {
          if ('aborted' in res && res.aborted) return;
          if ('error' in res) {
            if (res.error.securityBarrier) {
              handleSecurityError(res.error);
            } else {
              setErrorState(res.error);
            }
            setIsLoading(false);
            return;
          }
        }
      }

      if (!listRes.ok || !assessRes.ok || !repliesRes.ok) return;

      setPieceListOutcome(listRes.data.outcome);
      setPieceListRows(listRes.data.outcome === 'OK' ? listRes.data.rows : []);
      setAssessment(assessRes.data);
      setReplyPage(repliesRes.data);
      setIsLoading(false);

      const availableLines = assessRes.data.rows;
      setSelectedLineUuid((prev) => {
        const candidate = preferredLine ?? prev;
        if (candidate && availableLines.some((l) => l.line === candidate)) {
          return candidate;
        }
        const firstEngraving = availableLines.find(
          (l) => l.active && l.classification === 'engraving',
        );
        return (firstEngraving ?? availableLines[0])?.line ?? null;
      });

      void resolveCatalogRuleMeta(availableLines, controller.signal);
    },
    [sale, handleSecurityError, resolveCatalogRuleMeta],
  );

  useEffect(() => {
    clearProtectedMemory();
    loadedRuleSearchItemsRef.current.clear();
    void loadSaleContext();
    return () => {
      saleAbortRef.current?.abort();
      lineAbortRef.current?.abort();
    };
  }, [sale, clearProtectedMemory, loadSaleContext]);

  const selectedLine = useMemo(
    () => assessment?.rows.find((r) => r.line === selectedLineUuid) ?? null,
    [assessment, selectedLineUuid],
  );

  const selectedLinePieceInfo = useMemo(
    () => pieceListRows.find((r) => r.line === selectedLineUuid) ?? null,
    [pieceListRows, selectedLineUuid],
  );

  const loadLineDetails = useCallback(
    async (params: {
      line: AssessmentLine;
      hasSavedPlan: boolean;
      ordinal: number;
      version: number | null;
      uPage: number;
      uSize: PieceUnitsPageSize;
      uFilter: PieceUnitsFilter;
    }) => {
      const { line, hasSavedPlan, ordinal, version, uPage, uSize, uFilter } = params;
      lineAbortRef.current?.abort();
      const controller = new AbortController();
      lineAbortRef.current = controller;
      const seq = lineSeqRef.current + 1;
      lineSeqRef.current = seq;

      setUnitsLoading(true);
      setLineError(null);

      const safePiece =
        line.quantity && Number(line.quantity) >= 1
          ? Math.min(Math.max(1, ordinal), Number(line.quantity))
          : 1;

      setPieceReadEntry((prev) =>
        doesPieceReadMatchSelection(prev, {
          sale,
          line: line.line,
          version,
          ordinal: safePiece,
        })
          ? prev
          : null,
      );
      setUnitsEntry((prev) =>
        prev && prev.sale === sale && prev.line === line.line ? prev : null,
      );

      const histPromise = postPieceHistory({ sale, line: line.line }, controller.signal);
      const unitsPromise =
        line.classification === 'engraving' && line.quantity && Number(line.quantity) <= 10000
          ? postAssessmentUnits(
              { sale, line: line.line, page: uPage, size: uSize, filter: uFilter },
              controller.signal,
            )
          : Promise.resolve(null);
      const readPromise = hasSavedPlan
        ? postPieceRead(
            {
              sale,
              line: line.line,
              piece: safePiece,
              ...(version !== null ? { version } : {}),
            },
            controller.signal,
          )
        : Promise.resolve(null);
      const latestPromise =
        hasSavedPlan && version !== null
          ? postPieceRead({ sale, line: line.line }, controller.signal)
          : Promise.resolve(null);

      const [histRes, unitsRes, readRes, latestRes] = await Promise.all([
        histPromise,
        unitsPromise,
        readPromise,
        latestPromise,
      ]);
      if (seq !== lineSeqRef.current) return;

      setUnitsLoading(false);

      for (const res of [histRes, unitsRes, readRes, latestRes]) {
        if (!res) continue;
        if (!res.ok) {
          if ('aborted' in res && res.aborted) return;
          if ('error' in res) {
            if (res.error.securityBarrier) {
              handleSecurityError(res.error);
              return;
            }
            setLineError(res.error);
          }
        }
      }

      if (histRes.ok && histRes.data.outcome === 'OK') {
        setLineHistoryRows(histRes.data.rows);
        setLineHistoryHasMore(histRes.data.rows.length === 20);
      } else {
        setLineHistoryRows([]);
        setLineHistoryHasMore(false);
      }

      if (unitsRes && unitsRes.ok) {
        setUnitsEntry({ sale, line: line.line, data: unitsRes.data });
      } else if (!unitsRes) {
        setUnitsEntry(null);
      }

      if (readRes && readRes.ok) {
        const candidate: PieceReadCacheEntry = {
          sale,
          line: line.line,
          version,
          ordinal: safePiece,
          data: readRes.data,
        };
        if (
          doesPieceReadMatchSelection(candidate, {
            sale,
            line: line.line,
            version,
            ordinal: safePiece,
          })
        ) {
          setPieceReadEntry(candidate);
          if (version === null && readRes.data.outcome === 'OK') {
            setLatestOkReadEntry({ sale, line: line.line, data: readRes.data });
          }
        } else {
          setPieceReadEntry(null);
          setLineError({
            kind: 'contract_error',
            statusCode: 400,
            message: `La respuesta del servidor para la pieza ${safePiece} no coincide con la selección vigente.`,
            securityBarrier: false,
            needsLogin: false,
            isConflict: false,
          });
        }
      } else {
        setPieceReadEntry(null);
      }

      if (
        latestRes &&
        latestRes.ok &&
        latestRes.data.outcome === 'OK' &&
        latestRes.data.sale === sale &&
        latestRes.data.line === line.line
      ) {
        setLatestOkReadEntry({ sale, line: line.line, data: latestRes.data });
      } else if (!hasSavedPlan) {
        setLatestOkReadEntry(null);
      }
    },
    [sale, handleSecurityError],
  );

  useEffect(() => {
    if (!selectedLine) {
      setPieceReadEntry(null);
      setLatestOkReadEntry(null);
      setLineHistoryRows([]);
      setUnitsEntry(null);
      return;
    }
    const hasSavedPlan =
      selectedLine.version !== null || selectedLinePieceInfo !== null;
    void loadLineDetails({
      line: selectedLine,
      hasSavedPlan,
      ordinal: selectedOrdinal,
      version: viewingVersion,
      uPage: unitPage,
      uSize: unitSize,
      uFilter: unitFilter,
    });
  }, [
    selectedLine,
    selectedLinePieceInfo,
    selectedOrdinal,
    viewingVersion,
    unitPage,
    unitSize,
    unitFilter,
    loadLineDetails,
  ]);

  function handleSelectLine(lineUuid: string) {
    if (lineUuid === selectedLineUuid) return;
    lineAbortRef.current?.abort();
    lineSeqRef.current += 1;
    setPieceReadEntry(null);
    setLatestOkReadEntry(null);
    setLineHistoryRows([]);
    setUnitsEntry(null);
    setSelectedOrdinal(1);
    setOrdinalJumpInput('1');
    setViewingVersion(null);
    setUnitPage(1);
    setUnitFilter('all');
    setUnitsShowAllPage(1);
    setHasServerConflict(false);
    setSelectedLineUuid(lineUuid);
  }

  async function handleInspectNoticeContent(notice: string) {
    setNoticeBusy(`${notice}:content`);
    const res = await postReplyContent({ sale, notice });
    setNoticeBusy(null);
    if (!res.ok) {
      if ('error' in res) {
        if (res.error.securityBarrier) handleSecurityError(res.error);
        else setLineError(res.error);
      }
      return;
    }
    setReplyContentByNotice((prev) => ({ ...prev, [notice]: res.data }));
  }

  async function handleInspectNoticeFiles(notice: string) {
    setNoticeBusy(`${notice}:files`);
    const res = await postReplyFiles({ sale, notice });
    setNoticeBusy(null);
    if (!res.ok) {
      if ('error' in res) {
        if (res.error.securityBarrier) handleSecurityError(res.error);
        else setLineError(res.error);
      }
      return;
    }
    setReplyFilesByNotice((prev) => ({ ...prev, [notice]: res.data }));
  }

  async function handleLoadPersistedAssessment() {
    setPersistedLoading(true);
    const [curRes, histRes] = await Promise.all([
      postAssessmentCurrentForEditor({ sale, page: 1, size: 50 }),
      postAssessmentHistory({ sale, page: 1, size: 20 }),
    ]);
    setPersistedLoading(false);
    for (const res of [curRes, histRes]) {
      if (!res.ok && 'error' in res) {
        if (res.error.securityBarrier) handleSecurityError(res.error);
        else setLineError(res.error);
        return;
      }
    }
    if (curRes.ok) setCurrentAssessment(curRes.data);
    if (histRes.ok) setAssessmentHistory(histRes.data);
  }

  async function handleLoadMoreHistory() {
    if (!selectedLine || lineHistoryRows.length === 0) return;
    const oldestVersion = lineHistoryRows[lineHistoryRows.length - 1].version;
    const res = await postPieceHistory({
      sale,
      line: selectedLine.line,
      before: oldestVersion,
    });
    if (!res.ok) {
      if ('error' in res && res.error.securityBarrier) handleSecurityError(res.error);
      return;
    }
    if (res.data.outcome === 'OK') {
      const nextRows = res.data.rows;
      setLineHistoryRows((prev) => [...prev, ...nextRows]);
      setLineHistoryHasMore(nextRows.length === 20);
    }
  }

  async function refreshLineAfterMutation(lineUuid: string) {
    const [, freshLatestRes] = await Promise.all([
      loadSaleContext(lineUuid),
      postPieceRead({ sale, line: lineUuid }),
    ]);
    if (!freshLatestRes.ok) {
      if ('error' in freshLatestRes && freshLatestRes.error.securityBarrier) {
        handleSecurityError(freshLatestRes.error);
      }
      return;
    }
    if (freshLatestRes.data.outcome === 'OK') {
      setLatestOkReadEntry({ sale, line: lineUuid, data: freshLatestRes.data });
    }
  }

  function openEditModalWithDraft(overrideRead?: PieceReadOkResult | null) {
    const validLatest =
      latestOkReadEntry &&
      latestOkReadEntry.sale === sale &&
      latestOkReadEntry.line === selectedLineUuid
        ? latestOkReadEntry.data
        : null;
    const sourceRead = overrideRead ?? validLatest;
    setEditDraft(sourceRead ? editorDraftFromReadResult(sourceRead) : createEmptyEditorDraft());
    setHasServerConflict(false);
    setToastBanner(null);
    setOpenModal('edit');
  }

  function openImportModal() {
    setHasServerConflict(false);
    setToastBanner(null);
    setOpenModal('import');
  }

  const correlatedNoticesOptions = useMemo<CorrelatedNoticeOption[]>(() => {
    if (!replyPage) return [];
    return replyPage.rows
      .filter((r) => r.state === 'CORRELATED')
      .map((r) => {
        const filesRes = replyFilesByNotice[r.notice];
        const files =
          filesRes && filesRes.outcome === 'OK'
            ? filesRes.files.map((f) => ({
                id: f.id,
                name: f.name,
                state: f.state,
              }))
            : [];
        return {
          notice: r.notice,
          observed: r.observed,
          origin: r.origin,
          pack: r.pack,
          files,
        };
      });
  }, [replyPage, replyFilesByNotice]);

  if (errorState) {
    return (
      <section
        role="alert"
        aria-label="Error al consultar instrucciones de la venta"
        className="space-y-3 rounded-[9px] border border-[var(--alert-danger-text)] bg-[var(--bg-surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center gap-2">
          <CompactTag
            label={errorState.statusCode ? `HTTP ${errorState.statusCode}` : 'Bloqueado'}
            tone="danger"
            showDot
          />
          <h1 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
            No se pudo cargar el editor de instrucciones
          </h1>
        </div>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
          {errorState.message}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {errorState.needsLogin ? (
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
            >
              Iniciar sesión nuevamente
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void loadSaleContext()}
              className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)]"
            >
              Reintentar
            </button>
          )}
          <Link
            href={backHref}
            className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)]"
          >
            Volver a Personalizaciones
          </Link>
        </div>
      </section>
    );
  }

  const summary = assessment?.summary ?? null;
  const lineQuantity =
    selectedLine?.quantity && Number.isInteger(Number(selectedLine.quantity))
      ? Number(selectedLine.quantity)
      : 0;
  const activeRuleMeta =
    selectedLine?.rule && selectedLine.rule in ruleMetaByRuleId
      ? ruleMetaByRuleId[selectedLine.rule]
      : null;
  const allowedFields = getAllowedFieldsForRule(activeRuleMeta);
  const canEditSelectedLine =
    Boolean(selectedLine) &&
    selectedLine!.active &&
    selectedLine!.classification === 'engraving' &&
    Boolean(selectedLine!.rule) &&
    lineQuantity >= 1 &&
    lineQuantity <= 10000 &&
    summary?.status === 'paid';

  const latestOkRead =
    latestOkReadEntry &&
    selectedLineUuid &&
    latestOkReadEntry.sale === sale &&
    latestOkReadEntry.line === selectedLineUuid
      ? latestOkReadEntry.data
      : null;

  const pieceReadResult =
    pieceReadEntry &&
    selectedLineUuid &&
    doesPieceReadMatchSelection(pieceReadEntry, {
      sale,
      line: selectedLineUuid,
      version: viewingVersion,
      ordinal: selectedOrdinal,
    })
      ? pieceReadEntry.data
      : null;

  const unitsData =
    unitsEntry &&
    selectedLineUuid &&
    unitsEntry.sale === sale &&
    unitsEntry.line === selectedLineUuid
      ? unitsEntry.data
      : null;

  const activePlan: PiecePlan =
    pieceReadResult?.outcome === 'OK'
      ? pieceReadResult.plan
      : viewingVersion === null
        ? latestOkRead?.plan ?? {}
        : {};
  const activeVersion =
    selectedLinePieceInfo?.version ?? selectedLine?.version ?? 0;

  const unitTotalMatches = unitsData?.total ?? 0;
  const unitTotalPages = Math.max(1, Math.ceil(unitTotalMatches / unitSize));
  const unitsPlanRows = activePlan.units ?? [];
  const unitsPlanSlice = unitsPlanRows.slice(
    (unitsShowAllPage - 1) * 20,
    unitsShowAllPage * 20,
  );
  const firstIncompleteUnit = unitsData?.rows.find((u) => !u.complete)?.piece ?? null;

  return (
    <div className="space-y-3.5 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Banda permanente de ambiente y naturaleza controlada */}
      <section
        aria-label="Advertencia permanente del editor de instrucciones"
        className="flex flex-col gap-1.5 rounded-[9px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--bg-surface)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <CompactTag label="Contrato de prueba" tone="warning" showDot />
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
          Custodia de instrucciones sintéticas · sin descargas, sin envío a comprador ni aprobación automática (v17).
        </p>
      </section>

      {/* Migas, navegación de retorno validada y cabecera */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Link
              href={backHref}
              className="font-semibold text-[var(--accent-text)] hover:underline"
            >
              ← Volver a Personalizaciones
            </Link>
            <span aria-hidden="true">/</span>
            <span>Venta {sale}</span>
            <span aria-hidden="true">/</span>
            <span>Instrucciones</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--lumaes-petroleum)] sm:text-2xl">
            Instrucciones de grabado
          </h1>
          <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
            Consulta las líneas, evidencias correlacionadas, organiza las piezas y valida cobertura y suficiencia antes de aprobar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={buildBoardOrderDetailHref(sale)}
            className="inline-flex min-h-[42px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            Ver pedido
          </Link>
          <Link
            href={buildBoardPersonalizationHref(sale)}
            className="inline-flex min-h-[42px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            Historial (v13)
          </Link>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadSaleContext(selectedLineUuid)}
            className="inline-flex min-h-[42px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60"
          >
            {isLoading ? 'Consultando…' : 'Actualizar'}
          </button>
          <button
            type="button"
            disabled={!canEditSelectedLine}
            onClick={() => openEditModalWithDraft()}
            className="inline-flex min-h-[42px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            Editar instrucciones
          </button>
        </div>
      </header>

      {/* Navegación secundaria explícita entre Instrucciones y Aprobación/preparación */}
      <nav
        aria-label="Vistas de detalle de personalización"
        className="flex flex-wrap items-center gap-2"
      >
        <Link
          href={buildBoardEditorHref(sale, boardQuery, 'instrucciones')}
          aria-current="page"
          className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 text-xs font-bold text-[var(--accent-soft-ink)]"
        >
          Instrucciones
        </Link>
        <Link
          href={buildBoardApprovalHref(sale, boardQuery)}
          className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
        >
          Aprobación y preparación
        </Link>
        <Link
          href={buildBoardProductionHref(sale, boardQuery)}
          className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
        >
          Producción
        </Link>
      </nav>

      {toastBanner ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-soft-ink)]"
        >
          <span>{toastBanner}</span>
          <button
            type="button"
            onClick={() => setToastBanner(null)}
            className="font-bold underline"
          >
            Ocultar
          </button>
        </div>
      ) : null}

      {lineError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--tag-danger-ink)]"
        >
          {lineError.message}
        </div>
      ) : null}

      {/* 5 Tarjetas de resumen superior */}
      <section aria-label="Resumen de la venta e instrucciones" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:col-span-2 lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Venta · {sale}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--text-primary)]">
            {assessment ? `${assessment.total} ${assessment.total === 1 ? 'línea' : 'líneas'}` : 'Cargando…'}
            {summary?.acquired ? ` · ${summary.acquired} adquiridas` : ''}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {summary ? (
              <CompactTag
                label={getBoardCommercialStatusMeta(summary.status).label}
                tone={getBoardCommercialStatusMeta(summary.status).tone}
              />
            ) : null}
            {assessment ? (
              <CompactTag
                label={getBoardAssessmentMeta(assessment.status).label}
                tone={getBoardAssessmentMeta(assessment.status).tone}
              />
            ) : null}
          </div>
        </article>

        <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Unidades elegibles
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
            {summary
              ? summary.unresolvedLines > 0
                ? 'Parcial / revisar'
                : formatDecimalAmountString(String(summary.eligible))
              : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Excluye estándar · {summary?.unresolvedLines ?? 0} sin resolver
          </p>
        </article>

        <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Asignadas (cobertura)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
            {summary ? `${summary.assigned} / ${summary.eligible}` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            Cobertura: {formatBoardPercent(summary?.coverage)}
          </p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full bg-[var(--accent)]"
              style={{
                width:
                  summary?.coverage !== null && summary?.coverage !== undefined
                    ? `${Math.min(100, summary.coverage)}%`
                    : '0%',
              }}
            />
          </div>
        </article>

        <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Suficientes
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
            {summary ? `${summary.complete} / ${summary.eligible}` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            Suficiencia: {formatBoardPercent(summary?.sufficiency)}
          </p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full bg-[var(--lumaes-orange)]"
              style={{
                width:
                  summary?.sufficiency !== null && summary?.sufficiency !== undefined
                    ? `${Math.min(100, summary.sufficiency)}%`
                    : '0%',
              }}
            />
          </div>
        </article>

        <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Pendientes / Incompletas
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--num-amber)]">
            {summary ? formatBoardCount(summary.incomplete) : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Sin asignar: {summary ? summary.unassigned : '—'} · No autoriza producción
          </p>
        </article>
      </section>

      {/* Rejilla de trabajo de 3 columnas en >= 2xl, 2 columnas en portátil lg y 1 columna en móvil */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(235px,0.75fr)_minmax(360px,1.45fr)] 2xl:grid-cols-[minmax(240px,0.76fr)_minmax(430px,1.6fr)_minmax(265px,0.85fr)] lg:items-start">
        {/* COLUMNA IZQUIERDA: Líneas + Mensajes de origen + Historial */}
        <section aria-label="Contexto de la venta y evidencias" className="space-y-3.5 min-w-0">
          {/* 1. Líneas de la venta */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Líneas de la venta</h2>
              <CompactTag label={`${assessment?.rows.length ?? 0}`} tone="neutral" />
            </div>

            <div className="mt-2.5 space-y-2">
              {(assessment?.rows ?? []).map((line) => {
                const isSelected = line.line === selectedLineUuid;
                const cls = getCatalogClassMeta(line.classification);
                const info = pieceListRows.find((p) => p.line === line.line);
                const pMeta = info ? getPieceStateMeta(info.state) : null;
                return (
                  <button
                    key={line.line}
                    type="button"
                    data-line-uuid={line.line}
                    onClick={() => handleSelectLine(line.line)}
                    className={`w-full rounded-[7px] border p-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                        {line.item}
                        {line.variation ? ` · var ${line.variation}` : ' · base'}
                      </span>
                      <CompactTag label={cls.label} tone={cls.tone} />
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                      Cant. adquirida: <strong>{line.quantity ?? 'Desconocida'}</strong> ·
                      Plan: {info ? `v${info.version}` : line.version ? `v${line.version}` : 'Sin plan'}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {pMeta ? <CompactTag label={pMeta.label} tone={pMeta.tone} /> : null}
                      {line.classification === 'engraving' ? (
                        <CompactTag
                          label={`${line.complete}/${line.eligible} suficientes`}
                          tone={
                            line.complete === line.eligible && line.eligible > 0
                              ? 'success'
                              : 'warning'
                          }
                        />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
            {pieceListOutcome !== 'OK' ? (
              <p className="mt-2 text-[11px] text-[var(--alert-warning-text)]">
                Nota de auditoría: consulta de lista devolvió {pieceListOutcome}.
              </p>
            ) : null}
          </article>

          {/* 2. Mensajes de origen (replyPage -> replyContent & replyFiles explícitos) */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Mensajes de origen</h2>
              <CompactTag label={`${replyPage?.total ?? 0}`} tone="neutral" />
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              Metadatos iniciales; el texto y referencias de archivo solo se leen tras acción explícita y nunca descargan binarios.
            </p>

            {!replyPage || replyPage.rows.length === 0 ? (
              <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
                Sin respuestas del comprador registradas para esta venta.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2.5">
                {replyPage.rows.map((msg) => {
                  const contentRes = replyContentByNotice[msg.notice];
                  const filesRes = replyFilesByNotice[msg.notice];
                  return (
                    <div
                      key={msg.notice}
                      data-notice={msg.notice}
                      className="space-y-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                          {msg.notice.slice(0, 8)}… · {msg.origin}
                        </span>
                        <CompactTag
                          label={getBoardReplyStateLabel(msg.state)}
                          tone={msg.state === 'CORRELATED' ? 'success' : 'warning'}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Observado: {formatMexicoShortTime(msg.observed)} · Paquete {msg.pack}
                        {msg.duplicate ? ' · Duplicado' : ''}
                      </p>

                      {msg.state === 'CORRELATED' ? (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={noticeBusy === `${msg.notice}:content`}
                            onClick={() => void handleInspectNoticeContent(msg.notice)}
                            className="inline-flex min-h-[36px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                          >
                            {noticeBusy === `${msg.notice}:content`
                              ? 'Leyendo…'
                              : 'Consultar contenido'}
                          </button>
                          <button
                            type="button"
                            disabled={noticeBusy === `${msg.notice}:files`}
                            onClick={() => void handleInspectNoticeFiles(msg.notice)}
                            className="inline-flex min-h-[36px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                          >
                            {noticeBusy === `${msg.notice}:files`
                              ? 'Leyendo…'
                              : 'Consultar referencias'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] font-medium text-[var(--alert-warning-text)]">
                          Solo se permite lectura directa en evidencias en estado CORRELATED.
                        </p>
                      )}

                      {contentRes ? (
                        contentRes.outcome === 'OK' ? (
                          <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs">
                            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                              Texto descifrado del comprador (outcome: OK)
                            </p>
                            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[var(--text-primary)]">
                              {contentRes.text}
                            </p>
                          </div>
                        ) : (
                          <div
                            role="alert"
                            className="rounded-[6px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-2 text-[11px] font-semibold text-[var(--tag-danger-ink)]"
                          >
                            Contenido inaccesible ({contentRes.outcome}). No equivale a mensaje vacío.
                          </div>
                        )
                      ) : null}

                      {filesRes ? (
                        filesRes.outcome === 'OK' ? (
                          <div className="space-y-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[11px]">
                            <p className="font-semibold text-[var(--text-secondary)]">
                              Referencias adjuntas ({filesRes.files.length}) · sin descarga binaria
                            </p>
                            {filesRes.files.length === 0 ? (
                              <p className="text-[var(--text-secondary)]">Sin archivos en este mensaje.</p>
                            ) : (
                              filesRes.files.map((f) => (
                                <div
                                  key={f.id}
                                  className="flex flex-wrap items-center justify-between gap-1 border-t border-[var(--border-subtle)] pt-1"
                                >
                                  <span className="font-mono break-all text-[var(--text-primary)]">
                                    {f.name ?? 'sin-nombre'} ({f.declared ?? 'desconocido'} · {f.size ?? '?'} B)
                                  </span>
                                  <CompactTag
                                    label={
                                      f.state === 'UNVERIFIED'
                                        ? 'UNVERIFIED (sin verificar)'
                                        : 'BLOCKED'
                                    }
                                    tone={f.state === 'UNVERIFIED' ? 'warning' : 'danger'}
                                  />
                                </div>
                              ))
                            )}
                          </div>
                        ) : (
                          <div
                            role="alert"
                            className="rounded-[6px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-2 text-[11px] font-semibold text-[var(--tag-danger-ink)]"
                          >
                            Referencias inaccesibles ({filesRes.outcome}).
                          </div>
                        )
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </article>

          {/* 3. Historial del plan (pieceHistory, 20 descendentes) */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Historial del plan</h2>
              {viewingVersion !== null ? (
                <button
                  type="button"
                  onClick={() => setViewingVersion(null)}
                  className="text-[11px] font-semibold text-[var(--accent-text)] underline"
                >
                  Volver a versión vigente
                </button>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              Revisiones inmutables en custodia. Consultar una anterior es de solo lectura.
            </p>

            {lineHistoryRows.length === 0 ? (
              <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
                Sin revisiones guardadas para la línea seleccionada.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {lineHistoryRows.map((rev, idx) => {
                  const isCurrent = idx === 0;
                  const activeView =
                    viewingVersion === null ? isCurrent : viewingVersion === rev.version;
                  const meta = getPieceStateMeta(rev.state);
                  return (
                    <div
                      key={rev.id}
                      className={`rounded-[7px] border p-2.5 text-xs ${
                        activeView
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <strong className="text-[var(--text-primary)]">
                          Versión {rev.version} {isCurrent ? '(vigente)' : ''}
                        </strong>
                        <CompactTag label={meta.label} tone={meta.tone} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        {formatMexicoDateTime(rev.created, '—')} · Asignadas {rev.assigned}/{rev.quantity}
                      </p>
                      {!activeView ? (
                        <button
                          type="button"
                          onClick={() => setViewingVersion(isCurrent ? null : rev.version)}
                          className="mt-1.5 inline-flex min-h-[32px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                        >
                          Consultar revisión v{rev.version}
                        </button>
                      ) : !isCurrent && pieceReadResult?.outcome === 'OK' && canEditSelectedLine ? (
                        <button
                          type="button"
                          onClick={() => openEditModalWithDraft(pieceReadResult)}
                          className="mt-1.5 inline-flex min-h-[32px] items-center rounded-[6px] border border-[var(--accent)] bg-[var(--bg-surface)] px-2 text-[11px] font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)]"
                        >
                          Usar v{rev.version} como borrador nuevo
                        </button>
                      ) : null}
                    </div>
                  );
                })}
                {lineHistoryHasMore ? (
                  <button
                    type="button"
                    onClick={() => void handleLoadMoreHistory()}
                    className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Cargar revisiones anteriores
                  </button>
                ) : null}
              </div>
            )}
          </article>
        </section>

        {/* COLUMNA CENTRAL: Plan de grabado + Selector paginado + Pieza N efectiva */}
        <section aria-label="Plan de grabado y composición efectiva" className="space-y-3.5 min-w-0">
          {/* 1. Plan de grabado */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Plan de grabado
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {selectedLine
                    ? `${selectedLine.item} · ${
                        viewingVersion !== null
                          ? `revisión histórica v${viewingVersion} (solo lectura)`
                          : activeVersion > 0
                            ? `versión vigente ${activeVersion}`
                            : 'sin plan guardado (versión 0)'
                      }`
                    : 'Selecciona una línea'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedLinePieceInfo ? (
                  <CompactTag
                    label={getPieceStateMeta(selectedLinePieceInfo.state).label}
                    tone={getPieceStateMeta(selectedLinePieceInfo.state).tone}
                  />
                ) : (
                  <CompactTag label="Sin plan" tone="warning" />
                )}
              </div>
            </div>

            {pieceReadResult && pieceReadResult.outcome !== 'OK' ? (
              <div
                role="alert"
                className="mt-3 rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-3 text-xs font-semibold text-[var(--tag-danger-ink)]"
              >
                El plan cifrado no pudo abrirse ({pieceReadResult.outcome}). Conserva la advertencia y no se presenta como vacío.
              </div>
            ) : null}

            {/* Sub-pestañas Compartido / Grupos / Individuales */}
            <div className="mt-3 flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2.5">
              {(
                [
                  { id: 'common', label: `Compartido (${activePlan.common ? Object.keys(activePlan.common).length : 0})` },
                  { id: 'groups', label: `Grupos (${activePlan.groups?.length ?? 0})` },
                  { id: 'units', label: `Individuales (${activePlan.units?.length ?? 0})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivePlanTab(tab.id)}
                  className={`min-h-[38px] rounded-[6px] border px-3 text-xs font-semibold transition-colors ${
                    activePlanTab === tab.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-3 text-xs">
              {activePlanTab === 'common' ? (
                activePlan.common && Object.keys(activePlan.common).length > 0 ? (
                  <div className="space-y-1.5">
                    {renderFieldsSummary(activePlan.common).map((lineText, idx) => (
                      <div
                        key={idx}
                        className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 font-medium text-[var(--text-primary)] break-words [overflow-wrap:anywhere]"
                      >
                        {lineText}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-[6px] bg-[var(--bg-elevated)] p-3 text-[var(--text-secondary)]">
                    Sin campos compartidos registrados en esta revisión.
                  </p>
                )
              ) : null}

              {activePlanTab === 'groups' ? (
                activePlan.groups && activePlan.groups.length > 0 ? (
                  <div className="space-y-2">
                    {activePlan.groups.map((g, idx) => (
                      <div
                        key={`${g.from}-${g.to}-${idx}`}
                        className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5"
                      >
                        <p className="font-bold text-[var(--text-primary)]">
                          Piezas {g.from}–{g.to}
                        </p>
                        <p className="mt-0.5 text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]">
                          {renderFieldsSummary(g.fields).join(' · ')}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-[6px] bg-[var(--bg-elevated)] p-3 text-[var(--text-secondary)]">
                    Sin grupos por rango definidos. Los grupos aplican en rangos inclusivos no superpuestos.
                  </p>
                )
              ) : null}

              {activePlanTab === 'units' ? (
                unitsPlanRows.length > 0 ? (
                  <div className="space-y-2">
                    {unitsPlanSlice.map((u) => (
                      <div
                        key={u.piece}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-[var(--text-primary)]">
                            Pieza {u.piece}:{' '}
                          </span>
                          <span className="text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]">
                            {renderFieldsSummary(u.fields).join(' · ')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrdinal(u.piece);
                            setUnitPage(Math.max(1, Math.ceil(u.piece / unitSize)));
                          }}
                          className="text-[11px] font-semibold text-[var(--accent-text)] underline"
                        >
                          Ver efectiva
                        </button>
                      </div>
                    ))}
                    {unitsPlanRows.length > 20 ? (
                      <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-secondary)]">
                        <span>
                          Mostrando {(unitsShowAllPage - 1) * 20 + 1}–
                          {Math.min(unitsPlanRows.length, unitsShowAllPage * 20)} de{' '}
                          {unitsPlanRows.length} excepciones
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={unitsShowAllPage <= 1}
                            onClick={() => setUnitsShowAllPage((p) => Math.max(1, p - 1))}
                            className="rounded border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-50"
                          >
                            Anterior
                          </button>
                          <button
                            type="button"
                            disabled={unitsShowAllPage * 20 >= unitsPlanRows.length}
                            onClick={() => setUnitsShowAllPage((p) => p + 1)}
                            className="rounded border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-50"
                          >
                            Siguiente
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="rounded-[6px] bg-[var(--bg-elevated)] p-3 text-[var(--text-secondary)]">
                    Sin excepciones individuales guardadas.
                  </p>
                )
              ) : null}
            </div>

            {/* Unidades de la línea paginadas via assessmentUnits */}
            {selectedLine?.classification === 'engraving' && lineQuantity > 0 ? (
              <div className="mt-4 space-y-2.5 border-t border-[var(--border-subtle)] pt-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-[var(--text-primary)]">
                      Unidades de la línea ({unitTotalMatches} filtradas · línea de {lineQuantity})
                    </h3>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Selecciona una pieza para consultar <code className="font-mono">pieceRead</code> en el servidor.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      aria-label="Filtrar unidades de la línea"
                      value={unitFilter}
                      onChange={(e) => {
                        setUnitFilter(e.target.value as PieceUnitsFilter);
                        setUnitPage(1);
                      }}
                      className="h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs"
                    >
                      {(['all', 'incomplete', 'complete', 'files'] as const).map((f) => (
                        <option key={f} value={f}>
                          {getUnitFilterLabel(f)}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Unidades por página"
                      value={unitSize}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        setUnitSize(raw === 50 ? 50 : 20);
                        setUnitPage(1);
                      }}
                      className="h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs"
                    >
                      {PIECE_UNITS_PAGE_SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s}/pág
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {unitsLoading && !unitsData ? (
                  <p className="text-xs text-[var(--text-secondary)]">Consultando unidades…</p>
                ) : unitsData && unitsData.rows.length > 0 ? (
                  <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                    {unitsData.rows.map((u) => {
                      const active = selectedOrdinal === u.piece;
                      return (
                        <button
                          key={u.piece}
                          type="button"
                          data-piece-ordinal={u.piece}
                          onClick={() => setSelectedOrdinal(u.piece)}
                          aria-pressed={active}
                          aria-current={active ? 'true' : undefined}
                          aria-label={`Pieza ${u.piece} ${u.complete ? 'suficiente' : 'incompleta'}`}
                          className={`min-h-[40px] rounded-[6px] border text-xs font-bold tabular-nums ${
                            u.complete
                              ? 'border-emerald-700/25 bg-[var(--tag-success-bg)] text-[var(--tag-success-ink)]'
                              : 'border-amber-700/25 bg-[var(--tag-warning-bg)] text-[var(--tag-warning-ink)]'
                          } ${active ? 'border-[var(--accent)] ring-2 ring-[var(--accent)] ring-offset-1' : ''}`}
                        >
                          {String(u.piece).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-[6px] bg-[var(--bg-elevated)] p-2.5 text-xs text-[var(--text-secondary)]">
                    No hay piezas que coincidan con este filtro.
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {unitTotalPages > 1 ? (
                      <>
                        <button
                          type="button"
                          disabled={unitPage <= 1}
                          onClick={() => setUnitPage((p) => Math.max(1, p - 1))}
                          className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold disabled:opacity-50"
                        >
                          Anterior
                        </button>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          Pág. {unitPage}/{unitTotalPages}
                        </span>
                        <button
                          type="button"
                          disabled={unitPage >= unitTotalPages}
                          onClick={() => setUnitPage((p) => Math.min(unitTotalPages, p + 1))}
                          className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold disabled:opacity-50"
                        >
                          Siguiente
                        </button>
                      </>
                    ) : null}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const n = Number(ordinalJumpInput.trim());
                        if (Number.isInteger(n) && n >= 1 && n <= lineQuantity) {
                          setSelectedOrdinal(n);
                          setUnitPage(Math.max(1, Math.ceil(n / unitSize)));
                        }
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        type="number"
                        min={1}
                        max={lineQuantity}
                        value={ordinalJumpInput}
                        onChange={(e) => setOrdinalJumpInput(e.target.value)}
                        aria-label="Ir a pieza número"
                        className="h-[36px] w-16 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-semibold"
                      >
                        Ir
                      </button>
                    </form>
                  </div>

                  <button
                    type="button"
                    disabled={!canEditSelectedLine}
                    onClick={openImportModal}
                    className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
                  >
                    Importar nombres
                  </button>
                </div>
              </div>
            ) : null}
          </article>

          {/* 2. Pieza N · campos efectivos (estrictamente desde pieceRead.effective) */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Pieza {selectedOrdinal} · composición efectiva
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Composición devuelta directamente por <code className="font-mono">pieceRead</code> del servidor (no recalculada en navegador).
                </p>
              </div>
              {(() => {
                const matchUnit = unitsData?.rows.find((u) => u.piece === selectedOrdinal);
                if (!matchUnit) return null;
                return (
                  <CompactTag
                    label={matchUnit.complete ? 'Suficiente' : 'Incompleta'}
                    tone={matchUnit.complete ? 'success' : 'warning'}
                  />
                );
              })()}
            </div>

            {!selectedLine ? null : activeVersion === 0 ? (
              <div className="mt-3 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                Aún no existe una revisión guardada (`PieceRevision`) para esta línea. Usa{' '}
                <strong>Editar instrucciones</strong> o <strong>Importar nombres</strong> para registrar la revisión inicial.
              </div>
            ) : !pieceReadResult ? (
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                Consultando composición de la pieza {selectedOrdinal} en custodia…
              </p>
            ) : pieceReadResult.outcome !== 'OK' ? (
              <p className="mt-3 text-xs font-semibold text-[var(--alert-danger-text)]">
                No se pudo leer la composición de la pieza {selectedOrdinal} ({pieceReadResult.outcome}).
              </p>
            ) : pieceReadResult.effective ? (
              <div className="mt-3 space-y-2.5">
                {Object.keys(pieceReadResult.effective.fields).length === 0 ? (
                  <p className="rounded-[7px] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                    Esta pieza no recibe ningún campo en la revisión consultada.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                          <th className="py-2 pr-3">Campo</th>
                          <th className="py-2 pr-3">Valor efectivo</th>
                          <th className="py-2 pr-3">Origen</th>
                          <th className="py-2">Sustitución</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {Object.entries(pieceReadResult.effective.fields).map(([k, value]) => {
                          const eff = pieceReadResult.effective!;
                          const originRaw = eff.origin[k] ?? '—';
                          const replaced = eff.replaced.includes(k);
                          return (
                            <tr key={k}>
                              <td className="py-2 pr-3 font-semibold text-[var(--text-primary)]">
                                {getPieceFieldLabel(k)}
                              </td>
                              <td className="py-2 pr-3 font-medium text-[var(--text-primary)] break-words [overflow-wrap:anywhere]">
                                {value}
                              </td>
                              <td className="py-2 pr-3">
                                <CompactTag label={getFieldOriginLabel(originRaw)} tone="info" />
                              </td>
                              <td className="py-2 text-[11px] text-[var(--text-secondary)]">
                                {replaced ? 'Sustituyó nivel previo' : 'Sin sustitución'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {(() => {
                  const unitRow = unitsData?.rows.find((u) => u.piece === selectedOrdinal);
                  if (!unitRow || unitRow.reasons.length === 0) return null;
                  return (
                    <div className="rounded-[7px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] p-2.5 text-[11px] text-[var(--tag-warning-ink)]">
                      {unitRow.reasons.map((r) => formatAssessmentReasonLabel(r)).join(' · ')}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                Sin composición efectiva disponible para esta revisión o pieza.
              </p>
            )}
          </article>
        </section>

        {/* COLUMNA DERECHA (2 cols en portátil lg, 1 col en >= 2xl): Requisitos + Suficiencia + Motivos */}
        <section
          aria-label="Requisitos, suficiencia y motivos de revisión"
          className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:col-span-2 2xl:col-span-1 2xl:grid-cols-1 min-w-0"
        >
          {/* 1. Requisitos aplicables */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Requisitos aplicables
              </h2>
              <CompactTag
                label={
                  selectedLine?.requirementVersion
                    ? `Versión ${selectedLine.requirementVersion}`
                    : 'Sin requisitos'
                }
                tone={selectedLine?.requirementVersion ? 'neutral' : 'warning'}
              />
            </div>

            {selectedLine?.requirements ? (
              <div className="mt-2.5 space-y-2 text-xs">
                {selectedLine.requirements.alternatives.map((alt, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2"
                  >
                    <span className="font-semibold text-[var(--text-primary)]">
                      Alternativa {i + 1}: {alt.map((f) => getPieceFieldLabel(f)).join(' + ')}
                    </span>
                    <CompactTag label="Obligatoria" tone="info" />
                  </div>
                ))}
                {selectedLine.requirements.exclusions.length > 0 ? (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Exclusiones:{' '}
                    {selectedLine.requirements.exclusions
                      .map((p) => p.map((f) => getPieceFieldLabel(f)).join(' ≠ '))
                      .join(' · ')}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
                {selectedLine?.classification === 'standard'
                  ? 'Línea estándar sin requisitos de grabado.'
                  : 'La regla aún no tiene requisitos configurados para calcular suficiencia.'}
              </p>
            )}

            <p className="mt-2.5 text-[11px] text-[var(--text-secondary)]">
              Campos habilitados en regla:{' '}
              {allowedFields.map((f) => getPieceFieldLabel(f)).join(', ')}. Los requisitos pertenecen a la regla compartida entre ventas.
            </p>

            {canEditSelectedLine ? (
              <div className="mt-2.5">
                <button
                  type="button"
                  onClick={() => setOpenModal('requirements')}
                  className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  Configurar requisitos compartidos
                </button>
              </div>
            ) : null}
          </article>

          {/* 2. Validación de suficiencia */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Validación de suficiencia
              </h2>
              {assessment ? (
                <CompactTag
                  label={assessment.status}
                  tone={
                    assessment.status === 'SUFFICIENT'
                      ? 'success'
                      : assessment.status === 'INCOMPLETE' || assessment.status === 'CONFLICT'
                        ? 'danger'
                        : 'warning'
                  }
                />
              ) : null}
            </div>

            {assessment ? (
              <p className="mt-1.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                {getAssessmentStatusShortNote(assessment.status)}
              </p>
            ) : null}

            {selectedLine ? (
              <div className="mt-2.5 space-y-1.5 text-xs">
                <div className="flex justify-between border-b border-[var(--border-subtle)] py-1.5">
                  <span className="text-[var(--text-secondary)]">Asignadas en línea</span>
                  <strong className="tabular-nums text-[var(--text-primary)]">
                    {selectedLine.assigned} / {selectedLine.eligible}
                  </strong>
                </div>
                <div className="flex justify-between border-b border-[var(--border-subtle)] py-1.5">
                  <span className="text-[var(--text-secondary)]">Completas</span>
                  <strong className="tabular-nums text-[var(--text-primary)]">
                    {selectedLine.complete}
                  </strong>
                </div>
                <div className="flex justify-between border-b border-[var(--border-subtle)] py-1.5">
                  <span className="text-[var(--text-secondary)]">Incompletas / sin asignar</span>
                  <strong className="tabular-nums text-[var(--num-red)]">
                    {selectedLine.incomplete} ({selectedLine.unassigned} sin asignar)
                  </strong>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[var(--text-secondary)]">Con archivo / conflictos</span>
                  <strong className="tabular-nums text-[var(--text-primary)]">
                    {selectedLine.files} / {selectedLine.conflicts}
                  </strong>
                </div>
              </div>
            ) : null}

            <div className="mt-2.5 rounded-[7px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] p-2.5 text-[11px] text-[var(--tag-warning-ink)]">
              La suficiencia no autoriza ni aprueba producción; tampoco guarda evaluación automática (<code className="font-mono">assessmentSave</code> y <code className="font-mono">workApply</code> se ejecutan en la vista Aprobación y preparación).
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={persistedLoading}
                onClick={() => void handleLoadPersistedAssessment()}
                className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                {persistedLoading
                  ? 'Consultando…'
                  : 'Consultar evaluación persistida'}
              </button>
            </div>

            {currentAssessment ? (
              <div className="mt-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px]">
                <p className="font-bold text-[var(--text-primary)]">
                  Estado persistido ({currentAssessment.status}):{' '}
                  {currentAssessment.saved
                    ? `guardada el ${formatMexicoDateTime(currentAssessment.saved.created, '—')}`
                    : 'sin evaluación vigente guardada'}
                </p>
                {assessmentHistory && assessmentHistory.rows.length > 0 ? (
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    Historial de evaluaciones registradas: {assessmentHistory.total}
                  </p>
                ) : null}
              </div>
            ) : null}
          </article>

          {/* 3. Motivos de revisión */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 md:col-span-2 2xl:col-span-1">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Motivos de revisión</h2>
            {selectedLine && isStaleReasonPresent(selectedLine.reasons) ? (
              <p className="mt-1 text-xs font-semibold text-[var(--alert-warning-text)]">
                Línea obsoleta (STALE): requiere revisar o actualizar instrucciones respecto al catálogo o cantidad vigente.
              </p>
            ) : null}

            {selectedLine && selectedLine.reasons.length > 0 ? (
              <ul className="mt-2 space-y-1 text-xs">
                {selectedLine.reasons.map((r) => (
                  <li
                    key={r}
                    className="flex items-start justify-between gap-2 rounded-[6px] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                  >
                    <span className="text-[var(--text-primary)]">
                      {formatAssessmentReasonLabel(r)}
                    </span>
                    <code className="shrink-0 font-mono text-[10px] text-[var(--text-secondary)]">
                      {sanitizeDisplayToken(r)}
                    </code>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Sin motivos de revisión activos en la línea seleccionada.
              </p>
            )}

            {firstIncompleteUnit !== null ? (
              <button
                type="button"
                onClick={() => {
                  setUnitFilter('incomplete');
                  setUnitPage(1);
                  setSelectedOrdinal(firstIncompleteUnit);
                }}
                className="mt-2.5 inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Ver pieza pendiente ({firstIncompleteUnit})
              </button>
            ) : null}
          </article>
        </section>
      </div>

      {/* Diálogos de edición, importación y requisitos compartidos */}
      {openModal === 'edit' && selectedLine ? (
        <PlanEditDialog
          sale={sale}
          lineUuid={selectedLine.line}
          lineLabel={`${selectedLine.item}${selectedLine.variation ? ` · var ${selectedLine.variation}` : ''}`}
          lineQuantity={lineQuantity}
          expectedVersion={activeVersion}
          draft={editDraft}
          onChangeDraft={setEditDraft}
          allowedFields={allowedFields}
          correlatedNotices={correlatedNoticesOptions}
          hasStaleOrReleaseRisk={
            Boolean(selectedLine.version && selectedLine.version > 0) ||
            Boolean(currentAssessment?.saved)
          }
          hasServerConflict={hasServerConflict}
          latestServerVersion={activeVersion}
          serverPlan={latestOkRead?.plan ?? {}}
          serverNotices={latestOkRead?.notices ?? []}
          onConflictReload={async () => {
            await refreshLineAfterMutation(selectedLine.line);
            setHasServerConflict(true);
          }}
          onSaved={async (saved) => {
            await refreshLineAfterMutation(saved.line);
            setHasServerConflict(false);
            setViewingVersion(null);
            setToastBanner(
              `Revisión v${saved.version} guardada en custodia (${getPieceStateMeta(saved.state).label}). Recargando suficiencia sin aprobar producción.`,
            );
            setOpenModal(null);
          }}
          onSecurityBarrier={handleSecurityError}
          onClose={() => setOpenModal(null)}
        />
      ) : null}

      {openModal === 'import' && selectedLine ? (
        <ImportNamesDialog
          sale={sale}
          lineUuid={selectedLine.line}
          lineLabel={`${selectedLine.item}${selectedLine.variation ? ` · var ${selectedLine.variation}` : ''}`}
          lineQuantity={lineQuantity}
          expectedVersion={activeVersion}
          basePlan={activePlan}
          baseNotices={latestOkRead?.notices ?? []}
          allowedFields={allowedFields}
          onConflictReload={async () => {
            await refreshLineAfterMutation(selectedLine.line);
            setHasServerConflict(true);
          }}
          onSaved={async (saved) => {
            await refreshLineAfterMutation(saved.line);
            setHasServerConflict(false);
            setViewingVersion(null);
            setToastBanner(
              `Importación confirmada como revisión v${saved.version} (${saved.assigned}/${saved.quantity} asignadas).`,
            );
            setOpenModal(null);
          }}
          onSecurityBarrier={handleSecurityError}
          onClose={() => setOpenModal(null)}
        />
      ) : null}

      {openModal === 'requirements' && selectedLine?.rule ? (
        <SharedRequirementsDialog
          sale={sale}
          ruleUuid={selectedLine.rule}
          currentVersion={selectedLine.requirementVersion ?? 0}
          currentRequirements={selectedLine.requirements}
          allowedFields={allowedFields}
          onSaved={async () => {
            setOpenModal(null);
            setToastBanner(
              'Requisitos de la regla compartida actualizados. Suficiencia recalculada en vista previa.',
            );
            await loadSaleContext(selectedLine.line);
          }}
          onConflictReload={async () => {
            await loadSaleContext(selectedLine.line);
          }}
          onSecurityBarrier={handleSecurityError}
          onClose={() => setOpenModal(null)}
        />
      ) : null}
    </div>
  );
}
