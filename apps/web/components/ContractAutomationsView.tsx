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
  type RefObject,
} from 'react';
import type { LocalMonitoring, LocalSendHistory, SendStatus } from '@lumaes/contracts';
import {
  AUTOMATIONS_ALL_SEND_STATES,
  AUTOMATIONS_DEFAULT_SIZE,
  AUTOMATIONS_PAGE_SIZES,
  buildDecisionReviewCommand,
  buildSendPageCommand,
  buildVerifiedPersonalizationHref,
  deriveSendPageIndicators,
  EMPTY_AUTOMATIONS_SEND_FILTERS,
  formatAutomationReason,
  getAutomationSendStatusPresentation,
  getDecisionStatusPresentation,
  getServiceSignalPresentation,
  hasActiveSendFilters,
  isValidAutomationsPageSize,
  postAutomationsSendHistory,
  postDecisionReview,
  postSendPage,
  REVIEW_COMMON_REASONS,
  REVIEW_DEFAULT_SIZE,
  REVIEW_PAGE_SIZES,
  UNCERTAIN_LOCKED_NOTICE,
  type AutomationSendRow,
  type AutomationsPageSize,
  type AutomationsSendFilters,
  type DecisionReviewResponse,
  type ReviewPageSize,
} from '../lib/automations-monitoring-contract';
import type { CatalogClientError } from '../lib/catalog-contract';
import { formatDecimalAmountString, sanitizeDisplayToken } from '../lib/contract-sales';
import { formatMexicoDateTime, formatMexicoShortTime } from '../lib/format';
import { CompactTag, SemanticBadge } from './StatusBadges';

interface ContractAutomationsViewProps {
  contractMonitorEnabled: boolean;
  refreshSignal: number;
  onLoadingChange: (loading: boolean) => void;
}

function catalogBarrierHeading(err: CatalogClientError): string {
  switch (err.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Acceso denegado';
    case 'contract_error':
      return 'Respuesta de automatizaciones no verificable';
    default:
      return 'Seguimiento de automatizaciones no disponible';
  }
}

function ExternalLinkArrow() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-block h-3 w-3 shrink-0"
    >
      <path d="M3.5 8.5 8.5 3.5" />
      <path d="M4.5 3.5h4v4" />
    </svg>
  );
}

function describeIntentOutcome(row: AutomationSendRow): string {
  if (row.error) {
    return formatAutomationReason(row.error);
  }
  switch (row.state) {
    case 'CONFIRMED':
      return 'Confirmada únicamente en el proveedor privado';
    case 'ACCEPTED':
      return 'Aceptada por el proveedor privado (pendiente de confirmación final)';
    case 'PREPARED':
      return 'Preparada; sin transmisión automática activa';
    case 'QUEUED':
    case 'RESERVED':
    case 'VALIDATING':
    case 'SENDING':
      return 'En curso en ensayo; sin código de error';
    case 'REJECTED':
      return 'Rechazada por el proveedor privado (sin código adicional en fila)';
    case 'BLOCKED':
      return 'Bloqueada; revisar decisión vinculada';
    case 'CANCELLED':
      return 'Cancelada antes de transmitir';
    case 'STALE':
      return 'Decisión vinculada sin vigencia';
    default:
      return 'Sin código de error registrado';
  }
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');
  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
  );
}

