'use client';
import { needsFreshWorkStatus } from '../lib/work-approval-contract';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AssessmentLine,
  PiecePlan,
  ReleaseInfo,
  ReleaseLine,
  ReleaseUnitsResponse,
  UnitDetail,
  UnitState,
} from '@lumaes/contracts';
import {
  generateCatalogRequestUuid,
  type CatalogClientError,
} from '../lib/catalog-contract';
import { formatMexicoDateTime } from '../lib/format';
import {
  buildBoardApprovalHref,
  buildBoardEditorHref,
  buildBoardOrderDetailHref,
  buildBoardPersonalizationHref,
  buildBoardProductionHref,
  formatBoardCount,
  getBoardApprovalMeta,
  getBoardCommercialStatusMeta,
  getBoardUnitStateMeta,
  getBoardWorkStageMeta,
} from '../lib/personalization-board-contract';
import {
  getFieldOriginLabel,
  getPieceFieldLabel,
  PIECE_FIELD_KEYS,
  PIECE_UNITS_PAGE_SIZES,
  postAssessmentCurrentForEditor,
  type PieceUnitsPageSize,
} from '../lib/piece-editor-contract';
import { WorkRecoveryAlertBanner } from './WorkApprovalDialogs';
import {
  classifyReleaseHistoryBadge,
  evaluateProductionWorkspace,
  fetchAuthorizedLineInstructionsRevision,
  filterVisibleUnitsLocally,
  formatRangesListCompact,
  formatWorkStopOrReason,
  getWorkActionLabel,
  getWorkProblemReasonLabel,
  inspectSelectedOrdinalsForAction,
  parseReleaseIntervalInputs,
  parseWorkManualRangesText,
  postReleaseUnits,
  postWorkApplyCommand,
  postWorkHistory,
  postWorkReleases,
  postWorkStatus,
  postWorkUnits,
  PRODUCTION_ACTIVE_UNIT_STATES,
  sanitizeProductionDisplay,
  WORK_HISTORY_ACTIONS,
  type AuthorizedLineInstructionsResult,
  type PendingWorkOperation,
  type ProductionBatchAction,
  type ProductionPageUnitFilter,
  type ReleaseUnitsRow,
  type WorkApplyCommand,
  type WorkApplyResponse,
  type WorkHistoryActionFilter,
  type WorkHistoryResponse,
  type WorkReleasesResponse,
  type WorkStatusResponse,
  type WorkUnitsResponse,
} from '../lib/work-production-contract';
import {
  ProductionActionConfirmDialog,
  type ProductionModalRequest,
} from './WorkProductionDialogs';
import { CompactTag } from './StatusBadges';

function formatRangesToInputText(ranges: readonly [number, number][]): string {
  return ranges.map(([a, b]) => (a === b ? String(a) : `${a}-${b}`)).join(', ');
}

function toggleOrdinalInRanges(
  currentRanges: readonly [number, number][],
  ordinal: number,
  maxLimit: number,
): [number, number][] {
  if (ordinal < 1 || ordinal > maxLimit) return currentRanges.map(([a, b]) => [a, b]);
  const selected = new Set<number>();
  let totalExisting = 0;
  for (const [from, to] of currentRanges) {
    totalExisting += to - from + 1;
    if (totalExisting > 2000) {
      return currentRanges.map(([a, b]) => [a, b]);
    }
    for (let i = from; i <= to; i += 1) selected.add(i);
  }
  if (selected.has(ordinal)) {
    selected.delete(ordinal);
  } else {
    selected.add(ordinal);
  }
  const sorted = Array.from(selected).sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (const val of sorted) {
    const last = out[out.length - 1];
    if (last && last[1] + 1 === val) {
      last[1] = val;
    } else {
      out.push([val, val]);
    }
  }
  return out;
}

function isOrdinalInRanges(ranges: readonly [number, number][], ordinal: number): boolean {
  return ranges.some(([from, to]) => ordinal >= from && ordinal <= to);
}

function renderUnitStateToneClasses(state: UnitState, selected: boolean): string {
  const ring = selected ? 'ring-2 ring-[var(--accent)] border-[var(--accent)]' : '';
  switch (state) {
    case 'QUALITY_APPROVED':
      return `border-[var(--tag-success-bg)] bg-[var(--tag-success-bg)] text-[var(--tag-success-ink)] ${ring}`;
    case 'ENGRAVED':
    case 'IN_PROGRESS':
      return `border-[var(--tag-info-bg)] bg-[var(--tag-info-bg)] text-[var(--tag-info-ink)] ${ring}`;
    case 'PREPARED':
      return `border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] ${ring}`;
    case 'INCIDENT':
    case 'CANCELLED':
    case 'SUSPENDED':
      return `border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] text-[var(--tag-danger-ink)] ${ring}`;
    case 'PENDING':
    default:
      return `border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] ${ring}`;
  }
}

function isReleaseUnitRow(row: UnitDetail | ReleaseUnitsRow): row is ReleaseUnitsRow {
  return 'last' in row && 'lastAt' in row && 'verified' in row;
}

function renderFieldsChips(fields: Record<string, string | undefined> | undefined): string[] {
  if (!fields) return [];
  const list: string[] = [];
  for (const key of PIECE_FIELD_KEYS) {
    const val = fields[key];
    if (typeof val === 'string' && val.length > 0) {
      list.push(`${getPieceFieldLabel(key)}: ${val}`);
    }
  }
  return list;
}

