'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  LabDataSource,
  LabEnvelope,
  LabFetchError,
  LabListingRule,
  LabOrderDetail,
  LabScenarioCatalogItem,
  LabScenarioRun,
  LabTimelineStep,
} from '../lib/contracts';
import { deliveryResultLabel, formatMexicoDateTime } from '../lib/format';
import {
  deriveRunOutcome,
  deriveRunSummaryFacts,
  filterCatalogByCategory,
  getCatalogCategories,
  getInitialScenarioId,
  getNextLabTabKey,
  getPreservedTimelineSteps,
  prependLabRun,
  removeLabRunById,
  resolveScenarioSelection,
  type LabResultTabKey,
} from '../lib/lab-workbench';
import { GuideAttachments } from './GuideAttachments';
import { CompactTag, SemanticBadge } from './StatusBadges';

type PendingConfirm =
  | { scope: 'wiremock' }
  | { scope: 'run'; runId: string };

const STEP_STATUS_BADGE: Record<
  LabTimelineStep['status'],
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  ok: { label: 'OK', tone: 'success' },
  warning: { label: 'Advertencia', tone: 'warning' },
  uncertain: { label: 'Incierto', tone: 'warning' },
  error: { label: 'Error', tone: 'danger' },
};

const STEP_DOT_COLOR: Record<LabTimelineStep['status'], string> = {
  ok: 'bg-[var(--accent)]',
  warning: 'bg-amber-600 dark:bg-amber-400',
  uncertain: 'bg-[var(--lumaes-orange)]',
  error: 'bg-rose-600 dark:bg-rose-400',
};