export function ContractAutomationsView({
  contractMonitorEnabled,
  refreshSignal,
  onLoadingChange,
}: ContractAutomationsViewProps) {
  // Estado principal de bandeja e indicadores (sendPage)
  const [draftFilters, setDraftFilters] = useState<AutomationsSendFilters>(
    EMPTY_AUTOMATIONS_SEND_FILTERS,
  );
  const [appliedFilters, setAppliedFilters] = useState<AutomationsSendFilters>(
    EMPTY_AUTOMATIONS_SEND_FILTERS,
  );
  const [sendPageNum, setSendPageNum] = useState<number>(1);
  const [sendPageSize, setSendPageSize] = useState<AutomationsPageSize>(AUTOMATIONS_DEFAULT_SIZE);
  const [sendData, setSendData] = useState<LocalMonitoring | null>(null);
  const [sendLoading, setSendLoading] = useState<boolean>(contractMonitorEnabled);
  const [sendError, setSendError] = useState<CatalogClientError | null>(null);
  const [filterValidationError, setFilterValidationError] = useState<string | null>(null);

  // Estado independiente para Decisiones para revisión (decisionReview)
  const [reviewSelectValue, setReviewSelectValue] = useState<string>('');
  const [reviewCustomReason, setReviewCustomReason] = useState<string>('');
  const [appliedReviewReason, setAppliedReviewReason] = useState<string>('');
  const [reviewPageNum, setReviewPageNum] = useState<number>(1);
  const [reviewPageSize, setReviewPageSize] = useState<ReviewPageSize>(REVIEW_DEFAULT_SIZE);
  const [reviewData, setReviewData] = useState<DecisionReviewResponse | null>(null);
  const [reviewLoading, setReviewLoading] = useState<boolean>(contractMonitorEnabled);
  const [reviewError, setReviewError] = useState<CatalogClientError | null>(null);
  const [reviewFilterError, setReviewFilterError] = useState<string | null>(null);

  // Barrera de seguridad compartida (401, 403 o invariante inválida)
  const [securityBarrierError, setSecurityBarrierError] = useState<CatalogClientError | null>(null);

  // Drawer de historial bajo demanda (sendHistory)
  const [selectedIntentRow, setSelectedIntentRow] = useState<AutomationSendRow | null>(null);
  const [historyData, setHistoryData] = useState<LocalSendHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);
  const [historyError, setHistoryError] = useState<CatalogClientError | null>(null);

  const [announcement, setAnnouncement] = useState<string>('');

  const mountedRef = useRef<boolean>(true);
  const sendAbortRef = useRef<AbortController | null>(null);
  const reviewAbortRef = useRef<AbortController | null>(null);
  const historyAbortRef = useRef<AbortController | null>(null);
  const sendSeqRef = useRef<number>(0);
  const reviewSeqRef = useRef<number>(0);
  const historySeqRef = useRef<number>(0);
  const prevRefreshSignalRef = useRef<number>(refreshSignal);
  const barrierHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const drawerTriggerRef = useRef<HTMLElement | null>(null);
  const drawerCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerPanelRef = useRef<HTMLElement | null>(null);

  const appliedSendRef = useRef({
    filters: appliedFilters,
    page: sendPageNum,
    size: sendPageSize,
  });
  appliedSendRef.current = {
    filters: appliedFilters,
    page: sendPageNum,
    size: sendPageSize,
  };

  const appliedReviewRef = useRef({
    reason: appliedReviewReason,
    page: reviewPageNum,
    size: reviewPageSize,
  });
  appliedReviewRef.current = {
    reason: appliedReviewReason,
    page: reviewPageNum,
    size: reviewPageSize,
  };

  const selectedIntentRef = useRef<AutomationSendRow | null>(selectedIntentRow);
  selectedIntentRef.current = selectedIntentRow;

  const abortAllRequests = useCallback(() => {
    sendAbortRef.current?.abort();
    reviewAbortRef.current?.abort();
    historyAbortRef.current?.abort();
    sendSeqRef.current += 1;
    reviewSeqRef.current += 1;
    historySeqRef.current += 1;
  }, []);

  const triggerSecurityBarrier = useCallback(
    (err: CatalogClientError) => {
      abortAllRequests();
      setSendLoading(false);
      setReviewLoading(false);
      setHistoryLoading(false);
      setSendData(null);
      setReviewData(null);
      setSendError(null);
      setReviewError(null);
      setSelectedIntentRow(null);
      setHistoryData(null);
      setHistoryError(null);
      setSecurityBarrierError(err);
      setAnnouncement(err.message);
      window.requestAnimationFrame(() => {
        barrierHeadingRef.current?.focus();
      });
    },
    [abortAllRequests],
  );

  const loadSendPage = useCallback(
    async (
      filters: AutomationsSendFilters,
      targetPage: number,
      targetSize: AutomationsPageSize,
      allowOutOfRangeAdjust = true,
    ) => {
      if (!contractMonitorEnabled) return;

      sendAbortRef.current?.abort();
      const controller = new AbortController();
      sendAbortRef.current = controller;
      const mySeq = ++sendSeqRef.current;

      setSendLoading(true);
      setSendError(null);

      const res = await postSendPage(
        { filters, page: targetPage, size: targetSize },
        controller.signal,
      );
      if (!mountedRef.current || mySeq !== sendSeqRef.current) return;

      if (!res.ok) {
        if ('aborted' in res) return;
        setSendLoading(false);
        setSendData(null);
        if (res.error.securityBarrier) {
          triggerSecurityBarrier(res.error);
          return;
        }
        setSendError(res.error);
        setAnnouncement(res.error.message);
        return;
      }

      const payload = res.data;
      const maxPage = Math.max(1, Math.ceil(payload.total / payload.size));
      if (
        allowOutOfRangeAdjust &&
        payload.total > 0 &&
        payload.rows.length === 0 &&
        targetPage > maxPage
      ) {
        setSendPageNum(maxPage);
        void loadSendPage(filters, maxPage, targetSize, false);
        return;
      }

      setSecurityBarrierError(null);
      setSendError(null);
      setSendData(payload);
      setSendPageNum(payload.page);
      setSendLoading(false);
      setAnnouncement(
        payload.total === 0
          ? 'Consulta de intenciones completada: sin registros en el filtro.'
          : `Consulta de intenciones completada: ${payload.total} registro(s).`,
      );
    },
    [contractMonitorEnabled, triggerSecurityBarrier],
  );

  const loadDecisionReview = useCallback(
    async (
      reason: string,
      targetPage: number,
      targetSize: ReviewPageSize,
      allowOutOfRangeAdjust = true,
    ) => {
      if (!contractMonitorEnabled) return;

      reviewAbortRef.current?.abort();
      const controller = new AbortController();
      reviewAbortRef.current = controller;
      const mySeq = ++reviewSeqRef.current;

      setReviewLoading(true);
      setReviewError(null);

      const res = await postDecisionReview(
        { reason, page: targetPage, size: targetSize },
        controller.signal,
      );
      if (!mountedRef.current || mySeq !== reviewSeqRef.current) return;

      if (!res.ok) {
        if ('aborted' in res) return;
        setReviewLoading(false);
        setReviewData(null);
        if (res.error.securityBarrier) {
          triggerSecurityBarrier(res.error);
          return;
        }
        setReviewError(res.error);
        setAnnouncement(res.error.message);
        return;
      }

      const payload = res.data;
      const maxPage = Math.max(1, Math.ceil(payload.total / payload.size));
      if (
        allowOutOfRangeAdjust &&
        payload.total > 0 &&
        payload.records.length === 0 &&
        targetPage > maxPage
      ) {
        setReviewPageNum(maxPage);
        void loadDecisionReview(reason, maxPage, targetSize, false);
        return;
      }

      setReviewError(null);
      setReviewData(payload);
      setReviewPageNum(payload.page);
      setReviewLoading(false);
    },
    [contractMonitorEnabled, triggerSecurityBarrier],
  );

  const loadSendHistory = useCallback(
    async (intentId: string, expectedRequestId?: string) => {
      if (!contractMonitorEnabled) return;

      historyAbortRef.current?.abort();
      const controller = new AbortController();
      historyAbortRef.current = controller;
      const mySeq = ++historySeqRef.current;

      setHistoryLoading(true);
      setHistoryError(null);

      const res = await postAutomationsSendHistory(intentId, expectedRequestId, controller.signal);
      if (!mountedRef.current || mySeq !== historySeqRef.current) return;

      if (!res.ok) {
        if ('aborted' in res) return;
        setHistoryLoading(false);
        setHistoryData(null);
        if (res.error.securityBarrier) {
          triggerSecurityBarrier(res.error);
          return;
        }
        setHistoryError(res.error);
        setAnnouncement(res.error.message);
        return;
      }

      setHistoryError(null);
      setHistoryData(res.data);
      setHistoryLoading(false);
      setAnnouncement('Historial de la intención cargado.');
    },
    [contractMonitorEnabled, triggerSecurityBarrier],
  );

  const closeIntentDrawer = useCallback(() => {
    historyAbortRef.current?.abort();
    historySeqRef.current += 1;
    setSelectedIntentRow(null);
    setHistoryData(null);
    setHistoryError(null);
    setHistoryLoading(false);
    const trigger = drawerTriggerRef.current;
    drawerTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      window.requestAnimationFrame(() => {
        trigger.focus();
      });
    }
  }, []);

  const openIntentDrawer = useCallback(
    (row: AutomationSendRow, triggerEl: HTMLElement | null) => {
      drawerTriggerRef.current = triggerEl;
      setSelectedIntentRow(row);
      setHistoryData(null);
      setHistoryError(null);
      void loadSendHistory(row.id, row.request);
      window.requestAnimationFrame(() => {
        drawerCloseBtnRef.current?.focus();
      });
    },
    [loadSendHistory],
  );

  useEffect(() => {
    onLoadingChange(sendLoading || reviewLoading);
  }, [onLoadingChange, reviewLoading, sendLoading]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortAllRequests();
      onLoadingChange(false);
    };
  }, [abortAllRequests, onLoadingChange]);

  // Carga inicial única al activar la vista Automatizaciones en perfil autorizado
  useEffect(() => {
    if (!contractMonitorEnabled) {
      setSendLoading(false);
      setReviewLoading(false);
      return;
    }
    void loadSendPage(
      appliedSendRef.current.filters,
      appliedSendRef.current.page,
      appliedSendRef.current.size,
    );
    void loadDecisionReview(
      appliedReviewRef.current.reason,
      appliedReviewRef.current.page,
      appliedReviewRef.current.size,
    );
    return () => {
      abortAllRequests();
    };
  }, [abortAllRequests, contractMonitorEnabled, loadDecisionReview, loadSendPage]);

  // Actualización manual desde el encabezado de Integración Mercado Libre
  useEffect(() => {
    if (prevRefreshSignalRef.current === refreshSignal) {
      return;
    }
    prevRefreshSignalRef.current = refreshSignal;
    if (!contractMonitorEnabled) return;
    setSecurityBarrierError(null);
    void loadSendPage(
      appliedSendRef.current.filters,
      appliedSendRef.current.page,
      appliedSendRef.current.size,
    );
    void loadDecisionReview(
      appliedReviewRef.current.reason,
      appliedReviewRef.current.page,
      appliedReviewRef.current.size,
    );
    if (selectedIntentRef.current) {
      void loadSendHistory(selectedIntentRef.current.id, selectedIntentRef.current.request);
    }
  }, [contractMonitorEnabled, loadDecisionReview, loadSendHistory, loadSendPage, refreshSignal]);

  // Cierre accesible con tecla Escape cuando el drawer de historial está abierto
  useEffect(() => {
    if (!selectedIntentRow) return;
    function onDocKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeIntentDrawer();
      }
    }
    document.addEventListener('keydown', onDocKeyDown);
    return () => {
      document.removeEventListener('keydown', onDocKeyDown);
    };
  }, [closeIntentDrawer, selectedIntentRow]);

  const indicators = useMemo(
    () => (sendData ? deriveSendPageIndicators(sendData) : null),
    [sendData],
  );

  const activeFilterTags = useMemo(() => {
    const check = buildSendPageCommand({
      filters: appliedFilters,
      page: 1,
      size: sendPageSize,
    });
    return check.ok ? check.activeTags : [];
  }, [appliedFilters, sendPageSize]);

  const filtersAreActive = hasActiveSendFilters(appliedFilters);

  function handleApplySendFilters(e: FormEvent) {
    e.preventDefault();
    const validated = buildSendPageCommand({
      filters: draftFilters,
      page: 1,
      size: sendPageSize,
    });
    if (!validated.ok) {
      setFilterValidationError(validated.message);
      setAnnouncement(validated.message);
      return;
    }
    setFilterValidationError(null);
    setDraftFilters(validated.normalizedFilters);
    setAppliedFilters(validated.normalizedFilters);
    setSendPageNum(1);
    if (selectedIntentRow) {
      closeIntentDrawer();
    }
    void loadSendPage(validated.normalizedFilters, 1, sendPageSize);
  }

  function handleClearSendFilters() {
    setFilterValidationError(null);
    setDraftFilters(EMPTY_AUTOMATIONS_SEND_FILTERS);
    setAppliedFilters(EMPTY_AUTOMATIONS_SEND_FILTERS);
    setSendPageNum(1);
    if (selectedIntentRow) {
      closeIntentDrawer();
    }
    void loadSendPage(EMPTY_AUTOMATIONS_SEND_FILTERS, 1, sendPageSize);
  }

  function handleChangeSendPage(nextPage: number) {
    if (selectedIntentRow) {
      closeIntentDrawer();
    }
    setSendPageNum(nextPage);
    void loadSendPage(appliedFilters, nextPage, sendPageSize);
  }

  function handleChangeSendPageSize(nextSize: AutomationsPageSize) {
    if (selectedIntentRow) {
      closeIntentDrawer();
    }
    setSendPageSize(nextSize);
    setSendPageNum(1);
    void loadSendPage(appliedFilters, 1, nextSize);
  }

  function handleApplyReviewFilter(e: FormEvent) {
    e.preventDefault();
    const rawReason =
      reviewSelectValue === '__custom__' ? reviewCustomReason : reviewSelectValue;
    const validated = buildDecisionReviewCommand({
      reason: rawReason,
      page: 1,
      size: reviewPageSize,
    });
    if (!validated.ok) {
      setReviewFilterError(validated.message);
      setAnnouncement(validated.message);
      return;
    }
    setReviewFilterError(null);
    setAppliedReviewReason(validated.normalizedReason);
    setReviewPageNum(1);
    void loadDecisionReview(validated.normalizedReason, 1, reviewPageSize);
  }

  function handleClearReviewFilter() {
    setReviewFilterError(null);
    setReviewSelectValue('');
    setReviewCustomReason('');
    setAppliedReviewReason('');
    setReviewPageNum(1);
    void loadDecisionReview('', 1, reviewPageSize);
  }

  function handleRetryAllFromBarrier() {
    setSecurityBarrierError(null);
    void loadSendPage(appliedFilters, sendPageNum, sendPageSize);
    void loadDecisionReview(appliedReviewReason, reviewPageNum, reviewPageSize);
  }

  const consumerSignal = getServiceSignalPresentation(
    'consumer',
    sendData ? sendData.consumer : 'unknown',
  );
  const interlockSignal = getServiceSignalPresentation(
    'interlock',
    sendData ? sendData.interlock : 'unknown',
  );

  return (
    <div className="space-y-3 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Franja persistente de testing y solo lectura */}
      <section
        aria-label="Advertencia permanente de automatizaciones"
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
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            Automatización deshabilitada
          </span>
        </div>

        <p className="text-[11px] text-[var(--text-secondary)] sm:text-xs">
          Proyecciones ReadCommitted · sin polling ni envío comercial
        </p>
      </section>

      {!contractMonitorEnabled ? (
        <section
          role="alert"
          className="space-y-2.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8"
        >
          <div className="flex justify-center">
            <CompactTag label="Ámbito no habilitado" tone="warning" showDot />
          </div>
          <h2 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
            Seguimiento de automatizaciones no disponible
          </h2>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            El perfil o el origen de esta sesión no autoriza consultar intenciones de envío ni decisiones de contrato. Las pestañas anteriores permanecen independientes.
          </p>
        </section>
      ) : securityBarrierError ? (
        <section
          role="alert"
          data-testid="automations-security-barrier"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8"
        >
          <div className="flex justify-center">
            <CompactTag label="Consulta bloqueada" tone="danger" showDot />
          </div>
          <h2
            ref={barrierHeadingRef}
            tabIndex={-1}
            className="mx-auto w-fit rounded px-2 py-0.5 text-lg font-bold text-[var(--text-primary)] outline-none"
          >
            {catalogBarrierHeading(securityBarrierError)}
          </h2>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            {securityBarrierError.message}
          </p>

          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            {securityBarrierError.needsLogin ? (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:text-sm"
              >
                Ir a iniciar sesión
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleRetryAllFromBarrier}
                  className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:text-sm"
                >
                  Reintentar consulta
                </button>
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
                >
                  Volver al inicio
                </Link>
              </>
            )}
          </div>
        </section>
      ) : (
        <div className="space-y-3 md:space-y-4">
          {/* Sub-encabezado de automatizaciones */}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight text-[var(--text-primary)] sm:text-lg">
                Seguimiento de automatizaciones
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Intenciones de envío, auditoría del proveedor privado y decisiones que requieren revisión.
              </p>
            </div>
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Consulta manual · {filtersAreActive ? 'conjunto filtrado activo' : 'sin filtros en intenciones'}
            </span>
          </div>

          {/* 3 señales de estado de servicios (consumer / interlock unknown explícito + comercial deshabilitado) */}
          <section
            aria-label="Señales operativas reportadas"
            className="grid grid-cols-1 gap-2.5 md:grid-cols-3"
          >
            <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-xs font-bold text-[var(--text-primary)] sm:text-[13px]">
                  {consumerSignal.title}
                </strong>
                <CompactTag label={consumerSignal.badgeLabel} tone={consumerSignal.tone} wrap />
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {consumerSignal.description}
              </p>
            </div>

            <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-xs font-bold text-[var(--text-primary)] sm:text-[13px]">
                  {interlockSignal.title}
                </strong>
                <CompactTag label={interlockSignal.badgeLabel} tone={interlockSignal.tone} wrap />
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {interlockSignal.description}
              </p>
            </div>

            <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-xs font-bold text-[var(--text-primary)] sm:text-[13px]">
                  Modo comercial
                </strong>
                <CompactTag label="Deshabilitado" tone="warning" showDot />
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                Las confirmaciones corresponden únicamente al proveedor privado de pruebas; sin envíos reales.
              </p>
            </div>
          </section>

          {/* Barra de filtros para sendPage */}
          <section
            aria-label="Filtrar intenciones de envío"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2.5 sm:px-4">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Filtrar intenciones
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)] sm:text-xs">
                  Los indicadores principales y de diagnóstico reflejan el conjunto filtrado en el servidor.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearSendFilters}
                disabled={sendLoading}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-55 sm:min-h-[36px]"
              >
                Limpiar filtros
              </button>
            </div>

            <form onSubmit={handleApplySendFilters} className="space-y-3 p-3.5 sm:p-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(145px,1fr)_minmax(160px,1.25fr)_minmax(135px,0.95fr)_minmax(135px,0.95fr)_auto] lg:items-end">
                <label className="block min-w-0">
                  <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Estado de intención
                  </span>
                  <select
                    id="automations-filter-state"
                    value={draftFilters.state}
                    onChange={(e) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        state: e.target.value as SendStatus | '',
                      }))
                    }
                    className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] sm:min-h-[38px] sm:text-sm"
                  >
                    <option value="">Todos los estados</option>
                    {AUTOMATIONS_ALL_SEND_STATES.map((code) => (
                      <option key={code} value={code}>
                        {getAutomationSendStatusPresentation(code).label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block min-w-0">
                  <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Orden (ID exacto)
                  </span>
                  <input
                    id="automations-filter-sale"
                    type="text"
                    inputMode="numeric"
                    maxLength={30}
                    value={draftFilters.sale}
                    onChange={(e) =>
                      setDraftFilters((prev) => ({ ...prev, sale: e.target.value }))
                    }
                    placeholder="Identificador externo numérico"
                    className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-mono text-xs text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] sm:min-h-[38px] sm:text-sm"
                  />
                </label>

                <label className="block min-w-0">
                  <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Desde (CDMX)
                  </span>
                  <input
                    id="automations-filter-from"
                    type="date"
                    value={draftFilters.fromYmd}
                    onChange={(e) =>
                      setDraftFilters((prev) => ({ ...prev, fromYmd: e.target.value }))
                    }
                    className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] sm:min-h-[38px] sm:text-sm"
                  />
                </label>

                <label className="block min-w-0">
                  <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Hasta (CDMX, inclusivo)
                  </span>
                  <input
                    id="automations-filter-to"
                    type="date"
                    value={draftFilters.toYmd}
                    onChange={(e) =>
                      setDraftFilters((prev) => ({ ...prev, toYmd: e.target.value }))
                    }
                    className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] sm:min-h-[38px] sm:text-sm"
                  />
                </label>

                <button
                  type="submit"
                  disabled={sendLoading}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-55 sm:min-h-[38px] sm:text-sm"
                >
                  Aplicar filtros
                </button>
              </div>

              <details className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
                <summary className="flex min-h-[36px] cursor-pointer items-center text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  Filtros avanzados: solicitud (UUID), intención (UUID) y motivo exacto
                </summary>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 pb-1 md:grid-cols-3">
                  <label className="block min-w-0">
                    <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Solicitud (UUID)
                    </span>
                    <input
                      id="automations-filter-request"
                      type="text"
                      maxLength={40}
                      value={draftFilters.request}
                      onChange={(e) =>
                        setDraftFilters((prev) => ({ ...prev, request: e.target.value }))
                      }
                      placeholder="00000000-0000-4000-8000-..."
                      className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] sm:min-h-[36px]"
                    />
                  </label>

                  <label className="block min-w-0">
                    <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Intención (UUID)
                    </span>
                    <input
                      id="automations-filter-id"
                      type="text"
                      maxLength={40}
                      value={draftFilters.id}
                      onChange={(e) =>
                        setDraftFilters((prev) => ({ ...prev, id: e.target.value }))
                      }
                      placeholder="00000000-0000-4000-8000-..."
                      className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] sm:min-h-[36px]"
                    />
                  </label>

                  <label className="block min-w-0">
                    <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                      Motivo exacto (código)
                    </span>
                    <input
                      id="automations-filter-reason"
                      type="text"
                      maxLength={80}
                      value={draftFilters.reason}
                      onChange={(e) =>
                        setDraftFilters((prev) => ({ ...prev, reason: e.target.value }))
                      }
                      placeholder="Ej. no_confirmation o previous_contact"
                      className="min-h-[44px] w-full min-w-0 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] sm:min-h-[36px]"
                    />
                  </label>
                </div>
              </details>

              {filterValidationError ? (
                <p
                  role="alert"
                  data-testid="automations-filter-error"
                  className="rounded-[6px] bg-[var(--tag-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--tag-danger-ink)]"
                >
                  {filterValidationError}
                </p>
              ) : null}

              {activeFilterTags.length > 0 ? (
                <div
                  aria-label="Filtros aplicados a intenciones"
                  className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-secondary)]"
                >
                  <span className="font-semibold text-[var(--text-primary)]">
                    Conjunto filtrado activo:
                  </span>
                  {activeFilterTags.map((tag) => (
                    <CompactTag key={tag} label={tag} tone="info" wrap />
                  ))}
                </div>
              ) : null}
            </form>
          </section>

          {/* 5 indicadores prioritarios (del conjunto filtrado completo; nunca desde filas locales ni 0 ante error) */}
          {sendLoading && !sendData ? (
            <section
              aria-busy="true"
              aria-label="Cargando indicadores de automatizaciones"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-24 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] motion-reduce:animate-none"
                />
              ))}
            </section>
          ) : indicators && sendData ? (
            <section
              aria-label="Indicadores del conjunto filtrado"
              data-testid="automations-indicators"
              className="space-y-2.5"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">Pendientes</p>
                  <strong className="mt-1 block font-mono text-2xl font-bold tabular-nums text-[var(--num-blue)]">
                    {formatDecimalAmountString(String(indicators.pendingCount))}
                  </strong>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Preparadas, cola o proceso (excl. aceptadas/inciertas)
                  </p>
                </div>

                <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Confirmadas (prueba)
                  </p>
                  <strong className="mt-1 block font-mono text-2xl font-bold tabular-nums text-[var(--tag-success-ink)]">
                    {formatDecimalAmountString(String(indicators.confirmedCount))}
                  </strong>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Proveedor HTTPS privado únicamente
                  </p>
                </div>

                <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">Inciertas</p>
                  <strong className="mt-1 block font-mono text-2xl font-bold tabular-nums text-[var(--num-amber)]">
                    {formatDecimalAmountString(String(indicators.uncertainCount))}
                  </strong>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Reenvío automático bloqueado
                  </p>
                </div>

                <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">Rechazadas</p>
                  <strong className="mt-1 block font-mono text-2xl font-bold tabular-nums text-[var(--num-red)]">
                    {formatDecimalAmountString(String(indicators.rejectedCount))}
                  </strong>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Rechazo registrado en ensayo
                  </p>
                </div>

                <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">Bloqueadas</p>
                  <strong className="mt-1 block font-mono text-2xl font-bold tabular-nums text-[var(--num-red)]">
                    {formatDecimalAmountString(String(indicators.blockedCount))}
                  </strong>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    No autorizadas por regla/evidencia
                  </p>
                </div>
              </div>

              {/* Resumen compacto de estados complementarios */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Otros estados ({filtersAreActive ? 'filtro actual' : 'ámbito completo'}):
                  </span>
                  <span>
                    Aceptadas:{' '}
                    <strong className="font-mono text-[var(--text-primary)]">
                      {formatDecimalAmountString(String(indicators.acceptedCount))}
                    </strong>
                  </span>
                  <span>
                    Canceladas:{' '}
                    <strong className="font-mono text-[var(--text-primary)]">
                      {formatDecimalAmountString(String(indicators.cancelledCount))}
                    </strong>
                  </span>
                  <span>
                    Obsoletas:{' '}
                    <strong className="font-mono text-[var(--text-primary)]">
                      {formatDecimalAmountString(String(indicators.staleCount))}
                    </strong>
                  </span>
                  <span>
                    Revisión manual:{' '}
                    <strong className="font-mono text-[var(--text-primary)]">
                      {formatDecimalAmountString(String(indicators.manualReviewCount))}
                    </strong>
                  </span>
                  {indicators.unknownGroups.map((ug) => (
                    <CompactTag
                      key={ug.state}
                      label={`Estado no catalogado ${ug.state}: ${ug.count}`}
                      tone="warning"
                      wrap
                    />
                  ))}
                </div>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Total en groups: {formatDecimalAmountString(String(sendData.total))}
                </span>
              </div>
            </section>
          ) : null}

          {/* Grilla principal: Bandeja + Diagnóstico (izq) y Decisiones para revisión (der) */}
          <div className="grid grid-cols-1 items-start gap-3 md:gap-4 xl:grid-cols-[minmax(0,1.95fr)_minmax(0,1fr)]">
            {/* Columna principal: Intenciones de envío + Lectura del conjunto filtrado */}
            <div className="min-w-0 space-y-3 md:space-y-4">
              {sendError ? (
                <section
                  role="alert"
                  data-testid="automations-send-error"
                  className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-center sm:p-6"
                >
                  <div className="flex justify-center">
                    <CompactTag label="Error al consultar intenciones" tone="warning" showDot />
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Bandeja de intenciones no disponible ({sendError.statusCode ?? 'red'})
                  </h3>
                  <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                    {sendError.message}
                  </p>
                  <div className="flex justify-center">
                    <button
                      type="button"
                      disabled={sendLoading}
                      onClick={() => void loadSendPage(appliedFilters, sendPageNum, sendPageSize)}
                      className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-55 sm:min-h-[38px] sm:text-sm"
                    >
                      {sendLoading ? 'Consultando…' : 'Reintentar intenciones'}
                    </button>
                  </div>
                </section>
              ) : sendLoading && !sendData ? (
                <div className="h-64 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] motion-reduce:animate-none" />
              ) : sendData && indicators ? (
                <>
                  <AutomationsIntentsSection
                    data={sendData}
                    filtersAreActive={filtersAreActive}
                    isLoading={sendLoading}
                    pageSize={sendPageSize}
                    onChangePage={handleChangeSendPage}
                    onChangePageSize={handleChangeSendPageSize}
                    onOpenHistory={openIntentDrawer}
                  />

                  <section
                    aria-label="Diagnóstico del conjunto filtrado"
                    data-testid="automations-diagnostic-summary"
                    className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                        Lectura del conjunto filtrado
                      </h3>
                      <CompactTag
                        label="Histórico ReadCommitted · no disponibilidad en vivo"
                        tone="neutral"
                        wrap
                      />
                    </div>

                    <dl className="mt-3 grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          Pendiente más antigua (oldestMs)
                        </dt>
                        <dd className="mt-0.5 font-mono text-sm font-bold text-[var(--text-primary)]">
                          {indicators.oldestPending.primary}
                        </dd>
                        <dd className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                          {indicators.oldestPending.detail}
                        </dd>
                      </div>

                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          Repeticiones detectadas (duplicates)
                        </dt>
                        <dd className="mt-0.5 font-mono text-sm font-bold text-[var(--text-primary)]">
                          {formatDecimalAmountString(String(sendData.duplicates))}
                        </dd>
                        <dd className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                          No acredita transmisiones duplicadas ni cantidad exacta de mensajes evitados.
                        </dd>
                      </div>

                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          Última intención actualizada (last)
                        </dt>
                        <dd className="mt-0.5 text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                          {sendData.last ? (
                            <>
                              {getAutomationSendStatusPresentation(sendData.last.state).label} ·{' '}
                              {formatMexicoDateTime(sendData.last.updated, 'No disponible')}{' '}
                              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                                (…{sendData.last.id.slice(-8)})
                              </span>
                            </>
                          ) : (
                            'No disponible'
                          )}
                        </dd>
                        <dd className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                          Corresponde al registro actualizado más recientemente; no prueba actividad en vivo del consumidor.
                        </dd>
                      </div>

                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          Último error observado (latest)
                        </dt>
                        <dd className="mt-0.5 break-words text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                          {sendData.latest ? (
                            <>
                              {formatAutomationReason(sendData.latest.error)}{' '}
                              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                                ({sanitizeDisplayToken(sendData.latest.error)} ·{' '}
                                {formatMexicoShortTime(sendData.latest.updated)})
                              </span>
                            </>
                          ) : (
                            'Sin error registrado en registros actuales'
                          )}
                        </dd>
                        <dd className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                          Refleja el último error en el estado actual, no un historial exhaustivo de errores previos.
                        </dd>
                      </div>
                    </dl>
                  </section>
                </>
              ) : null}
            </div>

            {/* Columna secundaria: Decisiones para revisión independiente */}
            <AutomationsDecisionReviewSection
              data={reviewData}
              isLoading={reviewLoading}
              errorState={reviewError}
              selectValue={reviewSelectValue}
              customReason={reviewCustomReason}
              appliedReason={appliedReviewReason}
              validationError={reviewFilterError}
              pageSize={reviewPageSize}
              onChangeSelect={(val) => setReviewSelectValue(val)}
              onChangeCustom={(val) => setReviewCustomReason(val)}
              onSubmit={handleApplyReviewFilter}
              onClear={handleClearReviewFilter}
              onChangePage={(p) => {
                setReviewPageNum(p);
                void loadDecisionReview(appliedReviewReason, p, reviewPageSize);
              }}
              onChangePageSize={(sz) => {
                setReviewPageSize(sz);
                setReviewPageNum(1);
                void loadDecisionReview(appliedReviewReason, 1, sz);
              }}
              onRetry={() =>
                void loadDecisionReview(appliedReviewReason, reviewPageNum, reviewPageSize)
              }
            />
          </div>
        </div>
      )}

      {/* Panel lateral accesible de historial bajo demanda (sendHistory) */}
      {selectedIntentRow ? (
        <AutomationsHistoryDrawer
          intentRow={selectedIntentRow}
          historyData={historyData}
          isLoading={historyLoading}
          errorState={historyError}
          panelRef={drawerPanelRef}
          closeBtnRef={drawerCloseBtnRef}
          onClose={closeIntentDrawer}
          onRetry={() => void loadSendHistory(selectedIntentRow.id, selectedIntentRow.request)}
        />
      ) : null}
    </div>
  );
}

