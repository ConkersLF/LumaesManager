'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatMexicoDateTime, type StatusMeta } from '../lib/format';
import {
  deriveConnectionCapabilities,
  formatIntegrationDate,
  getConnectionViewMeta,
  parseConnectionSummaryText,
  sanitizeErrorCategory,
  validateOAuthStartResponseText,
  type MlConnectionSummary,
  type MlViewKind,
} from '../lib/ml-integration';
import { CompactTag } from './StatusBadges';

interface CapabilityItem {
  id: string;
  title: string;
  description: string;
  badgeLabel: string;
  tone: StatusMeta['tone'];
}

function LinkMarkIcon({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M10 8 13 5a4 4 0 0 1 6 6l-3 3" />
      <path d="M14 16 11 19a4 4 0 0 1-6-6l3-3" />
      <path d="m8 16 8-8" />
    </svg>
  );
}

const ALERT_BOX_CLASSES: Record<'warning' | 'danger' | 'info', string> = {
  warning:
    'border-[#e9d5aa] bg-[var(--tag-warning-bg)] text-[var(--tag-warning-ink)] dark:border-amber-700/50',
  danger:
    'border-rose-700/30 bg-[var(--tag-danger-bg)] text-[var(--tag-danger-ink)] dark:border-rose-700/50',
  info: 'border-sky-700/30 bg-[var(--tag-info-bg)] text-[var(--tag-info-ink)] dark:border-sky-700/50',
};

const HERO_ICON_CLASSES: Record<StatusMeta['tone'], string> = {
  success:
    'border-emerald-700/25 bg-[var(--tag-success-bg)] text-[var(--tag-success-ink)]',
  warning:
    'border-[#e9d5aa] bg-[var(--tag-warning-bg)] text-[var(--tag-warning-ink)]',
  danger:
    'border-rose-700/25 bg-[var(--tag-danger-bg)] text-[var(--tag-danger-ink)]',
  info: 'border-sky-700/25 bg-[var(--tag-info-bg)] text-[var(--tag-info-ink)]',
  neutral:
    'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
};