export function LabWorkbench({
  appEnv = 'development',
  catalog,
  initialSource,
  listingRules = [],
}: {
  appEnv?: string;
  catalog: readonly LabScenarioCatalogItem[];
  initialSource: LabDataSource;
  listingRules?: readonly LabListingRule[];
}) {
  const categories = useMemo(() => getCatalogCategories(catalog), [catalog]);
  const [selectedCategory, setSelectedCategory] = useState<string>('todas');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(() =>
    getInitialScenarioId(catalog),
  );

  const [runs, setRuns] = useState<LabScenarioRun[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<LabResultTabKey>('summary');
  const [sequenceCounter, setSequenceCounter] = useState<number>(1);
  const [historyOpen, setHistoryOpen] = useState<boolean>(true);

  const [detailsByRunId, setDetailsByRunId] = useState<
    Record<string, LabOrderDetail>
  >({});
  const [detailLoadingRunId, setDetailLoadingRunId] = useState<string | null>(
    null,
  );
  const [detailErrorByRunId, setDetailErrorByRunId] = useState<
    Record<string, string>
  >({});

  const [isRunning, setIsRunning] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(
    null,
  );

  const runningRef = useRef(false);
  const resettingRef = useRef(false);
  const resultsRef = useRef<HTMLElement | null>(null);
  const confirmDialogRef = useRef<HTMLDialogElement | null>(null);
  const confirmCancelRef = useRef<HTMLButtonElement | null>(null);
  const resetRunTriggerRef = useRef<HTMLButtonElement | null>(null);
  const resetWiremockTriggerRef = useRef<HTMLButtonElement | null>(null);
  const tabButtonRefs = useRef<
    Partial<Record<LabResultTabKey, HTMLButtonElement | null>>
  >({});

  // En tableta y móvil (< 1024px), el historial inicia plegado al cargar o cruzar el umbral sin afectar SSR
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    setHistoryOpen(mq.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setHistoryOpen(event.matches);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const visibleCatalog = useMemo(
    () => filterCatalogByCategory(catalog, selectedCategory),
    [catalog, selectedCategory],
  );

  const selectedCatalogItem = useMemo(
    () =>
      visibleCatalog.find((item) => item.id === selectedScenarioId) ??
      visibleCatalog[0] ??
      null,
    [visibleCatalog, selectedScenarioId],
  );

  const activeRun = useMemo(
    () => runs.find((run) => run.runId === activeRunId) ?? runs[0] ?? null,
    [runs, activeRunId],
  );

  const activeDetail = activeRun ? detailsByRunId[activeRun.runId] ?? null : null;
  const activeDetailLoading = Boolean(
    activeRun && detailLoadingRunId === activeRun.runId,
  );
  const activeDetailError = activeRun
    ? detailErrorByRunId[activeRun.runId] ?? null
    : null;

  const activeOutcome = useMemo(
    () => (activeRun ? deriveRunOutcome(activeRun, activeDetail) : null),
    [activeRun, activeDetail],
  );

  const summaryFacts = useMemo(
    () =>
      activeRun
        ? deriveRunSummaryFacts(activeRun, activeDetail, activeDetailLoading)
        : null,
    [activeRun, activeDetail, activeDetailLoading],
  );

  const scrollToResultsOnNarrowScreen = useCallback(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({
        block: 'start',
        behavior: reduced ? 'auto' : 'smooth',
      });
    });
  }, []);

  const loadRunOrderDetail = useCallback(
    async (run: LabScenarioRun, forceReload = false) => {
      if (!run.orderId) return;
      if (!forceReload && detailsByRunId[run.runId]) return;

      setDetailLoadingRunId(run.runId);
      setDetailErrorByRunId((prev) => {
        const next = { ...prev };
        delete next[run.runId];
        return next;
      });

      try {
        const response = await fetch(
          `/api/lab/orders/${encodeURIComponent(run.orderId)}`,
          { cache: 'no-store' },
        );
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as
            | Partial<LabFetchError>
            | null;
          setDetailErrorByRunId((prev) => ({
            ...prev,
            [run.runId]:
              body?.message ??
              `No se pudo consultar el pedido proyectado (${response.status}).`,
          }));
          return;
        }
        const envelope = (await response.json()) as LabEnvelope<LabOrderDetail>;
        setDetailsByRunId((prev) => ({
          ...prev,
          [run.runId]: envelope.data,
        }));
      } catch {
        setDetailErrorByRunId((prev) => ({
          ...prev,
          [run.runId]: 'Error de conexión al consultar el detalle de la corrida.',
        }));
      } finally {
        setDetailLoadingRunId((prev) => (prev === run.runId ? null : prev));
      }
    },
    [detailsByRunId],
  );

  // Control del modal de confirmación para reset (foco inicial en Cancelar)
  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (pendingConfirm) {
      if (!dialog.open) dialog.showModal();
      requestAnimationFrame(() => {
        confirmCancelRef.current?.focus();
      });
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pendingConfirm]);

  function closeConfirmDialog() {
    const scope = pendingConfirm?.scope;
    setPendingConfirm(null);
    requestAnimationFrame(() => {
      if (scope === 'run') resetRunTriggerRef.current?.focus();
      else resetWiremockTriggerRef.current?.focus();
    });
  }

  function handleSelectRun(run: LabScenarioRun) {
    setActiveRunId(run.runId);
    setErrorMessage(null);
    if (run.orderId && !detailsByRunId[run.runId]) {
      void loadRunOrderDetail(run);
    }
    setAnnouncement(`Corrida ${run.runId} seleccionada.`);
    scrollToResultsOnNarrowScreen();
  }

  async function executeScenario(scenarioId: string) {
    if (!scenarioId || runningRef.current || resettingRef.current) return;
    runningRef.current = true;
    setIsRunning(true);
    setErrorMessage(null);
    setStatusBanner(null);
    setAnnouncement(`Ejecutando escenario ${scenarioId}.`);

    try {
      const nextSeq = sequenceCounter;
      const response = await fetch('/api/lab/runs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ scenarioId, sequence: nextSeq }),
      });
      const requestId = response.headers.get('x-request-id');

      if (!response.ok) {
        const err = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        const msg = `${err?.message ?? 'No se pudo ejecutar el escenario.'}${
          requestId ? ` (Correlación: ${requestId})` : ''
        }`;
        setErrorMessage(msg);
        setAnnouncement(msg);
        return;
      }

      const run = (await response.json()) as LabScenarioRun;
      setSequenceCounter((prev) => prev + 1);
      setRuns((prev) => prependLabRun(prev, run));
      setActiveRunId(run.runId);
      setActiveTab('summary');
      setStatusBanner(
        `Corrida ${run.runId} ejecutada para escenario ${run.scenarioId}.`,
      );
      setAnnouncement(
        `Corrida ${run.runId} completada para ${run.scenarioName}.`,
      );
      scrollToResultsOnNarrowScreen();
      if (run.orderId) {
        void loadRunOrderDetail(run, true);
      }
    } catch {
      const msg = 'Error de conexión al intentar ejecutar el escenario.';
      setErrorMessage(msg);
      setAnnouncement(msg);
    } finally {
      runningRef.current = false;
      setIsRunning(false);
    }
  }

  async function confirmResetOperation() {
    if (!pendingConfirm || resettingRef.current || runningRef.current) return;
    const action = pendingConfirm;
    resettingRef.current = true;
    setIsResetting(true);
    setErrorMessage(null);
    setStatusBanner(null);

    try {
      const payloadBody =
        action.scope === 'run'
          ? { scope: 'run', confirm: true, runId: action.runId }
          : { scope: 'wiremock', confirm: true };

      const response = await fetch('/api/lab/reset', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payloadBody),
      });
      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
      } | null;

      if (!response.ok || (action.scope === 'wiremock' && body?.ok === false)) {
        const msg =
          body?.message ??
          (action.scope === 'wiremock'
            ? 'No se pudo restablecer WireMock.'
            : 'No se pudo retirar la corrida del inspector.');
        setErrorMessage(msg);
        setAnnouncement(msg);
        return;
      }

      if (action.scope === 'run') {
        const result = removeLabRunById(runs, action.runId, activeRunId);
        setRuns(result.runs);
        setActiveRunId(result.nextActiveRunId);
        setDetailsByRunId((prev) => {
          const next = { ...prev };
          delete next[action.runId];
          return next;
        });
        setDetailErrorByRunId((prev) => {
          const next = { ...prev };
          delete next[action.runId];
          return next;
        });
        const msg = body?.message ?? `Corrida ${action.runId} retirada del inspector.`;
        setStatusBanner(msg);
        setAnnouncement(msg);
      } else {
        setRuns([]);
        setActiveRunId(null);
        setDetailsByRunId({});
        setDetailErrorByRunId({});
        const msg = body?.message ?? 'WireMock restablecido.';
        setStatusBanner(msg);
        setAnnouncement(msg);
      }
    } catch {
      const msg =
        action.scope === 'wiremock'
          ? 'Error de conexión al restablecer WireMock.'
          : 'Error de conexión al retirar la corrida.';
      setErrorMessage(msg);
      setAnnouncement(msg);
    } finally {
      resettingRef.current = false;
      setIsResetting(false);
      closeConfirmDialog();
    }
  }

  function handleTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    current: LabResultTabKey,
  ) {
    if (
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowRight' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return;
    }
    event.preventDefault();
    const nextTab = getNextLabTabKey(current, event.key);
    setActiveTab(nextTab);
    tabButtonRefs.current[nextTab]?.focus();
  }

  const timelineSteps = activeRun ? getPreservedTimelineSteps(activeRun) : [];
  const activeMessages = activeDetail?.conversation?.messages ?? [];
  const timelineFallbackMessages = useMemo(
    () =>
      timelineSteps.filter(
        (step) => step.stage === 'message' || step.stage === 'reply',
      ),
    [timelineSteps],
  );
  const catalogForActiveRun = activeRun
    ? catalog.find((c) => c.id === activeRun.scenarioId) ?? null
    : null;

  return (
    <div className="space-y-3 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Encabezado homologado + indicador de simulación + único acceso contextual a Productos */}
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[22px] lg:text-2xl">
            Laboratorio de simulación
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
            Prueba y revisa las automatizaciones sin afectar ventas reales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)] whitespace-nowrap">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>Simulación · {appEnv}</span>
          </span>

          <Link
            href="/productos"
            className="inline-flex min-h-[34px] shrink-0 items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--accent-text)] whitespace-nowrap transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
          >
            Productos y reglas ({listingRules.length}) →
          </Link>
        </div>
      </header>

      {/* Franja discreta de aislamiento del simulador */}
      <section
        aria-label="Contexto del simulador"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs sm:px-4"
      >
        <div className="flex min-w-0 items-start gap-2 text-[var(--text-secondary)] sm:items-center">
          <span
            aria-hidden="true"
            className={`mt-1 h-2 w-2 shrink-0 rounded-full sm:mt-0 ${
              catalog.length === 0
                ? 'bg-rose-600 dark:bg-rose-400'
                : initialSource === 'api'
                  ? 'bg-emerald-600 dark:bg-emerald-400'
                  : 'bg-amber-600 dark:bg-amber-400'
            }`}
          />
          <span className="min-w-0 break-words">
            Entorno aislado · Datos ficticios · Sin conexión a Mercado Libre
          </span>
        </div>

        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
          {initialSource === 'api'
            ? 'API /api/v1/lab'
            : 'Vista previa local'} · {catalog.length}{' '}
          {catalog.length === 1 ? 'escenario' : 'escenarios'}
        </span>
      </section>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-[9px] border border-rose-600/45 bg-[var(--tag-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--tag-danger-ink)] sm:px-4"
        >
          {errorMessage}
        </div>
      ) : null}

      {statusBanner ? (
        <div
          role="status"
          className="rounded-[9px] border border-emerald-600/40 bg-[var(--tag-success-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--tag-success-ink)] sm:px-4"
        >
          {statusBanner}
        </div>
      ) : null}

      {/* Área operativa en dos columnas (escritorio) / apilada (< 1024px) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] lg:items-start xl:gap-4">
        {/* Columna izquierda: Configuración + Historial plegable */}
        <div className="min-w-0 space-y-3">
          <section
            aria-label="Configurar escenario"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <div className="mb-3">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                Configurar escenario
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Selecciona una prueba del catálogo real.
              </p>
            </div>

            {catalog.length === 0 ? (
              <div className="space-y-3" role="alert">
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Catálogo de escenarios no disponible
                  </p>
                  <p className="mt-1">
                    La API local no devolvió escenarios para ejecutar en este entorno.
                  </p>
                </div>
                <button
                  type="button"
                  disabled
                  className="min-h-[44px] w-full rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] opacity-55"
                >
                  Ejecutar corrida
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block min-w-0">
                  <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Categoría
                  </span>
                  <select
                    id="lab-categoria"
                    disabled={isRunning || isResetting}
                    value={selectedCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setSelectedCategory(nextCat);
                      setSelectedScenarioId((prev) =>
                        resolveScenarioSelection(catalog, nextCat, prev),
                      );
                    }}
                    className="w-full min-h-[44px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] disabled:opacity-60 sm:min-h-[42px]"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category === 'todas' ? 'Todas' : category}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block min-w-0">
                  <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Escenario
                  </span>
                  <select
                    id="lab-escenario"
                    disabled={isRunning || isResetting}
                    value={selectedScenarioId}
                    onChange={(e) => setSelectedScenarioId(e.target.value)}
                    className="w-full min-h-[44px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] disabled:opacity-60 sm:min-h-[42px]"
                  >
                    {visibleCatalog.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.id} · {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                {selectedCatalogItem ? (
                  <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <strong className="break-words [overflow-wrap:anywhere] text-[var(--text-primary)]">
                        {selectedCatalogItem.id} · {selectedCatalogItem.name}
                      </strong>
                      <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                        {selectedCatalogItem.category}
                      </span>
                    </div>
                    <p className="mt-1.5 break-words [overflow-wrap:anywhere] leading-relaxed text-[var(--text-secondary)]">
                      {selectedCatalogItem.summary}
                    </p>
                  </div>
                ) : null}

                <button
                  type="button"
                  disabled={isRunning || isResetting || !selectedScenarioId}
                  onClick={() => void executeScenario(selectedScenarioId)}
                  className="min-h-[44px] w-full rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:text-sm"
                >
                  {isRunning ? 'Ejecutando corrida…' : 'Ejecutar corrida'}
                </button>

                <p className="text-[11px] text-[var(--text-secondary)]">
                  Cada corrida es independiente.
                </p>
              </div>
            )}
          </section>

          {/* Historial plegable de corridas independientes */}
          <details
            open={historyOpen}
            onToggle={(e) => setHistoryOpen(e.currentTarget.open)}
            className="group rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <summary className="flex min-h-[46px] cursor-pointer list-none items-center justify-between gap-2 rounded-[9px] px-4 py-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] [&::-webkit-details-marker]:hidden">
              <span className="text-sm">Corridas de la sesión</span>
              <span className="inline-flex items-center gap-2">
                <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                  {runs.length}
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  className="h-4 w-4 text-[var(--text-secondary)] transition-transform group-open:rotate-180"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m5 8 5 5 5-5"
                  />
                </svg>
              </span>
            </summary>

            <div className="border-t border-[var(--border-subtle)] p-2.5 sm:p-3">
              {runs.length === 0 ? (
                <p className="py-2 text-xs text-[var(--text-secondary)]">
                  Aún no ejecutas ninguna corrida en esta sesión. Selecciona{' '}
                  <code className="font-mono">guias-mixtas</code>,{' '}
                  <code className="font-mono">sin-grabado</code> u otro escenario y
                  pulsa «Ejecutar corrida».
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {runs.map((run) => {
                    const selected = activeRun?.runId === run.runId;
                    const detail = detailsByRunId[run.runId] ?? null;
                    const outcome = deriveRunOutcome(run, detail);

                    return (
                      <li key={run.runId}>
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleSelectRun(run)}
                          className={`w-full rounded-[7px] border p-2.5 text-left text-xs transition-colors ${
                            selected
                              ? 'border-[var(--accent-border)] border-l-[3px] border-l-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="break-words [overflow-wrap:anywhere] font-mono font-semibold text-[var(--text-primary)]">
                              {run.runId}
                            </span>
                            <CompactTag label={outcome.label} tone={outcome.tone} />
                          </div>

                          <div className="mt-1 break-words [overflow-wrap:anywhere] font-medium text-[var(--text-primary)]">
                            {run.scenarioId} · {run.scenarioName}
                          </div>

                          <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            {formatMexicoDateTime(run.createdAt, '—')}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </details>
        </div>

        {/* Columna derecha: Panel de resultados con pestañas */}
        <section
          ref={resultsRef}
          aria-label="Resultado de simulación"
          aria-busy={isRunning || activeDetailLoading}
          className="min-w-0 overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          {!activeRun || !activeOutcome || !summaryFacts ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center p-6 text-center">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Sin corrida seleccionada
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                Ejecuta un escenario o selecciona una corrida de la sesión para
                inspeccionar Resumen, Línea de tiempo y Mensajería simulada.
              </p>
            </div>
          ) : (
            <div>
              {/* Cabecera del resultado */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <p className="break-words [overflow-wrap:anywhere] font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                    {activeRun.runId} · {activeRun.scenarioId}
                  </p>
                  <h2 className="mt-0.5 break-words [overflow-wrap:anywhere] text-base font-bold text-[var(--text-primary)] sm:text-lg">
                    {activeRun.scenarioName}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    Categoría: {activeRun.category} ·{' '}
                    {formatMexicoDateTime(activeRun.createdAt, '—')}{' '}
                    (America/Mexico_City) ·{' '}
                    {activeRun.source === 'api'
                      ? 'Corrida ejecutada en servidor'
                      : 'Vista previa local'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <CompactTag
                    label={activeOutcome.label}
                    tone={activeOutcome.tone}
                    showDot
                  />
                  <button
                    type="button"
                    disabled={isRunning || isResetting}
                    onClick={() => void executeScenario(activeRun.scenarioId)}
                    className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60"
                  >
                    Repetir escenario
                  </button>
                </div>
              </div>

              {/* Pestañas internas */}
              <div
                role="tablist"
                aria-label="Detalle de corrida"
                className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] px-3 sm:px-5"
              >
                {(
                  [
                    { key: 'summary', label: 'Resumen' },
                    {
                      key: 'timeline',
                      label: `Línea de tiempo (${timelineSteps.length})`,
                    },
                    {
                      key: 'messages',
                      label: `Mensajería (${summaryFacts.messageCount})`,
                    },
                  ] as const
                ).map((tab) => {
                  const selected = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      ref={(el) => {
                        tabButtonRefs.current[tab.key] = el;
                      }}
                      id={`lab-tab-${tab.key}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls="lab-result-tabpanel"
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActiveTab(tab.key)}
                      onKeyDown={(e) => handleTabKeyDown(e, tab.key)}
                      className={`min-h-[44px] border-b-[3px] px-3 text-xs font-semibold transition-colors sm:text-sm ${
                        selected
                          ? 'border-[var(--accent)] text-[var(--text-primary)]'
                          : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Contenido del tabpanel */}
              <div
                id="lab-result-tabpanel"
                role="tabpanel"
                tabIndex={0}
                aria-labelledby={`lab-tab-${activeTab}`}
                className="p-4 sm:p-5"
              >
                {activeTab === 'summary' ? (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                        <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                          Estado del pedido
                        </span>
                        <strong className="mt-1 block text-sm font-bold text-[var(--text-primary)]">
                          {summaryFacts.orderStatusLabel}
                        </strong>
                        {summaryFacts.orderSubtext ? (
                          <span className="mt-0.5 block text-[11px] text-[var(--text-secondary)]">
                            {summaryFacts.orderSubtext}
                          </span>
                        ) : null}
                      </div>

                      <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                        <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                          Estado de contacto
                        </span>
                        <div className="mt-1.5">
                          {summaryFacts.contactMeta ? (
                            <SemanticBadge meta={summaryFacts.contactMeta} />
                          ) : (
                            <strong className="text-sm font-semibold text-[var(--text-primary)]">
                              {summaryFacts.contactLabel}
                            </strong>
                          )}
                        </div>
                      </div>

                      <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                        <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                          Automatización
                        </span>
                        <div className="mt-1.5">
                          <CompactTag
                            label={summaryFacts.outcome.label}
                            tone={summaryFacts.outcome.tone}
                            showDot
                          />
                        </div>
                      </div>
                    </div>

                    {/* Pedido generado */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-[var(--text-primary)]">
                          Pedido generado
                        </h3>
                        {activeRun.orderId ? (
                          <p className="mt-0.5 break-words [overflow-wrap:anywhere] font-mono text-xs text-[var(--text-secondary)]">
                            {activeRun.orderId}
                            {activeDetail
                              ? ` · ${activeDetail.units.total} ${
                                  activeDetail.units.total === 1 ? 'pieza' : 'piezas'
                                }`
                              : ''}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            No se proyectó un pedido para este escenario (
                            {activeRun.scenarioId}).
                          </p>
                        )}
                      </div>

                      {activeRun.orderId ? (
                        <Link
                          href={`/pedidos/${encodeURIComponent(activeRun.orderId)}`}
                          className="inline-flex min-h-[40px] shrink-0 items-center rounded-[6px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                        >
                          Abrir pedido generado →
                        </Link>
                      ) : null}
                    </div>

                    {/* Aviso y resultado real */}
                    <div className="space-y-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                      <h3 className="text-xs font-bold text-[var(--text-primary)]">
                        Aviso y resultado
                      </h3>
                      {catalogForActiveRun ? (
                        <p className="break-words [overflow-wrap:anywhere] text-xs text-[var(--text-primary)]">
                          {catalogForActiveRun.summary}
                        </p>
                      ) : null}
                      <p className="break-words [overflow-wrap:anywhere] text-xs text-[var(--text-secondary)]">
                        {summaryFacts.outcome.detailText}
                      </p>

                      {activeDetail?.hasUncertainSend ? (
                        <p className="mt-1 rounded bg-[var(--tag-warning-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--tag-warning-ink)]">
                          Envío incierto detectado: se bloquea reintento automático hasta
                          conciliar historial.
                        </p>
                      ) : null}

                      {activeDetailError ? (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded bg-[var(--tag-danger-bg)] px-3 py-2 text-xs text-[var(--tag-danger-ink)]">
                          <span>{activeDetailError}</span>
                          <button
                            type="button"
                            onClick={() => void loadRunOrderDetail(activeRun, true)}
                            className="inline-flex min-h-[34px] items-center rounded border border-current/25 bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
                          >
                            Reintentar detalle
                          </button>
                        </div>
                      ) : null}
                    </div>

                    {/* Acceso rápido a mensajería */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                      <div>
                        <h3 className="text-xs font-bold text-[var(--text-primary)]">
                          Mensajería y guías de la corrida
                        </h3>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {summaryFacts.messageCount === 0
                            ? 'Sin mensaje enviado en esta corrida'
                            : `${summaryFacts.messageCount} ${
                                summaryFacts.messageCount === 1
                                  ? 'mensaje registrado'
                                  : 'mensajes registrados'
                              } · ${summaryFacts.guideCount} ${
                                summaryFacts.guideCount === 1
                                  ? 'guía adjunta'
                                  : 'guías adjuntas'
                              }`}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab('messages')}
                        className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--accent-text)] hover:border-[var(--accent)]"
                      >
                        Ver mensajería →
                      </button>
                    </div>
                  </div>
                ) : activeTab === 'timeline' ? (
                  <div>
                    <div className="mb-3">
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">
                        Eventos de la corrida ({timelineSteps.length})
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        Secuencia original sin deduplicar ni reordenar; conserva eventos
                        repetidos y marcas temporales en America/Mexico_City.
                      </p>
                    </div>

                    {timelineSteps.length === 0 ? (
                      <p className="rounded-[7px] border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-secondary)]">
                        No hay eventos registrados en la línea de tiempo de esta
                        corrida.
                      </p>
                    ) : (
                      <ol className="ml-2 space-y-3 border-l-2 border-[var(--border-subtle)] pl-4">
                        {timelineSteps.map((step, index) => {
                          const badge = STEP_STATUS_BADGE[step.status];
                          return (
                            <li key={`${step.id}-${index}`} className="relative min-w-0">
                              <span
                                aria-hidden="true"
                                className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--bg-surface)] ${STEP_DOT_COLOR[step.status]}`}
                              />

                              <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <strong className="text-[var(--text-primary)]">
                                      {index + 1}. {step.title}
                                    </strong>
                                    <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                                      {step.stage}
                                    </span>
                                    <CompactTag label={badge.label} tone={badge.tone} />
                                  </div>
                                  <time className="font-mono text-[11px] text-[var(--text-secondary)]">
                                    {formatMexicoDateTime(step.at, '—')}
                                  </time>
                                </div>

                                <p className="mt-1.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed text-[var(--text-secondary)]">
                                  {step.detail}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                      Mensajería simulada · Los envíos ocurren únicamente en WireMock sin
                      salida a compradores reales de Mercado Libre.
                    </div>

                    {activeDetail?.contactNote || activeDetail?.conversation?.eligibility ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {activeDetail.contactNote ?? 'Estado de contacto'}
                          </span>
                          {activeDetail.conversation?.eligibility.reasonLabel ? (
                            <p className="mt-0.5 break-words text-[var(--text-secondary)]">
                              Elegibilidad:{' '}
                              {activeDetail.conversation.eligibility.reasonLabel}
                            </p>
                          ) : null}
                        </div>
                        {summaryFacts.contactMeta ? (
                          <SemanticBadge meta={summaryFacts.contactMeta} />
                        ) : null}
                      </div>
                    ) : null}

                    {activeDetail?.conversation?.uncertainSend ? (
                      <div
                        role="alert"
                        className="rounded-[7px] border border-amber-600/40 bg-[var(--tag-warning-bg)] p-3 text-xs text-[var(--tag-warning-ink)]"
                      >
                        <strong>Envío incierto:</strong>{' '}
                        {activeDetail.conversation.uncertainSend.reasonLabel}. No se
                        reintenta automáticamente.
                      </div>
                    ) : null}

                    {activeDetailLoading ? (
                      <div
                        className="space-y-2 rounded-[7px] border border-[var(--border-subtle)] p-4"
                        aria-busy="true"
                      >
                        <p className="text-xs text-[var(--text-secondary)]">
                          Consultando conversación y guías adjuntas…
                        </p>
                        <div className="h-16 animate-pulse rounded bg-[var(--bg-subtle)]" />
                      </div>
                    ) : activeDetailError ? (
                      <div className="space-y-2.5">
                        <div
                          role="alert"
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[7px] border border-rose-600/45 bg-[var(--tag-danger-bg)] p-3.5 text-xs text-[var(--tag-danger-ink)]"
                        >
                          <span>{activeDetailError}</span>
                          <button
                            type="button"
                            onClick={() => void loadRunOrderDetail(activeRun, true)}
                            className="inline-flex min-h-[36px] items-center rounded-[6px] border border-current/25 bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                          >
                            Reintentar detalle
                          </button>
                        </div>

                        {timelineFallbackMessages.length > 0 ? (
                          <ul className="space-y-2">
                            {timelineFallbackMessages.map((step, i) => (
                              <li
                                key={`${step.id}-${i}`}
                                className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <strong className="text-[var(--text-primary)]">
                                    {step.title}
                                  </strong>
                                  <span className="text-[11px] text-[var(--text-secondary)]">
                                    {formatMexicoDateTime(step.at, '—')}
                                  </span>
                                </div>
                                <p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[var(--text-secondary)]">
                                  {step.detail}
                                </p>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    ) : activeMessages.length === 0 ? (
                      <div className="rounded-[7px] border border-dashed border-[var(--border-subtle)] p-5 text-center text-xs">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          Sin mensaje simulado en esta corrida
                        </h3>
                        <p className="mt-1 text-[var(--text-secondary)]">
                          {summaryFacts.outcome.detailText}
                        </p>
                      </div>
                    ) : (
                      <ul className="space-y-3" aria-label="Mensajes de la corrida">
                        {activeMessages.map((msg) => {
                          const isSeller = msg.sender === 'seller';
                          const senderLabel =
                            msg.sender === 'seller'
                              ? 'Vendedor (simulado)'
                              : msg.sender === 'buyer'
                                ? 'Comprador (simulado)'
                                : 'Sistema';

                          const resultLabel = deliveryResultLabel(msg.deliveryResult);

                          return (
                            <li
                              key={msg.id}
                              className={`rounded-[9px] border p-3.5 text-xs ${
                                isSeller
                                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]/40'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-[var(--text-primary)]">
                                    {senderLabel}
                                  </span>
                                  {resultLabel ? (
                                    <CompactTag
                                      label={resultLabel}
                                      tone={
                                        msg.deliveryResult === 'accepted'
                                          ? 'success'
                                          : msg.deliveryResult === 'uncertain'
                                            ? 'warning'
                                            : 'danger'
                                      }
                                    />
                                  ) : null}
                                </div>
                                <time className="text-[11px] text-[var(--text-secondary)]">
                                  {formatMexicoDateTime(msg.sentAt, '—')}
                                </time>
                              </div>

                              {msg.bodyText ? (
                                <p className="mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-[6px] bg-[var(--bg-surface)] p-3 text-xs leading-relaxed text-[var(--text-primary)] sm:text-[13px]">
                                  {msg.bodyText}
                                </p>
                              ) : (
                                <p className="mt-2 italic text-[var(--text-secondary)]">
                                  (Mensaje sin cuerpo de texto)
                                </p>
                              )}

                              {msg.attachments.length > 0 ? (
                                <GuideAttachments
                                  attachments={msg.attachments}
                                  listingRules={listingRules}
                                />
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Herramientas avanzadas plegables (cerradas por defecto) */}
      <details
        id="lab-herramientas-avanzadas"
        className="group rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <summary className="flex min-h-[46px] cursor-pointer list-none items-center justify-between gap-2 rounded-[9px] px-4 py-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] [&::-webkit-details-marker]:hidden">
          <span className="text-sm">Herramientas avanzadas</span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
            <span>Operaciones de restablecimiento</span>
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

        <div className="grid gap-3 border-t border-[var(--border-subtle)] p-4 sm:grid-cols-2">
          <div className="flex flex-col justify-between gap-3 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs">
            <div>
              <h3 className="font-bold text-[var(--text-primary)]">
                Restablecer corrida seleccionada
              </h3>
              <p className="mt-1 text-[var(--text-secondary)]">
                {activeRun
                  ? `Corrida seleccionada: ${activeRun.runId} (${activeRun.scenarioId}). La retira únicamente del inspector local sin restablecer el resto de WireMock ni borrar PostgreSQL.`
                  : 'Selecciona o ejecuta una corrida para habilitar su retiro del inspector.'}
              </p>
            </div>

            <div>
              <button
                ref={resetRunTriggerRef}
                type="button"
                disabled={!activeRun || isRunning || isResetting}
                onClick={() => {
                  if (!activeRun) return;
                  setPendingConfirm({ scope: 'run', runId: activeRun.runId });
                }}
                className="min-h-[40px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-55"
              >
                Restablecer corrida
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-[7px] border border-rose-600/35 bg-[var(--bg-elevated)] p-3.5 text-xs">
            <div>
              <h3 className="font-bold text-[var(--alert-danger-text)]">
                Restablecer todo WireMock
              </h3>
              <p className="mt-1 text-[var(--text-secondary)]">
                Limpia los mappings y el estado de todas las corridas activas en
                WireMock. Los recibos registrados en PostgreSQL se conservan.
              </p>
            </div>

            <div>
              <button
                ref={resetWiremockTriggerRef}
                type="button"
                disabled={isRunning || isResetting}
                onClick={() => setPendingConfirm({ scope: 'wiremock' })}
                className="min-h-[40px] rounded-[6px] border border-rose-600/55 bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--alert-danger-text)] hover:bg-[var(--tag-danger-bg)] disabled:opacity-55"
              >
                Restablecer todo WireMock
              </button>
            </div>
          </div>
        </div>
      </details>

      {/* Diálogo modal de confirmación explícita para operaciones de restablecimiento */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="lab-reset-confirm-title"
        onCancel={(event) => {
          event.preventDefault();
          closeConfirmDialog();
        }}
        className="m-auto w-[min(92vw,460px)] rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/55"
      >
        <h2 id="lab-reset-confirm-title" className="text-base font-bold">
          {pendingConfirm?.scope === 'run'
            ? '¿Retirar corrida seleccionada del inspector?'
            : '¿Restablecer todo el servidor WireMock?'}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
          {pendingConfirm?.scope === 'run'
            ? `Se retirará la corrida ${pendingConfirm.runId} del inspector local de esta sesión mediante POST /api/lab/reset (scope: run), sin alterar WireMock ni registros de PostgreSQL.`
            : 'Esta acción limpia los mappings y el estado de todas las corridas activas en WireMock. Los recibos registrados en PostgreSQL se conservan.'}
        </p>

        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button
            ref={confirmCancelRef}
            type="button"
            disabled={isResetting}
            onClick={closeConfirmDialog}
            className="min-h-[42px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60 sm:text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isResetting}
            onClick={() => void confirmResetOperation()}
            className={`min-h-[42px] rounded-[7px] px-4 text-xs font-semibold text-white disabled:opacity-60 sm:text-sm ${
              pendingConfirm?.scope === 'wiremock'
                ? 'bg-rose-700 hover:bg-rose-800'
                : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
            }`}
          >
            {isResetting
              ? 'Procesando…'
              : pendingConfirm?.scope === 'run'
                ? 'Confirmar retiro'
                : 'Confirmar reinicio global'}
          </button>
        </div>
      </dialog>
    </div>
  );
}
