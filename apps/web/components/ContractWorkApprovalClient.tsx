'use client';
import { needsFreshWorkStatus } from '../lib/work-approval-contract';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATALOG_MAX_BODY_BYTES,
  generateCatalogRequestUuid,
  measureUtf8Bytes,
  type CatalogClientError,
} from '../lib/catalog-contract';
import { formatMexicoDateTime } from '../lib/format';
import {
  buildBoardEditorHref,
  buildBoardOrderDetailHref,
  buildBoardPersonalizationHref,
  buildBoardProductionHref,
  formatBoardCount,
  getBoardApprovalMeta,
  getBoardAssessmentMeta,
  getBoardCommercialStatusMeta,
  getBoardReplyStateLabel,
  getBoardUnitStateMeta,
  getBoardWorkStageMeta,
  getCatalogClassMeta,
} from '../lib/personalization-board-contract';
import {
  formatAssessmentReasonLabel,
  getAssessmentStatusShortNote,
  getPieceFieldLabel,
  PIECE_UNITS_PAGE_SIZES,
  postAssessmentCurrentForEditor,
  postAssessmentHistory,
  postAssessmentPreview,
  postReplyContent,
  postReplyFiles,
  type AssessmentCurrentResponse,
  type AssessmentHistoryResponse,
  type AssessmentPreviewResponse,
  type PieceUnitsPageSize,
  type ReplyContentResponse,
  type ReplyFilesResponse,
} from '../lib/piece-editor-contract';
import {
  buildAssessmentSaveCommand,
  buildWorkApproveCommand,
  buildWorkPrepareCommand,
  buildWorkPrepareRangesFromOrdinals,
  buildWorkProblemCommand,
  buildWorkReleaseCommand,
  buildWorkReviewCommand,
  evaluateApprovalWorkflowEligibility,
  formatRangesListCompact,
  getWorkActionLabel,
  getWorkProblemReasonLabel,
  getWorkReviewResolutionMeta,
  parseWorkManualRangesText,
  postAssessmentSaveCommand,
  postWorkApplyCommand,
  postWorkHistory,
  postWorkMessages,
  postWorkReleases,
  postWorkStatus,
  postWorkUnits,
  WORK_HISTORY_ACTIONS,
  type PendingWorkOperation,
  type WorkApplyCommand,
  type WorkApplyResponse,
  type WorkHistoryActionFilter,
  type WorkHistoryResponse,
  type WorkMessagesResponse,
  type WorkProblemReason,
  type WorkReleasesResponse,
  type WorkReviewResolution,
  type WorkStatusResponse,
  type WorkUnitsResponse,
} from '../lib/work-approval-contract';
import { CompactTag } from './StatusBadges';
import {
  AssessmentSaveConfirmDialog,
  WorkActionConfirmDialog,
  WorkRecoveryAlertBanner,
  type WorkModalRequest,
} from './WorkApprovalDialogs';