export function MercadoLibreIntegrationClient({
  appEnv,
  navigateTo,
  embedded = false,
}: {
  appEnv: string;
  navigateTo?: (url: string) => void;
  embedded?: boolean;
}) {
  const [viewKind, setViewKind] = useState<MlViewKind>('LOADING');
  const [summary, setSummary] = useState<MlConnectionSummary | null>(null);
  const [httpResultLabel, setHttpResultLabel] = useState('Consultando…');
  const [rawReportedStatus, setRawReportedStatus] = useState('—');
  const [errorCategory, setErrorCategory] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'get' | 'start' | 'disconnect' | null>('get');
  const [failedActionContext, setFailedActionContext] = useState<
    'get' | 'start' | 'disconnect' | null
  >(null);
  const [feedbackNotice, setFeedbackNotice] = useState<{
    tone: 'success' | 'warning' | 'danger' | 'neutral';
    message: string;
  } | null>(null);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);

  const inFlightRef = useRef<'get' | 'start' | 'disconnect' | null>(null);
  const requestSeqRef = useRef(0);
  const lastCompletedMsRef = useRef(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const disconnectBtnRef = useRef<HTMLButtonElement>(null);
  const wasDialogOpenRef = useRef(false);

  const performGetConnection = useCallback(
    async (options?: {
      keepFeedback?: boolean;
      overrideFailedContext?: 'get' | 'start' | 'disconnect' | null;
    }) => {
      if (inFlightRef.current === 'start' || inFlightRef.current === 'disconnect') {
        return;
      }
      if (inFlightRef.current === 'get') {
        return;
      }

      const seq = ++requestSeqRef.current;
      inFlightRef.current = 'get';
      setBusyAction('get');
      if (!options?.keepFeedback) {
        setFeedbackNotice(null);
      }

      try {
        const response = await fetch('/auth/mercadolibre/connection', {
          method: 'GET',
          cache: 'no-store',
          redirect: 'error',
          credentials: 'same-origin',
          referrerPolicy: 'no-referrer',
        });

        const rawText = await response.text().catch(() => '');
        if (seq !== requestSeqRef.current) return;

        const nowIso = new Date().toISOString();
        setLastCheckedAt(nowIso);
        lastCompletedMsRef.current = Date.now();

        if (!response.ok) {
          setSummary(null);
          setErrorCategory(null);
          setRawReportedStatus('—');

          if (response.status === 401) {
            setViewKind('UNAUTHENTICATED');
            setHttpResultLabel('HTTP 401 · Sesión requerida');
            setFailedActionContext(options?.overrideFailedContext ?? 'get');
            return;
          }
          if (response.status === 403) {
            setViewKind('FORBIDDEN');
            setHttpResultLabel('HTTP 403 · Acceso restringido');
            setFailedActionContext(options?.overrideFailedContext ?? 'get');
            return;
          }
          if (response.status === 404) {
            setViewKind('NO_VAULT');
            setHttpResultLabel('HTTP 404 · Custodia no disponible');
            setFailedActionContext(options?.overrideFailedContext ?? 'get');
            return;
          }
          if (response.status === 503) {
            setViewKind('UNAVAILABLE');
            setHttpResultLabel('HTTP 503 · Servicio no disponible');
            setFailedActionContext(options?.overrideFailedContext ?? 'get');
            return;
          }

          setViewKind('UNAVAILABLE');
          setHttpResultLabel(`HTTP ${response.status} · Respuesta inesperada`);
          setFailedActionContext(options?.overrideFailedContext ?? 'get');
          return;
        }

        const parsed = parseConnectionSummaryText(rawText);
        if (!parsed.ok) {
          setSummary(null);
          setViewKind('UNKNOWN');
          setRawReportedStatus(
            parsed.reason === 'unknown_status' ? 'No reconocido' : 'No verificable',
          );
          setErrorCategory(null);
          setHttpResultLabel(
            parsed.reason === 'incompatible_commercial'
              ? 'HTTP 200 · Naturaleza comercial o entorno incompatible'
              : 'HTTP 200 · Contrato inválido',
          );
          setFailedActionContext('get');
          return;
        }

        setSummary(parsed.summary);
        setViewKind(parsed.summary.status);
        setHttpResultLabel('HTTP 200 · Resumen válido');
        setRawReportedStatus(parsed.summary.status);
        setErrorCategory(parsed.summary.hasRow ? parsed.summary.error : null);
        setFailedActionContext(null);
      } catch {
        if (seq !== requestSeqRef.current) return;
        setSummary(null);
        setViewKind('UNAVAILABLE');
        setHttpResultLabel('Error de transporte · Sin respuesta');
        setRawReportedStatus('—');
        setErrorCategory(null);
        setLastCheckedAt(new Date().toISOString());
        lastCompletedMsRef.current = Date.now();
        setFailedActionContext(options?.overrideFailedContext ?? 'get');
      } finally {
        if (inFlightRef.current === 'get') {
          inFlightRef.current = null;
          setBusyAction(null);
        }
      }
    },
    [],
  );

  useEffect(() => {
    void performGetConnection();
  }, [performGetConnection]);

  useEffect(() => {
    function maybeRefreshOnReturn(forceForBfcache: boolean) {
      if (document.visibilityState === 'hidden') return;
      if (forceForBfcache && inFlightRef.current === 'start') {
        inFlightRef.current = null;
        setBusyAction(null);
      }
      if (inFlightRef.current !== null) return;
      if (!forceForBfcache && Date.now() - lastCompletedMsRef.current < 1500) {
        return;
      }
      void performGetConnection({ keepFeedback: true });
    }

    function handlePageShow(event: PageTransitionEvent) {
      maybeRefreshOnReturn(event.persisted);
    }

    function handleFocus() {
      maybeRefreshOnReturn(false);
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        maybeRefreshOnReturn(false);
      }
    }

    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [performGetConnection]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (confirmDisconnectOpen && !dialog.open) {
      wasDialogOpenRef.current = true;
      dialog.showModal();
      window.requestAnimationFrame(() => {
        cancelBtnRef.current?.focus();
      });
    } else if (!confirmDisconnectOpen && dialog.open) {
      dialog.close();
      if (wasDialogOpenRef.current) {
        wasDialogOpenRef.current = false;
        disconnectBtnRef.current?.focus();
      }
    }
  }, [confirmDisconnectOpen]);

  const actions = useMemo(
    () => deriveConnectionCapabilities(summary, viewKind),
    [summary, viewKind],
  );

  const presentation = useMemo(
    () => getConnectionViewMeta(viewKind, summary, failedActionContext),
    [viewKind, summary, failedActionContext],
  );

  const sanitizedError = useMemo(
    () => sanitizeErrorCategory(errorCategory),
    [errorCategory],
  );

  async function handleAuthorizeStart() {
    if (inFlightRef.current !== null || !actions.canAuthorize) {
      return;
    }

    inFlightRef.current = 'start';
    setBusyAction('start');
    setFailedActionContext(null);
    setFeedbackNotice({
      tone: 'neutral',
      message: 'Solicitando destino autorizado al servidor…',
    });

    let navigating = false;

    try {
      const response = await fetch('/auth/mercadolibre/start', {
        method: 'POST',
        cache: 'no-store',
        redirect: 'error',
        credentials: 'same-origin',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'text/plain' },
        body: 'start',
      });

      const rawText = await response.text().catch(() => '');
      setLastCheckedAt(new Date().toISOString());

      if (!response.ok) {
        setErrorCategory(null);
        setRawReportedStatus('—');

        if (response.status === 401) {
          setSummary(null);
          setViewKind('UNAUTHENTICATED');
          setHttpResultLabel('HTTP 401 · Inicio rechazado');
          setFeedbackNotice(null);
          return;
        }
        if (response.status === 403) {
          setSummary(null);
          setViewKind('FORBIDDEN');
          setHttpResultLabel('HTTP 403 · Inicio denegado');
          setFeedbackNotice(null);
          return;
        }

        setHttpResultLabel(`HTTP ${response.status} · Inicio no completado`);
        inFlightRef.current = null;
        setBusyAction(null);
        setFeedbackNotice({
          tone: 'warning',
          message:
            'No se completó el inicio de autorización. Se consultará el estado actual antes de permitir un nuevo intento deliberado.',
        });
        await performGetConnection({
          keepFeedback: true,
          overrideFailedContext: 'start',
        });
        return;
      }

      const parsed = validateOAuthStartResponseText(rawText);
      if (!parsed.ok) {
        setHttpResultLabel('HTTP 200 · URL de inicio inválida');
        setFeedbackNotice({
          tone: 'danger',
          message:
            'La respuesta de inicio OAuth no apunta al destino fijo autorizado ni cumple el formato esperado. Se bloqueó la redirección por seguridad.',
        });
        return;
      }

      navigating = true;
      setHttpResultLabel('HTTP 200 · Navegación iniciada');
      setFeedbackNotice({
        tone: 'neutral',
        message:
          'Redirigiendo al proveedor ficticio de pruebas. El retorno posterior requerirá una nueva consulta GET para confirmar custodia.',
      });

      const targetUrl = parsed.url;
      if (navigateTo) {
        navigateTo(targetUrl);
      } else {
        window.location.assign(targetUrl);
      }
    } catch {
      setSummary(null);
      setViewKind('UNAVAILABLE');
      setHttpResultLabel('Error de transporte · Inicio incierto');
      setRawReportedStatus('—');
      setErrorCategory(null);
      setFailedActionContext('start');
      setFeedbackNotice(null);
    } finally {
      if (!navigating) {
        inFlightRef.current = null;
        setBusyAction(null);
      }
    }
  }

  async function handleDisconnectConfirm() {
    if (inFlightRef.current !== null || !actions.canDisconnect) {
      return;
    }

    inFlightRef.current = 'disconnect';
    setBusyAction('disconnect');
    setConfirmDisconnectOpen(false);
    setFailedActionContext(null);
    setFeedbackNotice(null);

    try {
      const response = await fetch('/auth/mercadolibre/connection', {
        method: 'POST',
        cache: 'no-store',
        redirect: 'error',
        credentials: 'same-origin',
        referrerPolicy: 'no-referrer',
        headers: {
          'Content-Type': 'text/plain',
          'x-lumaes-action': 'disconnect',
        },
        body: 'disconnect',
      });

      const rawText = await response.text().catch(() => '');
      setLastCheckedAt(new Date().toISOString());

      if (!response.ok) {
        setSummary(null);
        setRawReportedStatus('—');
        setErrorCategory(null);

        if (response.status === 401) {
          setViewKind('UNAUTHENTICATED');
          setHttpResultLabel('HTTP 401 · Sesión expirada');
          return;
        }
        if (response.status === 403) {
          setViewKind('FORBIDDEN');
          setHttpResultLabel('HTTP 403 · Desvinculación denegada');
          return;
        }
        if (response.status === 404) {
          setViewKind('NO_VAULT');
          setHttpResultLabel('HTTP 404 · Custodia no disponible');
          return;
        }

        setViewKind('UNAVAILABLE');
        setHttpResultLabel(`HTTP ${response.status} · Desvinculación incierta`);
        setFailedActionContext('disconnect');
        return;
      }

      const parsed = parseConnectionSummaryText(rawText);
      if (!parsed.ok) {
        setSummary(null);
        setViewKind('UNKNOWN');
        setRawReportedStatus('No verificable');
        setErrorCategory(null);
        setHttpResultLabel('HTTP 200 · Resumen posterior inválido');
        setFailedActionContext('disconnect');
        return;
      }

      setSummary(parsed.summary);
      setViewKind(parsed.summary.status);
      setHttpResultLabel('HTTP 200 · Baja local aplicada');
      setRawReportedStatus(parsed.summary.status);
      setErrorCategory(parsed.summary.hasRow ? parsed.summary.error : null);
      setFeedbackNotice({
        tone: 'success',
        message:
          'Desvinculación local completada. Se eliminaron credenciales locales y se invalidaron renovaciones anteriores (no revoca en el proveedor).',
      });

      inFlightRef.current = null;
      await performGetConnection({ keepFeedback: true });
    } catch {
      setSummary(null);
      setViewKind('UNAVAILABLE');
      setHttpResultLabel('Error de transporte · Desvinculación incierta');
      setRawReportedStatus('—');
      setErrorCategory(null);
      setFailedActionContext('disconnect');
    } finally {
      if (inFlightRef.current === 'disconnect') {
        inFlightRef.current = null;
        setBusyAction(null);
      }
    }
  }

  function closeDisconnectDialog() {
    setConfirmDisconnectOpen(false);
    window.requestAnimationFrame(() => {
      disconnectBtnRef.current?.focus();
    });
  }

  const capabilitiesList: readonly CapabilityItem[] = [
    {
      id: 'oauth-pkce',
      title: 'Autorización OAuth y PKCE',
      description: 'Flujo de prueba con proveedor ficticio oauthfake y S256.',
      badgeLabel:
        actions.custodyAvailable === true
          ? 'En testing'
          : actions.custodyAvailable === false
            ? 'Sin custodia confirmada'
            : 'No confirmada',
      tone: actions.custodyAvailable === true ? 'success' : 'neutral',
    },
    {
      id: 'vault-renew',
      title: 'Custodia y renovación automática',
      description: 'Disponibilidad según configuración de custodia del servidor.',
      badgeLabel:
        actions.custodyAvailable === true
          ? 'En testing'
          : actions.custodyAvailable === false
            ? 'No disponible'
            : 'No confirmada',
      tone: actions.custodyAvailable === true ? 'success' : 'neutral',
    },
    {
      id: 'webhooks-sales',
      title: 'Recepción de notificaciones y consulta de ventas',
      description: 'Integración comercial F07–F09 aún no implementada.',
      badgeLabel: 'Pendiente',
      tone: 'neutral',
    },
    {
      id: 'real-messaging',
      title: 'Mensajería automática real',
      description: 'No se enviarán mensajes reales a compradores.',
      badgeLabel: 'Deshabilitada',
      tone: 'neutral',
    },
    {
      id: 'invoicing',
      title: 'Facturación',
      description: 'Descarga y gestión de comprobantes fiscales.',
      badgeLabel: 'Pendiente',
      tone: 'neutral',
    },
  ];

  const isHistorical = actions.isHistorical;

  return (
    <div className="space-y-3 md:space-y-4">
      {!embedded ? (
        <header className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[22px] lg:text-2xl">
              Integración Mercado Libre
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
              Consulta la autorización de prueba y el estado de las credenciales en custodia.
            </p>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>Simulación · {appEnv}</span>
          </span>
        </header>
      ) : null}

      <section
        aria-label="Condiciones del entorno de prueba"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-[var(--lumaes-orange)]"
            />
            <span>Proveedor ficticio</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-[var(--text-primary)]">
            Integración real deshabilitada
          </span>
        </div>

        <span className="font-medium text-[var(--text-primary)]">
          Sin cuenta comercial vinculada
        </span>
      </section>

      <section
        aria-labelledby="ml-connection-status-title"
        aria-busy={busyAction !== null}
        className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0">
            <div className="flex items-start gap-3">
              <div
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border sm:h-12 sm:w-12 ${HERO_ICON_CLASSES[presentation.tone]}`}
              >
                <LinkMarkIcon className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>

              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Estado de conexión
                </p>
                <h2
                  id="ml-connection-status-title"
                  className="mt-0.5 break-words text-lg font-bold leading-snug text-[var(--text-primary)] sm:text-[21px]"
                >
                  {presentation.title}
                </h2>
                <div className="mt-2">
                  <CompactTag
                    label={presentation.badgeLabel}
                    tone={presentation.tone}
                    showDot
                  />
                </div>
              </div>
            </div>

            <p className="mt-3 max-w-[660px] text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
              {presentation.description}
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap lg:justify-end">
            {viewKind === 'UNAUTHENTICATED' ? (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] transition-colors motion-reduce:transition-none hover:bg-[var(--accent-hover)] sm:text-sm"
              >
                Ir a iniciar sesión
              </Link>
            ) : viewKind === 'FORBIDDEN' ? (
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors motion-reduce:transition-none hover:border-[var(--accent)] sm:text-sm"
              >
                Volver al inicio
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!actions.canRefresh || busyAction !== null}
                  onClick={() => void performGetConnection()}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors motion-reduce:transition-none hover:border-[var(--accent)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
                >
                  {busyAction === 'get' ? 'Consultando…' : 'Actualizar estado'}
                </button>

                {actions.canAuthorize ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleAuthorizeStart()}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] transition-colors motion-reduce:transition-none hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
                  >
                    {busyAction === 'start'
                      ? 'Iniciando…'
                      : actions.authorizeLabel}
                  </button>
                ) : null}

                {actions.canDisconnect ? (
                  <button
                    ref={disconnectBtnRef}
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => setConfirmDisconnectOpen(true)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--alert-danger-text)] transition-colors motion-reduce:transition-none hover:bg-[var(--tag-danger-bg)] disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
                  >
                    {busyAction === 'disconnect' ? 'Desvinculando…' : 'Desvincular'}
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>

        {feedbackNotice ? (
          <div
            role={feedbackNotice.tone === 'danger' ? 'alert' : 'status'}
            className={`mt-3 rounded-[7px] border px-3.5 py-2.5 text-xs font-medium ${
              feedbackNotice.tone === 'success'
                ? 'border-emerald-700/25 bg-[var(--tag-success-bg)] text-[var(--tag-success-ink)]'
                : feedbackNotice.tone === 'danger'
                  ? 'border-rose-700/25 bg-[var(--tag-danger-bg)] text-[var(--tag-danger-ink)]'
                  : feedbackNotice.tone === 'warning'
                    ? 'border-[#e9d5aa] bg-[var(--tag-warning-bg)] text-[var(--tag-warning-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
            }`}
          >
            {feedbackNotice.message}
          </div>
        ) : null}
      </section>

      {presentation.alert ? (
        <div
          id="ml-attention-banner"
          role={presentation.alert.tone === 'danger' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-[9px] border px-3.5 py-3 text-xs sm:px-4 ${ALERT_BOX_CLASSES[presentation.alert.tone]}`}
        >
          <span aria-hidden="true" className="mt-0.5 text-sm font-bold leading-none">
            !
          </span>
          <div className="min-w-0">
            <strong className="block font-semibold">{presentation.alert.title}</strong>
            <p className="mt-0.5 leading-relaxed opacity-95">{presentation.alert.text}</p>
          </div>
        </div>
      ) : null}

      {actions.showDetailsGrid && summary ? (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          <section
            aria-label="Cuenta vinculada"
            className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="border-b border-[var(--border-subtle)] px-4 py-3.5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                Cuenta vinculada
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Identidad y alcance reportados por el proveedor ficticio.
              </p>
            </header>

            <dl className="divide-y divide-[var(--border-subtle)] px-4 py-1 text-xs sm:text-[13px]">
              <div className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-start sm:gap-3">
                <dt className="text-xs text-[var(--text-secondary)]">Vendedor</dt>
                <dd className="break-words [overflow-wrap:anywhere] font-semibold text-[var(--text-primary)] sm:text-right">
                  {summary.hasRow ? String(summary.seller) : 'Sin registro'}
                  {summary.hasRow ? (
                    <small className="block text-[11px] font-normal text-[var(--text-secondary)]">
                      {isHistorical
                        ? 'Identidad sintética · histórico'
                        : 'Identidad sintética'}
                    </small>
                  ) : null}
                </dd>
              </div>

              <div className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-start sm:gap-3">
                <dt className="text-xs text-[var(--text-secondary)]">Proveedor</dt>
                <dd className="break-words [overflow-wrap:anywhere] font-semibold text-[var(--text-primary)] sm:text-right">
                  {summary.hasRow ? summary.provider : 'Sin registro'}
                </dd>
              </div>

              <div className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-start sm:gap-3">
                <dt className="text-xs text-[var(--text-secondary)]">Ambiente</dt>
                <dd className="break-words [overflow-wrap:anywhere] font-semibold text-[var(--text-primary)] sm:text-right">
                  {summary.hasRow ? summary.environment : 'Sin registro'}
                </dd>
              </div>

              <div className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-start sm:gap-3">
                <dt className="text-xs text-[var(--text-secondary)]">
                  Permiso reportado
                </dt>
                <dd className="break-words [overflow-wrap:anywhere] font-semibold text-[var(--text-primary)] sm:text-right">
                  {summary.hasRow ? summary.scope : 'Sin registro'}
                  {summary.hasRow ? (
                    <small className="block text-[11px] font-normal text-[var(--text-secondary)]">
                      Permiso ficticio · sin alcance comercial
                    </small>
                  ) : null}
                </dd>
              </div>
            </dl>

            <p className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)] sm:text-xs">
              {!summary.hasRow
                ? 'Sin registro en custodia para el perfil actual.'
                : isHistorical
                  ? 'Datos históricos; esta autorización ya no está activa ni vinculada.'
                  : 'Representa únicamente la identidad ficticia de pruebas en este perfil.'}
            </p>
          </section>

          <section
            aria-label="Estado de autorización"
            className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="border-b border-[var(--border-subtle)] px-4 py-3.5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
                Estado de autorización
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Fechas de credenciales · hora de Ciudad de México (America/Mexico_City).
              </p>
            </header>

            <dl className="divide-y divide-[var(--border-subtle)] px-4 py-1 text-xs sm:text-[13px]">
              <div className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-start sm:gap-3">
                <dt className="text-xs text-[var(--text-secondary)]">Autorización</dt>
                <dd className="break-words font-semibold text-[var(--text-primary)] sm:text-right">
                  {summary.hasRow
                    ? formatIntegrationDate(summary.authorizedAt, 'Sin registro')
                    : 'Sin registro'}
                </dd>
              </div>

              <div className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-start sm:gap-3">
                <dt className="text-xs text-[var(--text-secondary)]">
                  Última renovación
                </dt>
                <dd className="break-words font-semibold text-[var(--text-primary)] sm:text-right">
                  {summary.hasRow
                    ? formatIntegrationDate(
                        summary.renewedAt,
                        'Sin renovación registrada',
                      )
                    : 'Sin registro'}
                </dd>
              </div>

              <div className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-start sm:gap-3">
                <dt className="text-xs text-[var(--text-secondary)]">Vencimiento</dt>
                <dd className="break-words font-semibold text-[var(--text-primary)] sm:text-right">
                  {summary.hasRow
                    ? formatIntegrationDate(summary.expiresAt, 'Sin registro')
                    : 'Sin registro'}
                  {summary.hasRow && isHistorical ? (
                    <small className="block text-[11px] font-normal text-[var(--text-secondary)]">
                      Valor histórico · no acredita vigencia
                    </small>
                  ) : null}
                </dd>
              </div>

              <div className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-start sm:gap-3">
                <dt className="text-xs text-[var(--text-secondary)]">
                  Próxima revisión
                </dt>
                <dd className="break-words font-semibold text-[var(--text-primary)] sm:text-right">
                  {!summary.hasRow ? (
                    'Sin registro'
                  ) : isHistorical ? (
                    <>
                      <span>No aplica</span>
                      <small className="block text-[11px] font-normal text-[var(--text-secondary)]">
                        Sin revisión programada
                      </small>
                    </>
                  ) : (
                    <>
                      <span>{formatIntegrationDate(summary.reviewAt, '—')}</span>
                      <small className="block text-[11px] font-normal text-[var(--text-secondary)]">
                        Revisión calculada (orientativa)
                      </small>
                    </>
                  )}
                </dd>
              </div>

              <div className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:items-start sm:gap-3">
                <dt className="text-xs text-[var(--text-secondary)]">
                  Desvinculación / fin
                </dt>
                <dd className="break-words font-semibold text-[var(--text-primary)] sm:text-right">
                  {summary.hasRow
                    ? formatIntegrationDate(
                        summary.endedAt,
                        isHistorical
                          ? 'Sin fecha de fin registrada'
                          : 'No aplica (sin baja registrada)',
                      )
                    : 'Sin registro'}
                </dd>
              </div>
            </dl>

            <p className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)] sm:text-xs">
              {!summary.hasRow
                ? 'No existen marcas temporales de autorización para esta instancia.'
                : isHistorical
                  ? 'Las fechas conservadas son históricas y no representan credenciales vigentes.'
                  : 'La próxima revisión es calculada y orientativa; no garantiza ejecución automática en ese instante.'}
            </p>
          </section>
        </div>
      ) : null}

      <section
        aria-label="Capacidades de integración"
        className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <header className="border-b border-[var(--border-subtle)] px-4 py-3.5">
          <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
            Capacidades de integración
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Alcance del sistema en esta fase; no representa permisos concedidos por una cuenta comercial ni disponibilidad productiva.
          </p>
        </header>

        <div className="divide-y divide-[var(--border-subtle)] px-4">
          {capabilitiesList.map((cap) => (
            <div
              key={cap.id}
              className="flex flex-col gap-2 py-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-3"
            >
              <div className="min-w-0">
                <strong className="block text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                  {cap.title}
                </strong>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {cap.description}
                </p>
              </div>

              <div className="shrink-0 sm:justify-self-end">
                <CompactTag label={cap.badgeLabel} tone={cap.tone} />
              </div>
            </div>
          ))}
        </div>

        <p className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)] sm:text-xs">
          El permiso sintético <code className="font-mono">read</code> reportado en pruebas no equivale a capacidades comerciales reales ni autoriza operar con Mercado Libre.
        </p>
      </section>

      <details
        id="ml-diagnostico-saneado"
        className="group rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-[9px] px-4 py-3 text-xs font-semibold text-[var(--text-primary)] transition-colors motion-reduce:transition-none hover:bg-[var(--bg-elevated)] sm:text-sm [&::-webkit-details-marker]:hidden">
          <span>Diagnóstico</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span>Información saneada</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="h-4 w-4 transition-transform motion-reduce:transition-none group-open:rotate-180"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m5 8 5 5 5-5" />
            </svg>
          </span>
        </summary>

        <div className="space-y-3 border-t border-[var(--border-subtle)] px-4 py-3 text-xs sm:text-[13px]">
          <dl className="divide-y divide-[var(--border-subtle)]">
            <div className="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt className="text-xs text-[var(--text-secondary)]">
                Resultado de la última consulta
              </dt>
              <dd className="font-semibold text-[var(--text-primary)]">
                {httpResultLabel}
              </dd>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt className="text-xs text-[var(--text-secondary)]">
                Estado conocido reportado
              </dt>
              <dd className="font-semibold text-[var(--text-primary)]">
                {rawReportedStatus}
              </dd>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt className="text-xs text-[var(--text-secondary)]">
                Categoría de error saneada
              </dt>
              <dd className="break-words text-right font-semibold text-[var(--text-primary)]">
                {sanitizedError
                  ? sanitizedError.label
                  : viewKind === 'LOADING'
                    ? '—'
                    : 'Sin error'}
              </dd>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt className="text-xs text-[var(--text-secondary)]">
                Última consulta (CDMX)
              </dt>
              <dd className="font-semibold text-[var(--text-primary)]">
                {lastCheckedAt ? formatMexicoDateTime(lastCheckedAt, '—') : '—'}
              </dd>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-2">
              <dt className="text-xs text-[var(--text-secondary)]">
                Integración comercial
              </dt>
              <dd className="font-semibold text-[var(--text-primary)]">
                Deshabilitada (solo testing)
              </dd>
            </div>
          </dl>

          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)] sm:text-xs">
            Por seguridad no se muestran tokens, credenciales, claves, códigos, verificadores PKCE, parámetros state, URLs de autorización, IDs de intentos ni trazas. Tampoco existen acciones de renovación manual, revocación remota ni historial.
          </p>
        </div>
      </details>

      <dialog
        ref={dialogRef}
        aria-labelledby="ml-disconnect-dialog-title"
        aria-describedby="ml-disconnect-dialog-desc"
        onCancel={(event) => {
          event.preventDefault();
          closeDisconnectDialog();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            closeDisconnectDialog();
          }
        }}
        className="m-auto w-[min(92vw,480px)] rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/55"
      >
        <h2
          id="ml-disconnect-dialog-title"
          className="text-base font-bold text-[var(--text-primary)]"
        >
          Desvincular cuenta de prueba
        </h2>

        <p
          id="ml-disconnect-dialog-desc"
          className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm"
        >
          Se eliminarán las credenciales locales y se invalidarán renovaciones anteriores. Esta acción no revoca la autorización en el proveedor.
        </p>

        {viewKind === 'REFRESHING' ? (
          <p className="mt-2.5 rounded-lg border border-[#e9d5aa] bg-[var(--tag-warning-bg)] px-3 py-2 text-xs text-[var(--tag-warning-ink)]">
            Hay una renovación automática en curso. Al confirmar la desvinculación local se invalidarán también trabajos previos.
          </p>
        ) : null}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={closeDisconnectDialog}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleDisconnectConfirm()}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] px-4 text-xs font-semibold text-[var(--tag-danger-ink)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
          >
            Confirmar desvinculación
          </button>
        </div>
      </dialog>
    </div>
  );
}