export function ContractWorkProductionClient({
  sale,
  backHref,
  boardQuery,
}: {
  sale: string;
  backHref: string;
  boardQuery?: string;
}) {
  const [workStatus, setWorkStatus] = useState<WorkStatusResponse | null>(null);
  const [workReleases, setWorkReleases] = useState<WorkReleasesResponse | null>(null);
  const [workHistory, setWorkHistory] = useState<WorkHistoryResponse | null>(null);
  const [assessmentLinesByUuid, setAssessmentLinesByUuid] = useState<
    Record<string, AssessmentLine>
  >({});

  const [selectedReleaseId, setSelectedReleaseId] = useState<string | null>(null);
  const [selectedLineUuid, setSelectedLineUuid] = useState<string | null>(null);

  const [unitsPage, setUnitsPage] = useState<number>(1);
  const [unitsSize, setUnitsSize] = useState<PieceUnitsPageSize>(20);
  const [unitsData, setUnitsData] = useState<WorkUnitsResponse | null>(null);
  const [releaseUnitsData, setReleaseUnitsData] = useState<ReleaseUnitsResponse | null>(null);
  const [unitsLoading, setUnitsLoading] = useState<boolean>(false);
  const [unitsError, setUnitsError] = useState<string | null>(null);

  const [intervalFromInput, setIntervalFromInput] = useState<string>('');
  const [intervalToInput, setIntervalToInput] = useState<string>('');
  const [intervalInputError, setIntervalInputError] = useState<string | null>(null);
  const [appliedInterval, setAppliedInterval] = useState<{ from: number; to: number } | null>(null);

  const [pageUnitFilter, setPageUnitFilter] = useState<ProductionPageUnitFilter>('ALL');
  const [inspectedOrdinal, setInspectedOrdinal] = useState<number>(1);
  const [manualRangesText, setManualRangesText] = useState<string>('');

  const [relPage, setRelPage] = useState<number>(1);
  const [histPage, setHistPage] = useState<number>(1);
  const [histFilter, setHistFilter] = useState<WorkHistoryActionFilter>('ALL');
  const [histLoading, setHistLoading] = useState<boolean>(false);
  const [histError, setHistError] = useState<string | null>(null);

  const [revisionByKey, setRevisionByKey] = useState<
    Record<string, AuthorizedLineInstructionsResult>
  >({});
  const [revisionLoadingKey, setRevisionLoadingKey] = useState<string | null>(null);
  const [revisionError, setRevisionError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fatalError, setFatalError] = useState<CatalogClientError | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [productionModal, setProductionModal] = useState<ProductionModalRequest | null>(null);
  const [workBusy, setWorkBusy] = useState<boolean>(false);
  const [workModalError, setWorkModalError] = useState<string | null>(null);
  const [pendingOp, setPendingOp] = useState<PendingWorkOperation | null>(null);
  const [lastReceipt, setLastReceipt] = useState<WorkApplyResponse | null>(null);
  const [toastBanner, setToastBanner] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  const loadAbortRef = useRef<AbortController | null>(null);
  const unitsAbortRef = useRef<AbortController | null>(null);
  const histAbortRef = useRef<AbortController | null>(null);
  const revisionAbortRef = useRef<AbortController | null>(null);

  const loadSeqRef = useRef<number>(0);
  const unitsSeqRef = useRef<number>(0);
  const histSeqRef = useRef<number>(0);
  const revisionSeqRef = useRef<number>(0);

  const relPageRef = useRef<number>(1);
  const histPageRef = useRef<number>(1);
  const histFilterRef = useRef<WorkHistoryActionFilter>('ALL');

  const editorHref = useMemo(
    () => buildBoardEditorHref(sale, boardQuery, 'instrucciones'),
    [sale, boardQuery],
  );
  const approvalHref = useMemo(
    () => buildBoardApprovalHref(sale, boardQuery),
    [sale, boardQuery],
  );
  const productionSelfHref = useMemo(
    () => buildBoardProductionHref(sale, boardQuery),
    [sale, boardQuery],
  );

  const clearProtectedMemory = useCallback(() => {
    loadAbortRef.current?.abort();
    unitsAbortRef.current?.abort();
    histAbortRef.current?.abort();
    revisionAbortRef.current?.abort();
    loadSeqRef.current += 1;
    unitsSeqRef.current += 1;
    histSeqRef.current += 1;
    revisionSeqRef.current += 1;

    setWorkStatus(null);
    setWorkReleases(null);
    setWorkHistory(null);
    setAssessmentLinesByUuid({});
    setSelectedReleaseId(null);
    setSelectedLineUuid(null);
    setUnitsPage(1);
    setUnitsData(null);
    setReleaseUnitsData(null);
    setUnitsError(null);
    setIntervalFromInput('');
    setIntervalToInput('');
    setIntervalInputError(null);
    setAppliedInterval(null);
    setPageUnitFilter('ALL');
    setInspectedOrdinal(1);
    setManualRangesText('');
    setRelPage(1);
    setHistPage(1);
    setHistFilter('ALL');
    relPageRef.current = 1;
    histPageRef.current = 1;
    histFilterRef.current = 'ALL';
    setHistError(null);
    setRevisionByKey({});
    setRevisionLoadingKey(null);
    setRevisionError(null);
    setProductionModal(null);
    setWorkModalError(null);
    setPendingOp(null);
    setLastReceipt(null);
    setActionError(null);
    setToastBanner(null);
  }, []);

  const handleSecurityError = useCallback(
    (err: CatalogClientError) => {
      clearProtectedMemory();
      setFatalError(err);
      setAnnouncement(err.message);
    },
    [clearProtectedMemory],
  );

  const loadProductionWorkspace = useCallback(
    async (opts?: {
      relPage?: number;
      hPage?: number;
      hAction?: WorkHistoryActionFilter;
      preservePendingOnError?: boolean;
    }): Promise<
      | { ok: true }
      | { ok: false; kind: 'aborted' | 'security_error' }
      | { ok: false; kind: 'error'; message: string }
    > => {
      loadAbortRef.current?.abort();
      const controller = new AbortController();
      loadAbortRef.current = controller;
      const seq = loadSeqRef.current + 1;
      loadSeqRef.current = seq;

      const targetRelPage = opts?.relPage ?? relPageRef.current;
      const targetHistPage = opts?.hPage ?? histPageRef.current;
      const targetHistAction = opts?.hAction ?? histFilterRef.current;

      setIsLoading(true);
      setFatalError(null);
      setActionError(null);

      const [statusRes, relRes, histRes, currentRes] = await Promise.all([
        postWorkStatus({ sale, page: 1, size: 50 }, controller.signal),
        postWorkReleases({ sale, page: targetRelPage, size: 20 }, controller.signal),
        postWorkHistory(
          { sale, action: targetHistAction, page: targetHistPage, size: 20 },
          controller.signal,
        ),
        postAssessmentCurrentForEditor({ sale, page: 1, size: 50 }, controller.signal),
      ]);

      if (seq !== loadSeqRef.current) return { ok: false, kind: 'aborted' };
      setIsLoading(false);

      for (const res of [statusRes, relRes, histRes, currentRes]) {
        if (!res.ok) {
          if ('aborted' in res && res.aborted) {
            return { ok: false, kind: 'aborted' };
          }
          if ('error' in res && res.error.securityBarrier) {
            handleSecurityError(res.error);
            return { ok: false, kind: 'security_error' };
          }
        }
      }

      for (const res of [statusRes, relRes, histRes]) {
        if (!res.ok && 'error' in res) {
          if (!opts?.preservePendingOnError) {
            setFatalError(res.error);
          }
          return { ok: false, kind: 'error', message: res.error.message };
        }
      }

      if (statusRes.ok && relRes.ok && histRes.ok) {
        setWorkStatus(statusRes.data);
        setWorkReleases(relRes.data);
        setWorkHistory(histRes.data);

        if (currentRes.ok) {
          const map: Record<string, AssessmentLine> = {};
          for (const row of currentRes.data.rows) {
            map[row.line] = row;
          }
          setAssessmentLinesByUuid(map);
        }

        const releaseRows = relRes.data.rows;
        setSelectedReleaseId((prevRelId) => {
          if (prevRelId && releaseRows.some((r) => r.id === prevRelId)) {
            return prevRelId;
          }
          if (statusRes.data.release && releaseRows.some((r) => r.id === statusRes.data.release)) {
            return statusRes.data.release;
          }
          const currentRow =
            releaseRows.find((r) => r.current) ??
            releaseRows.find((r) => r.latest && !r.reasons.includes('SUPERSEDED'));
          return currentRow?.id ?? releaseRows[0]?.id ?? null;
        });
      }

      return { ok: true };
    },
    [sale, handleSecurityError],
  );

  useEffect(() => {
    clearProtectedMemory();
    void loadProductionWorkspace({ relPage: 1, hPage: 1, hAction: 'ALL' });
    return () => {
      loadAbortRef.current?.abort();
      unitsAbortRef.current?.abort();
      histAbortRef.current?.abort();
      revisionAbortRef.current?.abort();
    };
  }, [sale, clearProtectedMemory, loadProductionWorkspace]);

  const selectedRelease: ReleaseInfo | null = useMemo(() => {
    const rows = workReleases?.rows ?? [];
    if (rows.length === 0) return null;
    if (selectedReleaseId) {
      const matched = rows.find((r) => r.id === selectedReleaseId);
      if (matched) return matched;
    }
    if (workStatus?.release) {
      const currentById = rows.find((r) => r.id === workStatus.release);
      if (currentById) return currentById;
    }
    return (
      rows.find((r) => r.current) ??
      rows.find((r) => r.latest && !r.reasons.includes('SUPERSEDED')) ??
      rows[0] ??
      null
    );
  }, [workReleases, selectedReleaseId, workStatus]);

  const visibleLines: ReleaseLine[] = useMemo(() => {
    if (selectedRelease) return selectedRelease.lines;
    return workStatus?.rows ?? [];
  }, [selectedRelease, workStatus]);

  useEffect(() => {
    setSelectedLineUuid((prev) => {
      if (prev && visibleLines.some((l) => l.line === prev)) return prev;
      return visibleLines[0]?.line ?? null;
    });
  }, [visibleLines]);

  const selectedLine: ReleaseLine | null = useMemo(() => {
    if (!selectedLineUuid) return visibleLines[0] ?? null;
    return visibleLines.find((l) => l.line === selectedLineUuid) ?? visibleLines[0] ?? null;
  }, [visibleLines, selectedLineUuid]);

  const describeLineShort = useCallback(
    (ln: ReleaseLine, idx?: number): string => {
      const assess = assessmentLinesByUuid[ln.line];
      if (assess) {
        return `${sanitizeProductionDisplay(assess.item)}${
          assess.variation ? ` · var ${sanitizeProductionDisplay(assess.variation)}` : ''
        }`;
      }
      return idx !== undefined
        ? `Línea #${idx + 1} · ${ln.line.slice(0, 8)}`
        : `Línea ${ln.line.slice(0, 8)}`;
    },
    [assessmentLinesByUuid],
  );

  const writeLocked = Boolean(
    pendingOp &&
      (pendingOp.outcome === 'inflight' ||
        pendingOp.outcome === 'uncertain_503' ||
        pendingOp.outcome === 'conflict_409'),
  );

  const evalState = useMemo(
    () =>
      evaluateProductionWorkspace({
        workStatus,
        selectedRelease,
        writeLocked,
      }),
    [workStatus, selectedRelease, writeLocked],
  );

  const loadUnitsOrReleaseSlice = useCallback(
    async (params: {
      isHistorical: boolean;
      releaseId: string | null;
      lineUuid: string;
      page: number;
      size: PieceUnitsPageSize;
      interval: { from: number; to: number } | null;
    }) => {
      unitsAbortRef.current?.abort();
      const controller = new AbortController();
      unitsAbortRef.current = controller;
      const seq = unitsSeqRef.current + 1;
      unitsSeqRef.current = seq;

      setUnitsLoading(true);
      setUnitsError(null);

      if (params.isHistorical && params.releaseId) {
        setUnitsData(null);
        const res = await postReleaseUnits(
          {
            sale,
            release: params.releaseId,
            line: params.lineUuid,
            ...(params.interval
              ? { from: params.interval.from, to: params.interval.to }
              : {}),
            page: params.page,
            size: params.size,
          },
          controller.signal,
        );
        if (seq !== unitsSeqRef.current) return;
        setUnitsLoading(false);
        if (!res.ok) {
          if ('aborted' in res && res.aborted) return;
          if ('error' in res) {
            if (res.error.securityBarrier) {
              handleSecurityError(res.error);
              return;
            }
            setUnitsError(res.error.message);
          }
          return;
        }
        setReleaseUnitsData(res.data);
      } else {
        setReleaseUnitsData(null);
        const res = await postWorkUnits(
          {
            sale,
            line: params.lineUuid,
            page: params.page,
            size: params.size,
          },
          controller.signal,
        );
        if (seq !== unitsSeqRef.current) return;
        setUnitsLoading(false);
        if (!res.ok) {
          if ('aborted' in res && res.aborted) return;
          if ('error' in res) {
            if (res.error.securityBarrier) {
              handleSecurityError(res.error);
              return;
            }
            setUnitsError(res.error.message);
          }
          return;
        }
        setUnitsData(res.data);
      }
    },
    [sale, handleSecurityError],
  );

  useEffect(() => {
    if (!workStatus || !selectedLine) {
      setUnitsData(null);
      setReleaseUnitsData(null);
      return;
    }
    if (
      !evalState.isHistoricalReleaseSelected &&
      !workStatus.release &&
      workStatus.rows.length === 0
    ) {
      setUnitsData(null);
      setReleaseUnitsData(null);
      return;
    }
    void loadUnitsOrReleaseSlice({
      isHistorical: evalState.isHistoricalReleaseSelected,
      releaseId: selectedRelease?.id ?? null,
      lineUuid: selectedLine.line,
      page: unitsPage,
      size: unitsSize,
      interval: appliedInterval,
    });
  }, [
    workStatus,
    selectedRelease,
    selectedLine,
    evalState.isHistoricalReleaseSelected,
    unitsPage,
    unitsSize,
    appliedInterval,
    loadUnitsOrReleaseSlice,
  ]);

  const loadHistoryStandalone = useCallback(
    async (targetPage: number, targetAction: WorkHistoryActionFilter) => {
      histAbortRef.current?.abort();
      const controller = new AbortController();
      histAbortRef.current = controller;
      const seq = histSeqRef.current + 1;
      histSeqRef.current = seq;

      setHistLoading(true);
      setHistError(null);

      const res = await postWorkHistory(
        { sale, action: targetAction, page: targetPage, size: 20 },
        controller.signal,
      );
      if (seq !== histSeqRef.current) return;
      setHistLoading(false);

      if (!res.ok) {
        if ('aborted' in res && res.aborted) return;
        if ('error' in res) {
          if (res.error.securityBarrier) {
            handleSecurityError(res.error);
            return;
          }
          setHistError(res.error.message);
        }
        return;
      }
      setWorkHistory(res.data);
    },
    [sale, handleSecurityError],
  );

  const activeRevisionKey =
    selectedRelease && selectedLine && selectedLine.instructions
      ? `${selectedRelease.id}:${selectedLine.line}:${selectedLine.instructions}`
      : null;

  const activeRevisionData = activeRevisionKey ? revisionByKey[activeRevisionKey] ?? null : null;

  const handleFetchAuthorizedRevision = useCallback(
    async (ordinalOverride?: number) => {
      if (!selectedRelease || !selectedLine || !selectedLine.instructions || !activeRevisionKey) {
        return;
      }
      revisionAbortRef.current?.abort();
      const controller = new AbortController();
      revisionAbortRef.current = controller;
      const seq = revisionSeqRef.current + 1;
      revisionSeqRef.current = seq;

      setRevisionLoadingKey(activeRevisionKey);
      setRevisionError(null);

      const res = await fetchAuthorizedLineInstructionsRevision({
        sale,
        releaseId: selectedRelease.id,
        line: selectedLine,
        pieceOrdinal: ordinalOverride ?? inspectedOrdinal,
        signal: controller.signal,
      });

      if (seq !== revisionSeqRef.current) return;
      setRevisionLoadingKey(null);

      if (!res.ok) {
        if ('aborted' in res && res.aborted) return;
        if ('error' in res) {
          if (res.error.securityBarrier) {
            handleSecurityError(res.error);
            return;
          }
          setRevisionError(res.error.message);
        }
        return;
      }

      const loaded = res.data;
      setRevisionByKey((prev) => ({
        ...prev,
        [activeRevisionKey]: loaded,
      }));
    },
    [sale, selectedRelease, selectedLine, activeRevisionKey, inspectedOrdinal, handleSecurityError],
  );

  const executeWorkApplyCommand = useCallback(
    async (
      command: WorkApplyCommand,
      actionLabel: string,
      targetSummary: string,
      isExactReplay = false,
    ) => {
      const targetSale = sale;
      setWorkBusy(true);
      setWorkModalError(null);
      setActionError(null);
      setLastReceipt(null);

      setPendingOp({
        command,
        actionLabel,
        targetSummary,
        outcome: 'inflight',
        errorMessage: null,
      });

      const res = await postWorkApplyCommand(command);

      if (!res.ok) {
        if ('aborted' in res && res.aborted) {
          setPendingOp(null);
          setWorkBusy(false);
          return;
        }
        if (!('error' in res)) {
          setWorkBusy(false);
          return;
        }

        if (res.error.securityBarrier) {
          setWorkBusy(false);
          handleSecurityError(res.error);
          return;
        }

        if (
          res.error.statusCode === 503 ||
          res.error.kind === 'unavailable' ||
          res.error.kind === 'network'
        ) {
          setWorkBusy(false);
          setProductionModal(null);
          setPendingOp({
            command,
            actionLabel,
            targetSummary,
            outcome: 'uncertain_503',
            errorMessage: res.error.message,
            serverRefreshState: 'idle',
            serverRefreshError: null,
          });
          setAnnouncement(`Resultado incierto HTTP 503. Se conservó el UUID ${command.request}.`);
          return;
        }

        if (res.error.statusCode === 409) {
          const conflictRequest = command.request;
          setProductionModal(null);
          setPendingOp({
            command,
            actionLabel,
            targetSummary,
            outcome: 'conflict_409',
            errorMessage: res.error.message,
            serverRefreshState: 'loading',
            serverRefreshError: null,
          });
          setAnnouncement('Conflicto HTTP 409. Consultando estado vigente en servidor.');

          const reload = await loadProductionWorkspace({ preservePendingOnError: true });
          if (reload.ok) {
            setPendingOp((prev) =>
              prev &&
              prev.command.request === conflictRequest &&
              prev.command.sale === targetSale &&
              prev.outcome === 'conflict_409'
                ? { ...prev, serverRefreshState: 'fresh', serverRefreshError: null }
                : prev,
            );
          } else if (reload.kind === 'error') {
            setPendingOp((prev) =>
              prev &&
              prev.command.request === conflictRequest &&
              prev.command.sale === targetSale &&
              prev.outcome === 'conflict_409'
                ? { ...prev, serverRefreshState: 'error', serverRefreshError: reload.message }
                : prev,
            );
          }
          setWorkBusy(false);
          return;
        }

        if (isExactReplay) {
          setPendingOp((prev) =>
            prev
              ? {
                  ...prev,
                  outcome: 'uncertain_503',
                  errorMessage: res.error.message,
                }
              : null,
          );
        } else {
          setPendingOp(null);
          setWorkModalError(res.error.message);
          setActionError(res.error.message);
        }
        setWorkBusy(false);
        return;
      }

      setProductionModal(null);
      setPendingOp(null);
      setManualRangesText('');
      await loadProductionWorkspace();
      setLastReceipt(res.data);
      setToastBanner(
        `${actionLabel} confirmado (v${res.data.version}, ${res.data.replay ? 'replay=true' : 'replay=false'}).`,
      );
      setAnnouncement(`${actionLabel} aplicado correctamente.`);
      setWorkBusy(false);
    },
    [sale, handleSecurityError, loadProductionWorkspace],
  );

  const handleSelectRelease = useCallback((rel: ReleaseInfo) => {
    setSelectedReleaseId(rel.id);
    setUnitsPage(1);
    setIntervalFromInput('');
    setIntervalToInput('');
    setIntervalInputError(null);
    setAppliedInterval(null);
    setPageUnitFilter('ALL');
    setInspectedOrdinal(1);
    setManualRangesText('');
    setUnitsError(null);
    setRevisionError(null);
  }, []);

  const handleSelectLine = useCallback((lineUuid: string) => {
    setSelectedLineUuid(lineUuid);
    setUnitsPage(1);
    setIntervalFromInput('');
    setIntervalToInput('');
    setIntervalInputError(null);
    setAppliedInterval(null);
    setPageUnitFilter('ALL');
    setInspectedOrdinal(1);
    setManualRangesText('');
    setUnitsError(null);
    setRevisionError(null);
  }, []);

  const activeRows: readonly (UnitDetail | ReleaseUnitsRow)[] = useMemo(() => {
    if (evalState.isHistoricalReleaseSelected) {
      return releaseUnitsData?.rows ?? [];
    }
    return unitsData?.rows ?? [];
  }, [evalState.isHistoricalReleaseSelected, releaseUnitsData, unitsData]);

  const activeTotalUnits = evalState.isHistoricalReleaseSelected
    ? (releaseUnitsData?.total ?? 0)
    : (unitsData?.total ?? selectedLine?.eligible ?? 0);

  const activeTotalPages = Math.max(1, Math.ceil(activeTotalUnits / unitsSize));

  const parsedBatchSelection = useMemo(() => {
    const qty = selectedLine?.eligible ?? 0;
    if (!manualRangesText.trim() || qty < 1) {
      return {
        ok: true as const,
        ranges: [] as [number, number][],
        count: 0,
        error: null as string | null,
      };
    }
    const parsed = parseWorkManualRangesText(manualRangesText, qty);
    if (!parsed.ok) {
      return {
        ok: false as const,
        ranges: [] as [number, number][],
        count: 0,
        error: parsed.message,
      };
    }
    return {
      ok: true as const,
      ranges: parsed.ranges,
      count: parsed.count,
      error: null as string | null,
    };
  }, [manualRangesText, selectedLine]);

  const selectedVisibleExpandedOrdinals = useMemo(() => {
    if (!parsedBatchSelection.ok || parsedBatchSelection.ranges.length === 0) return [];
    const ordinals: number[] = [];
    for (const [from, to] of parsedBatchSelection.ranges) {
      if (ordinals.length + (to - from + 1) > 2000) break;
      for (let i = from; i <= to; i += 1) {
        ordinals.push(i);
      }
    }
    return ordinals;
  }, [parsedBatchSelection]);

  const filteredVisibleRows = useMemo(
    () => filterVisibleUnitsLocally(activeRows, pageUnitFilter),
    [activeRows, pageUnitFilter],
  );

  const inspectedUnitRow = useMemo(() => {
    const found = activeRows.find((r) => r.piece === inspectedOrdinal);
    return found ?? activeRows[0] ?? null;
  }, [activeRows, inspectedOrdinal]);

  const handleOpenBatchModal = useCallback(
    (action: ProductionBatchAction) => {
      if (!workStatus || !selectedLine || evalState.isHistoricalReleaseSelected) return;
      if (
        !parsedBatchSelection.ok ||
        parsedBatchSelection.ranges.length === 0 ||
        parsedBatchSelection.count < 1
      ) {
        setActionError(
          parsedBatchSelection.error ??
            'Selecciona al menos una pieza o captura rangos válidos antes de ejecutar una transición física.',
        );
        return;
      }

      const diagnostic = inspectSelectedOrdinalsForAction({
        selectedOrdinals: selectedVisibleExpandedOrdinals,
        visibleUnits: unitsData?.rows ?? [],
        action,
      });

      const lineLabel = describeLineShort(selectedLine);
      const requestUuid = generateCatalogRequestUuid();
      setWorkModalError(null);
      setActionError(null);

      if (action === 'FAIL' || action === 'INCIDENT') {
        setProductionModal({
          kind: 'batch_problem',
          action,
          sale,
          line: selectedLine.line,
          lineLabel,
          lineQuantity: selectedLine.eligible,
          ranges: parsedBatchSelection.ranges,
          count: parsedBatchSelection.count,
          expectedVersion: workStatus.version,
          fingerprint: workStatus.fingerprint,
          requestUuid,
          diagnostic,
        });
      } else {
        setProductionModal({
          kind: 'batch_progress',
          action,
          sale,
          line: selectedLine.line,
          lineLabel,
          lineQuantity: selectedLine.eligible,
          ranges: parsedBatchSelection.ranges,
          count: parsedBatchSelection.count,
          expectedVersion: workStatus.version,
          fingerprint: workStatus.fingerprint,
          requestUuid,
          diagnostic,
        });
      }
    },
    [
      workStatus,
      selectedLine,
      evalState.isHistoricalReleaseSelected,
      parsedBatchSelection,
      selectedVisibleExpandedOrdinals,
      unitsData,
      describeLineShort,
      sale,
    ],
  );

  const selectVisibleUnitsInState = useCallback(
    (targetState: UnitState) => {
      if (!unitsData || !selectedLine || evalState.isHistoricalReleaseSelected) return;
      const matching = unitsData.rows
        .filter((u) => u.effective === targetState && u.state === targetState)
        .map((u) => u.piece);
      if (matching.length === 0) {
        setActionError(`No hay piezas en estado ${targetState} dentro de la página visible.`);
        return;
      }
      const next: [number, number][] = [];
      for (const ord of matching.sort((a, b) => a - b)) {
        const last = next[next.length - 1];
        if (last && last[1] + 1 === ord) last[1] = ord;
        else next.push([ord, ord]);
      }
      setActionError(null);
      setManualRangesText(formatRangesToInputText(next));
    },
    [unitsData, selectedLine, evalState.isHistoricalReleaseSelected],
  );

  if (fatalError) {
    return (
      <section
        role="alert"
        data-testid="production-fatal-error"
        className="space-y-4 rounded-[10px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-5 text-[var(--tag-danger-ink)]"
      >
        <div className="space-y-1">
          <h1 className="text-lg font-bold">
            {fatalError.securityBarrier
              ? 'Acceso bloqueado por seguridad administrativa'
              : 'No se pudo consultar el seguimiento de producción'}
          </h1>
          <p className="text-sm">{fatalError.message}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {fatalError.needsLogin ? (
            <Link
              href={`/login?next=${encodeURIComponent(productionSelfHref)}`}
              className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
            >
              Ir a iniciar sesión
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void loadProductionWorkspace()}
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

  const approvalMeta = workStatus ? getBoardApprovalMeta(workStatus.approval) : null;
  const stageMeta = workStatus ? getBoardWorkStageMeta(workStatus.stage) : null;
  const commercialMeta = workStatus
    ? getBoardCommercialStatusMeta(workStatus.summary.status)
    : null;
  const histTotalPages = workHistory
    ? Math.max(1, Math.ceil(workHistory.total / workHistory.size))
    : 1;

  const statesForBars: Partial<Record<UnitState, number>> = evalState.isHistoricalReleaseSelected
    ? (releaseUnitsData?.physical ?? {})
    : (workStatus?.states ?? {});
  const barDenominator = evalState.isHistoricalReleaseSelected
    ? Math.max(1, releaseUnitsData?.total ?? 0)
    : Math.max(1, evalState.eligibleTotal);

  return (
    <div className="space-y-3.5 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Cinta permanente de ambiente controlado */}
      <section
        aria-label="Advertencia permanente de seguimiento de producción"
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
          Control físico y calidad · sin mensajes automáticos al comprador ni control de máquinas láser o LightBurn.
        </p>
      </section>

      {/* Cabecera, migas y navegación secundaria entre vistas de personalización */}
      <header className="space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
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
              <span>Producción</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[var(--lumaes-petroleum)] sm:text-2xl">
                Seguimiento de producción
              </h1>
              <CompactTag label={evalState.stateTag.label} tone={evalState.stateTag.tone} showDot />
            </div>
            <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
              Supervisa avance en taller, control de calidad, incidencias, reposiciones, cierre e historial de liberaciones.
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
          </div>
        </div>

        <nav
          aria-label="Vistas de detalle de personalización"
          className="flex flex-wrap items-center gap-2"
        >
          <Link
            href={editorHref}
            className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            Instrucciones
          </Link>
          <Link
            href={approvalHref}
            className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            Aprobación y preparación
          </Link>
          <Link
            href={productionSelfHref}
            aria-current="page"
            className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 text-xs font-bold text-[var(--accent-soft-ink)]"
          >
            Producción
          </Link>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadProductionWorkspace()}
            className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
          >
            {isLoading ? 'Consultando…' : 'Actualizar estado'}
          </button>
        </nav>
      </header>

      {toastBanner ? (
        <div
          role="status"
          data-testid="production-toast-banner"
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

      <WorkRecoveryAlertBanner
        pending={pendingOp}
        lastReceipt={lastReceipt}
        currentStatus={workStatus}
        busy={workBusy || isLoading}
        onRefreshStatusAndHistory={async () => {
          const reqId = pendingOp?.command.request;
          const activeSale = sale;
          if (reqId) {
            setPendingOp((prev) =>
              prev && prev.command.request === reqId && prev.command.sale === activeSale
                ? { ...prev, serverRefreshState: 'loading', serverRefreshError: null }
                : prev,
            );
          }
          const reload = await loadProductionWorkspace({ preservePendingOnError: Boolean(reqId) });
          if (!reqId) return;
          if (reload.ok) {
            setPendingOp((prev) =>
              prev && prev.command.request === reqId && prev.command.sale === activeSale
                ? { ...prev, serverRefreshState: 'fresh', serverRefreshError: null }
                : prev,
            );
          } else if (reload.kind === 'error') {
            setPendingOp((prev) =>
              prev && prev.command.request === reqId && prev.command.sale === activeSale
                ? { ...prev, serverRefreshState: 'error', serverRefreshError: reload.message }
                : prev,
            );
          }
        }}
        onExactReplay={async (cmd) => {
          await executeWorkApplyCommand(
            cmd,
            pendingOp?.actionLabel ?? getWorkActionLabel(cmd.action),
            pendingOp?.targetSummary ?? cmd.sale,
            true,
          );
        }}
        onDiscardPending={() => {
          setPendingOp(null);
          setWorkModalError(null);
          setActionError(null);
        }}
      />

      {actionError ? (
        <div
          role="alert"
          data-testid="production-action-error"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--tag-danger-ink)]"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="font-bold underline"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      {needsFreshWorkStatus(pendingOp) ? (
        <p role="status">Última información conocida sin confirmar. Indicadores y operaciones ocultos hasta consultar el estado vigente.</p>
      ) : (<>
      {evalState.needsPrepareInApprovalView ? (
        <section
          aria-label="Aviso de preparación pendiente en aprobación"
          data-testid="production-prepare-handoff-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[9px] border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs text-[var(--accent-soft-ink)]"
        >
          <div>
            <p className="font-bold">
              Unidades en espera de preparación ({evalState.pendingPrepareCount} PENDING · liberadas{' '}
              {evalState.releasedTotal}/{evalState.eligibleTotal})
            </p>
            <p className="text-[11px] opacity-90">
              Toda pieza PENDING (incluidas reposiciones creadas tras REPLACE) debe recibir PREPARE en
              Aprobación y preparación antes de poder iniciar en taller (START).
            </p>
          </div>
          <Link
            href={approvalHref}
            data-testid="production-go-prepare-link"
            className="inline-flex min-h-[38px] items-center rounded-[7px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
          >
            Ir a Aprobación y preparación (PREPARE)
          </Link>
        </section>
      ) : null}

      {/* 5 KPIs globales calculados sobre el agregado completo de la venta (no la página visible) */}
      <section
        aria-label="Indicadores globales de producción de toda la venta"
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Autorización y etapa
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {stageMeta ? <CompactTag label={stageMeta.label} tone={stageMeta.tone} showDot /> : null}
            {approvalMeta ? <CompactTag label={approvalMeta.label} tone={approvalMeta.tone} /> : null}
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
            workStatus v{workStatus?.version ?? '—'} ·{' '}
            {workStatus?.canWork ? 'canWork=true' : 'canWork=false'}
            {commercialMeta ? ` · ${commercialMeta.label}` : ''}
          </p>
        </div>

        <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Unidades liberadas
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--lumaes-petroleum)]">
            {formatBoardCount(evalState.releasedTotal)} / {formatBoardCount(evalState.eligibleTotal)}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Aprobadas: {formatBoardCount(evalState.approvedTotal)} · Completas:{' '}
            {formatBoardCount(workStatus?.summary.complete ?? 0)}
          </p>
        </div>

        <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Calidad aprobada (global)
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--lumaes-petroleum)]">
            {formatBoardCount(evalState.qualityApprovedCount)} /{' '}
            {formatBoardCount(evalState.eligibleTotal)}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {evalState.pendingVerifyCount > 0
              ? `ENGRAVED sin verificar: ${evalState.pendingVerifyCount} (requieren VERIFY)`
              : workStatus?.completed
                ? 'Cierre completado (COMPLETED)'
                : 'Sin pendientes ENGRAVED'}
          </p>
        </div>

        <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Incidencias (abiertas vs históricas)
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--lumaes-petroleum)]">
            {formatBoardCount(evalState.activeIncidentCount)}{' '}
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              abierta(s) · {formatBoardCount(evalState.historicalIncidentCount)} acumuladas
            </span>
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Abiertas = estado INCIDENT actual · acumuladas = histórico de eventos
          </p>
        </div>

        <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Intentos físicos
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--lumaes-petroleum)]">
            {formatBoardCount(evalState.attemptsTotal)}{' '}
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              (+{formatBoardCount(evalState.additionalAttempts)} adicionales)
            </span>
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Reposiciones tras incidencias conservando cantidad comercial
          </p>
        </div>
      </section>

      {/* Panel principal de 3 columnas adaptables */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Columna izquierda: Liberaciones (actual vs históricas) y Líneas autorizadas */}
        <div className="min-w-0 space-y-4 lg:col-span-5 xl:col-span-3">
          {/* Selector de Liberaciones */}
          <section
            aria-label="Liberaciones de la venta"
            data-testid="production-releases-panel"
            className="space-y-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                Liberaciones ({workReleases?.total ?? 0})
              </h2>
              {workReleases && workReleases.total > workReleases.size ? (
                <div className="flex items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    disabled={relPage <= 1 || isLoading}
                    onClick={() => {
                      const p = Math.max(1, relPage - 1);
                      setRelPage(p);
                      relPageRef.current = p;
                      void loadProductionWorkspace({ relPage: p });
                    }}
                    className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 disabled:opacity-40"
                  >
                    ‹
                  </button>
                  <span>
                    {relPage}/{Math.max(1, Math.ceil(workReleases.total / workReleases.size))}
                  </span>
                  <button
                    type="button"
                    disabled={
                      relPage >= Math.ceil(workReleases.total / workReleases.size) || isLoading
                    }
                    onClick={() => {
                      const p = relPage + 1;
                      setRelPage(p);
                      relPageRef.current = p;
                      void loadProductionWorkspace({ relPage: p });
                    }}
                    className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 disabled:opacity-40"
                  >
                    ›
                  </button>
                </div>
              ) : null}
            </div>

            {workReleases && workReleases.rows.length > 0 ? (
              <ul className="space-y-2">
                {workReleases.rows.map((rel) => {
                  const isSelected = selectedRelease?.id === rel.id;
                  const relBadge = classifyReleaseHistoryBadge(rel, workStatus);
                  return (
                    <li key={rel.id}>
                      <button
                        type="button"
                        data-testid={`release-selector-${rel.version}`}
                        aria-pressed={isSelected}
                        onClick={() => handleSelectRelease(rel)}
                        className={`w-full rounded-[8px] border p-2.5 text-left text-xs transition ${
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-bold">Liberación v{rel.version}</span>
                          <CompactTag label={relBadge.label} tone={relBadge.tone} />
                        </div>
                        <p className="mt-1 text-[11px] opacity-85">
                          {formatMexicoDateTime(rel.created, '—')} · latest:{' '}
                          {rel.latest ? 'Sí' : 'No'} · current: {rel.current ? 'Sí' : 'No'}
                        </p>
                        {rel.stops.length > 0 || rel.reasons.length > 0 ? (
                          <p className="mt-1 text-[11px] opacity-90">
                            {[...rel.reasons, ...rel.stops]
                              .filter((v, i, arr) => arr.indexOf(v) === i)
                              .map((r) => formatWorkStopOrReason(r))
                              .join(' · ')}
                          </p>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-[7px] border border-dashed border-[var(--border-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                Esta venta aún no tiene liberaciones emitidas en workReleases. Puedes revisar o liberar en{' '}
                <Link
                  href={approvalHref}
                  className="font-semibold text-[var(--accent-text)] underline"
                >
                  Aprobación y preparación
                </Link>
                .
              </p>
            )}
          </section>

          {/* Líneas de la liberación seleccionada y consulta por UUID de revisión */}
          <section
            aria-label="Líneas autorizadas de la liberación"
            className="space-y-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                Líneas de la liberación ({visibleLines.length})
              </h2>
              {evalState.isHistoricalReleaseSelected ? (
                <CompactTag label="Solo lectura" tone="neutral" />
              ) : null}
            </div>

            {visibleLines.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Sin líneas elegibles liberadas todavía.
              </p>
            ) : (
              <ul className="space-y-2">
                {visibleLines.map((ln, idx) => {
                  const active = selectedLine?.line === ln.line;
                  const assessLine = assessmentLinesByUuid[ln.line];
                  return (
                    <li key={ln.line}>
                      <div
                        className={`rounded-[8px] border p-2.5 text-xs ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectLine(ln.line)}
                          className="w-full text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">{describeLineShort(ln, idx)}</span>
                            <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                              {ln.eligible} pzas
                            </span>
                          </div>
                          <p className="mt-0.5 break-all text-[11px] opacity-85">
                            Req. v{ln.requirementVersion ?? '—'} · rev. instrucciones{' '}
                            {ln.instructions ? `${ln.instructions.slice(0, 8)}…` : 'ausente'}
                            {assessLine?.ruleVersion ? ` · regla v${assessLine.ruleVersion}` : ''}
                          </p>
                        </button>
                        {active && selectedRelease && ln.instructions ? (
                          <div className="mt-2 border-t border-current/15 pt-2">
                            <button
                              type="button"
                              disabled={revisionLoadingKey === activeRevisionKey}
                              data-testid="consult-authorized-revision-btn"
                              onClick={() => void handleFetchAuthorizedRevision()}
                              className="inline-flex min-h-[34px] w-full items-center justify-center rounded-[6px] border border-current/30 bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
                            >
                              {revisionLoadingKey === activeRevisionKey
                                ? 'Buscando revisión autorizada…'
                                : 'Consultar grupos y revisión autorizada (pieceHistory)'}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {selectedRelease ? (
              <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px] text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)]">
                  Resumen de liberación seleccionada
                </p>
                <p className="mt-0.5">{classifyReleaseHistoryBadge(selectedRelease, workStatus).note}</p>
                <p className="mt-1 break-all">
                  ID liberación: {selectedRelease.id} · Aprobación: {selectedRelease.approval}
                </p>
              </div>
            ) : null}
          </section>
        </div>

        {/* Columna central: Distribución física, tramo histórico o unidades vigentes, grupos y detalle de pieza */}
        <div className="min-w-0 space-y-4 lg:col-span-7 xl:col-span-5">
          {/* Modo solo lectura cuando se consulta liberación histórica */}
          {evalState.isHistoricalReleaseSelected && selectedRelease ? (
            <section
              role="region"
              data-testid="historical-release-readonly-banner"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs"
            >
              <div className="space-y-0.5">
                <p className="font-bold text-[var(--lumaes-petroleum)]">
                  Modo consulta histórica (readOnly=true · Liberación v{selectedRelease.version})
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {classifyReleaseHistoryBadge(selectedRelease, workStatus).note}
                </p>
              </div>
              {workReleases?.rows.some((r) => r.current || (r.latest && !r.reasons.includes('SUPERSEDED'))) ? (
                <button
                  type="button"
                  onClick={() => {
                    const currentRel =
                      workReleases.rows.find((r) => r.current) ??
                      workReleases.rows.find((r) => r.latest && !r.reasons.includes('SUPERSEDED'));
                    if (currentRel) handleSelectRelease(currentRel);
                  }}
                  className="inline-flex min-h-[36px] items-center rounded-[6px] bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-ink)]"
                >
                  Volver a liberación vigente
                </button>
              ) : null}
            </section>
          ) : null}

          {/* Distribución de estados físicos */}
          <section
            aria-label="Distribución por estado físico"
            className="space-y-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                {evalState.isHistoricalReleaseSelected
                  ? `Conteo físico del tramo [${releaseUnitsData?.from ?? 1}–${releaseUnitsData?.to ?? selectedLine?.eligible ?? 1}]`
                  : 'Distribución global de la liberación vigente'}
              </h2>
              <span className="text-[11px] text-[var(--text-secondary)]">
                Total en alcance:{' '}
                {evalState.isHistoricalReleaseSelected
                  ? (releaseUnitsData?.total ?? '—')
                  : evalState.eligibleTotal}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:grid-cols-3">
              {PRODUCTION_ACTIVE_UNIT_STATES.map((st) => {
                const count = statesForBars[st] ?? 0;
                const meta = getBoardUnitStateMeta(st);
                const pct = Math.round((count / barDenominator) * 100);
                return (
                  <div
                    key={st}
                    className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <CompactTag label={meta.label} tone={meta.tone} />
                      <span className="font-bold text-[var(--text-primary)]">{count}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Selector de tramo histórico (cuando solo lectura) vs filtros/rangos/grupos (cuando vigente) */}
          {selectedLine ? (
            evalState.isHistoricalReleaseSelected ? (
              <section
                aria-label="Filtro de tramo en releaseUnits histórico"
                className="space-y-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                    Tramo de consulta histórica (releaseUnits)
                  </h2>
                  {appliedInterval ? (
                    <CompactTag
                      label={`Tramo ${appliedInterval.from}–${appliedInterval.to}`}
                      tone="info"
                    />
                  ) : (
                    <CompactTag label="Línea completa" tone="neutral" />
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Indica ambos límites (<code className="font-mono">from</code> y{' '}
                  <code className="font-mono">to</code>) para acotar un tramo o deja ambos vacíos
                  para consultar la línea completa ({selectedLine.eligible} pzas).
                </p>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="space-y-1 text-xs">
                    <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Pieza desde (from)
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      data-testid="release-interval-from"
                      value={intervalFromInput}
                      onChange={(e) => {
                        setIntervalFromInput(e.target.value);
                        setIntervalInputError(null);
                      }}
                      placeholder="1"
                      className="w-24 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Pieza hasta (to)
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      data-testid="release-interval-to"
                      value={intervalToInput}
                      onChange={(e) => {
                        setIntervalToInput(e.target.value);
                        setIntervalInputError(null);
                      }}
                      placeholder={String(selectedLine.eligible)}
                      className="w-24 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                  </label>
                  <button
                    type="button"
                    data-testid="apply-release-interval-btn"
                    onClick={() => {
                      const parsed = parseReleaseIntervalInputs(
                        intervalFromInput,
                        intervalToInput,
                        selectedLine.eligible,
                      );
                      if (!parsed.ok) {
                        setIntervalInputError(parsed.message);
                        return;
                      }
                      setIntervalInputError(null);
                      setUnitsPage(1);
                      setAppliedInterval(parsed.interval);
                    }}
                    className="inline-flex min-h-[34px] items-center rounded-[6px] bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-ink)]"
                  >
                    Consultar tramo
                  </button>
                  <button
                    type="button"
                    data-testid="reset-release-interval-btn"
                    onClick={() => {
                      setIntervalFromInput('');
                      setIntervalToInput('');
                      setIntervalInputError(null);
                      setUnitsPage(1);
                      setAppliedInterval(null);
                    }}
                    className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Línea completa
                  </button>
                </div>
                {intervalInputError ? (
                  <p role="alert" className="text-[11px] font-medium text-[var(--alert-danger-text)]">
                    {intervalInputError}
                  </p>
                ) : null}
              </section>
            ) : (
              <section
                aria-label="Selección de piezas y rangos para taller"
                className="space-y-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                    Selección de piezas y rangos (lote sobre 1 línea)
                  </h2>
                  {parsedBatchSelection.ok && parsedBatchSelection.count > 0 ? (
                    <CompactTag
                      label={`${parsedBatchSelection.count} seleccionada(s)`}
                      tone="info"
                    />
                  ) : null}
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <label className="min-w-[200px] flex-1 space-y-1 text-xs">
                    <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Rangos manuales (p. ej. 1-5, 9-10 · máx. 200 intervalos / 4096 B)
                    </span>
                    <input
                      type="text"
                      data-testid="production-manual-ranges"
                      value={manualRangesText}
                      onChange={(e) => setManualRangesText(e.target.value)}
                      placeholder="Ej. 1-5, 9-10"
                      className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setManualRangesText('')}
                    className="inline-flex min-h-[36px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Limpiar selección
                  </button>
                </div>

                {parsedBatchSelection.error ? (
                  <p role="alert" className="text-[11px] font-medium text-[var(--alert-danger-text)]">
                    {parsedBatchSelection.error}
                  </p>
                ) : parsedBatchSelection.ok && parsedBatchSelection.ranges.length > 0 ? (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Rangos normalizados: {formatRangesListCompact(parsedBatchSelection.ranges)} (
                    {parsedBatchSelection.count} unidad
                    {parsedBatchSelection.count === 1 ? '' : 'es'})
                  </p>
                ) : null}

                {evalState.canMutatePhysical && unitsData ? (
                  <div className="flex flex-wrap gap-1.5">
                    {(['PREPARED', 'IN_PROGRESS', 'ENGRAVED', 'INCIDENT'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        data-testid={`quick-select-${st}`}
                        onClick={() => selectVisibleUnitsInState(st)}
                        className="inline-flex min-h-[30px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                      >
                        Visibles {getBoardUnitStateMeta(st).label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </section>
            )
          ) : null}

          {/* Consulta explícita de revisión autorizada lines[i].instructions */}
          {(activeRevisionData || revisionError || revisionLoadingKey === activeRevisionKey) &&
          selectedLine ? (
            <section
              aria-label="Revisión de instrucciones autorizada de la liberación"
              data-testid="authorized-revision-card"
              className="space-y-2.5 rounded-[10px] border border-[var(--accent)] bg-[var(--bg-surface)] p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                  Revisión autorizada (lines[].instructions
                  {activeRevisionData ? ` · v${activeRevisionData.expectedVersion}` : ''})
                </h2>
                <CompactTag
                  label={
                    activeRevisionData
                      ? activeRevisionData.readResponse.outcome === 'OK'
                        ? `pieceRead OK · v${activeRevisionData.expectedVersion}`
                        : activeRevisionData.readResponse.outcome
                      : 'Consultando…'
                  }
                  tone={
                    activeRevisionData?.readResponse.outcome === 'OK' ? 'success' : 'warning'
                  }
                />
              </div>

              {revisionError ? (
                <p role="alert" className="text-[11px] text-[var(--alert-danger-text)]">
                  {revisionError}
                </p>
              ) : activeRevisionData ? (
                <div className="space-y-2 text-[11px]">
                  <p className="break-all text-[var(--text-secondary)]">
                    UUID instrucciones: {activeRevisionData.instructionsId} · actor:{' '}
                    {activeRevisionData.matchedMeta.actor} ·{' '}
                    {activeRevisionData.matchedMeta.item}
                    {activeRevisionData.matchedMeta.variation
                      ? ` / ${activeRevisionData.matchedMeta.variation}`
                      : ''}
                  </p>
                  {activeRevisionData.readResponse.outcome === 'OK' ? (
                    <>
                      <p className="text-[var(--text-secondary)]">
                        Motivo de revisión: {activeRevisionData.readResponse.reason || '—'}
                      </p>

                      {renderFieldsChips(activeRevisionData.readResponse.plan.common).length > 0 ? (
                        <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            Compartido de la revisión:{' '}
                          </span>
                          <span className="text-[var(--text-secondary)]">
                            {renderFieldsChips(activeRevisionData.readResponse.plan.common).join(
                              ' · ',
                            )}
                          </span>
                        </div>
                      ) : null}

                      {activeRevisionData.groups.length > 0 ? (
                        <div className="space-y-1">
                          <p className="font-semibold text-[var(--text-primary)]">
                            Grupos declarados en esta revisión ({activeRevisionData.groups.length}):
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {activeRevisionData.groups.map(
                              (grp: NonNullable<PiecePlan['groups']>[number]) => (
                                <div
                                  key={`${grp.from}-${grp.to}`}
                                  className="flex items-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1"
                                >
                                  <span className="font-medium text-[var(--text-primary)]">
                                    Piezas {grp.from}–{grp.to}
                                    {renderFieldsChips(grp.fields).length > 0
                                      ? ` (${renderFieldsChips(grp.fields).join(', ')})`
                                      : ''}
                                  </span>
                                  {!evalState.isHistoricalReleaseSelected &&
                                  evalState.canMutatePhysical ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setManualRangesText(`${grp.from}-${grp.to}`)
                                      }
                                      className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-ink)]"
                                    >
                                      Seleccionar grupo
                                    </button>
                                  ) : null}
                                </div>
                              ),
                            )}
                          </div>
                        </div>
                      ) : (
                        <p className="text-[var(--text-secondary)]">
                          Sin grupos explícitos en esta revisión autorizada.
                        </p>
                      )}

                      {activeRevisionData.readResponse.effective ? (
                        <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
                          <p className="font-semibold text-[var(--text-primary)]">
                            Composición efectiva pieza #{activeRevisionData.readResponse.effective.piece}
                          </p>
                          <ul className="mt-1 space-y-0.5 text-[var(--text-secondary)]">
                            {PIECE_FIELD_KEYS.filter(
                              (k) =>
                                activeRevisionData.readResponse.outcome === 'OK' &&
                                activeRevisionData.readResponse.effective?.fields[k] !== undefined,
                            ).map((k) => {
                              const eff =
                                activeRevisionData.readResponse.outcome === 'OK'
                                  ? activeRevisionData.readResponse.effective
                                  : undefined;
                              return (
                                <li key={k}>
                                  {getPieceFieldLabel(k)}:{' '}
                                  <strong className="text-[var(--text-primary)]">
                                    {eff?.fields[k]}
                                  </strong>{' '}
                                  ({getFieldOriginLabel(eff?.origin[k] ?? 'empty')})
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <p className="text-[var(--text-secondary)]">
                      El servidor reportó estado de lectura no disponible (outcome={' '}
                      {activeRevisionData.readResponse.outcome}).
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Recorriendo pieceHistory para ubicar la revisión exacta de esta liberación…
                </p>
              )}
            </section>
          ) : null}

          {/* Grid y tabla de unidades con filtro explícito de página */}
          {selectedLine ? (
            <section
              aria-label="Unidades de la línea seleccionada"
              data-testid="production-units-panel"
              className="space-y-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                    Unidades ({activeTotalUnits} en{' '}
                    {evalState.isHistoricalReleaseSelected ? 'alcance histórico' : 'línea'})
                  </h2>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Página {unitsPage} de {activeTotalPages} ({activeRows.length} visibles)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[var(--text-secondary)]">Tamaño:</span>
                    <select
                      aria-label="Tamaño de página de unidades"
                      value={unitsSize}
                      onChange={(e) => {
                        setUnitsSize(Number(e.target.value) as PieceUnitsPageSize);
                        setUnitsPage(1);
                      }}
                      className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    >
                      {PIECE_UNITS_PAGE_SIZES.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex min-w-0 max-w-full items-center gap-1.5">
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      Filtro en página:
                    </span>
                    <select
                      aria-label="Filtro visual solo sobre la página actual"
                      data-testid="production-page-filter"
                      value={pageUnitFilter}
                      onChange={(e) => setPageUnitFilter(e.target.value as ProductionPageUnitFilter)}
                      className="min-w-0 max-w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs"
                    >
                      <option value="ALL">Todas en página</option>
                      {PRODUCTION_ACTIVE_UNIT_STATES.map((st) => (
                        <option key={st} value={st}>
                          {getBoardUnitStateMeta(st).label}
                        </option>
                      ))}
                      <option value="INCIDENTS_OPEN_OR_HIST">Con incidencias (&gt;0)</option>
                      <option value="VERIFIED_ONLY">Verificadas</option>
                      <option value="UNVERIFIED_ONLY">ENGRAVED sin verificar</option>
                    </select>
                  </label>
                </div>
              </div>

              {pageUnitFilter !== 'ALL' ? (
                <p
                  data-testid="page-filter-scope-note"
                  className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]"
                >
                  Filtro aplicado{' '}
                  <strong>solo sobre las {activeRows.length} piezas de esta página</strong> (
                  {filteredVisibleRows.length} coincidencia(s)). No filtra ni oculta piezas de otras
                  páginas en el servidor.
                </p>
              ) : null}

              {unitsError ? (
                <div
                  role="alert"
                  className="rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-2.5 text-xs text-[var(--tag-danger-ink)]"
                >
                  {unitsError}
                </div>
              ) : null}

              {unitsLoading ? (
                <p className="py-4 text-center text-xs text-[var(--text-secondary)]">
                  Cargando unidades…
                </p>
              ) : filteredVisibleRows.length === 0 ? (
                <p className="rounded-[7px] border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-secondary)]">
                  {activeRows.length === 0
                    ? 'No hay unidades devueltas para esta selección.'
                    : 'Ninguna pieza de esta página coincide con el filtro local seleccionado.'}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-5">
                  {filteredVisibleRows.map((unit) => {
                    const isChecked =
                      !evalState.isHistoricalReleaseSelected &&
                      parsedBatchSelection.ok &&
                      isOrdinalInRanges(parsedBatchSelection.ranges, unit.piece);
                    const isInspected = inspectedUnitRow?.piece === unit.piece;
                    const unitMeta = getBoardUnitStateMeta(unit.effective);

                    return (
                      <div
                        key={unit.piece}
                        data-testid={`unit-tile-${unit.piece}`}
                        className={`rounded-[7px] border p-2 text-[11px] transition ${renderUnitStateToneClasses(
                          unit.effective,
                          isChecked || isInspected,
                        )}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => setInspectedOrdinal(unit.piece)}
                            className="font-bold hover:underline"
                          >
                            #{unit.piece}
                          </button>
                          {!evalState.isHistoricalReleaseSelected && evalState.canMutatePhysical ? (
                            <input
                              type="checkbox"
                              aria-label={`Seleccionar pieza #${unit.piece}`}
                              data-testid={`unit-checkbox-${unit.piece}`}
                              checked={isChecked}
                              onChange={() => {
                                const toggled = toggleOrdinalInRanges(
                                  parsedBatchSelection.ok ? parsedBatchSelection.ranges : [],
                                  unit.piece,
                                  selectedLine.eligible,
                                );
                                setManualRangesText(formatRangesToInputText(toggled));
                              }}
                              className="h-3.5 w-3.5 accent-[var(--accent)]"
                            />
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectedOrdinal(unit.piece)}
                          className="mt-1 block w-full text-left"
                        >
                          <span className="block truncate font-semibold">{unitMeta.label}</span>
                          {unit.state !== unit.effective ? (
                            <span className="block truncate text-[10px] opacity-85">
                              Fís: {getBoardUnitStateMeta(unit.state).label}
                            </span>
                          ) : null}
                          <span className="block text-[10px] opacity-80">
                            Int. {unit.attempt}
                            {unit.incidents > 0 ? ` · ${unit.incidents} inc.` : ''}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Paginación de unidades */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-xs">
                <button
                  type="button"
                  data-testid="units-prev-page"
                  disabled={unitsPage <= 1 || unitsLoading}
                  onClick={() => setUnitsPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-semibold text-[var(--text-primary)] disabled:opacity-40"
                >
                  Anterior
                </button>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Página {unitsPage} de {activeTotalPages}
                </span>
                <button
                  type="button"
                  data-testid="units-next-page"
                  disabled={unitsPage >= activeTotalPages || unitsLoading}
                  onClick={() => setUnitsPage((p) => Math.min(activeTotalPages, p + 1))}
                  className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-semibold text-[var(--text-primary)] disabled:opacity-40"
                >
                  Siguiente
                </button>
              </div>

              {/* Detalle de unidad inspeccionada */}
              {inspectedUnitRow ? (
                <div
                  data-testid="inspected-unit-detail"
                  className="space-y-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[var(--lumaes-petroleum)]">
                      Detalle pieza #{inspectedUnitRow.piece}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CompactTag
                        label={getBoardUnitStateMeta(inspectedUnitRow.effective).label}
                        tone={getBoardUnitStateMeta(inspectedUnitRow.effective).tone}
                      />
                      {selectedLine.instructions ? (
                        <button
                          type="button"
                          disabled={revisionLoadingKey === activeRevisionKey}
                          onClick={() =>
                            void handleFetchAuthorizedRevision(inspectedUnitRow.piece)
                          }
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                        >
                          Ver instrucción en revisión autorizada
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)] sm:grid-cols-3">
                    <span>Físico: {inspectedUnitRow.state}</span>
                    <span>Efectivo: {inspectedUnitRow.effective}</span>
                    <span>Intento: #{inspectedUnitRow.attempt}</span>
                    <span>Incidencias históricas: {inspectedUnitRow.incidents}</span>
                    {isReleaseUnitRow(inspectedUnitRow) ? (
                      <>
                        <span>
                          Verificada: {inspectedUnitRow.verified ? 'Sí' : 'No'}
                        </span>
                        <span>
                          Último evento: {getWorkActionLabel(inspectedUnitRow.last)} (
                          {formatMexicoDateTime(inspectedUnitRow.lastAt, '—')})
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        {/* Columna derecha: Transiciones físicas, calidad, cierre/suspensión e historial */}
        <div className="min-w-0 space-y-4 lg:col-span-12 xl:col-span-4">
          {evalState.isHistoricalReleaseSelected ? (
            <section
              aria-label="Acciones bloqueadas en liberación histórica"
              data-testid="historical-write-disabled-panel"
              className="space-y-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs"
            >
              <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                Acciones físicas deshabilitadas
              </h2>
              <p className="text-[var(--text-secondary)]">
                Las liberaciones históricas solo permiten consulta mediante{' '}
                <code className="font-mono">releaseUnits</code> (
                <code className="font-mono">readOnly=true</code>). Cambia a la liberación vigente
                para registrar avances físicos, incidencias, reposiciones o cierre.
              </p>
            </section>
          ) : (
            <section
              aria-label="Controles de taller, calidad, incidencias y cierre"
              data-testid="production-actions-panel"
              className="space-y-3.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs"
            >
              <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                Transiciones físicas y control de calidad
              </h2>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Flujo de taller (requiere selección en 1 línea)
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
                  <button
                    type="button"
                    data-testid="action-btn-START"
                    disabled={workBusy || isLoading || !evalState.canMutatePhysical || !selectedLine}
                    onClick={() => handleOpenBatchModal('START')}
                    className="flex min-h-[42px] min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-left font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45"
                  >
                    <span>Iniciar taller (START)</span>
                    <span className="text-right text-[10px] font-normal text-[var(--text-secondary)]">
                      PREPARED → IN_PROGRESS
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="action-btn-ENGRAVE"
                    disabled={workBusy || isLoading || !evalState.canMutatePhysical || !selectedLine}
                    onClick={() => handleOpenBatchModal('ENGRAVE')}
                    className="flex min-h-[42px] min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-left font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45"
                  >
                    <span>Registrar grabado (ENGRAVE)</span>
                    <span className="text-right text-[10px] font-normal text-[var(--text-secondary)]">
                      IN_PROGRESS → ENGRAVED
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="action-btn-VERIFY"
                    disabled={workBusy || isLoading || !evalState.canMutatePhysical || !selectedLine}
                    onClick={() => handleOpenBatchModal('VERIFY')}
                    className="flex min-h-[42px] min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-[7px] bg-[var(--accent)] px-3 py-1.5 text-left font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-45"
                  >
                    <span>Aprobar calidad (VERIFY)</span>
                    <span className="text-right text-[10px] font-normal opacity-90">
                      ENGRAVED → QUALITY_APPROVED
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Control de fallas, incidencias y reposiciones
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
                  <button
                    type="button"
                    data-testid="action-btn-FAIL"
                    disabled={workBusy || isLoading || !evalState.canMutatePhysical || !selectedLine}
                    onClick={() => handleOpenBatchModal('FAIL')}
                    className="flex min-h-[40px] min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-3 py-1.5 text-left font-semibold text-[var(--tag-danger-ink)] disabled:opacity-45"
                  >
                    <span>Falla de calidad (FAIL)</span>
                    <span className="text-right text-[10px] font-normal">
                      ENGRAVED → INCIDENT
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="action-btn-INCIDENT"
                    disabled={workBusy || isLoading || !evalState.canMutatePhysical || !selectedLine}
                    onClick={() => handleOpenBatchModal('INCIDENT')}
                    className="flex min-h-[40px] min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-[7px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] px-3 py-1.5 text-left font-semibold text-[var(--tag-warning-ink)] disabled:opacity-45"
                  >
                    <span>Reportar incidencia (INCIDENT)</span>
                    <span className="text-right text-[10px] font-normal">
                      motivo cerrado
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="action-btn-REPLACE"
                    disabled={workBusy || isLoading || !evalState.canMutatePhysical || !selectedLine}
                    onClick={() => handleOpenBatchModal('REPLACE')}
                    className="flex min-h-[40px] min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-left font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45"
                  >
                    <span>Reponer pieza (REPLACE)</span>
                    <span className="text-right text-[10px] font-normal text-[var(--text-secondary)]">
                      INCIDENT → PENDING (+1)
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Operaciones sobre liberación completa
                </p>
                <button
                  type="button"
                  data-testid="action-btn-FINISH"
                  disabled={workBusy || isLoading || !evalState.canFinish || !workStatus}
                  onClick={() => {
                    if (!workStatus) return;
                    setWorkModalError(null);
                    setProductionModal({
                      kind: 'whole_finish',
                      action: 'FINISH',
                      sale,
                      expectedVersion: workStatus.version,
                      fingerprint: workStatus.fingerprint,
                      requestUuid: generateCatalogRequestUuid(),
                      eligibleTotal: evalState.eligibleTotal,
                      releasedTotal: evalState.releasedTotal,
                      qualityApprovedCount: evalState.qualityApprovedCount,
                    });
                  }}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-45"
                >
                  Finalizar trabajo completo (FINISH)
                </button>

                {!evalState.canFinish && evalState.finishBlockers.length > 0 ? (
                  <ul
                    data-testid="finish-blockers-list"
                    className="space-y-0.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px] text-[var(--text-secondary)]"
                  >
                    <li className="font-semibold text-[var(--text-primary)]">
                      Motivos por los que FINISH sigue bloqueado:
                    </li>
                    {evalState.finishBlockers.map((msg) => (
                      <li key={msg}>• {msg}</li>
                    ))}
                  </ul>
                ) : null}

                <button
                  type="button"
                  data-testid="action-btn-SUSPEND"
                  disabled={workBusy || isLoading || !evalState.canSuspend || !workStatus}
                  onClick={() => {
                    if (!workStatus) return;
                    setWorkModalError(null);
                    setProductionModal({
                      kind: 'whole_suspend',
                      action: 'SUSPEND',
                      sale,
                      expectedVersion: workStatus.version,
                      fingerprint: workStatus.fingerprint,
                      requestUuid: generateCatalogRequestUuid(),
                    });
                  }}
                  className="inline-flex min-h-[38px] w-full items-center justify-center rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--alert-danger-text)] disabled:opacity-45"
                >
                  Suspender liberación vigente (SUSPEND)
                </button>
              </div>
            </section>
          )}

          {/* Historial de trabajo completo de la venta (claramente etiquetado) */}
          <section
            aria-label="Historial de eventos de toda la venta"
            data-testid="production-history-panel"
            className="space-y-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--lumaes-petroleum)]">
                  Historial de trabajo (toda la venta)
                </h2>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {workHistory?.total ?? 0} evento(s)
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Eventos persistidos de aprobación, liberación, taller, calidad, incidencias, reposiciones y cierre de toda la venta.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex-1">
                <span className="sr-only">Filtrar historial por acción</span>
                <select
                  aria-label="Filtrar historial por acción"
                  data-testid="production-history-filter"
                  value={histFilter}
                  disabled={histLoading}
                  onChange={(e) => {
                    const nextAct = e.target.value as WorkHistoryActionFilter;
                    setHistFilter(nextAct);
                    setHistPage(1);
                    histFilterRef.current = nextAct;
                    histPageRef.current = 1;
                    void loadHistoryStandalone(1, nextAct);
                  }}
                  className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">Todas las acciones</option>
                  {WORK_HISTORY_ACTIONS.map((act) => (
                    <option key={act} value={act}>
                      {getWorkActionLabel(act)} ({act})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {histError ? (
              <p role="alert" className="text-[11px] text-[var(--alert-danger-text)]">
                {histError}
              </p>
            ) : null}

            {histLoading ? (
              <p className="py-3 text-center text-[11px] text-[var(--text-secondary)]">
                Consultando historial…
              </p>
            ) : workHistory && workHistory.rows.length > 0 ? (
              <ul className="space-y-2">
                {workHistory.rows.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-bold text-[var(--text-primary)]">
                        {getWorkActionLabel(ev.action)} · #{ev.version}
                      </span>
                      <span className="text-[10px] text-[var(--text-secondary)]">
                        {formatMexicoDateTime(ev.created, '—')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[var(--text-secondary)]">
                      Motivo: {getWorkProblemReasonLabel(ev.reason)} ({ev.reason}) · Actor:{' '}
                      {sanitizeProductionDisplay(ev.actor)}
                    </p>
                    {ev.details.ranges && ev.details.ranges.length > 0 ? (
                      <p className="mt-0.5 text-[var(--text-secondary)]">
                        Rangos: {formatRangesListCompact(ev.details.ranges)} (
                        {ev.details.count ?? '—'} pzas)
                      </p>
                    ) : null}
                    {ev.details.before && ev.details.before.length > 0 ? (
                      <p className="mt-0.5 text-[var(--text-secondary)]">
                        Previo:{' '}
                        {ev.details.before
                          .map((b) => `#${b.from}–${b.to} (${b.state} · int.${b.attempt})`)
                          .join(', ')}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[7px] border border-dashed border-[var(--border-subtle)] p-3 text-center text-[11px] text-[var(--text-secondary)]">
                Sin eventos registrados para este filtro.
              </p>
            )}

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[11px]">
              <button
                type="button"
                disabled={histPage <= 1 || histLoading}
                onClick={() => {
                  const p = Math.max(1, histPage - 1);
                  setHistPage(p);
                  histPageRef.current = p;
                  void loadHistoryStandalone(p, histFilter);
                }}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 font-semibold disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="text-[var(--text-secondary)]">
                Página {histPage} de {histTotalPages}
              </span>
              <button
                type="button"
                disabled={histPage >= histTotalPages || histLoading}
                onClick={() => {
                  const p = Math.min(histTotalPages, histPage + 1);
                  setHistPage(p);
                  histPageRef.current = p;
                  void loadHistoryStandalone(p, histFilter);
                }}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 font-semibold disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </section>
        </div>
      </div>

      <ProductionActionConfirmDialog
        request={productionModal}
        busy={workBusy}
        error={workModalError}
        onClose={() => {
          if (!workBusy) {
            setProductionModal(null);
            setWorkModalError(null);
          }
        }}
        onConfirm={async (cmd, targetSummary) => {
          await executeWorkApplyCommand(cmd, getWorkActionLabel(cmd.action), targetSummary, false);
        }}
      />
    </>)}
    </div>
  );
}
