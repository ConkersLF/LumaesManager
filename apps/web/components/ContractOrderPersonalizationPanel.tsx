'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LocalDecision, LocalOrderHistory, LocalSendHistory } from '@lumaes/contracts';
import type { CatalogClientError } from '../lib/catalog-contract';
import { formatDecimalAmountString, sanitizeDisplayToken } from '../lib/contract-sales';
import { formatMexicoDateTime } from '../lib/format';
import {
  formatPersonalizationReason,
  getDecisionStatusPresentation,
  getEvaluationClassificationPresentation,
  getSendStatusPresentation,
  isValidOrderPersonalizationSize,
  ORDER_PERSONALIZATION_DEFAULT_SIZE,
  ORDER_PERSONALIZATION_PAGE_SIZES,
  postDecisionRead,
  postOrderPersonalization,
  postSendHistory,
  resolveDecisionDraftPresentation,
  type OrderPersonalizationPageSize,
  type OrderPersonalizationRequest,
  type OrderPersonalizationSend,
} from '../lib/order-personalization-contract';
import { postTemplateDetail, type TemplateDetailResponse } from '../lib/template-contract';
import { CompactTag } from './StatusBadges';

interface ContractOrderPersonalizationPanelProps {
  sale: string;
  isActive: boolean;
  refreshSignal: number;
  onSecurityError: (error: CatalogClientError) => void;
  onLoadingChange?: (loading: boolean) => void;
}

