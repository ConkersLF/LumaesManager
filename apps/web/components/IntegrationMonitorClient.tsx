'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { IntegrationSnapshot } from '@lumaes/contracts';
import type { ContractSalesError } from '../lib/contract-sales';
import { formatDecimalAmountString } from '../lib/contract-sales';
import { formatMexicoDateTime } from '../lib/format';
import {
  deriveObligationGroupSummary,
  DOCUMENTED_OBLIGATION_STATUSES,
  fetchAdminIntegrationSnapshot,
  formatOldestObligationDuration,
  getSnapshotAlertPresentation,
  getSnapshotCapabilityLabel,
  getSnapshotConnectionPresentation,
  getSnapshotCursorModeLabel,
  getSnapshotServicePresentation,
} from '../lib/integration-monitor';
import { CompactTag } from './StatusBadges';

function monitorErrorHeading(err: ContractSalesError): string {
  switch (err.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Acceso denegado';
    case 'not_found':
      return 'Ruta de monitoreo no disponible';
    case 'timeout':
      return 'Tiempo de espera agotado';
    case 'contract_error':
      return 'Respuesta de monitoreo no verificable';
    case 'method_not_allowed':
      return 'Operación no admitida';
    default:
      return 'Diagnóstico no disponible';
  }
}

export function IntegrationMonitorClient({
  contractMonitorEnabled,
  refreshSignal,
  onLoadingChange,
}: {
  contractMonitorEnabled: boolean;
  refreshSignal: number;
  onLoadingChange: (loading: boolean) => void;
}) {
  const [snapshot, setSnapshot] = useState<IntegrationSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(contractMonitorEnabled);
  const [errorState, setErrorState] = useState<ContractSalesError | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef<number>(0);
  const skipFirstRefreshSignalRef = useRef<boolean>(true);
  const errorHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const loadSnapshot = useCallback(async () => {
    if (!contractMonitorEnabled) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setIsLoading(true);
    setErrorState(null);

    const result = await fetchAdminIntegrationSnapshot(controller.signal);
    if (seq !== reqSeqRef.current) return;

    if (!result.ok) {
      if ('aborted' in result) return;
      setIsLoading(false);
      setSnapshot(null);
      setErrorState(result.error);
      setAnnouncement(result.error.message);
      window.requestAnimationFrame(() => {
        errorHeadingRef.current?.focus();
      });
      return;
    }

    setErrorState(null);
    setSnapshot(result.data);
    setIsLoading(false);
    setAnnouncement('Instantánea de monitoreo de contrato actualizada.');
  }, [contractMonitorEnabled]);

  useEffect(() => {
    onLoadingChange(isLoading);
  }, [isLoading, onLoadingChange]);

  useEffect(() => {
    if (!contractMonitorEnabled) return;
    void loadSnapshot();
    return () => {
      abortRef.current?.abort();
    };
  }, [contractMonitorEnabled, loadSnapshot]);

  useEffect(() => {
    if (skipFirstRefreshSignalRef.current) {
      skipFirstRefreshSignalRef.current = false;
      return;
    }
    void loadSnapshot();
  }, [refreshSignal, loadSnapshot]);

  const obligationSummary = useMemo(
    () => (snapshot ? deriveObligationGroupSummary(snapshot.summary) : null),
    [snapshot],
  );

  return (
    <div className="space-y-3 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Franja permanente obligatoria de naturaleza ficticia y restricciones */}
      <section
        aria-label="Advertencia de monitoreo de contrato"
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
          Instantánea persistida · no es monitoreo en vivo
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
            Diagnóstico de contrato no disponible
          </h2>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            El perfil o el origen de esta sesión no tiene habilitada la consulta administrativa del contrato F10.2A. La conexión ficticia v06 permanece independiente en su propia pestaña.
          </p>
        </section>
      ) : isLoading && !snapshot ? (
        <section
          aria-busy="true"
          aria-label="Cargando instantánea de monitoreo"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <p className="text-xs font-medium text-[var(--text-secondary)] sm:text-sm">
            Consultando instantánea persistida del contrato de prueba…
          </p>
          <div className="h-16 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="h-56 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
            <div className="h-56 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
          </div>
        </section>
      ) : errorState ? (
        <section
          role="alert"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8"
        >
          <div className="flex justify-center">
            <CompactTag label="Consulta no disponible" tone="warning" showDot />
          </div>
          <h2
            ref={errorHeadingRef}
            tabIndex={-1}
            className="mx-auto w-fit rounded px-2 py-0.5 text-lg font-bold text-[var(--text-primary)] outline-none"
          >
            {monitorErrorHeading(errorState)}
          </h2>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            {errorState.message}
          </p>

          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            {errorState.needsLogin ? (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:text-sm"
              >
                Ir a iniciar sesión
              </Link>
            ) : errorState.kind === 'forbidden' ? (
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
              >
                Volver al inicio
              </Link>
            ) : (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void loadSnapshot()}
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:text-sm"
              >
                {isLoading ? 'Consultando…' : 'Reintentar consulta'}
              </button>
            )}
          </div>
        </section>
      ) : snapshot && obligationSummary ? (
        <MonitorSnapshotBody snapshot={snapshot} obligationSummary={obligationSummary} />
      ) : null}
    </div>
  );
}