function AutomationsIntentsSection({
  data,
  filtersAreActive,
  isLoading,
  pageSize,
  onChangePage,
  onChangePageSize,
  onOpenHistory,
}: {
  data: LocalMonitoring;
  filtersAreActive: boolean;
  isLoading: boolean;
  pageSize: AutomationsPageSize;
  onChangePage: (page: number) => void;
  onChangePageSize: (size: AutomationsPageSize) => void;
  onOpenHistory: (row: AutomationSendRow, triggerEl: HTMLElement | null) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(data.total / data.size));
  const rangeStart = data.rows.length > 0 ? (data.page - 1) * data.size + 1 : 0;
  const rangeEnd = data.rows.length > 0 ? rangeStart + data.rows.length - 1 : 0;

  return (
    <section
      aria-label="Bandeja de intenciones de envío"
      data-testid="automations-intents-section"
      className="min-w-0 overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
            Intenciones de envío
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {formatDecimalAmountString(String(data.total))}{' '}
            {data.total === 1 ? 'registro' : 'registros'} ·{' '}
            {filtersAreActive ? 'conjunto filtrado' : 'todos los registros del ámbito'}
          </p>
        </div>

        <CompactTag label="Ordenadas por creación e id desc." tone="neutral" wrap />
      </header>

      {data.rows.length === 0 ? (
        <div
          data-testid="automations-intents-empty"
          className="space-y-1.5 px-4 py-8 text-center text-xs text-[var(--text-secondary)] sm:text-sm"
        >
          <p className="font-semibold text-[var(--text-primary)]">
            {data.total === 0
              ? 'No hay intenciones que coincidan con esta consulta.'
              : 'La página solicitada quedó sin filas por cambios concurrentes.'}
          </p>
          <p className="text-xs">
            Consultar esta vista es pasivo: nunca prepara ni transmite solicitudes al canal.
          </p>
        </div>
      ) : (
        <>
          {/* Tabla compacta para escritorio */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[11px] font-semibold text-[var(--text-secondary)]">
                  <th scope="col" className="w-[21%] px-4 py-2.5">
                    Estado
                  </th>
                  <th scope="col" className="w-[27%] px-3 py-2.5">
                    Órdenes verificadas / solicitud
                  </th>
                  <th scope="col" className="w-[18%] px-3 py-2.5">
                    Creación (CDMX)
                  </th>
                  <th scope="col" className="w-[20%] px-3 py-2.5">
                    Motivo / resultado
                  </th>
                  <th scope="col" className="w-[14%] px-4 py-2.5 text-right">
                    Consulta
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.rows.map((row) => {
                  const stMeta = getAutomationSendStatusPresentation(row.state);
                  const isUncertain = row.state === 'UNCERTAIN';
                  return (
                    <tr
                      key={row.id}
                      data-testid={`intent-row-${row.id}`}
                      className={
                        isUncertain
                          ? 'bg-[var(--tag-warning-bg)]/25 align-top'
                          : 'align-top hover:bg-[var(--bg-elevated)]'
                      }
                    >
                      <td className="px-4 py-3">
                        <SemanticBadge meta={stMeta} />
                        <span className="mt-1 block text-[11px] text-[var(--text-secondary)]">
                          {row.attempts} {row.attempts === 1 ? 'intento' : 'intentos'}
                          {row.duplicates > 0 ? ` · ${row.duplicates} rep.` : ''}
                        </span>
                      </td>

                      <td className="min-w-0 px-3 py-3">
                        {row.orders.length === 0 ? (
                          <span className="block font-medium text-[var(--text-secondary)]">
                            Sin orden acreditada
                          </span>
                        ) : (
                          <div className="space-y-0.5">
                            {row.orders.length > 1 ? (
                              <span className="block text-[10px] font-semibold text-[var(--text-secondary)]">
                                Múltiples órdenes verificadas (no es ID de paquete):
                              </span>
                            ) : null}
                            {row.orders.map((orderExternal) => {
                              const href = buildVerifiedPersonalizationHref(orderExternal);
                              return href ? (
                                <Link
                                  key={orderExternal}
                                  href={href}
                                  className="inline-flex items-center gap-1 break-all font-mono font-bold text-[var(--accent-text)] underline-offset-2 hover:underline"
                                >
                                  <span>{orderExternal}</span>
                                  <ExternalLinkArrow />
                                </Link>
                              ) : (
                                <span
                                  key={orderExternal}
                                  className="block break-all font-mono font-semibold text-[var(--text-primary)]"
                                >
                                  {sanitizeDisplayToken(orderExternal)}
                                </span>
                              );
                            })}
                          </div>
                        )}
                        <span
                          title={`Solicitud: ${row.request}\nIntención: ${row.id}`}
                          className="mt-1 block break-all font-mono text-[11px] text-[var(--text-secondary)]"
                        >
                          Sol: …{row.request.slice(-8)} · Int: …{row.id.slice(-8)}
                        </span>
                      </td>

                      <td className="px-3 py-3 text-[var(--text-primary)]">
                        <span className="block font-medium">
                          {formatMexicoDateTime(row.created, 'No disponible')}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-[var(--text-secondary)]">
                          Act: {formatMexicoShortTime(row.updated)}
                        </span>
                      </td>

                      <td className="min-w-0 px-3 py-3">
                        <p className="break-words text-[var(--text-primary)]">
                          {describeIntentOutcome(row)}
                        </p>
                        {row.error ? (
                          <span className="mt-0.5 block break-all font-mono text-[11px] text-[var(--text-secondary)]">
                            {sanitizeDisplayToken(row.error)}
                          </span>
                        ) : null}
                        {isUncertain ? (
                          <span className="mt-1 block text-[11px] font-semibold text-[var(--tag-warning-ink)]">
                            Reenvío automático bloqueado
                          </span>
                        ) : null}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => onOpenHistory(row, e.currentTarget)}
                          className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                        >
                          Ver historial
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tarjetas compactas para tableta y móvil */}
          <ul className="divide-y divide-[var(--border-subtle)] lg:hidden">
            {data.rows.map((row) => {
              const stMeta = getAutomationSendStatusPresentation(row.state);
              const isUncertain = row.state === 'UNCERTAIN';
              return (
                <li
                  key={row.id}
                  data-testid={`intent-card-${row.id}`}
                  className={`space-y-2 p-3.5 text-xs ${
                    isUncertain ? 'bg-[var(--tag-warning-bg)]/20' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SemanticBadge meta={stMeta} />
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {formatMexicoDateTime(row.created, 'No disponible')}
                    </span>
                  </div>

                  <div className="min-w-0 space-y-1">
                    {row.orders.length === 0 ? (
                      <p className="font-medium text-[var(--text-secondary)]">
                        Sin orden acreditada
                      </p>
                    ) : (
                      row.orders.map((orderExternal) => {
                        const href = buildVerifiedPersonalizationHref(orderExternal);
                        return href ? (
                          <Link
                            key={orderExternal}
                            href={href}
                            className="inline-flex min-h-[32px] items-center gap-1 break-all font-mono text-sm font-bold text-[var(--accent-text)] underline-offset-2 hover:underline"
                          >
                            <span>Orden {orderExternal}</span>
                            <ExternalLinkArrow />
                          </Link>
                        ) : (
                          <p
                            key={orderExternal}
                            className="break-all font-mono text-sm font-bold text-[var(--text-primary)]"
                          >
                            Orden {sanitizeDisplayToken(orderExternal)}
                          </p>
                        );
                      })
                    )}
                    <p className="break-all font-mono text-[11px] text-[var(--text-secondary)]">
                      Solicitud: {row.request}
                    </p>
                    <p className="break-all font-mono text-[11px] text-[var(--text-secondary)]">
                      Intención: {row.id}
                    </p>
                  </div>

                  <p className="break-words text-[var(--text-secondary)]">
                    {row.error
                      ? `${describeIntentOutcome(row)} (${sanitizeDisplayToken(row.error)})`
                      : describeIntentOutcome(row)}
                  </p>

                  {isUncertain ? (
                    <p className="rounded-[6px] bg-[var(--tag-warning-bg)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--tag-warning-ink)]">
                      {UNCERTAIN_LOCKED_NOTICE}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {row.attempts} {row.attempts === 1 ? 'intento' : 'intentos'} ·{' '}
                      {row.duplicates} rep.
                    </span>
                    <button
                      type="button"
                      onClick={(e) => onOpenHistory(row, e.currentTarget)}
                      className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                    >
                      Ver historial
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {/* Paginación desde servidor para sendPage */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs sm:px-5">
        <span data-testid="automations-send-range" className="text-[var(--text-secondary)]">
          {data.total > 0
            ? `${formatDecimalAmountString(String(rangeStart))}–${formatDecimalAmountString(String(rangeEnd))} de ${formatDecimalAmountString(String(data.total))}`
            : '0 resultados'}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span>Por página</span>
            <select
              id="automations-page-size"
              value={pageSize}
              disabled={isLoading}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (isValidAutomationsPageSize(n)) {
                  onChangePageSize(n);
                }
              }}
              className="min-h-[44px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-semibold text-[var(--text-primary)] sm:min-h-[34px]"
            >
              {AUTOMATIONS_PAGE_SIZES.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isLoading || data.page <= 1}
              onClick={() => onChangePage(Math.max(1, data.page - 1))}
              className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45 sm:min-h-[34px]"
            >
              ← Anterior
            </button>
            <span data-testid="automations-send-page-counter" className="font-mono text-[var(--text-secondary)]">
              {data.page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={isLoading || data.page >= totalPages}
              onClick={() => onChangePage(Math.min(totalPages, data.page + 1))}
              className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45 sm:min-h-[34px]"
            >
              Siguiente →
            </button>
          </div>
        </div>
      </footer>
    </section>
  );
}

function AutomationsDecisionReviewSection({
  data,
  isLoading,
  errorState,
  selectValue,
  customReason,
  appliedReason,
  validationError,
  pageSize,
  onChangeSelect,
  onChangeCustom,
  onSubmit,
  onClear,
  onChangePage,
  onChangePageSize,
  onRetry,
}: {
  data: DecisionReviewResponse | null;
  isLoading: boolean;
  errorState: CatalogClientError | null;
  selectValue: string;
  customReason: string;
  appliedReason: string;
  validationError: string | null;
  pageSize: ReviewPageSize;
  onChangeSelect: (val: string) => void;
  onChangeCustom: (val: string) => void;
  onSubmit: (e: FormEvent) => void;
  onClear: () => void;
  onChangePage: (page: number) => void;
  onChangePageSize: (size: ReviewPageSize) => void;
  onRetry: () => void;
}) {
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;
  const rangeStart = data && data.records.length > 0 ? (data.page - 1) * data.size + 1 : 0;
  const rangeEnd = data && data.records.length > 0 ? rangeStart + data.records.length - 1 : 0;

  return (
    <aside
      aria-label="Decisiones que requieren revisión"
      data-testid="automations-decision-review"
      className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
            Decisiones para revisión
          </h3>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            Consulta independiente · decisiones vigentes bloqueadas o en revisión manual
          </p>
        </div>

        <CompactTag
          label={
            errorState
              ? 'No disponible'
              : data
                ? `${formatDecimalAmountString(String(data.total))} vigentes`
                : 'Consultando…'
          }
          tone={errorState ? 'warning' : 'neutral'}
        />
      </header>

      <form onSubmit={onSubmit} className="space-y-2 border-b border-[var(--border-subtle)] p-3.5 sm:p-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1 basis-[180px]">
            <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
              Motivo exacto (independiente)
            </span>
            <select
              id="review-filter-reason"
              value={selectValue}
              onChange={(e) => onChangeSelect(e.target.value)}
              className="min-h-[44px] w-full min-w-0 max-w-full rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] sm:min-h-[36px]"
            >
              <option value="">Todos los motivos</option>
              {REVIEW_COMMON_REASONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
              <option value="__custom__">Otro código exacto…</option>
            </select>
          </label>

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-55 sm:min-h-[36px]"
          >
            Aplicar
          </button>

          {appliedReason ? (
            <button
              type="button"
              disabled={isLoading}
              onClick={onClear}
              className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] sm:min-h-[36px]"
            >
              Limpiar
            </button>
          ) : null}
        </div>

        {selectValue === '__custom__' ? (
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
              Código exacto personalizado
            </span>
            <input
              id="review-filter-reason-custom"
              type="text"
              maxLength={80}
              value={customReason}
              onChange={(e) => onChangeCustom(e.target.value)}
              placeholder="Ej. contact_manual_review"
              className="min-h-[44px] w-full rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] sm:min-h-[36px]"
            />
          </label>
        ) : null}

        {validationError ? (
          <p
            role="alert"
            className="rounded-[6px] bg-[var(--tag-danger-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--tag-danger-ink)]"
          >
            {validationError}
          </p>
        ) : null}

        {appliedReason ? (
          <p className="text-[11px] text-[var(--text-secondary)]">
            Filtro activo en revisión: <strong className="font-mono text-[var(--text-primary)]">{appliedReason}</strong>
          </p>
        ) : null}
      </form>

      {errorState ? (
        <div
          role="alert"
          data-testid="automations-review-error"
          className="space-y-2.5 p-5 text-center text-xs"
        >
          <p className="font-semibold text-[var(--text-primary)]">
            No se pudieron cargar las decisiones para revisión ({errorState.statusCode ?? 'red'}).
          </p>
          <p className="text-[var(--text-secondary)]">{errorState.message}</p>
          <button
            type="button"
            disabled={isLoading}
            onClick={onRetry}
            className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:min-h-[36px]"
          >
            Reintentar revisión
          </button>
        </div>
      ) : isLoading && !data ? (
        <div className="space-y-2 p-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : data && data.records.length === 0 ? (
        <div
          data-testid="automations-review-empty"
          className="px-4 py-7 text-center text-xs text-[var(--text-secondary)]"
        >
          Sin decisiones vigentes para revisión{appliedReason ? ` con motivo ${appliedReason}` : ''}.
        </div>
      ) : data ? (
        <ul className="divide-y divide-[var(--border-subtle)]">
          {data.records.map((rec) => {
            const decMeta = getDecisionStatusPresentation(rec.state);
            return (
              <li
                key={rec.id}
                data-testid={`review-row-${rec.id}`}
                className="space-y-1.5 px-4 py-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CompactTag label={decMeta.label} tone={decMeta.tone} showDot wrap />
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                      v{rec.version}
                    </span>
                  </div>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    {formatMexicoDateTime(rec.created, 'Fecha n/d')}
                  </span>
                </div>

                <p className="font-semibold text-[var(--text-primary)]">
                  {formatAutomationReason(rec.reason)}
                </p>
                <p className="break-all font-mono text-[11px] text-[var(--text-secondary)]">
                  Código: {sanitizeDisplayToken(rec.reason)} · Decisión: …{rec.id.slice(-8)}
                </p>

                {rec.orders.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Sin venta acreditada en el registro.
                  </p>
                ) : (
                  <div className="space-y-0.5 pt-0.5">
                    {rec.orders.map((orderExternal) => {
                      const href = buildVerifiedPersonalizationHref(orderExternal);
                      return href ? (
                        <Link
                          key={orderExternal}
                          href={href}
                          className="inline-flex min-h-[32px] items-center gap-1 break-all font-mono font-bold text-[var(--accent-text)] underline-offset-2 hover:underline"
                        >
                          <span>Orden {orderExternal} (v13)</span>
                          <ExternalLinkArrow />
                        </Link>
                      ) : (
                        <span
                          key={orderExternal}
                          className="block break-all font-mono text-[var(--text-primary)]"
                        >
                          {sanitizeDisplayToken(orderExternal)}
                        </span>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}

      {data && !errorState ? (
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs">
          <span className="text-[var(--text-secondary)]">
            {data.total > 0 ? `${rangeStart}–${rangeEnd} de ${data.total}` : '0 resultados'}
          </span>

          <div className="flex items-center gap-1.5">
            <select
              aria-label="Revisiones por página"
              value={pageSize}
              disabled={isLoading}
              onChange={(e) => {
                const n = Number(e.target.value);
                if ((REVIEW_PAGE_SIZES as readonly number[]).includes(n)) {
                  onChangePageSize(n as ReviewPageSize);
                }
              }}
              className="min-h-[44px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-semibold text-[var(--text-primary)] sm:min-h-[32px]"
            >
              {REVIEW_PAGE_SIZES.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Revisiones anteriores"
              disabled={isLoading || data.page <= 1}
              onClick={() => onChangePage(Math.max(1, data.page - 1))}
              className="inline-flex min-h-[44px] min-w-[40px] items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45 sm:min-h-[32px]"
            >
              ‹
            </button>
            <span className="font-mono text-[11px] text-[var(--text-secondary)]">
              {data.page}/{totalPages}
            </span>
            <button
              type="button"
              aria-label="Revisiones siguientes"
              disabled={isLoading || data.page >= totalPages}
              onClick={() => onChangePage(Math.min(totalPages, data.page + 1))}
              className="inline-flex min-h-[44px] min-w-[40px] items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45 sm:min-h-[32px]"
            >
              ›
            </button>
          </div>
        </footer>
      ) : null}

      <div className="border-t border-[var(--border-subtle)] p-3.5 sm:p-4">
        <div className="rounded-[7px] bg-[var(--tag-warning-bg)] px-3 py-2.5 text-xs text-[var(--tag-warning-ink)]">
          <strong className="block font-bold">Resultados inciertos</strong>
          <p className="mt-0.5 leading-relaxed">{UNCERTAIN_LOCKED_NOTICE}</p>
        </div>
      </div>
    </aside>
  );
}

function AutomationsHistoryDrawer({
  intentRow,
  historyData,
  isLoading,
  errorState,
  panelRef,
  closeBtnRef,
  onClose,
  onRetry,
}: {
  intentRow: AutomationSendRow;
  historyData: LocalSendHistory | null;
  isLoading: boolean;
  errorState: CatalogClientError | null;
  panelRef: RefObject<HTMLElement | null>;
  closeBtnRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onRetry: () => void;
}) {
  const effectiveRow = historyData ? historyData.row : intentRow;
  const effectiveState = effectiveRow.state;
  const stMeta = getAutomationSendStatusPresentation(effectiveState);
  const stateChangedConcurrently = Boolean(historyData && historyData.row.state !== intentRow.state);

  function handleDialogKeyDown(e: ReactKeyboardEvent<HTMLElement>) {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const focusables = getFocusableElements(panelRef.current);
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

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
      <div className="fixed inset-0" aria-hidden="true" onClick={onClose} />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="automation-history-title"
        data-testid="automations-history-drawer"
        onKeyDown={handleDialogKeyDown}
        className="relative z-10 flex h-full w-full max-w-[540px] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2
              id="automation-history-title"
              className="text-base font-bold text-[var(--text-primary)] sm:text-lg"
            >
              Historial de intención
            </h2>
            <p className="mt-0.5 break-all font-mono text-[11px] text-[var(--text-secondary)]">
              {intentRow.id}
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar historial"
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[38px]"
          >
            Cerrar ×
          </button>
        </header>

        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 text-xs sm:px-5">
          <section className="space-y-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SemanticBadge meta={stMeta} />
              <span className="text-[11px] text-[var(--text-secondary)]">
                Creación: {formatMexicoDateTime(effectiveRow.created, 'No disponible')}
              </span>
            </div>

            {stateChangedConcurrently ? (
              <p className="rounded-[6px] bg-[var(--tag-info-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--tag-info-ink)]">
                Actualización concurrente: la bandeja mostraba {intentRow.state} y el detalle reciente devuelve {effectiveState}.
              </p>
            ) : null}

            <dl className="grid grid-cols-1 gap-2.5 border-t border-[var(--border-subtle)] pt-2.5 sm:grid-cols-2">
              <div className="min-w-0 sm:col-span-2">
                <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Identificador completo de intención
                </dt>
                <dd className="mt-0.5 select-all break-all font-mono font-semibold text-[var(--text-primary)]">
                  {effectiveRow.id}
                </dd>
              </div>

              <div className="min-w-0 sm:col-span-2">
                <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Solicitud asociada
                </dt>
                <dd className="mt-0.5 select-all break-all font-mono text-[var(--text-primary)]">
                  {effectiveRow.request}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Última actualización (CDMX)
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                  {formatMexicoDateTime(effectiveRow.updated, 'No disponible')}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Intentos / repeticiones
                </dt>
                <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                  {effectiveRow.attempts} intento(s) · {effectiveRow.duplicates} rep.
                </dd>
              </div>

              {historyData ? (
                <>
                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Plantilla y borrador del intento
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                      Plantilla v{historyData.row.templateVersion} · Borrador v
                      {historyData.row.draftVersion}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Comprobante privado (ensayo)
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-[var(--text-primary)]">
                      {historyData.row.receipt
                        ? sanitizeDisplayToken(historyData.row.receipt)
                        : 'Sin comprobante registrado'}
                    </dd>
                  </div>
                </>
              ) : null}
            </dl>
          </section>

          {effectiveState === 'UNCERTAIN' ? (
            <section
              role="alert"
              data-testid="drawer-uncertain-warning"
              className="rounded-[9px] border border-amber-700/25 bg-[var(--tag-warning-bg)] p-3.5 text-[var(--tag-warning-ink)]"
            >
              <strong className="block font-bold">Advertencia de incertidumbre</strong>
              <p className="mt-1 leading-relaxed">{UNCERTAIN_LOCKED_NOTICE}</p>
            </section>
          ) : null}

          {effectiveState === 'CONFIRMED' ? (
            <section className="rounded-[9px] border border-emerald-700/25 bg-[var(--tag-success-bg)] p-3 text-[var(--tag-success-ink)]">
              Confirmación emitida únicamente por el proveedor privado de pruebas. No acredita entrega real ni lectura por compradores reales.
            </section>
          ) : null}

          <section className="space-y-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              Órdenes verificadas en esta intención
            </h3>
            {intentRow.orders.length === 0 ? (
              <p className="text-[var(--text-secondary)]">
                Sin órdenes verificadas en el registro listado.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {intentRow.orders.map((orderExternal) => {
                  const href = buildVerifiedPersonalizationHref(orderExternal);
                  return href ? (
                    <Link
                      key={orderExternal}
                      href={href}
                      className="inline-flex min-h-[44px] items-center justify-between gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-mono font-bold text-[var(--accent-text)] hover:border-[var(--accent)] sm:min-h-[38px]"
                    >
                      <span className="break-all">Ver personalización {orderExternal} (v13)</span>
                      <ExternalLinkArrow />
                    </Link>
                  ) : (
                    <span
                      key={orderExternal}
                      className="break-all font-mono text-[var(--text-secondary)]"
                    >
                      {sanitizeDisplayToken(orderExternal)}
                    </span>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-2.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              Línea temporal persistida (sendHistory)
            </h3>

            {isLoading && !historyData ? (
              <div className="space-y-2">
                <div className="h-10 animate-pulse rounded-[6px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
                <div className="h-10 animate-pulse rounded-[6px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
              </div>
            ) : errorState ? (
              <div
                role="alert"
                data-testid="drawer-history-error"
                className="space-y-2 rounded-[7px] bg-[var(--tag-danger-bg)] p-3 text-[var(--tag-danger-ink)]"
              >
                <p className="font-semibold">
                  No se pudo cargar el historial ({errorState.statusCode ?? 'red'}).
                </p>
                <p>{errorState.message}</p>
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex min-h-[44px] items-center rounded-[6px] border border-current bg-[var(--bg-surface)] px-3 font-semibold text-[var(--text-primary)] sm:min-h-[34px]"
                >
                  Reintentar historial
                </button>
              </div>
            ) : historyData ? (
              historyData.history.length === 0 ? (
                <p className="text-[var(--text-secondary)]">
                  Sin eventos de auditoría registrados para esta intención.
                </p>
              ) : (
                <ol className="space-y-2 border-l-2 border-[var(--border-subtle)] pl-3">
                  {historyData.history.map((ev, idx) => {
                    const evMeta = getAutomationSendStatusPresentation(ev.state);
                    return (
                      <li key={`${ev.state}-${ev.at}-${idx}`} className="space-y-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {evMeta.label}
                          </span>
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            {formatMexicoDateTime(ev.at, 'Fecha n/d')}
                          </span>
                        </div>
                        {ev.reason ? (
                          <p className="break-words text-[11px] text-[var(--text-secondary)]">
                            {formatAutomationReason(ev.reason)}{' '}
                            <span className="font-mono">
                              ({sanitizeDisplayToken(ev.reason)})
                            </span>
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )
            ) : null}

            <p className="border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-secondary)]">
              Muestra únicamente las transiciones reales devueltas por el servidor. Nunca reconstruye eventos faltantes ni incluye cuerpos de conversación ni destinatarios.
            </p>
          </section>
        </div>
      </aside>
    </div>
  );
}