export function ContractOrderPersonalizationPanel({
  sale,
  isActive,
  refreshSignal,
  onSecurityError,
  onLoadingChange,
}: ContractOrderPersonalizationPanelProps) {
  const [page, setPage] = useState<number>(1);
  const [size, setSize] = useState<OrderPersonalizationPageSize>(
    ORDER_PERSONALIZATION_DEFAULT_SIZE,
  );
  const [data, setData] = useState<LocalOrderHistory | null>(null);
  const [fetchedAtMs, setFetchedAtMs] = useState<number>(() => Date.now());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorState, setErrorState] = useState<CatalogClientError | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  const [currentByRequest, setCurrentByRequest] = useState<Record<string, LocalDecision | null>>({});
  const [historyByRequest, setHistoryByRequest] = useState<
    Record<string, { records: LocalDecision[]; limitedTo50: boolean }>
  >({});
  const [sendById, setSendById] = useState<Record<string, LocalSendHistory>>({});
  const [templateById, setTemplateById] = useState<Record<string, TemplateDetailResponse>>({});
  const [subLoadingKey, setSubLoadingKey] = useState<string | null>(null);
  const [subNotice, setSubNotice] = useState<{ key: string; message: string } | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  const abortRef = useRef<AbortController | null>(null);
  const subAbortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef<number>(0);
  const subSeqRef = useRef<number>(0);
  const loadedKeyRef = useRef<string | null>(null);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      subAbortRef.current?.abort();
      onLoadingChange?.(false);
    };
  }, [onLoadingChange]);

  useEffect(() => {
    onLoadingChange?.(isLoading);
  }, [isLoading, onLoadingChange]);

  const clearPanelData = useCallback(() => {
    setData(null);
    setSelectedRequestId(null);
    setCurrentByRequest({});
    setHistoryByRequest({});
    setSendById({});
    setTemplateById({});
    setSubLoadingKey(null);
    setSubNotice(null);
  }, []);

  // Limpiar cualquier dato previo al cambiar de venta para no exponer información obsoleta
  useEffect(() => {
    abortRef.current?.abort();
    subAbortRef.current?.abort();
    reqSeqRef.current += 1;
    subSeqRef.current += 1;
    loadedKeyRef.current = null;
    setPage(1);
    setErrorState(null);
    clearPanelData();
  }, [clearPanelData, sale]);

  const loadPersonalization = useCallback(
    async (
      targetSale: string,
      targetPage: number,
      targetSize: OrderPersonalizationPageSize,
      allowOutOfRangeAdjust = true,
    ) => {
      abortRef.current?.abort();
      subAbortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      const mySeq = ++reqSeqRef.current;
      subSeqRef.current += 1;

      setIsLoading(true);
      setErrorState(null);

      const res = await postOrderPersonalization(targetSale, targetPage, targetSize, ac.signal);
      if (!mountedRef.current || mySeq !== reqSeqRef.current) return;

      if (!res.ok) {
        if ('aborted' in res) return;
        setIsLoading(false);
        clearPanelData();
        loadedKeyRef.current = null;
        if (res.error.securityBarrier) {
          onSecurityError(res.error);
          return;
        }
        setErrorState(res.error);
        setAnnouncement(res.error.message);
        return;
      }

      const payload = res.data;
      // Si el servidor cambió total entre consultas de paginación y la página quedó vacía fuera de rango, reajustar
      const maxPage = Math.max(1, Math.ceil(payload.total / payload.size));
      if (allowOutOfRangeAdjust && payload.total > 0 && payload.requests.length === 0 && targetPage > maxPage) {
        setPage(maxPage);
        void loadPersonalization(targetSale, maxPage, targetSize, false);
        return;
      }

      setIsLoading(false);
      setErrorState(null);
      setData(payload);
      setFetchedAtMs(Date.now());
      loadedKeyRef.current = `${targetSale}:${targetPage}:${targetSize}:${refreshSignal}`;
      setCurrentByRequest({});
      setHistoryByRequest({});
      setSendById({});
      setTemplateById({});
      setSubNotice(null);
      setSelectedRequestId((prev) =>
        prev && payload.requests.some((r) => r.request === prev)
          ? prev
          : (payload.requests[0]?.request ?? null),
      );
      setAnnouncement(
        payload.total === 0
          ? 'Consulta de personalización completada: sin evaluaciones registradas.'
          : `Consulta de personalización completada: ${payload.total} evaluación(es) persistidas.`,
      );
    },
    [clearPanelData, onSecurityError, refreshSignal],
  );

  // Carga bajo demanda al abrir la pestaña o al cambiar página / tamaño / refreshSignal en pestaña activa
  useEffect(() => {
    if (!isActive) return;
    const expectedKey = `${sale}:${page}:${size}:${refreshSignal}`;
    if (loadedKeyRef.current === expectedKey) return;
    void loadPersonalization(sale, page, size);
  }, [isActive, loadPersonalization, page, refreshSignal, sale, size]);

  async function handleFetchDecision(op: 'decisionCurrent' | 'decisionHistory', requestId: string) {
    subAbortRef.current?.abort();
    const ac = new AbortController();
    subAbortRef.current = ac;
    const mySubSeq = ++subSeqRef.current;
    const opKey = `${op}:${requestId}`;
    setSubLoadingKey(opKey);
    setSubNotice(null);

    const res = await postDecisionRead(op, requestId, ac.signal);
    if (!mountedRef.current || mySubSeq !== subSeqRef.current) return;
    if (!res.ok) {
      if ('aborted' in res) return;
      setSubLoadingKey(null);
      if (res.error.securityBarrier) {
        onSecurityError(res.error);
        return;
      }
      setSubNotice({ key: requestId, message: res.error.message });
      return;
    }

    setSubLoadingKey(null);
    setFetchedAtMs(Date.now());
    if (op === 'decisionCurrent') {
      const first = res.data.records[0] ?? null;
      setCurrentByRequest((prev) => ({ ...prev, [requestId]: first }));
      if (!first) {
        setSubNotice({
          key: requestId,
          message: 'El servidor no reportó una decisión actual para esta solicitud.',
        });
      }
    } else {
      setHistoryByRequest((prev) => ({
        ...prev,
        [requestId]: { records: res.data.records, limitedTo50: res.data.records.length >= 50 },
      }));
    }
  }

  async function handleRefreshSendHistory(sendId: string) {
    subAbortRef.current?.abort();
    const ac = new AbortController();
    subAbortRef.current = ac;
    const mySubSeq = ++subSeqRef.current;
    const opKey = `send:${sendId}`;
    setSubLoadingKey(opKey);
    setSubNotice(null);

    const res = await postSendHistory(sendId, ac.signal);
    if (!mountedRef.current || mySubSeq !== subSeqRef.current) return;
    if (!res.ok) {
      if ('aborted' in res) return;
      setSubLoadingKey(null);
      if (res.error.securityBarrier) {
        onSecurityError(res.error);
        return;
      }
      setSubNotice({ key: sendId, message: res.error.message });
      return;
    }

    setSubLoadingKey(null);
    setSendById((prev) => ({ ...prev, [sendId]: res.data }));
  }

  async function handleFetchTemplateMeta(templateId: string) {
    if (templateById[templateId]) return;
    subAbortRef.current?.abort();
    const ac = new AbortController();
    subAbortRef.current = ac;
    const mySubSeq = ++subSeqRef.current;
    const opKey = `tpl:${templateId}`;
    setSubLoadingKey(opKey);
    setSubNotice(null);

    const res = await postTemplateDetail(templateId, ac.signal);
    if (!mountedRef.current || mySubSeq !== subSeqRef.current) return;
    if (!res.ok) {
      if ('aborted' in res) return;
      setSubLoadingKey(null);
      if (res.error.securityBarrier) {
        onSecurityError(res.error);
        return;
      }
      setSubNotice({ key: templateId, message: res.error.message });
      return;
    }

    setSubLoadingKey(null);
    setTemplateById((prev) => ({ ...prev, [templateId]: res.data }));
  }

  if (isLoading && !data) {
    return (
      <section
        aria-busy="true"
        aria-label="Cargando personalización e historial"
        data-testid="personalization-loading"
        className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <p className="text-xs font-medium text-[var(--text-secondary)] sm:text-sm">
          Consultando evaluaciones, decisiones e historial de contacto de la orden{' '}
          <span className="font-mono font-semibold text-[var(--text-primary)]">{sale}</span>…
        </p>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.13fr)_minmax(0,1fr)]">
          <div className="h-56 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
          <div className="h-56 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
        </div>
      </section>
    );
  }

  if (errorState) {
    return (
      <section
        role="alert"
        data-testid="personalization-error"
        className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8"
      >
        <div className="flex justify-center">
          <CompactTag label="Personalización no disponible" tone="danger" showDot />
        </div>
        <h2 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
          {errorState.kind === 'not_found'
            ? 'Orden o registro no accesible (404)'
            : 'Consulta de personalización no disponible'}
        </h2>
        <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
          {errorState.message}
        </p>
        <div className="pt-1">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadPersonalization(sale, page, size)}
            className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[38px] sm:text-sm"
          >
            {isLoading ? 'Consultando…' : 'Reintentar personalización'}
          </button>
        </div>
      </section>
    );
  }

  if (!data) {
    return null;
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.size));
  const selectedIdx = Math.max(
    0,
    data.requests.findIndex((r) => r.request === selectedRequestId),
  );
  const selectedRequest: OrderPersonalizationRequest | null = data.requests[selectedIdx] ?? null;
  const globalEvalNumber = (data.page - 1) * data.size + selectedIdx + 1;

  return (
    <div className="space-y-3 md:space-y-4">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Cabecera de la sección */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
            Personalización e historial
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Evaluaciones, decisiones, borradores e intenciones de contacto persistidas · solo lectura
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <CompactTag
            label={`${data.total} ${data.total === 1 ? 'evaluación' : 'evaluaciones'}`}
            tone="neutral"
          />
          <CompactTag label="Sin acciones de envío" tone="warning" showDot />
        </div>
      </div>

      {/* Venta conocida sin evaluación */}
      {data.total === 0 || !selectedRequest ? (
        <section
          data-testid="personalization-empty"
          className="space-y-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8"
        >
          <div className="flex justify-center">
            <CompactTag label="0 evaluaciones" tone="neutral" />
          </div>
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            Sin evaluaciones registradas
          </h3>
          <p className="mx-auto max-w-lg text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            Esta venta existe en el contrato local, pero aún no registra evaluaciones ni solicitudes de personalización en el ámbito autorizado.
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Consultar esta vista es pasivo: no genera evaluaciones, borradores ni transmisiones.
          </p>
        </section>
      ) : (
        <>
          {/* Selector accesible entre todas las evaluaciones de la página visible */}
          {data.requests.length > 1 ? (
            <section
              aria-label="Evaluaciones en esta página"
              className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-3.5"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Evaluaciones de la página {data.page} ({data.requests.length} registros)
                </span>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Selecciona una solicitud para ver sus decisiones e intenciones sin mezclar historiales
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {data.requests.map((reqItem, idx) => {
                  const isSel = reqItem.request === selectedRequest.request;
                  const latestRec = reqItem.records[0] ?? null;
                  const decMeta = latestRec
                    ? getDecisionStatusPresentation(latestRec.state)
                    : null;
                  const itemNum = (data.page - 1) * data.size + idx + 1;
                  return (
                    <button
                      key={reqItem.request}
                      type="button"
                      aria-pressed={isSel}
                      data-testid={`select-eval-${reqItem.request}`}
                      onClick={() => setSelectedRequestId(reqItem.request)}
                      className={`inline-flex min-h-[44px] flex-wrap items-center gap-2 rounded-[7px] border px-3 py-1.5 text-left text-xs transition-colors sm:min-h-[38px] ${
                        isSel
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="font-mono font-semibold">
                        #{itemNum} · {reqItem.request.slice(0, 8)}…
                      </span>
                      <span>
                        {formatMexicoDateTime(reqItem.evaluation.evaluated, 'Fecha n/d')}
                      </span>
                      {decMeta ? (
                        <CompactTag label={decMeta.label} tone={decMeta.tone} />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Rejilla de 2 columnas en escritorio y 1 en tableta/móvil */}
          <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,1.13fr)_minmax(0,1fr)]">
            {/* Columna izquierda: Evaluación de personalización + Paginación + Historial de decisiones */}
            <div className="min-w-0 space-y-3 md:space-y-4">
              <EvaluationSection
                sale={sale}
                pack={data.pack}
                requestItem={selectedRequest}
                globalEvalNumber={globalEvalNumber}
                totalEvaluations={data.total}
                page={data.page}
                totalPages={totalPages}
                size={isValidOrderPersonalizationSize(data.size) ? data.size : size}
                isLoading={isLoading}
                onChangePage={(nextPage) => setPage(nextPage)}
                onChangeSize={(nextSize) => {
                  setSize(nextSize);
                  setPage(1);
                }}
              />

              <DecisionHistoryCard
                requestItem={selectedRequest}
                historyOverride={historyByRequest[selectedRequest.request] ?? null}
                nowMs={fetchedAtMs}
                subLoadingKey={subLoadingKey}
                subErrorMessage={
                  subNotice?.key === selectedRequest.request ? subNotice.message : null
                }
                onConsultCurrent={() =>
                  void handleFetchDecision('decisionCurrent', selectedRequest.request)
                }
                onConsultHistory={() =>
                  void handleFetchDecision('decisionHistory', selectedRequest.request)
                }
              />
            </div>

            {/* Columna derecha: Decisión vigente/registrada + Borrador + Historial de contacto */}
            <div className="min-w-0 space-y-3 md:space-y-4">
              <DecisionAndDraftCard
                requestItem={selectedRequest}
                currentOverride={
                  selectedRequest.request in currentByRequest
                    ? currentByRequest[selectedRequest.request]
                    : undefined
                }
                nowMs={fetchedAtMs}
                templateById={templateById}
                subLoadingKey={subLoadingKey}
                subNotice={subNotice}
                onFetchTemplate={(tplId) => void handleFetchTemplateMeta(tplId)}
              />

              <ContactHistoryCard
                requestItem={selectedRequest}
                historyRecords={
                  historyByRequest[selectedRequest.request]?.records ?? selectedRequest.records
                }
                sendOverrideMap={sendById}
                subLoadingKey={subLoadingKey}
                subNotice={subNotice}
                onRefreshSendHistory={(sendId) => void handleRefreshSendHistory(sendId)}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function EvaluationSection({
  sale,
  pack,
  requestItem,
  globalEvalNumber,
  totalEvaluations,
  page,
  totalPages,
  size,
  isLoading,
  onChangePage,
  onChangeSize,
}: {
  sale: string;
  pack: string | null;
  requestItem: OrderPersonalizationRequest;
  globalEvalNumber: number;
  totalEvaluations: number;
  page: number;
  totalPages: number;
  size: OrderPersonalizationPageSize;
  isLoading: boolean;
  onChangePage: (nextPage: number) => void;
  onChangeSize: (nextSize: OrderPersonalizationPageSize) => void;
}) {
  const { evaluation } = requestItem;
  const summary = evaluation.summary;

  return (
    <section
      aria-label="Evaluación de personalización"
      data-testid="personalization-evaluation-card"
      className="overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
            Evaluación de personalización
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Solicitud vinculada por el servidor ·{' '}
            {formatMexicoDateTime(evaluation.evaluated, 'Fecha no disponible')}
          </p>
        </div>
        <CompactTag
          label={`Evaluación ${globalEvalNumber} de ${totalEvaluations}`}
          tone="info"
        />
      </header>

      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              IDENTIDAD DE SOLICITUD
            </span>
            <p
              data-testid="personalization-request-id"
              className="mt-0.5 select-all break-all font-mono text-xs font-semibold text-[var(--text-primary)]"
            >
              {requestItem.request}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {pack !== null ? (
              <CompactTag label={`Paquete compartido · ${pack}`} tone="neutral" wrap />
            ) : (
              <CompactTag label="Sin paquete compartido" tone="neutral" />
            )}
            {evaluation.review ? (
              <CompactTag label="Requiere revisión" tone="warning" showDot />
            ) : null}
            {evaluation.incomplete ? (
              <CompactTag label="Evaluación incompleta" tone="warning" showDot />
            ) : null}
          </div>
        </div>

        {/* Resumen de 4 clasificaciones */}
        <div
          aria-label="Resumen de cantidades por clasificación"
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
            <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Con grabado
            </span>
            <strong
              data-testid="eval-sum-engraving"
              className="mt-0.5 block font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]"
            >
              {formatDecimalAmountString(summary.engraving)}
            </strong>
          </div>

          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
            <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Estándar
            </span>
            <strong
              data-testid="eval-sum-standard"
              className="mt-0.5 block font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]"
            >
              {formatDecimalAmountString(summary.standard)}
            </strong>
          </div>

          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
            <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Desconocida
            </span>
            <strong
              data-testid="eval-sum-unknown"
              className="mt-0.5 block font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]"
            >
              {formatDecimalAmountString(summary.unknown)}
            </strong>
          </div>

          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
            <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Ambigua
            </span>
            <strong
              data-testid="eval-sum-ambiguous"
              className="mt-0.5 block font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]"
            >
              {formatDecimalAmountString(summary.ambiguous)}
            </strong>
          </div>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Unidades totales de esta evaluación:{' '}
          <strong className="font-mono text-[var(--text-primary)]">
            {summary.units !== null ? formatDecimalAmountString(summary.units) : 'No disponible'}
          </strong>{' '}
          ({summary.lineCount} {summary.lineCount === 1 ? 'línea' : 'líneas'}).{' '}
          {pack !== null
            ? `El paquete ${pack} puede agrupar líneas de otras órdenes; no equivale necesariamente a las unidades individuales de la orden ${sale}.`
            : 'Cantidades persistidas únicamente para esta evaluación.'}
        </p>
      </div>

      {/* Líneas evaluadas */}
      {evaluation.lines.length === 0 ? (
        <div className="border-t border-[var(--border-subtle)] px-4 py-4 text-xs text-[var(--text-secondary)] sm:px-5">
          Esta evaluación no contiene líneas registradas.
        </div>
      ) : (
        <>
          <div className="hidden border-t border-[var(--border-subtle)] md:block">
            <table className="w-full table-fixed border-collapse text-left text-[13px]">
              <colgroup>
                <col className="w-[44%]" />
                <col className="w-[14%]" />
                <col className="w-[42%]" />
              </colgroup>
              <thead>
                <tr className="bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-secondary)]">
                  <th className="px-4 py-2.5 sm:px-5">Publicación / variante</th>
                  <th className="px-3 py-2.5">Unidades</th>
                  <th className="px-4 py-2.5 sm:px-5">Clasificación / regla</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {evaluation.lines.map((line, idx) => {
                  const clsMeta = getEvaluationClassificationPresentation(line.classification);
                  const isOtherOrder = line.order !== sale;
                  return (
                    <tr
                      key={`${line.order}-${line.item}-${line.variation ?? 'base'}-${idx}`}
                      className="align-top"
                    >
                      <td className="break-words [overflow-wrap:anywhere] px-4 py-3 sm:px-5">
                        <strong className="block font-bold text-[var(--accent-text)]">
                          {line.item} ·{' '}
                          {line.variation !== null
                            ? `variante ${line.variation}`
                            : 'sin variante'}
                        </strong>
                        <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                          {line.sku ? `SKU ${sanitizeDisplayToken(line.sku)}` : 'SKU no informado'}
                        </span>
                        <span
                          className={`mt-0.5 block font-mono text-[11px] ${
                            isOtherOrder
                              ? 'font-semibold text-[var(--tag-warning-ink)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {isOtherOrder
                            ? `Otra orden del paquete: ${line.order}`
                            : `Orden actual: ${line.order}`}
                        </span>
                      </td>

                      <td className="px-3 py-3 font-mono font-bold tabular-nums text-[var(--text-primary)]">
                        {line.quantity !== null
                          ? formatDecimalAmountString(line.quantity)
                          : 'No disponible'}
                      </td>

                      <td className="break-words px-4 py-3 sm:px-5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CompactTag label={clsMeta.label} tone={clsMeta.tone} showDot wrap />
                          {line.version !== null ? (
                            <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                              Regla v{line.version}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {formatPersonalizationReason(line.reason)}
                        </p>
                        {line.rule ? (
                          <details className="mt-1 text-[11px] text-[var(--text-secondary)]">
                            <summary className="cursor-pointer font-medium hover:text-[var(--text-primary)]">
                              Identificador de regla
                            </summary>
                            <p className="mt-0.5 select-all break-all font-mono">{line.rule}</p>
                          </details>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] md:hidden">
            {evaluation.lines.map((line, idx) => {
              const clsMeta = getEvaluationClassificationPresentation(line.classification);
              const isOtherOrder = line.order !== sale;
              return (
                <li
                  key={`${line.order}-${line.item}-${line.variation ?? 'base'}-m-${idx}`}
                  className="space-y-1.5 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <strong className="block break-words text-sm font-bold text-[var(--accent-text)]">
                        {line.item} ·{' '}
                        {line.variation !== null ? `variante ${line.variation}` : 'sin variante'}
                      </strong>
                      <p className="text-[var(--text-secondary)]">
                        {line.sku ? `SKU ${sanitizeDisplayToken(line.sku)}` : 'SKU no informado'}
                      </p>
                    </div>
                    <CompactTag label={clsMeta.label} tone={clsMeta.tone} showDot wrap />
                  </div>

                  <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                    Cantidad:{' '}
                    <strong className="font-bold text-[var(--text-primary)]">
                      {line.quantity !== null
                        ? formatDecimalAmountString(line.quantity)
                        : 'No disponible'}
                    </strong>{' '}
                    ·{' '}
                    {isOtherOrder
                      ? `Otra orden del paquete: ${line.order}`
                      : `Orden ${line.order}`}
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    {formatPersonalizationReason(line.reason)}
                    {line.version !== null ? ` · Regla v${line.version}` : ''}
                  </p>
                  {line.rule ? (
                    <details className="text-[11px] text-[var(--text-secondary)]">
                      <summary className="min-h-[36px] cursor-pointer py-1 font-medium">
                        Identificador de regla
                      </summary>
                      <p className="select-all break-all font-mono">{line.rule}</p>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)] sm:px-5">
        Clasificación persistida en la evaluación; no autoriza envíos ni administra instrucciones por pieza.
      </div>

      {/* Paginación desde servidor */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs sm:px-5">
        <div className="flex flex-wrap items-center gap-2 text-[var(--text-secondary)]">
          <label htmlFor="personalization-page-size" className="font-medium">
            Por página
          </label>
          <select
            id="personalization-page-size"
            value={size}
            disabled={isLoading}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (ORDER_PERSONALIZATION_PAGE_SIZES.includes(parsed as OrderPersonalizationPageSize)) {
                onChangeSize(parsed as OrderPersonalizationPageSize);
              }
            }}
            className="min-h-[44px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-semibold text-[var(--text-primary)] sm:min-h-[34px]"
          >
            {ORDER_PERSONALIZATION_PAGE_SIZES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <span data-testid="personalization-page-summary">
            Página {page} de {totalPages} · {totalEvaluations}{' '}
            {totalEvaluations === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isLoading || page <= 1}
            onClick={() => onChangePage(Math.max(1, page - 1))}
            className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45 sm:min-h-[34px]"
          >
            ← Anterior
          </button>
          <button
            type="button"
            disabled={isLoading || page >= totalPages}
            onClick={() => onChangePage(Math.min(totalPages, page + 1))}
            className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45 sm:min-h-[34px]"
          >
            Siguiente →
          </button>
        </div>
      </footer>
    </section>
  );
}

function DecisionHistoryCard({
  requestItem,
  historyOverride,
  nowMs,
  subLoadingKey,
  subErrorMessage,
  onConsultCurrent,
  onConsultHistory,
}: {
  requestItem: OrderPersonalizationRequest;
  historyOverride: { records: LocalDecision[]; limitedTo50: boolean } | null;
  nowMs: number;
  subLoadingKey: string | null;
  subErrorMessage: string | null;
  onConsultCurrent: () => void;
  onConsultHistory: () => void;
}) {
  const records = historyOverride ? historyOverride.records : requestItem.records;

  return (
    <section
      aria-label="Historial de decisiones"
      data-testid="personalization-decision-history"
      className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
            Historial de decisiones
          </h3>
          {historyOverride?.limitedTo50 ? (
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              Límite de consulta: últimas 50 decisiones devueltas por el servidor.
            </p>
          ) : null}
        </div>
        <CompactTag
          label={`${records.length} ${records.length === 1 ? 'registro' : 'registros'}`}
          tone="neutral"
        />
      </header>

      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={subLoadingKey !== null}
            onClick={onConsultCurrent}
            className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-55 sm:min-h-[36px]"
          >
            {subLoadingKey === `decisionCurrent:${requestItem.request}`
              ? 'Consultando vigente…'
              : 'Consultar decisión vigente'}
          </button>

          <button
            type="button"
            disabled={subLoadingKey !== null}
            onClick={onConsultHistory}
            className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-55 sm:min-h-[36px]"
          >
            {subLoadingKey === `decisionHistory:${requestItem.request}`
              ? 'Consultando historial…'
              : 'Cargar historial (hasta 50)'}
          </button>
        </div>

        {subErrorMessage ? (
          <p
            role="alert"
            className="rounded-[6px] bg-[var(--tag-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--tag-danger-ink)]"
          >
            {subErrorMessage}
          </p>
        ) : null}

        {records.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No existen decisiones registradas para esta evaluación.
          </p>
        ) : (
          <div className="space-y-2">
            {records.map((rec, idx) => {
              const stMeta = getDecisionStatusPresentation(rec.state);
              const draftMeta = resolveDecisionDraftPresentation(rec, nowMs);
              const isConfirmedCurrent =
                idx === 0 && draftMeta.validityStatus === 'valid_window';

              return (
                <details
                  key={rec.id}
                  className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs"
                >
                  <summary className="flex min-h-[36px] cursor-pointer flex-wrap items-center justify-between gap-2 font-semibold text-[var(--text-primary)] focus-visible:outline-none">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span>{stMeta.label}</span>
                      <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                        v{rec.version}
                      </span>
                      <CompactTag
                        label={isConfirmedCurrent ? 'Vigente' : 'Histórica'}
                        tone={isConfirmedCurrent ? 'info' : 'neutral'}
                      />
                    </span>
                    <span className="text-[11px] font-normal text-[var(--text-secondary)]">
                      {formatMexicoDateTime(rec.created, 'Fecha n/d')}
                    </span>
                  </summary>

                  <dl className="mt-2.5 space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-[var(--text-secondary)]">
                    <div>
                      <dt className="font-semibold text-[var(--text-primary)]">Motivo</dt>
                      <dd>{formatPersonalizationReason(rec.reason)}</dd>
                    </div>
                    {rec.state === 'STALE' && rec.original !== rec.state ? (
                      <div>
                        <dt className="font-semibold text-[var(--text-primary)]">Estado original</dt>
                        <dd>{getDecisionStatusPresentation(rec.original).label}</dd>
                      </div>
                    ) : null}
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold text-[var(--text-primary)]">Expira (CDMX)</dt>
                        <dd>{formatMexicoDateTime(rec.expires, 'No disponible')}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[var(--text-primary)]">Invalidación</dt>
                        <dd>
                          {rec.invalidated
                            ? formatMexicoDateTime(rec.invalidated, 'Invalidada')
                            : 'Sin invalidación registrada'}
                        </dd>
                      </div>
                    </div>
                    <div>
                      <dt className="font-semibold text-[var(--text-primary)]">Decisión</dt>
                      <dd className="select-all break-all font-mono">{rec.id}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[var(--text-primary)]">Plantilla vinculada</dt>
                      <dd className="select-all break-all font-mono">
                        {rec.template ?? 'Sin plantilla vinculada'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-[var(--text-primary)]">Órdenes</dt>
                      <dd className="break-all font-mono">{rec.orders.join(', ')}</dd>
                    </div>
                  </dl>
                </details>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function DecisionAndDraftCard({
  requestItem,
  currentOverride,
  nowMs,
  templateById,
  subLoadingKey,
  subNotice,
  onFetchTemplate,
}: {
  requestItem: OrderPersonalizationRequest;
  currentOverride: LocalDecision | null | undefined;
  nowMs: number;
  templateById: Record<string, TemplateDetailResponse>;
  subLoadingKey: string | null;
  subNotice: { key: string; message: string } | null;
  onFetchTemplate: (templateId: string) => void;
}) {
  const decision: LocalDecision | null =
    currentOverride !== undefined ? currentOverride : (requestItem.records[0] ?? null);

  if (!decision) {
    return (
      <section
        aria-label="Decisión registrada y borrador"
        data-testid="personalization-decision-card"
        className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
          <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
            Decisión registrada y borrador
          </h3>
          <CompactTag label="Sin decisión" tone="neutral" />
        </header>
        <div className="p-4 text-xs text-[var(--text-secondary)] sm:p-5">
          Esta evaluación no cuenta con decisiones registradas. Consultar esta vista no invoca el motor de decisiones ni prepara borradores.
        </div>
      </section>
    );
  }

  const stateMeta = getDecisionStatusPresentation(decision.state);
  const origMeta =
    decision.state === 'STALE' && decision.original !== decision.state
      ? getDecisionStatusPresentation(decision.original)
      : null;
  const draftPres = resolveDecisionDraftPresentation(decision, nowMs);
  const templateDetail = decision.template ? (templateById[decision.template] ?? null) : null;
  const templateError =
    decision.template && subNotice?.key === decision.template ? subNotice.message : null;

  return (
    <section
      aria-label="Decisión registrada y borrador"
      data-testid="personalization-decision-card"
      className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
            Decisión registrada y borrador
          </h3>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
            Versión v{decision.version} · {formatMexicoDateTime(decision.created, 'Fecha n/d')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <CompactTag label={stateMeta.label} tone={stateMeta.tone} showDot wrap />
          <CompactTag label={draftPres.validityLabel} tone={draftPres.validityTone} wrap />
        </div>
      </header>

      <div className="space-y-3 p-4 sm:p-5">
        {origMeta ? (
          <p className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
            Estado original antes de perder vigencia:{' '}
            <strong className="text-[var(--text-primary)]">{origMeta.label}</strong> (
            {decision.original})
          </p>
        ) : null}

        <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Motivo registrado
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatPersonalizationReason(decision.reason)}
            </dd>
            <dd className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
              Código: {sanitizeDisplayToken(decision.reason)}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Plantilla vinculada a la decisión
            </dt>
            {decision.template === null ? (
              <dd className="mt-0.5 font-semibold text-[var(--text-secondary)]">
                No aplica / sin plantilla vinculada
              </dd>
            ) : templateDetail ? (
              <dd className="mt-0.5 space-y-0.5">
                <span className="block font-semibold text-[var(--text-primary)]">
                  {templateDetail.row.name} · v{templateDetail.row.version}
                </span>
                <span className="block text-[11px] text-[var(--text-secondary)]">
                  Revisión {templateDetail.row.active ? 'activa efectiva' : 'inactiva'} · límite{' '}
                  {templateDetail.row.ceiling} pts
                </span>
              </dd>
            ) : (
              <dd className="mt-1 space-y-1.5">
                <span className="block select-all break-all font-mono text-[11px] text-[var(--text-primary)]">
                  {decision.template}
                </span>
                <button
                  type="button"
                  disabled={subLoadingKey !== null}
                  onClick={() => onFetchTemplate(decision.template!)}
                  className="inline-flex min-h-[40px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-55 sm:min-h-[32px]"
                >
                  {subLoadingKey === `tpl:${decision.template}`
                    ? 'Consultando plantilla…'
                    : 'Ver metadatos de plantilla'}
                </button>
                {templateError ? (
                  <span className="block text-[11px] text-[var(--tag-danger-ink)]">
                    {templateError}
                  </span>
                ) : null}
              </dd>
            )}
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Expira (CDMX)
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatMexicoDateTime(decision.expires, 'No disponible')}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Invalidación
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {decision.invalidated
                ? formatMexicoDateTime(decision.invalidated, 'Invalidada')
                : 'No registrada'}
            </dd>
          </div>
        </dl>

        {/* Caja de texto del borrador (texto plano, nunca reconstruido) */}
        <div
          data-testid="personalization-draft-box"
          className={`rounded-[7px] border border-[var(--border-subtle)] p-3.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
            draftPres.isAvailable
              ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
              : 'bg-[var(--bg-elevated)] font-medium text-[var(--text-secondary)]'
          }`}
        >
          {draftPres.isAvailable ? draftPres.draftText : draftPres.fallbackText}
        </div>

        <p className="text-xs text-[var(--text-secondary)]">{draftPres.detailNote}</p>

        <div className="rounded-[7px] bg-[var(--tag-warning-bg)] px-3 py-2 text-xs text-[var(--tag-warning-ink)]">
          {decision.state === 'DRAFT_READY' ? (
            <>
              El estado <span className="font-mono font-semibold">DRAFT_READY</span> y la ventana interna de cinco minutos corresponden a políticas locales; nunca equivalen a una transmisión confirmada ni autorizan envíos comerciales.
            </>
          ) : (
            'Las decisiones registradas y la vigencia interna de cinco minutos pertenecen al entorno privado de evaluación; nunca autorizan envíos comerciales.'
          )}
        </div>

        <details className="text-[11px] text-[var(--text-secondary)]">
          <summary className="cursor-pointer font-semibold hover:text-[var(--text-primary)]">
            Identificador completo de decisión
          </summary>
          <p className="mt-1 select-all break-all font-mono">{decision.id}</p>
        </details>
      </div>
    </section>
  );
}

function ContactHistoryCard({
  requestItem,
  historyRecords,
  sendOverrideMap,
  subLoadingKey,
  subNotice,
  onRefreshSendHistory,
}: {
  requestItem: OrderPersonalizationRequest;
  historyRecords: readonly LocalDecision[];
  sendOverrideMap: Record<string, LocalSendHistory>;
  subLoadingKey: string | null;
  subNotice: { key: string; message: string } | null;
  onRefreshSendHistory: (sendId: string) => void;
}) {
  const sends: OrderPersonalizationSend[] = requestItem.sends;
  const primarySend = sends[0] ?? null;
  const primaryMeta = primarySend
    ? getSendStatusPresentation(
        (sendOverrideMap[primarySend.row.id]?.row.state ?? primarySend.row.state),
      )
    : null;

  return (
    <section
      aria-label="Historial de contacto"
      data-testid="personalization-sends-card"
      className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
            Historial de contacto
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Intenciones vinculadas a esta solicitud y auditoría del proveedor privado
          </p>
        </div>

        {primaryMeta ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {sends.length > 1 ? (
              <CompactTag label={`${sends.length} intenciones`} tone="neutral" />
            ) : null}
            <CompactTag label={primaryMeta.label} tone={primaryMeta.tone} showDot wrap />
          </div>
        ) : (
          <CompactTag label="Sin intención" tone="neutral" />
        )}
      </header>

      <div className="p-4 sm:p-5">
        {sends.length === 0 ? (
          <p
            data-testid="personalization-no-send"
            className="text-xs leading-relaxed text-[var(--text-secondary)]"
          >
            No hay intenciones de envío registradas para esta evaluación. Consultar el detalle no prepara ni ejecuta mensajes.
          </p>
        ) : (
          <div className="space-y-4 divide-y divide-[var(--border-subtle)]">
            {sends.map((sendItem, idx) => {
              const latestSend = sendOverrideMap[sendItem.row.id];
              const row = latestSend?.row ?? sendItem.row;
              const history = latestSend?.history ?? sendItem.history;
              const statusMeta = getSendStatusPresentation(row.state);
              const linkedDecision =
                historyRecords.find((r) => r.id === sendItem.decision) ?? null;
              const itemError = subNotice?.key === row.id ? subNotice.message : null;

              return (
                <article
                  key={row.id}
                  data-testid={`send-intent-card-${row.id}`}
                  className={idx > 0 ? 'pt-4 space-y-3' : 'space-y-3'}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                        INTENCIÓN DE ENVÍO
                      </span>
                      <p className="mt-0.5 select-all break-all font-mono text-xs font-semibold text-[var(--text-primary)]">
                        {row.id}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <CompactTag label="Proveedor privado" tone="neutral" />
                      <CompactTag label={statusMeta.label} tone={statusMeta.tone} showDot wrap />
                    </div>
                  </div>

                  {/* Advertencia crítica para UNCERTAIN (cero botones de reenvío o anulación) */}
                  {row.state === 'UNCERTAIN' ? (
                    <div
                      role="status"
                      data-testid="personalization-uncertain-alert"
                      className="rounded-[7px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--tag-warning-bg)] p-3 text-xs font-medium text-[var(--tag-warning-ink)]"
                    >
                      Resultado incierto. No existe confirmación concluyente del proveedor. Los reenvíos automáticos permanecen bloqueados.
                    </div>
                  ) : null}

                  {row.state === 'CONFIRMED' ? (
                    <p className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs text-[var(--text-secondary)]">
                      Confirmación registrada únicamente en el proveedor privado del ensayo. No acredita entrega ni lectura por un comprador real.
                    </p>
                  ) : null}

                  <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Decisión relacionada
                      </dt>
                      <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                        {linkedDecision
                          ? `${getDecisionStatusPresentation(linkedDecision.state).label} · v${linkedDecision.version}`
                          : 'UUID registrado'}
                      </dd>
                      <dd className="select-all break-all font-mono text-[11px] text-[var(--text-secondary)]">
                        {sendItem.decision}
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Versión de plantilla del intento
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                        Plantilla v{row.templateVersion} · borrador v{row.draftVersion}
                      </dd>
                      <dd className="text-[11px] text-[var(--text-secondary)]">
                        Puede diferir de decisiones posteriores
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Última actualización (CDMX)
                      </dt>
                      <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                        {formatMexicoDateTime(row.updated, 'No disponible')}
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Intentos y duplicados
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                        {row.attempts} intento(s) · {row.duplicates} duplicado(s)
                      </dd>
                    </div>

                    {row.error ? (
                      <div className="min-w-0 sm:col-span-2">
                        <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          Motivo o error registrado
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[var(--tag-danger-ink)]">
                          {formatPersonalizationReason(row.error)} (
                          <span className="font-mono">{sanitizeDisplayToken(row.error)}</span>)
                        </dd>
                      </div>
                    ) : null}

                    {row.receipt ? (
                      <div className="min-w-0 sm:col-span-2">
                        <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          Recibo del proveedor privado
                        </dt>
                        <dd className="mt-0.5 select-all break-all font-mono text-[11px] text-[var(--text-primary)]">
                          {sanitizeDisplayToken(row.receipt)}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  {/* Auditoría de transiciones */}
                  <details
                    open
                    className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs"
                  >
                    <summary className="min-h-[36px] cursor-pointer font-semibold text-[var(--text-primary)] focus-visible:outline-none">
                      Transiciones registradas ({history.length})
                    </summary>

                    <div className="mt-2.5 space-y-3 border-t border-[var(--border-subtle)] pt-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          Eventos persistidos en sendAudit
                        </span>
                        <button
                          type="button"
                          disabled={subLoadingKey !== null}
                          onClick={() => onRefreshSendHistory(row.id)}
                          className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-55 sm:min-h-[30px]"
                        >
                          {subLoadingKey === `send:${row.id}`
                            ? 'Actualizando auditoría…'
                            : 'Consultar sendHistory'}
                        </button>
                      </div>

                      {itemError ? (
                        <p
                          role="alert"
                          className="rounded-[6px] bg-[var(--tag-danger-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--tag-danger-ink)]"
                        >
                          {itemError}
                        </p>
                      ) : null}

                      {history.length === 0 ? (
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Historial de transiciones no disponible en este registro.
                        </p>
                      ) : (
                        <ol className="space-y-2.5 border-l-2 border-[var(--border-subtle)] pl-3">
                          {history.map((step, sIdx) => {
                            const hMeta = getSendStatusPresentation(step.state);
                            return (
                              <li key={`${step.state}-${step.at}-${sIdx}`} className="space-y-0.5">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <span className="font-semibold text-[var(--text-primary)]">
                                    {hMeta.label}
                                  </span>
                                  <span className="text-[11px] text-[var(--text-secondary)]">
                                    {formatMexicoDateTime(step.at, 'Fecha n/d')}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[var(--text-secondary)]">
                                  {step.reason
                                    ? formatPersonalizationReason(step.reason)
                                    : 'Transición registrada'}
                                </p>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </div>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <footer className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)] sm:px-5">
        Sin envío manual, reenvío, edición de instrucciones, datos del destinatario ni marcado como leído.
      </footer>
    </section>
  );
}