function MonitorSnapshotBody({
  snapshot,
  obligationSummary,
}: {
  snapshot: IntegrationSnapshot;
  obligationSummary: ReturnType<typeof deriveObligationGroupSummary>;
}) {
  const connMeta = getSnapshotConnectionPresentation(snapshot.connection);
  const summary = snapshot.summary;

  return (
    <div className="space-y-3 md:space-y-4">
      {/* Incidencias de la instantánea (siempre visibles antes de los KPIs) */}
      <section
        aria-label="Incidencias de la instantánea"
        className="rounded-[9px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            Incidencias de la instantánea
          </h2>
          <CompactTag
            label={
              snapshot.alerts.length > 0
                ? `${snapshot.alerts.length} señal(es)`
                : '0 señales'
            }
            tone={snapshot.alerts.length > 0 ? 'warning' : 'neutral'}
            showDot={snapshot.alerts.length > 0}
          />
        </div>

        {snapshot.alerts.length === 0 ? (
          <div className="mt-2 text-xs text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">
              Sin alertas registradas en la instantánea.
            </strong>{' '}
            No acredita disponibilidad en vivo ni garantiza que todo el sistema opere sin incidencias fuera de esta lectura.
          </div>
        ) : (
          <div className="mt-2.5 space-y-2">
            {snapshot.alerts.map((alertCode, idx) => {
              const info = getSnapshotAlertPresentation(alertCode);
              return (
                <div
                  key={`${alertCode}-${idx}`}
                  className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <strong className="font-semibold text-[var(--text-primary)]">
                      {info.title}
                    </strong>
                    <CompactTag label={info.code} tone={info.tone} wrap />
                  </div>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    {info.description}
                  </p>
                </div>
              );
            })}
            <p className="text-[11px] text-[var(--text-secondary)]">
              Lista derivada de los datos actuales de la instantánea; no constituye un historial completo de alertas.
            </p>
          </div>
        )}
      </section>

      {/* Indicadores principales (4 tarjetas compactas cubriendo las 5 métricas) */}
      <section
        aria-label="Indicadores principales de monitoreo"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Órdenes registradas
          </p>
          <strong className="mt-1 block font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {summary ? formatDecimalAmountString(String(summary.orders)) : 'No disponible'}
          </strong>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Proyección persistida de contrato
          </p>
        </div>

        <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Trabajo pendiente
          </p>
          <strong className="mt-1 block font-mono text-2xl font-bold tabular-nums text-[var(--num-blue)]">
            {obligationSummary.workPending !== null
              ? formatDecimalAmountString(String(obligationSummary.workPending))
              : 'No disponible'}
          </strong>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Obligaciones PENDING + LEASED
          </p>
        </div>

        <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Órdenes en revisión
          </p>
          <strong className="mt-1 block font-mono text-2xl font-bold tabular-nums text-[var(--num-amber)]">
            {summary ? formatDecimalAmountString(String(summary.review)) : 'No disponible'}
          </strong>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Distinto de obligaciones REVIEW
          </p>
        </div>

        <div className="min-w-0 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Órdenes incompletas
          </p>
          <strong className="mt-1 block font-mono text-2xl font-bold tabular-nums text-[var(--num-red)]">
            {summary ? formatDecimalAmountString(String(summary.incomplete)) : 'No disponible'}
          </strong>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Revisión logística:{' '}
            <strong className="font-mono font-semibold text-[var(--text-primary)]">
              {summary
                ? formatDecimalAmountString(String(summary.logisticsReview))
                : 'No disponible'}
            </strong>
          </p>
        </div>
      </section>

      {/* Distribución 2 columnas en escritorio y 1 columna en tableta/móvil */}
      <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Columna principal: Conexión y credenciales + Obligaciones + Cursores */}
        <div className="min-w-0 space-y-3 md:space-y-4">
          {/* Conexión y credenciales */}
          <section
            aria-label="Conexión y credenciales de contrato"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                Conexión y credenciales
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Identidad reportada de contrato · independiente del OAuth v06
              </p>
            </header>

            <div className="space-y-3.5 p-4 sm:p-5">
              <div className="space-y-1.5">
                <CompactTag
                  label={connMeta.label}
                  tone={connMeta.tone}
                  showDot
                  wrap={connMeta.isUnknown}
                />
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {connMeta.note}
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-3 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Vencimiento
                  </dt>
                  <dd className="mt-0.5 text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                    {snapshot.connection
                      ? formatMexicoDateTime(snapshot.connection.expiresAt, 'No disponible')
                      : 'No disponible'}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Próxima revisión de credencial
                  </dt>
                  <dd className="mt-0.5 text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                    {snapshot.connection
                      ? formatMexicoDateTime(snapshot.connection.reviewAt, 'No disponible')
                      : 'No disponible'}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Última renovación
                  </dt>
                  <dd className="mt-0.5 text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                    {snapshot.connection
                      ? snapshot.connection.renewedAt
                        ? formatMexicoDateTime(snapshot.connection.renewedAt, 'No disponible')
                        : 'No disponible'
                      : 'No disponible'}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Modo reportado
                  </dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                    {snapshot.mode}
                  </dd>
                </div>
              </dl>

              <p className="text-[11px] text-[var(--text-secondary)]">
                Fechas en America/Mexico_City. La revisión de credencial no representa la próxima sincronización de órdenes.
              </p>
            </div>
          </section>

          {/* Notificaciones y obligaciones */}
          <section
            aria-label="Obligaciones de procesamiento"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                Notificaciones y obligaciones
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Conteos agrupados por estado en la instantánea actual
              </p>
            </header>

            <div className="p-4 sm:p-5">
              {obligationSummary.unavailable || obligationSummary.counts === null || !summary ? (
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs text-[var(--text-secondary)]">
                  Resumen no disponible en esta instantánea. No se asumen valores en cero.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                    {DOCUMENTED_OBLIGATION_STATUSES.map((item) => (
                      <div
                        key={item.status}
                        className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] py-2 text-xs sm:text-[13px]"
                      >
                        <span className="text-[var(--text-secondary)]">{item.label}</span>
                        <strong className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                          {formatDecimalAmountString(
                            String(obligationSummary.counts![item.status]),
                          )}
                        </strong>
                      </div>
                    ))}

                    {obligationSummary.unknownGroups.map((ug) => (
                      <div
                        key={ug.status}
                        className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] py-2 text-xs sm:text-[13px]"
                      >
                        <span className="break-words text-[var(--alert-warning-text)]">
                          Estado no reconocido: {ug.status}
                        </span>
                        <strong className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                          {formatDecimalAmountString(String(ug.count))}
                        </strong>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
                    Reentregas duplicadas:{' '}
                    <strong className="font-mono font-semibold text-[var(--text-primary)]">
                      {formatDecimalAmountString(String(summary.duplicates))}
                    </strong>{' '}
                    · Antigüedad pendiente más antigua:{' '}
                    <strong className="font-mono font-semibold text-[var(--text-primary)]">
                      {formatOldestObligationDuration(summary.oldestMs)}
                    </strong>
                  </div>

                  {obligationSummary.groupsWithError.length > 0 ? (
                    <div className="rounded-[7px] border border-rose-700/25 bg-[var(--tag-danger-bg)] px-3 py-2 text-xs text-[var(--tag-danger-ink)]">
                      <strong className="font-semibold">Errores en grupos registrados:</strong>{' '}
                      <span className="break-words">
                        {obligationSummary.groupsWithError.join(', ')}
                      </span>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </section>

          {/* Sincronización y conciliación (cursores) */}
          <section
            aria-label="Sincronización y conciliación"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                Sincronización y conciliación
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Cursores persistidos · resultado histórico sin tareas en vivo
              </p>
            </header>

            <div className="p-4 sm:p-5">
              {!summary ? (
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs text-[var(--text-secondary)]">
                  Cursores no disponibles en el diagnóstico reducido.
                </div>
              ) : summary.cursors.length === 0 ? (
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs text-[var(--text-secondary)]">
                  Sin registros disponibles de cursores. Su ausencia no garantiza cobertura ni sincronización.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {summary.cursors.map((cursor, idx) => (
                    <article
                      key={`${cursor.mode}-${cursor.topic}-${idx}`}
                      className="space-y-1.5 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                          {getSnapshotCursorModeLabel(cursor.mode)}
                        </strong>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <CompactTag
                            label={cursor.complete ? 'Página completa' : 'Página incompleta'}
                            tone={cursor.complete ? 'info' : 'warning'}
                          />
                          {cursor.gap ? (
                            <CompactTag label="Cobertura no asegurada" tone="warning" showDot />
                          ) : null}
                          {cursor.error ? (
                            <CompactTag label="Error histórico" tone="danger" showDot />
                          ) : null}
                        </div>
                      </div>

                      <p className="break-words text-xs text-[var(--text-secondary)]">
                        <span className="font-mono">{cursor.topic}</span> ·{' '}
                        {formatMexicoDateTime(cursor.updated, 'No disponible')}
                      </p>

                      {cursor.error ? (
                        <p className="break-words text-[11px] font-medium text-[var(--alert-danger-text)]">
                          Error registrado: {cursor.error}
                        </p>
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Columna secundaria: Servicios operativos + Seguridad y capacidades */}
        <div className="min-w-0 space-y-3 md:space-y-4">
          {/* Servicios operativos */}
          <section
            aria-label="Servicios operativos"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                Servicios operativos
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Sin señal de actividad en vivo ni heartbeat
              </p>
            </header>

            <div className="p-4 sm:p-5">
              <div className="divide-y divide-[var(--border-subtle)]">
                {snapshot.services.map((srv, idx) => {
                  const meta = getSnapshotServicePresentation(srv);
                  return (
                    <div
                      key={`${srv.name}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs sm:text-[13px]"
                    >
                      <span className="font-medium text-[var(--text-primary)]">
                        {meta.nameLabel}
                      </span>
                      <CompactTag label={meta.stateLabel} tone={meta.tone} wrap />
                    </div>
                  );
                })}
              </div>

              <p className="mt-3 border-t border-[var(--border-subtle)] pt-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                Desconocido no significa detenido ni activo. Una ejecución histórica no acredita actividad actual.
              </p>
            </div>
          </section>

          {/* Seguridad y capacidades */}
          <section
            aria-label="Seguridad y capacidades de monitoreo"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                Seguridad y capacidades
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Solo consulta de proyecciones, sin acciones de escritura
              </p>
            </header>

            <div className="space-y-3 p-4 sm:p-5">
              <div className="divide-y divide-[var(--border-subtle)] text-xs sm:text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0">
                  <span className="text-[var(--text-secondary)]">Receptor</span>
                  <CompactTag
                    label={
                      snapshot.receiver === 'disabled'
                        ? 'Deshabilitado'
                        : snapshot.receiver
                    }
                    tone="neutral"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-[var(--text-secondary)]">Interruptor local (corte)</span>
                  <CompactTag
                    label={snapshot.stopped ? 'Activo' : 'No activo'}
                    tone={snapshot.stopped ? 'warning' : 'neutral'}
                    showDot={snapshot.stopped}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-[var(--text-secondary)]">Integración comercial</span>
                  <CompactTag label="Deshabilitada" tone="neutral" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 py-2 last:pb-0">
                  <span className="text-[var(--text-secondary)]">Automatización</span>
                  <CompactTag label="Deshabilitada" tone="neutral" />
                </div>
              </div>

              <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  Capacidades reportadas
                </h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {snapshot.capabilities.length > 0 ? (
                    snapshot.capabilities.map((cap) => (
                      <CompactTag
                        key={cap}
                        label={getSnapshotCapabilityLabel(cap)}
                        tone="info"
                        wrap
                      />
                    ))
                  ) : (
                    <CompactTag label="Ninguna reportada" tone="neutral" />
                  )}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  Corresponden únicamente a consultas sobre proyecciones locales; no representan permisos efectivos de una cuenta comercial real.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