export function ContractWorkApprovalClient({
  sale,
  backHref,
  boardQuery,
}: {
  sale: string;
  backHref: string;
  boardQuery?: string;
}) {
  const [workStatus, setWorkStatus] = useState<WorkStatusResponse | null>(null);
  const [preview, setPreview] = useState<AssessmentPreviewResponse | null>(null);
  const [currentAssessment, setCurrentAssessment] = useState<AssessmentCurrentResponse | null>(null);
  const [assessmentHistory, setAssessmentHistory] = useState<AssessmentHistoryResponse | null>(null);
  const [workMessages, setWorkMessages] = useState<WorkMessagesResponse | null>(null);
  const [workHistory, setWorkHistory] = useState<WorkHistoryResponse | null>(null);
  const [reviewHistory, setReviewHistory] = useState<WorkHistoryResponse | null>(null);
  const [workReleases, setWorkReleases] = useState<WorkReleasesResponse | null>(null);

  const [msgPage, setMsgPage] = useState<number>(1);
  const [histPage, setHistPage] = useState<number>(1);
  const [histFilter, setHistFilter] = useState<WorkHistoryActionFilter>('ALL');
  const [assessHistPage, setAssessHistPage] = useState<number>(1);
  const [showReviewHistory, setShowReviewHistory] = useState<boolean>(false);

  const [replyContentByNotice, setReplyContentByNotice] = useState<
    Record<string, ReplyContentResponse>
  >({});
  const [replyFilesByNotice, setReplyFilesByNotice] = useState<
    Record<string, ReplyFilesResponse>
  >({});
  const [noticeBusy, setNoticeBusy] = useState<string | null>(null);

  // Preparación de unidades (estrictamente acotada a 1 línea)
  const [selectedPrepLineUuid, setSelectedPrepLineUuid] = useState<string | null>(null);
  const [unitsPage, setUnitsPage] = useState<number>(1);
  const [unitsSize, setUnitsSize] = useState<PieceUnitsPageSize>(20);
  const [unitsData, setUnitsData] = useState<{
    line: string;
    data: WorkUnitsResponse;
  } | null>(null);
  const [unitsLoading, setUnitsLoading] = useState<boolean>(false);
  const [unitsError, setUnitsError] = useState<CatalogClientError | null>(null);
  const [selectedOrdinals, setSelectedOrdinals] = useState<number[]>([]);
  const [manualRangesText, setManualRangesText] = useState<string>('');
  const [prepInputMode, setPrepInputMode] = useState<'grid' | 'ranges'>('grid');

  // Estados transaccionales / idempotencia / recuperación en memoria únicamente
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fatalError, setFatalError] = useState<CatalogClientError | null>(null);
  const [actionError, setActionError] = useState<CatalogClientError | null>(null);
  const [assessOutagePending, setAssessOutagePending] = useState<boolean>(false);
  const [assessConflictMsg, setAssessConflictMsg] = useState<string | null>(null);
  const [showSaveAssessModal, setShowSaveAssessModal] = useState<boolean>(false);
  const [assessSaveBusy, setAssessSaveBusy] = useState<boolean>(false);

  const [workModal, setWorkModal] = useState<WorkModalRequest | null>(null);
  const [workBusy, setWorkBusy] = useState<boolean>(false);
  const [pendingOp, setPendingOp] = useState<PendingWorkOperation | null>(null);
  const [lastReceipt, setLastReceipt] = useState<WorkApplyResponse | null>(null);
  const [toastBanner, setToastBanner] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  const loadAbortRef = useRef<AbortController | null>(null);
  const unitsAbortRef = useRef<AbortController | null>(null);
  const loadSeqRef = useRef<number>(0);
  const unitsSeqRef = useRef<number>(0);

  const editorHref = useMemo(
    () => buildBoardEditorHref(sale, boardQuery, 'instrucciones'),
    [sale, boardQuery],
  );
  const approvalSelfHref = useMemo(
    () => buildBoardEditorHref(sale, boardQuery, 'aprobacion'),
    [sale, boardQuery],
  );
  const productionHref = useMemo(
    () => buildBoardProductionHref(sale, boardQuery),
    [sale, boardQuery],
  );

  const clearProtectedMemory = useCallback(() => {
    loadAbortRef.current?.abort();
    unitsAbortRef.current?.abort();
    loadSeqRef.current += 1;
    unitsSeqRef.current += 1;
    setWorkStatus(null);
    setPreview(null);
    setCurrentAssessment(null);
    setAssessmentHistory(null);
    setWorkMessages(null);
    setWorkHistory(null);
    setReviewHistory(null);
    setWorkReleases(null);
    setReplyContentByNotice({});
    setReplyFilesByNotice({});
    setUnitsData(null);
    setSelectedOrdinals([]);
    setManualRangesText('');
    setPendingOp(null);
    setLastReceipt(null);
    setWorkModal(null);
    setShowSaveAssessModal(false);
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

  const loadApprovalWorkspace = useCallback(
    async (opts?: {
      mPage?: number;
      hPage?: number;
      hAction?: WorkHistoryActionFilter;
      ahPage?: number;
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

      const targetMsgPage = opts?.mPage ?? msgPage;
      const targetHistPage = opts?.hPage ?? histPage;
      const targetHistAction = opts?.hAction ?? histFilter;
      const targetAssessPage = opts?.ahPage ?? assessHistPage;

      setIsLoading(true);
      setFatalError(null);
      setActionError(null);

      const [
        statusRes,
        previewRes,
        currentRes,
        assessHistRes,
        msgRes,
        histRes,
        relRes,
      ] = await Promise.all([
        postWorkStatus({ sale, page: 1, size: 50 }, controller.signal),
        postAssessmentPreview({ sale, page: 1, size: 50 }, controller.signal),
        postAssessmentCurrentForEditor({ sale, page: 1, size: 50 }, controller.signal),
        postAssessmentHistory({ sale, page: targetAssessPage, size: 20 }, controller.signal),
        postWorkMessages({ sale, page: targetMsgPage, size: 20 }, controller.signal),
        postWorkHistory(
          { sale, action: targetHistAction, page: targetHistPage, size: 20 },
          controller.signal,
        ),
        postWorkReleases({ sale, page: 1, size: 20 }, controller.signal),
      ]);

      if (seq !== loadSeqRef.current) return { ok: false, kind: 'aborted' };
      setIsLoading(false);

      for (const res of [
        statusRes,
        previewRes,
        currentRes,
        assessHistRes,
        msgRes,
        histRes,
        relRes,
      ]) {
        if (!res.ok) {
          if ('aborted' in res && res.aborted) return { ok: false, kind: 'aborted' };
          if ('error' in res) {
            if (res.error.securityBarrier) {
              handleSecurityError(res.error);
              return { ok: false, kind: 'security_error' };
            }
            if (!opts?.preservePendingOnError) {
              setFatalError(res.error);
            }
            return { ok: false, kind: 'error', message: res.error.message };
          }
        }
      }

      if (statusRes.ok) {
        setWorkStatus(statusRes.data);
        const releasedRows = statusRes.data.rows;
        setSelectedPrepLineUuid((prev) => {
          if (prev && releasedRows.some((r) => r.line === prev)) return prev;
          return releasedRows[0]?.line ?? null;
        });
      }
      if (previewRes.ok) setPreview(previewRes.data);
      if (currentRes.ok) setCurrentAssessment(currentRes.data);
      if (assessHistRes.ok) setAssessmentHistory(assessHistRes.data);
      if (msgRes.ok) setWorkMessages(msgRes.data);
      if (histRes.ok) setWorkHistory(histRes.data);
      if (relRes.ok) setWorkReleases(relRes.data);
      return { ok: true };
    },
    [sale, msgPage, histPage, histFilter, assessHistPage, handleSecurityError],
  );

  useEffect(() => {
    clearProtectedMemory();
    void loadApprovalWorkspace({ mPage: 1, hPage: 1, hAction: 'ALL', ahPage: 1 });
    return () => {
      loadAbortRef.current?.abort();
      unitsAbortRef.current?.abort();
    };
  }, [sale, clearProtectedMemory, loadApprovalWorkspace]);

  const loadUnitsForSelectedLine = useCallback(
    async (lineUuid: string, page: number, size: PieceUnitsPageSize) => {
      unitsAbortRef.current?.abort();
      const controller = new AbortController();
      unitsAbortRef.current = controller;
      const seq = unitsSeqRef.current + 1;
      unitsSeqRef.current = seq;

      setUnitsLoading(true);
      setUnitsError(null);
      setUnitsData((prev) => (prev && prev.line === lineUuid ? prev : null));

      const res = await postWorkUnits(
        { sale, line: lineUuid, page, size },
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
          setUnitsError(res.error);
        }
        return;
      }

      setUnitsData({ line: lineUuid, data: res.data });
    },
    [sale, handleSecurityError],
  );

  const selectedReleasedLine = useMemo(
    () => workStatus?.rows.find((r) => r.line === selectedPrepLineUuid) ?? null,
    [workStatus, selectedPrepLineUuid],
  );

  useEffect(() => {
    if (!workStatus || !selectedReleasedLine || !workStatus.release) {
      setUnitsData(null);
      return;
    }
    void loadUnitsForSelectedLine(selectedReleasedLine.line, unitsPage, unitsSize);
  }, [
    workStatus,
    selectedReleasedLine,
    unitsPage,
    unitsSize,
    loadUnitsForSelectedLine,
  ]);

  function handleSelectPrepLine(lineUuid: string) {
    if (lineUuid === selectedPrepLineUuid) return;
    unitsAbortRef.current?.abort();
    unitsSeqRef.current += 1;
    setSelectedPrepLineUuid(lineUuid);
    setUnitsPage(1);
    setUnitsData(null);
    setSelectedOrdinals([]);
    setManualRangesText('');
    setUnitsError(null);
  }

  async function handleInspectNoticeContent(notice: string) {
    setNoticeBusy(`${notice}:content`);
    setActionError(null);
    const res = await postReplyContent({ sale, notice });
    setNoticeBusy(null);
    if (!res.ok) {
      if ('error' in res) {
        if (res.error.securityBarrier) handleSecurityError(res.error);
        else setActionError(res.error);
      }
      return;
    }
    setReplyContentByNotice((prev) => ({ ...prev, [notice]: res.data }));
  }

  async function handleInspectNoticeFiles(notice: string) {
    setNoticeBusy(`${notice}:files`);
    setActionError(null);
    const res = await postReplyFiles({ sale, notice });
    setNoticeBusy(null);
    if (!res.ok) {
      if ('error' in res) {
        if (res.error.securityBarrier) handleSecurityError(res.error);
        else setActionError(res.error);
      }
      return;
    }
    setReplyFilesByNotice((prev) => ({ ...prev, [notice]: res.data }));
  }

  async function handleToggleReviewHistory() {
    if (showReviewHistory) {
      setShowReviewHistory(false);
      return;
    }
    const res = await postWorkHistory({ sale, action: 'REVIEW', page: 1, size: 20 });
    if (!res.ok) {
      if ('error' in res) {
        if (res.error.securityBarrier) handleSecurityError(res.error);
        else setActionError(res.error);
      }
      return;
    }
    setReviewHistory(res.data);
    setShowReviewHistory(true);
  }

  async function handleSaveAssessment() {
    if (!preview || assessSaveBusy || assessOutagePending) return;
    const built = buildAssessmentSaveCommand({
      sale,
      expectedFingerprint: preview.fingerprint,
      page: 1,
      size: 50,
    });
    if (!built.ok) {
      setAssessConflictMsg(built.message);
      return;
    }

    setAssessSaveBusy(true);
    setAssessConflictMsg(null);
    setActionError(null);
    const res = await postAssessmentSaveCommand(built.command);
    setAssessSaveBusy(false);

    if (!res.ok) {
      if ('error' in res) {
        if (res.error.securityBarrier) {
          handleSecurityError(res.error);
          return;
        }
        if (res.error.statusCode === 409) {
          setShowSaveAssessModal(false);
          setAssessConflictMsg(res.error.message);
          await loadApprovalWorkspace();
          return;
        }
        if (res.error.statusCode === 503 || res.error.kind === 'network') {
          setShowSaveAssessModal(false);
          setAssessOutagePending(true);
          setActionError(res.error);
          return;
        }
        setShowSaveAssessModal(false);
        setActionError(res.error);
      }
      return;
    }

    setShowSaveAssessModal(false);
    setAssessOutagePending(false);
    setToastBanner(
      `Evaluación persistida (${res.data.status}) vinculada a huella ${res.data.fingerprint.slice(0, 10)}…. La aprobación humana sigue siendo independiente.`,
    );
    await loadApprovalWorkspace();
  }

  async function executeWorkApplyCommand(
    command: WorkApplyCommand,
    label: string,
    targetSummary: string,
    isReplayAttempt: boolean,
  ) {
    if (workBusy) return;
    if (!isReplayAttempt && pendingOp && (pendingOp.outcome === 'uncertain_503' || pendingOp.outcome === 'conflict_409')) {
      return;
    }

    setWorkBusy(true);
    setActionError(null);
    setPendingOp({
      command,
      actionLabel: label,
      targetSummary,
      outcome: 'inflight',
      errorMessage: null,
    });

    const res = await postWorkApplyCommand(command);
    setWorkBusy(false);

    if (!res.ok) {
      if ('error' in res) {
        if (res.error.securityBarrier) {
          handleSecurityError(res.error);
          return;
        }
        if (res.error.statusCode === 409) {
          const conflictRequest = command.request;
          const conflictSale = sale;
          setWorkModal(null);
          setPendingOp({
            command,
            actionLabel: label,
            targetSummary,
            outcome: 'conflict_409',
            errorMessage: res.error.message,
            serverRefreshState: 'loading',
            serverRefreshError: null,
          });
          const reload = await loadApprovalWorkspace({ preservePendingOnError: true });
          if (reload.ok) {
            setPendingOp((prev) =>
              prev &&
              prev.command.request === conflictRequest &&
              prev.command.sale === conflictSale &&
              prev.outcome === 'conflict_409'
                ? { ...prev, serverRefreshState: 'fresh', serverRefreshError: null }
                : prev,
            );
          } else if (reload.kind === 'error') {
            setPendingOp((prev) =>
              prev &&
              prev.command.request === conflictRequest &&
              prev.command.sale === conflictSale &&
              prev.outcome === 'conflict_409'
                ? { ...prev, serverRefreshState: 'error', serverRefreshError: reload.message }
                : prev,
            );
          }
          return;
        }
        if (res.error.statusCode === 503 || res.error.kind === 'network') {
          setWorkModal(null);
          setPendingOp({
            command,
            actionLabel: label,
            targetSummary,
            outcome: 'uncertain_503',
            errorMessage: res.error.message,
          });
          return;
        }
        setWorkModal(null);
        setPendingOp(null);
        setActionError(res.error);
      }
      return;
    }

    setWorkModal(null);
    setPendingOp(null);
    setLastReceipt(res.data);
    setSelectedOrdinals([]);
    setManualRangesText('');
    setToastBanner(
      `${label} registrada (#${res.data.version}${res.data.replay ? ', replay=true' : ''}). Reconsultando estado autorizado…`,
    );
    await loadApprovalWorkspace();
    if (selectedReleasedLine) {
      await loadUnitsForSelectedLine(selectedReleasedLine.line, unitsPage, unitsSize);
    }
  }

  const eligibility = useMemo(
    () =>
      evaluateApprovalWorkflowEligibility({
        preview,
        current: currentAssessment,
        workStatus,
        workMessages,
        workReleases,
        workHistory,
      }),
    [preview, currentAssessment, workStatus, workMessages, workReleases, workHistory],
  );

  const linkedNoticesSet = useMemo(
    () => new Set((preview?.rows ?? []).flatMap((r) => r.notices)),
    [preview],
  );

  const activeUnits = useMemo(() => {
    if (!unitsData || !selectedReleasedLine || unitsData.line !== selectedReleasedLine.line) {
      return null;
    }
    return unitsData.data;
  }, [unitsData, selectedReleasedLine]);

  const activePrepLineQty = selectedReleasedLine?.eligible ?? 0;

  const prepSelectionSummary = useMemo(() => {
    if (!selectedReleasedLine || activePrepLineQty < 1) {
      return { ok: false as const, ranges: [] as [number, number][], count: 0, message: 'Sin línea autorizada.', bytes: 0 };
    }
    const built =
      prepInputMode === 'ranges'
        ? parseWorkManualRangesText(manualRangesText, activePrepLineQty)
        : buildWorkPrepareRangesFromOrdinals(selectedOrdinals, activePrepLineQty);

    if (!built.ok) {
      return {
        ok: false as const,
        ranges: [] as [number, number][],
        count: 0,
        message: built.message,
        bytes: 0,
      };
    }

    const probeCmd: WorkApplyCommand = {
      op: 'workApply',
      sale,
      action: 'PREPARE',
      line: selectedReleasedLine.line,
      ranges: built.ranges,
      count: built.count,
      reason: 'CHECKED',
      expected: workStatus?.version ?? 0,
      fingerprint: workStatus?.fingerprint ?? '0'.repeat(64),
      request: '00000000-0000-4000-8000-000000000000',
    };
    const bytes = measureUtf8Bytes(JSON.stringify(probeCmd));
    if (bytes > CATALOG_MAX_BODY_BYTES) {
      return {
        ok: false as const,
        ranges: built.ranges,
        count: built.count,
        message: `El cuerpo completo (${bytes} B UTF-8) supera los ${CATALOG_MAX_BODY_BYTES} bytes permitidos (HTTP 413). No se dividirá automáticamente.`,
        bytes,
      };
    }

    return {
      ok: true as const,
      ranges: built.ranges,
      count: built.count,
      bytes,
    };
  }, [
    selectedReleasedLine,
    activePrepLineQty,
    prepInputMode,
    manualRangesText,
    selectedOrdinals,
    sale,
    workStatus,
  ]);

  if (fatalError) {
    return (
      <section
        role="alert"
        aria-label="Error al consultar aprobación y preparación"
        className="space-y-3 rounded-[9px] border border-[var(--alert-danger-text)] bg-[var(--bg-surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center gap-2">
          <CompactTag
            label={fatalError.statusCode ? `HTTP ${fatalError.statusCode}` : 'Bloqueado'}
            tone="danger"
            showDot
          />
          <h1 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
            No se pudo cargar Aprobación y preparación
          </h1>
        </div>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
          {fatalError.message}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {fatalError.needsLogin ? (
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)]"
            >
              Iniciar sesión nuevamente
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void loadApprovalWorkspace()}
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

  const summary = workStatus?.summary ?? preview?.summary ?? null;
  const approvalMeta = workStatus ? getBoardApprovalMeta(workStatus.approval) : null;
  const stageMeta = workStatus ? getBoardWorkStageMeta(workStatus.stage) : null;
  const assessStatusMeta = preview ? getBoardAssessmentMeta(preview.status) : null;
  const writeLocked = Boolean(
    pendingOp && (pendingOp.outcome === 'inflight' || pendingOp.outcome === 'uncertain_503' || pendingOp.outcome === 'conflict_409'),
  ) || assessOutagePending;

  const linesForModal = (preview?.rows ?? [])
    .filter((l) => l.active && l.classification === 'engraving' && Number(l.quantity ?? '0') >= 1)
    .map((l) => ({
      line: l.line,
      label: `${l.item}${l.variation ? ` · var ${l.variation}` : ''}`,
      quantity: Number(l.quantity),
    }));

  const unitsTotalPages = activeUnits
    ? Math.max(1, Math.ceil(activeUnits.total / unitsSize))
    : 1;
  const msgsTotalPages = workMessages
    ? Math.max(1, Math.ceil(workMessages.total / workMessages.size))
    : 1;
  const histTotalPages = workHistory
    ? Math.max(1, Math.ceil(workHistory.total / workHistory.size))
    : 1;

  return (
    <div className="space-y-3.5 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Cinta permanente de ambiente controlado */}
      <section
        aria-label="Advertencia permanente de aprobación y preparación"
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
          Operaciones administrativas locales · sin control de máquinas ni mensajes al comprador (producción físico-calidad en UI v18).
        </p>
      </section>

      {/* Migas, navegación secundaria y cabecera */}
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
              <span>Aprobación</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--lumaes-petroleum)] sm:text-2xl">
              Aprobación y preparación
            </h1>
            <p className="text-xs text-[var(--text-secondary)] sm:text-sm">
              Revisa las instrucciones, persiste evaluación, registra aprobación humana y libera el trabajo en pasos independientes.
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

        {/* Navegación secundaria explícita entre Instrucciones (v16), Aprobación (v17) y Producción (v18) */}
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
            href={approvalSelfHref}
            aria-current="page"
            className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 text-xs font-bold text-[var(--accent-soft-ink)]"
          >
            Aprobación y preparación
          </Link>
          <Link
            href={productionHref}
            className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            Producción
          </Link>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadApprovalWorkspace()}
            className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
          >
            {isLoading ? 'Consultando…' : 'Actualizar estado'}
          </button>
        </nav>
      </header>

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
          const reload = await loadApprovalWorkspace({ preservePendingOnError: Boolean(reqId) });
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
          setActionError(null);
          void loadApprovalWorkspace();
        }}
      />

      {assessOutagePending && actionError ? (
        <div
          role="alert"
          data-testid="assessment-save-outage"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-4 py-3 text-xs text-[var(--tag-danger-ink)]"
        >
          <div>
            <p className="font-bold">{actionError.message}</p>
            <p className="mt-0.5 text-[11px]">
              assessmentSave usa deduplicación por huella criptográfica en evaluación (distinta al protocolo de replay de workApply).
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await loadApprovalWorkspace();
              setAssessOutagePending(false);
              setActionError(null);
            }}
            className="inline-flex min-h-[38px] items-center rounded-[6px] border border-current bg-[var(--bg-surface)] px-3 font-semibold text-[var(--text-primary)]"
          >
            Consultar estado vigente
          </button>
        </div>
      ) : actionError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--tag-danger-ink)]"
        >
          {actionError.message}
        </div>
      ) : null}

      {assessConflictMsg ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--tag-danger-ink)]"
        >
          {assessConflictMsg}
        </div>
      ) : null}

      {needsFreshWorkStatus(pendingOp) || assessOutagePending ? (
        <p role="status">Última información conocida sin confirmar. Indicadores y operaciones ocultos hasta consultar el estado vigente.</p>
      ) : (<>
      {/* 5 Tarjetas KPI superiores */}
      <section aria-label="Indicadores de aprobación y preparación" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:col-span-2 lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            VENTA
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
            {sale}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {summary ? (
              <CompactTag
                label={getBoardCommercialStatusMeta(summary.status).label}
                tone={getBoardCommercialStatusMeta(summary.status).tone}
              />
            ) : (
              <CompactTag label="Consultando…" tone="neutral" />
            )}
          </div>
        </article>

        <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            ELEGIBLES
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
            {summary ? formatBoardCount(summary.eligible) : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            {summary ? `${summary.unresolvedLines} líneas sin resolver · ${formatBoardCount(summary.assigned)} asignadas` : 'Unidades con grabado'}
          </p>
        </article>

        <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            SUFICIENTES
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
            {summary ? `${summary.complete} / ${summary.eligible}` : '—'}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {assessStatusMeta ? (
              <CompactTag label={assessStatusMeta.label} tone={assessStatusMeta.tone} />
            ) : null}
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full bg-[var(--accent)]"
              style={{
                width:
                  summary && summary.eligible > 0
                    ? `${Math.min(100, Math.round((summary.complete / summary.eligible) * 100))}%`
                    : '0%',
              }}
            />
          </div>
        </article>

        <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            APROBACIÓN
          </p>
          <p className="mt-1 text-base font-bold text-[var(--text-primary)]">
            {approvalMeta ? approvalMeta.label : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            {workStatus
              ? `Versión ${workStatus.version} · ${workStatus.approved} aprobadas`
              : 'Revisión humana requerida'}
          </p>
        </article>

        <article className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            PREPARADAS
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
            {workStatus && workStatus.stage === 'RELEASED'
              ? `${workStatus.states.PREPARED ?? 0} / ${workStatus.released}`
              : workStatus
                ? `${workStatus.states.PREPARED ?? 0} · ${stageMeta?.label ?? workStatus.stage}`
                : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            {stageMeta ? `Etapa: ${stageMeta.label}` : 'Sin liberación vigente'}
          </p>
        </article>
      </section>

      {/* 4 Etapas independientes */}
      <section aria-label="Etapas independientes" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            01 · VALIDAR
          </p>
          <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">Evaluación</p>
          <div className="mt-1.5">
            <CompactTag
              label={
                currentAssessment?.saved && currentAssessment.fingerprint === preview?.fingerprint
                  ? 'Persistida vigente'
                  : currentAssessment?.status === 'STALE'
                    ? 'Persistida obsoleta'
                    : preview
                      ? 'Solo vista previa'
                      : 'Pendiente'
              }
              tone={
                currentAssessment?.saved && currentAssessment.fingerprint === preview?.fingerprint
                  ? 'success'
                  : 'warning'
              }
            />
          </div>
        </div>

        <div className="min-w-0 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            02 · CONFIRMAR
          </p>
          <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">Aprobación humana</p>
          <div className="mt-1.5">
            {approvalMeta ? (
              <CompactTag label={approvalMeta.label} tone={approvalMeta.tone} />
            ) : (
              <CompactTag label="Pendiente" tone="neutral" />
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            03 · AUTORIZAR
          </p>
          <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">Liberación</p>
          <div className="mt-1.5">
            {stageMeta ? (
              <CompactTag label={stageMeta.label} tone={stageMeta.tone} />
            ) : (
              <CompactTag label="No liberada" tone="neutral" />
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            04 · PREPARAR
          </p>
          <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">Preparación de piezas</p>
          <div className="mt-1.5">
            <CompactTag
              label={eligibility.canPrepare ? 'Disponible' : 'Bloqueada'}
              tone={eligibility.canPrepare ? 'success' : 'neutral'}
            />
          </div>
        </div>
      </section>

      {/* Rejilla principal responsiva: 3 cols en >=2xl, 2 cols en lg, apilada en <lg */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(250px,0.9fr)_minmax(0,1.4fr)] 2xl:grid-cols-[minmax(265px,0.9fr)_minmax(0,1.38fr)_minmax(280px,0.96fr)] items-start">
        {/* COLUMNA IZQUIERDA: Contexto, Revisión de mensajes e Historial administrativo */}
        <section aria-label="Contexto, mensajes e historial" className="min-w-0 space-y-3.5">
          {/* 1. Contexto de la venta */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Contexto de la venta</h2>
              {summary ? (
                <CompactTag
                  label={getBoardCommercialStatusMeta(summary.status).label}
                  tone={getBoardCommercialStatusMeta(summary.status).tone}
                />
              ) : null}
            </div>

            <div className="mt-2.5 space-y-2">
              {(preview?.rows ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">Consultando líneas activas…</p>
              ) : (
                (preview?.rows ?? []).map((line) => {
                  const classMeta = getCatalogClassMeta(line.classification);
                  return (
                    <div
                      key={line.line}
                      className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <strong className="text-[var(--text-primary)]">
                          {line.item}
                          {line.variation ? ` · var ${line.variation}` : ''}
                        </strong>
                        <CompactTag label={classMeta.label} tone={classMeta.tone} />
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                        {line.quantity ?? '?'} adquiridas · {line.complete}/{line.eligible} suficientes · Plan:{' '}
                        {line.version !== null ? `v${line.version}` : 'Sin plan'}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            <p className="mt-2.5 text-[11px] text-[var(--text-secondary)]">
              Las cantidades y referencias proceden directamente del servidor autorizado.
            </p>
            <div className="mt-2.5">
              <Link
                href={editorHref}
                className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Consultar instrucciones (UI v16)
              </Link>
            </div>
          </article>

          {/* 2. Revisión administrativa de mensajes (workMessages + explicit replyContent/Files + workApply REVIEW) */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Revisión de mensajes</h2>
              <CompactTag
                label={`${workMessages?.total ?? 0} total`}
                tone={eligibility.hasPendingMessageReview ? 'warning' : 'neutral'}
              />
            </div>

            {!workMessages || workMessages.rows.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                No hay mensajes registrados para esta venta.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2.5">
                {workMessages.rows.map((m) => {
                  const contentRes = replyContentByNotice[m.notice];
                  const filesRes = replyFilesByNotice[m.notice];
                  const canResolveNotice =
                    m.state === 'CORRELATED' &&
                    m.accessible &&
                    contentRes?.outcome === 'OK' &&
                    !writeLocked &&
                    !eligibility.isCancelled;
                  const isLinked = linkedNoticesSet.has(m.notice);

                  return (
                    <div
                      key={m.notice}
                      data-work-notice={m.notice}
                      className="space-y-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                          {m.notice.slice(0, 8)}…
                        </span>
                        <CompactTag
                          label={getBoardReplyStateLabel(m.state)}
                          tone={m.state === 'CORRELATED' ? 'success' : 'warning'}
                        />
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--text-secondary)]">
                        <span>Accesible: {m.accessible ? 'Sí' : 'No'}</span>
                        <span>·</span>
                        <span>
                          Resolución:{' '}
                          {m.resolution
                            ? `${getWorkReviewResolutionMeta(m.resolution).label} · ${m.resolution} (v${m.version ?? '?'})`
                            : 'Sin resolución vigente'}
                        </span>
                      </div>

                      {m.state === 'CORRELATED' && m.accessible ? (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={noticeBusy === `${m.notice}:content`}
                            onClick={() => void handleInspectNoticeContent(m.notice)}
                            className="inline-flex min-h-[36px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                          >
                            {noticeBusy === `${m.notice}:content`
                              ? 'Leyendo…'
                              : 'Consultar contenido'}
                          </button>
                          <button
                            type="button"
                            disabled={noticeBusy === `${m.notice}:files`}
                            onClick={() => void handleInspectNoticeFiles(m.notice)}
                            className="inline-flex min-h-[36px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                          >
                            {noticeBusy === `${m.notice}:files`
                              ? 'Leyendo…'
                              : 'Consultar referencias'}
                          </button>
                          <button
                            type="button"
                            disabled={!canResolveNotice}
                            title={
                              contentRes?.outcome !== 'OK'
                                ? 'Consulta explícitamente el contenido antes de registrar revisión.'
                                : undefined
                            }
                            onClick={() =>
                              setWorkModal({
                                type: 'REVIEW',
                                notice: m.notice,
                                currentResolution: m.resolution,
                                isLinkedInInstructions: isLinked,
                              })
                            }
                            className="inline-flex min-h-[36px] items-center rounded-[6px] bg-[var(--accent)] px-2.5 text-[11px] font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                          >
                            Registrar revisión
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[var(--alert-warning-text)]">
                          Aviso no correlacionado o sin contenido accesible; no permite resolver revisión.
                        </p>
                      )}

                      {contentRes ? (
                        contentRes.outcome === 'OK' ? (
                          <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-xs">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                              Contenido descifrado (outcome: OK)
                            </p>
                            <p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[var(--text-primary)]">
                              {contentRes.text}
                            </p>
                          </div>
                        ) : (
                          <div
                            role="alert"
                            className="rounded-[6px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-2 text-[11px] font-semibold text-[var(--tag-danger-ink)]"
                          >
                            Contenido inaccesible ({contentRes.outcome}). No equivale a mensaje vacío y bloquea su resolución.
                          </div>
                        )
                      ) : null}

                      {filesRes ? (
                        filesRes.outcome === 'OK' ? (
                          <div className="space-y-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[11px]">
                            <p className="font-semibold text-[var(--text-secondary)]">
                              Referencias ({filesRes.files.length}) · sin descargas ni SVG
                            </p>
                            {filesRes.files.map((f) => (
                              <div
                                key={f.id}
                                className="flex flex-wrap items-center justify-between gap-1 border-t border-[var(--border-subtle)] pt-1"
                              >
                                <span className="font-mono break-all">
                                  {f.name ?? 'archivo'} ({f.declared ?? 'tipo desconocido'} · {f.size ?? '?'} B)
                                </span>
                                <CompactTag
                                  label={f.state}
                                  tone={f.state === 'UNVERIFIED' ? 'warning' : 'danger'}
                                />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] font-semibold text-[var(--alert-danger-text)]">
                            Referencias inaccesibles ({filesRes.outcome}).
                          </p>
                        )
                      ) : null}
                    </div>
                  );
                })}

                {msgsTotalPages > 1 ? (
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <button
                      type="button"
                      disabled={msgPage <= 1}
                      onClick={() => {
                        const p = Math.max(1, msgPage - 1);
                        setMsgPage(p);
                        void loadApprovalWorkspace({ mPage: p });
                      }}
                      className="rounded border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-50"
                    >
                      Anterior
                    </button>
                    <span>
                      Pág. {msgPage}/{msgsTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={msgPage >= msgsTotalPages}
                      onClick={() => {
                        const p = Math.min(msgsTotalPages, msgPage + 1);
                        setMsgPage(p);
                        void loadApprovalWorkspace({ mPage: p });
                      }}
                      className="rounded border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-50"
                    >
                      Siguiente
                    </button>
                  </div>
                ) : null}
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
              <button
                type="button"
                onClick={() => void handleToggleReviewHistory()}
                className="text-[11px] font-semibold text-[var(--accent-text)] underline"
              >
                {showReviewHistory ? 'Ocultar historial REVIEW' : 'Consultar historial REVIEW'}
              </button>
            </div>

            {showReviewHistory && reviewHistory ? (
              <div className="mt-2 space-y-1.5 text-[11px]">
                {reviewHistory.rows.length === 0 ? (
                  <p className="text-[var(--text-secondary)]">Sin eventos REVIEW registrados.</p>
                ) : (
                  reviewHistory.rows.map((ev) => (
                    <div key={ev.id} className="rounded bg-[var(--bg-elevated)] p-2">
                      <p className="font-bold text-[var(--text-primary)]">
                        #{ev.version} · {ev.reason}
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {formatMexicoDateTime(ev.created, '—')} · Aviso {ev.details.notice?.slice(0, 8) ?? '—'}
                      </p>
                    </div>
                  ))
                )}
              </div>
            ) : null}
          </article>

          {/* 3. Historial administrativo (workHistory con paginación real y filtro por action) */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Historial administrativo
              </h2>
              <select
                aria-label="Filtrar historial por acción"
                value={histFilter}
                onChange={(e) => {
                  const nextAction = e.target.value as WorkHistoryActionFilter;
                  setHistFilter(nextAction);
                  setHistPage(1);
                  void loadApprovalWorkspace({ hAction: nextAction, hPage: 1 });
                }}
                className="h-[34px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[11px]"
              >
                <option value="ALL">Todas las acciones</option>
                {WORK_HISTORY_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a} · {getWorkActionLabel(a)}
                  </option>
                ))}
              </select>
            </div>

            {!workHistory || workHistory.rows.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Sin acciones administrativas registradas para este filtro.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2 text-xs">
                {workHistory.rows.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <strong className="text-[var(--text-primary)]">
                        #{ev.version} · {getWorkActionLabel(ev.action)}
                      </strong>
                      <CompactTag label={ev.action} tone="neutral" />
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      {formatMexicoDateTime(ev.created, '—')} · Motivo: {getWorkProblemReasonLabel(ev.reason)}
                    </p>
                    {ev.details.ranges && ev.details.count ? (
                      <p className="mt-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                        Rangos: {formatRangesListCompact(ev.details.ranges)} ({ev.details.count} u.)
                      </p>
                    ) : null}
                    {ev.details.fields && ev.details.fields.length > 0 ? (
                      <p className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                        Campos: {ev.details.fields.map((f) => getPieceFieldLabel(f)).join(', ')}
                      </p>
                    ) : null}
                  </div>
                ))}

                {histTotalPages > 1 ? (
                  <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-secondary)]">
                    <button
                      type="button"
                      disabled={histPage <= 1}
                      onClick={() => {
                        const p = Math.max(1, histPage - 1);
                        setHistPage(p);
                        void loadApprovalWorkspace({ hPage: p });
                      }}
                      className="rounded border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-50"
                    >
                      Anterior
                    </button>
                    <span>
                      Pág. {histPage}/{histTotalPages} ({workHistory.total} eventos)
                    </span>
                    <button
                      type="button"
                      disabled={histPage >= histTotalPages}
                      onClick={() => {
                        const p = Math.min(histTotalPages, histPage + 1);
                        setHistPage(p);
                        void loadApprovalWorkspace({ hPage: p });
                      }}
                      className="rounded border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-50"
                    >
                      Siguiente
                    </button>
                  </div>
                ) : null}
              </div>
            )}

            <p className="mt-2.5 text-[11px] text-[var(--text-secondary)]">
              Recibos históricos ≠ autorización vigente.
            </p>
          </article>
        </section>

        {/* COLUMNA CENTRAL: Evaluación, Decisión administrativa y Liberación */}
        <section aria-label="Evaluación, aprobación y liberación" className="min-w-0 space-y-3.5">
          {/* 1. Evaluación de suficiencia (assessmentPreview vs assessmentCurrent vs assessmentSave) */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Evaluación de suficiencia
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Resultado de la venta · guardar evaluación no autoriza producción.
                </p>
              </div>
              {assessStatusMeta ? (
                <CompactTag label={assessStatusMeta.label} tone={assessStatusMeta.tone} />
              ) : null}
            </div>

            <div className="mt-3 divide-y divide-[var(--border-subtle)] text-xs">
              <div className="flex justify-between py-2">
                <span className="text-[var(--text-secondary)]">Unidades asignadas</span>
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {summary ? `${summary.assigned} / ${summary.eligible}` : '—'}
                </strong>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--text-secondary)]">Unidades suficientes (vista previa)</span>
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {summary ? `${summary.complete} / ${summary.eligible}` : '—'}
                </strong>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--text-secondary)]">Evaluación persistida vigente</span>
                <strong className="text-[var(--text-primary)]">
                  {currentAssessment?.saved && currentAssessment.fingerprint === preview?.fingerprint
                    ? `Persistida vigente (${formatMexicoDateTime(currentAssessment.saved.created, '—')})`
                    : currentAssessment?.status === 'STALE'
                      ? 'Evaluación previa obsoleta (STALE)'
                      : 'Pendiente de guardar'}
                </strong>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[var(--text-secondary)]">Registro en historial de evaluaciones</span>
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {assessmentHistory ? `${assessmentHistory.total} evaluaciones` : '—'}
                </strong>
              </div>
            </div>

            {assessmentHistory && assessmentHistory.rows.length > 0 ? (
              <details className="mt-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs">
                <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">
                  Historial persistido de evaluaciones ({assessmentHistory.total})
                </summary>
                <div className="mt-2 space-y-1.5">
                  {assessmentHistory.rows.map((row) => {
                    const rowMeta = getBoardAssessmentMeta(row.state);
                    return (
                      <div
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CompactTag label={rowMeta.label} tone={rowMeta.tone} />
                          {row.current ? <CompactTag label="Vigente" tone="info" /> : null}
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            Elegibles: <strong className="tabular-nums text-[var(--text-primary)]">{row.summary.eligible}</strong>
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {row.actor} · {formatMexicoDateTime(row.created, '—')}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {Math.ceil(assessmentHistory.total / 20) > 1 ? (
                  <div className="mt-2 flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={assessHistPage <= 1 || isLoading}
                      onClick={() => {
                        const prev = Math.max(1, assessHistPage - 1);
                        setAssessHistPage(prev);
                        void loadApprovalWorkspace({ ahPage: prev });
                      }}
                      className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] disabled:opacity-45"
                    >
                      Anterior
                    </button>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      Página {assessHistPage} de {Math.max(1, Math.ceil(assessmentHistory.total / 20))}
                    </span>
                    <button
                      type="button"
                      disabled={assessHistPage >= Math.ceil(assessmentHistory.total / 20) || isLoading}
                      onClick={() => {
                        const totalPages = Math.max(1, Math.ceil(assessmentHistory.total / 20));
                        const next = Math.min(totalPages, assessHistPage + 1);
                        setAssessHistPage(next);
                        void loadApprovalWorkspace({ ahPage: next });
                      }}
                      className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] disabled:opacity-45"
                    >
                      Siguiente
                    </button>
                  </div>
                ) : null}
              </details>
            ) : null}

            {preview ? (
              <div className="mt-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs text-[var(--text-secondary)]">
                {getAssessmentStatusShortNote(preview.status)}
                {summary && summary.reasons.length > 0 ? (
                  <p className="mt-1 font-medium text-[var(--text-primary)]">
                    Motivos: {summary.reasons.map((r) => formatAssessmentReasonLabel(r)).join(' · ')}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void loadApprovalWorkspace()}
                className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Consultar evaluación
              </button>
              <button
                type="button"
                disabled={!eligibility.canSaveAssessment || writeLocked || assessSaveBusy}
                onClick={() => setShowSaveAssessModal(true)}
                className="inline-flex min-h-[40px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-45"
              >
                Guardar evaluación
              </button>
            </div>
          </article>

          {/* 2. Decisión administrativa (APPROVE / REJECT / CORRECT) */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Decisión administrativa
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Confirma nombres, acentos, fechas, frases, distribución y diseños.
                </p>
              </div>
              {approvalMeta ? (
                <CompactTag label={approvalMeta.label} tone={approvalMeta.tone} />
              ) : null}
            </div>

            <div className="mt-3 rounded-[7px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] p-3 text-xs text-[var(--tag-warning-ink)]">
              {workStatus?.approval === 'APPROVED' && workStatus.stage !== 'SUSPENDED'
                ? 'Aprobación humana vigente registrada. Recuerda que la aprobación administrativa no equivale a liberación ni acredita conformidad gráfica del comprador.'
                : workStatus?.approval === 'REJECTED' || workStatus?.approval === 'CORRECTION_REQUIRED'
                  ? 'La venta tiene rechazo o corrección pendiente. Modifica y guarda una nueva revisión de instrucciones en UI v16 y guarda evaluación antes de volver a aprobar.'
                  : eligibility.requiresRestart
                    ? 'Existe una liberación previa en custodia. Cualquier nueva aprobación requerirá confirmación explícita de reinicio integral (restart=true).'
                    : 'La aprobación humana requiere evaluación persistida coincidente en estado SUFFICIENT y no acredita conformidad gráfica del comprador.'}
            </div>

            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={!eligibility.canRejectOrCorrect || writeLocked}
                onClick={() =>
                  setWorkModal({
                    type: 'REJECT',
                    lines: linesForModal,
                    preselectedLine: selectedPrepLineUuid,
                    preselectedRanges: prepSelectionSummary.ok ? prepSelectionSummary.ranges : undefined,
                    preselectedCount: prepSelectionSummary.ok ? prepSelectionSummary.count : undefined,
                  })
                }
                className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--alert-danger-text)] disabled:opacity-45"
              >
                Rechazar
              </button>
              <button
                type="button"
                disabled={!eligibility.canRejectOrCorrect || writeLocked}
                onClick={() =>
                  setWorkModal({
                    type: 'CORRECT',
                    lines: linesForModal,
                    preselectedLine: selectedPrepLineUuid,
                    preselectedRanges: prepSelectionSummary.ok ? prepSelectionSummary.ranges : undefined,
                    preselectedCount: prepSelectionSummary.ok ? prepSelectionSummary.count : undefined,
                  })
                }
                className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45"
              >
                Solicitar corrección local
              </button>
              <button
                type="button"
                disabled={!eligibility.canApprove || writeLocked}
                onClick={() =>
                  setWorkModal({
                    type: 'APPROVE',
                    requireRestart: eligibility.requiresRestart,
                    eligibleCount: summary?.eligible ?? 0,
                  })
                }
                className="inline-flex min-h-[40px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-45"
              >
                Aprobar instrucciones
              </button>
            </div>
          </article>

          {/* 3. Liberación para preparación (RELEASE / SUSPEND) */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Liberación para preparación
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Acción independiente de la aprobación. Abarca todas las unidades elegibles de la orden.
                </p>
              </div>
              {stageMeta ? (
                <CompactTag label={stageMeta.label} tone={stageMeta.tone} />
              ) : null}
            </div>

            {workReleases && workReleases.rows.length > 0 ? (
              <div className="mt-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px] space-y-1">
                <p className="font-bold text-[var(--text-primary)]">
                  Liberaciones registradas: {workReleases.total}
                </p>
                {workReleases.rows.slice(0, 3).map((rel) => (
                  <p key={rel.id} className="text-[var(--text-secondary)]">
                    Liberación v{rel.version} · {rel.current ? 'Vigente' : rel.latest ? 'Última (no vigente)' : 'Histórica superada'} ·{' '}
                    {formatMexicoDateTime(rel.created, '—')}
                    {rel.stops.length > 0 ? ` · Paros: ${rel.stops.join(', ')}` : ''}
                  </p>
                ))}
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
                Necesita aprobación vigente, evidencia de pago válida en servidor y ausencia de impedimentos.
              </p>
            )}

            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={!eligibility.canSuspend || writeLocked}
                onClick={() =>
                  setWorkModal({
                    type: 'SUSPEND',
                    priorReleasedCount: workStatus?.released ?? 0,
                  })
                }
                className="inline-flex min-h-[40px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--alert-danger-text)] disabled:opacity-45"
              >
                Suspender trabajo
              </button>
              <button
                type="button"
                disabled={!eligibility.canRelease || writeLocked}
                onClick={() =>
                  setWorkModal({
                    type: 'RELEASE',
                    eligibleCount: summary?.eligible ?? 0,
                  })
                }
                className="inline-flex min-h-[40px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-45"
              >
                Liberar trabajo
              </button>
            </div>
          </article>
        </section>

        {/* COLUMNA DERECHA: Preparación por piezas (PREPARE únicamente) + Condiciones */}
        <section
          aria-label="Preparación por piezas y condiciones de autorización"
          className="grid min-w-0 grid-cols-1 gap-3.5 md:grid-cols-2 lg:col-span-2 2xl:col-span-1 2xl:grid-cols-1"
        >
          {/* 1. Preparación por piezas (PREPARE PENDING -> PREPARED) */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Preparación por piezas
              </h2>
              <CompactTag
                label={eligibility.canPrepare ? 'Disponible' : 'Bloqueada'}
                tone={eligibility.canPrepare ? 'success' : 'neutral'}
              />
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Solo transición atómica PENDING → PREPARED sobre una única línea liberada.
            </p>

            {(workStatus?.rows ?? []).length > 0 ? (
              <div className="mt-3 space-y-2.5">
                <div>
                  <label htmlFor="prep-line-select" className="mb-1 block text-[11px] font-semibold">
                    Línea de la liberación vigente ({workStatus?.rows.length ?? 0})
                  </label>
                  <select
                    id="prep-line-select"
                    value={selectedPrepLineUuid ?? ''}
                    onChange={(e) => handleSelectPrepLine(e.target.value)}
                    className="h-[38px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs"
                  >
                    {(workStatus?.rows ?? []).map((rl) => {
                      const matchMeta = preview?.rows.find((p) => p.line === rl.line);
                      const label = matchMeta
                        ? `${matchMeta.item}${matchMeta.variation ? ` · var ${matchMeta.variation}` : ''}`
                        : `Línea ${rl.line.slice(0, 8)}…`;
                      return (
                        <option key={rl.line} value={rl.line}>
                          {label} ({rl.eligible} u.)
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Modo cuadrícula vs entrada por rangos */}
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setPrepInputMode('grid')}
                      className={`min-h-[34px] rounded-[6px] border px-2.5 text-[11px] font-semibold ${
                        prepInputMode === 'grid'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      Ordinales
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrepInputMode('ranges')}
                      className={`min-h-[34px] rounded-[6px] border px-2.5 text-[11px] font-semibold ${
                        prepInputMode === 'ranges'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      Por rangos
                    </button>
                  </div>
                  <select
                    aria-label="Unidades de trabajo por página"
                    value={unitsSize}
                    onChange={(e) => {
                      setUnitsSize(Number(e.target.value) === 50 ? 50 : 20);
                      setUnitsPage(1);
                    }}
                    className="h-[34px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[11px]"
                  >
                    {PIECE_UNITS_PAGE_SIZES.map((s) => (
                      <option key={s} value={s}>
                        {s}/pág
                      </option>
                    ))}
                  </select>
                </div>

                {unitsError ? (
                  <p role="alert" className="text-xs text-[var(--alert-danger-text)]">
                    {unitsError.message}
                  </p>
                ) : unitsLoading && !activeUnits ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Consultando unidades de la liberación…
                  </p>
                ) : activeUnits && activeUnits.rows.length > 0 ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10 2xl:grid-cols-5">
                      {activeUnits.rows.map((u) => {
                        const isSelectable =
                          eligibility.canPrepare && u.state === 'PENDING' && u.effective === 'PENDING';
                        const isChosen = selectedOrdinals.includes(u.piece);
                        const effMeta = getBoardUnitStateMeta(u.effective);
                        const stateDiffers = u.state !== u.effective;

                        return (
                          <button
                            key={u.piece}
                            type="button"
                            data-work-ordinal={u.piece}
                            data-work-state={u.state}
                            data-work-effective={u.effective}
                            disabled={!isSelectable || prepInputMode === 'ranges'}
                            aria-pressed={isChosen}
                            aria-label={`Pieza ${u.piece} física ${u.state} efectiva ${u.effective} intento ${u.attempt}`}
                            title={`Pieza ${u.piece} · Físico: ${u.state} · Efectivo: ${effMeta.label} · Intento ${u.attempt}`}
                            onClick={() => {
                              setSelectedOrdinals((prev) =>
                                prev.includes(u.piece)
                                  ? prev.filter((x) => x !== u.piece)
                                  : [...prev, u.piece],
                              );
                            }}
                            className={`min-h-[42px] rounded-[6px] border text-xs font-bold tabular-nums ${
                              isChosen
                                ? 'border-[var(--accent)] bg-[var(--tag-warning-bg)] text-[var(--tag-warning-ink)] ring-2 ring-[var(--accent)] ring-offset-1'
                                : u.effective === 'PENDING'
                                  ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                                  : u.effective === 'PREPARED' || u.effective === 'QUALITY_APPROVED'
                                    ? 'border-emerald-700/25 bg-[var(--tag-success-bg)] text-[var(--tag-success-ink)]'
                                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                            } disabled:opacity-65`}
                          >
                            <span>{String(u.piece).padStart(2, '0')}</span>
                            {stateDiffers ? (
                              <span className="block text-[9px] font-medium leading-none opacity-80">
                                {u.state.slice(0, 4)}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>

                    {unitsTotalPages > 1 ? (
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                        <button
                          type="button"
                          disabled={unitsPage <= 1}
                          onClick={() => setUnitsPage((p) => Math.max(1, p - 1))}
                          className="rounded border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-50"
                        >
                          Anterior
                        </button>
                        <span>
                          Pág. {unitsPage}/{unitsTotalPages} ({activeUnits.total} pzas)
                        </span>
                        <button
                          type="button"
                          disabled={unitsPage >= unitsTotalPages}
                          onClick={() => setUnitsPage((p) => Math.min(unitsTotalPages, p + 1))}
                          className="rounded border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-50"
                        >
                          Siguiente
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No se encontraron unidades cargadas en esta línea.
                  </p>
                )}

                {prepInputMode === 'grid' ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      {selectedOrdinals.length} seleccionadas
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={!eligibility.canPrepare || !activeUnits || writeLocked}
                        onClick={() => {
                          if (!activeUnits) return;
                          const pagePending = activeUnits.rows
                            .filter((u) => u.state === 'PENDING' && u.effective === 'PENDING')
                            .map((u) => u.piece);
                          setSelectedOrdinals((prev) => [...new Set([...prev, ...pagePending])]);
                        }}
                        className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-semibold disabled:opacity-45"
                      >
                        Seleccionar pendientes de esta página
                      </button>
                      {selectedOrdinals.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setSelectedOrdinals([])}
                          className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] px-2 text-[11px]"
                        >
                          Limpiar
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="prep-manual-ranges" className="mb-1 block text-[11px] font-semibold">
                      Rangos disjuntos ordenados (ej. 1-5, 9-10)
                    </label>
                    <input
                      id="prep-manual-ranges"
                      type="text"
                      value={manualRangesText}
                      onChange={(e) => setManualRangesText(e.target.value)}
                      placeholder="1-5, 9-10"
                      className="h-[38px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-mono text-xs"
                    />
                  </div>
                )}

                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px]">
                  <p className="font-semibold text-[var(--text-secondary)]">
                    Rangos inclusivos · conteo exacto: {prepSelectionSummary.count}
                  </p>
                  <p className="mt-0.5 font-mono text-[var(--text-primary)] break-all">
                    {prepSelectionSummary.ok
                      ? `${formatRangesListCompact(prepSelectionSummary.ranges)} (${prepSelectionSummary.bytes} / ${CATALOG_MAX_BODY_BYTES} B)`
                      : prepSelectionSummary.message}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!eligibility.canPrepare || !prepSelectionSummary.ok || writeLocked}
                  onClick={() => {
                    if (!selectedReleasedLine || !prepSelectionSummary.ok) return;
                    const lineMeta = preview?.rows.find((p) => p.line === selectedReleasedLine.line);
                    const lineLabel = lineMeta
                      ? `${lineMeta.item}${lineMeta.variation ? ` · var ${lineMeta.variation}` : ''}`
                      : `Línea ${selectedReleasedLine.line.slice(0, 8)}…`;
                    setWorkModal({
                      type: 'PREPARE',
                      line: selectedReleasedLine.line,
                      lineLabel,
                      lineQuantity: selectedReleasedLine.eligible,
                      ranges: prepSelectionSummary.ranges,
                      count: prepSelectionSummary.count,
                      estimatedBytes: prepSelectionSummary.bytes,
                    });
                  }}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-45"
                >
                  Registrar preparación
                </button>
              </div>
            ) : (
              <p className="mt-3 rounded-[7px] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                Las piezas estarán disponibles para preparación únicamente cuando exista una liberación registrada en el servidor.
              </p>
            )}

            <p className="mt-2.5 text-[11px] text-[var(--text-secondary)]">
              Solo PENDING → PREPARED. El grabado físico, verificación e incidencias pertenecen a UI v18.
            </p>
          </article>

          {/* 2. Condiciones de autorización */}
          <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Condiciones de autorización
            </h2>

            <div className="mt-2.5 divide-y divide-[var(--border-subtle)] text-xs">
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--text-secondary)]">Estado comercial (pago servidor)</span>
                <CompactTag
                  label={
                    eligibility.isCancelled
                      ? 'Cancelada'
                      : eligibility.paidStatusText && !eligibility.hasSaleReviewImpediment
                        ? 'Pagada (sin SALE_REVIEW)'
                        : 'Revisar pago'
                  }
                  tone={
                    eligibility.paidStatusText &&
                    !eligibility.hasSaleReviewImpediment &&
                    !eligibility.isCancelled
                      ? 'success'
                      : 'danger'
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--text-secondary)]">Evaluación vigente</span>
                <CompactTag
                  label={
                    currentAssessment?.saved &&
                    currentAssessment.fingerprint === preview?.fingerprint &&
                    currentAssessment.status === 'SUFFICIENT'
                      ? 'SUFFICIENT vigente'
                      : 'Pendiente / Obsoleta'
                  }
                  tone={
                    currentAssessment?.saved &&
                    currentAssessment.fingerprint === preview?.fingerprint &&
                    currentAssessment.status === 'SUFFICIENT'
                      ? 'success'
                      : 'warning'
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--text-secondary)]">Aprobación vigente</span>
                <CompactTag
                  label={approvalMeta?.label ?? 'Pendiente'}
                  tone={approvalMeta?.tone ?? 'warning'}
                />
              </div>
              <div className="flex items-center justify-between gap-2 py-2">
                <span className="text-[var(--text-secondary)]">Liberación vigente</span>
                <CompactTag
                  label={stageMeta?.label ?? 'No liberada'}
                  tone={stageMeta?.tone ?? 'warning'}
                />
              </div>
            </div>

            {eligibility.blockers.length > 0 ? (
              <ul className="mt-2.5 list-disc space-y-1 rounded-[7px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] p-2.5 pl-6 text-[11px] text-[var(--tag-warning-ink)]">
                {eligibility.blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            ) : null}

            <div className="mt-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px] text-[var(--text-secondary)]">
              El servidor revalida atómicamente en PostgreSQL el estado comercial, evidencia de pago, integridad, versión y huella antes de aceptar cada transición.
            </div>
          </article>
        </section>
      </div>

      {/* Diálogo guardar evaluación (assessmentSave) */}
      {showSaveAssessModal && preview ? (
        <AssessmentSaveConfirmDialog
          sale={sale}
          statusLabel={assessStatusMeta?.label ?? preview.status}
          fingerprint={preview.fingerprint}
          eligible={preview.summary.eligible}
          sufficient={preview.summary.complete}
          busy={assessSaveBusy}
          onConfirm={handleSaveAssessment}
          onClose={() => setShowSaveAssessModal(false)}
        />
      ) : null}

      {/* Diálogo transaccional único por acción (workApply) */}
      {workModal && workStatus ? (
        <WorkActionConfirmDialog
          sale={sale}
          modal={workModal}
          expectedVersion={workStatus.version}
          editorHref={editorHref}
          busy={workBusy}
          onSubmitReview={async (notice, resolution: WorkReviewResolution) => {
            const built = buildWorkReviewCommand({
              sale,
              notice,
              resolution,
              expectedVersion: workStatus.version,
              fingerprint: workStatus.fingerprint,
              requestUuid: generateCatalogRequestUuid(),
            });
            if (!built.ok) {
              setActionError({
                kind: 'parameters',
                statusCode: 400,
                message: built.message,
                securityBarrier: false,
                needsLogin: false,
                isConflict: false,
              });
              setWorkModal(null);
              return;
            }
            await executeWorkApplyCommand(
              built.command,
              'Revisión de mensaje',
              `Aviso ${notice.slice(0, 8)}… (${resolution})`,
              false,
            );
          }}
          onSubmitApprove={async (restartConfirmed) => {
            const built = buildWorkApproveCommand({
              sale,
              expectedVersion: workStatus.version,
              fingerprint: workStatus.fingerprint,
              requireRestart: eligibility.requiresRestart,
              restartConfirmed,
              requestUuid: generateCatalogRequestUuid(),
            });
            if (!built.ok) {
              setActionError({
                kind: 'parameters',
                statusCode: 400,
                message: built.message,
                securityBarrier: false,
                needsLogin: false,
                isConflict: false,
              });
              setWorkModal(null);
              return;
            }
            await executeWorkApplyCommand(
              built.command,
              'Aprobación humana',
              restartConfirmed ? `Venta ${sale} con restart=true` : `Venta ${sale}`,
              false,
            );
          }}
          onSubmitRelease={async () => {
            const built = buildWorkReleaseCommand({
              sale,
              expectedVersion: workStatus.version,
              fingerprint: workStatus.fingerprint,
              requestUuid: generateCatalogRequestUuid(),
            });
            if (!built.ok) {
              setActionError({
                kind: 'parameters',
                statusCode: 400,
                message: built.message,
                securityBarrier: false,
                needsLogin: false,
                isConflict: false,
              });
              setWorkModal(null);
              return;
            }
            await executeWorkApplyCommand(built.command, 'Liberación', `Venta ${sale}`, false);
          }}
          onSubmitSuspend={async (reason: WorkProblemReason) => {
            const built = buildWorkProblemCommand({
              sale,
              action: 'SUSPEND',
              reason,
              expectedVersion: workStatus.version,
              fingerprint: workStatus.fingerprint,
              requestUuid: generateCatalogRequestUuid(),
            });
            if (!built.ok) {
              setActionError({
                kind: 'parameters',
                statusCode: 400,
                message: built.message,
                securityBarrier: false,
                needsLogin: false,
                isConflict: false,
              });
              setWorkModal(null);
              return;
            }
            await executeWorkApplyCommand(
              built.command,
              'Suspensión',
              `Venta ${sale} (${reason})`,
              false,
            );
          }}
          onSubmitProblem={async (params) => {
            const built = buildWorkProblemCommand({
              sale,
              action: params.action,
              reason: params.reason,
              fields: params.fields,
              line: params.line,
              lineQuantity: params.lineQuantity,
              ranges: params.ranges,
              count: params.count,
              expectedVersion: workStatus.version,
              fingerprint: workStatus.fingerprint,
              requestUuid: generateCatalogRequestUuid(),
            });
            if (!built.ok) {
              setActionError({
                kind: 'parameters',
                statusCode: 400,
                message: built.message,
                securityBarrier: false,
                needsLogin: false,
                isConflict: false,
              });
              setWorkModal(null);
              return;
            }
            await executeWorkApplyCommand(
              built.command,
              getWorkActionLabel(params.action),
              `Venta ${sale} (${params.reason})`,
              false,
            );
          }}
          onSubmitPrepare={async () => {
            if (!selectedReleasedLine || !prepSelectionSummary.ok) return;
            const built = buildWorkPrepareCommand({
              sale,
              line: selectedReleasedLine.line,
              lineQuantity: selectedReleasedLine.eligible,
              ranges: prepSelectionSummary.ranges,
              count: prepSelectionSummary.count,
              expectedVersion: workStatus.version,
              fingerprint: workStatus.fingerprint,
              requestUuid: generateCatalogRequestUuid(),
            });
            if (!built.ok) {
              setActionError({
                kind: 'parameters',
                statusCode: 400,
                message: built.message,
                securityBarrier: false,
                needsLogin: false,
                isConflict: false,
              });
              setWorkModal(null);
              return;
            }
            await executeWorkApplyCommand(
              built.command,
              'Preparación',
              `${prepSelectionSummary.count} piezas (${formatRangesListCompact(prepSelectionSummary.ranges)})`,
              false,
            );
          }}
          onClose={() => setWorkModal(null)}
        />
      ) : null}
    </>)}
    </div>
  );
}
