'use client';

import type { ApiUsageReport } from '@lumaes/contracts';
import { formatLatencyMs, sanitizeUiEndpoint } from '../lib/api-usage-monitor';

interface ApiUsageChartsProps {
  report: ApiUsageReport;
}

function EmptyChartNotice({ message }: { message: string }) {
  return (
    <div className="flex min-h-[150px] items-center justify-center rounded-[7px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-6 text-center text-xs text-[var(--text-secondary)]">
      {message}
    </div>
  );
}

export function ApiUsageCharts({ report }: ApiUsageChartsProps) {
  const { daily, byHttpStatus, blockedAndUncertainReasons } = report.charts;
  const maxDailyTotal = Math.max(
    1,
    ...daily.map(
      (d) => d.confirmedSuccess + d.confirmedError + d.blocked + d.uncertain,
    ),
  );
  const activeDaily = daily.some(
    (d) => d.confirmedSuccess + d.confirmedError + d.blocked + d.uncertain > 0,
  );
  const visibleDaily = daily.length > 14 ? daily.slice(-14) : daily;

  const topEndpoints = report.byEndpoint.slice(0, 6);
  const maxEndpointTotal = Math.max(
    1,
    ...topEndpoints.map((e) => e.confirmedExternal + e.blocked + e.uncertain),
  );

  const maxHttpCount = Math.max(1, ...byHttpStatus.map((b) => b.count));

  const latencyPoints = daily.filter(
    (d) => d.avgLatencyMs !== null || d.p95LatencyMs !== null,
  );
  const maxLatencyMs = Math.max(
    100,
    ...latencyPoints.map((d) => Math.max(d.avgLatencyMs ?? 0, d.p95LatencyMs ?? 0)),
  );

  const maxReasonCount = Math.max(
    1,
    ...blockedAndUncertainReasons.map((r) => r.count),
  );

  return (
    <section aria-labelledby="api-usage-charts-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="api-usage-charts-heading"
          className="text-sm font-bold text-[var(--text-primary)] sm:text-base"
        >
          Comportamiento visual y latencias
        </h2>
        <span className="text-[11px] text-[var(--text-secondary)]">
          Escala derivada únicamente de eventos observados en el período
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* 1. Consumo por día */}
        <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">
              Consumo por día (America/Mexico_City)
            </h3>
            {daily.length > 14 ? (
              <span className="text-[11px] text-[var(--text-secondary)]">
                Últimos 14 días del intervalo
              </span>
            ) : null}
          </div>

          {!activeDaily ? (
            <EmptyChartNotice message="Sin eventos registrados en el intervalo temporal seleccionado." />
          ) : (
            <div className="space-y-2.5">
              <div
                role="img"
                aria-label="Gráfica de barras por día separando respuestas externas exitosas, errores HTTP, bloqueos y resultados inciertos"
                className="flex h-40 items-end gap-1.5 overflow-x-auto rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 pb-2 pt-3"
              >
                {visibleDaily.map((d) => {
                  const total =
                    d.confirmedSuccess + d.confirmedError + d.blocked + d.uncertain;
                  const hPct = (n: number) =>
                    total === 0 ? 0 : Math.max(n > 0 ? 8 : 0, Math.round((n / maxDailyTotal) * 100));
                  return (
                    <div
                      key={d.dayYmd}
                      className="flex min-w-[26px] flex-1 flex-col items-center justify-end gap-1"
                      title={`${d.label}: ${d.confirmedSuccess} exitosas, ${d.confirmedError} errores HTTP, ${d.blocked} bloqueadas, ${d.uncertain} inciertas`}
                    >
                      <span className="text-[10px] font-semibold tabular-nums text-[var(--text-secondary)]">
                        {total > 0 ? total : ''}
                      </span>
                      <div className="flex h-24 w-full max-w-[22px] flex-col-reverse overflow-hidden rounded-t-[4px] bg-[var(--bg-subtle)]">
                        {d.confirmedSuccess > 0 ? (
                          <span
                            style={{ height: `${hPct(d.confirmedSuccess)}%` }}
                            className="w-full bg-[var(--accent)]"
                          />
                        ) : null}
                        {d.confirmedError > 0 ? (
                          <span
                            style={{ height: `${hPct(d.confirmedError)}%` }}
                            className="w-full bg-[var(--num-red)]"
                          />
                        ) : null}
                        {d.blocked > 0 ? (
                          <span
                            style={{ height: `${hPct(d.blocked)}%` }}
                            className="w-full bg-[var(--num-amber)]"
                          />
                        ) : null}
                        {d.uncertain > 0 ? (
                          <span
                            style={{ height: `${hPct(d.uncertain)}%` }}
                            className="w-full bg-[var(--num-blue)]"
                          />
                        ) : null}
                      </div>
                      <span className="max-w-full truncate text-[10px] text-[var(--text-secondary)]">
                        {d.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" />
                  2xx externas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[var(--num-red)]" />
                  Errores HTTP
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[var(--num-amber)]" />
                  Bloqueadas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[var(--num-blue)]" />
                  Inciertas
                </span>
              </div>
            </div>
          )}
        </article>

        {/* 2. Consumo por endpoint */}
        <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">
              Consumo por endpoint normalizado
            </h3>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Confirmadas vs. bloqueadas / inciertas
            </span>
          </div>

          {topEndpoints.length === 0 ? (
            <EmptyChartNotice message="Sin endpoints con actividad en el período seleccionado." />
          ) : (
            <ul className="space-y-2.5">
              {topEndpoints.map((ep) => {
                const confirmedPct = Math.round(
                  (ep.confirmedExternal / maxEndpointTotal) * 100,
                );
                const nonExternal = ep.blocked + ep.uncertain;
                const nonExternalPct = Math.round(
                  (nonExternal / maxEndpointTotal) * 100,
                );
                return (
                  <li key={`${ep.method}:${ep.endpoint}`} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]">
                        {ep.method} {sanitizeUiEndpoint(ep.endpoint)}
                      </span>
                      <span className="tabular-nums text-[11px] text-[var(--text-secondary)]">
                        {ep.confirmedExternal} ext. · {ep.blocked} blq. · {ep.uncertain} inc.
                      </span>
                    </div>
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      {ep.confirmedExternal > 0 ? (
                        <span
                          style={{ width: `${Math.max(4, confirmedPct)}%` }}
                          className="h-full bg-[var(--accent)]"
                        />
                      ) : null}
                      {nonExternal > 0 ? (
                        <span
                          style={{ width: `${Math.max(4, nonExternalPct)}%` }}
                          className="h-full bg-[var(--num-amber)]"
                        />
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </article>

        {/* 3. Distribución de códigos HTTP */}
        <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">
              Distribución de códigos HTTP y resultado
            </h3>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Sin incluir observaciones internas duplicadas
            </span>
          </div>

          {byHttpStatus.length === 0 ? (
            <EmptyChartNotice message="Sin respuestas ni incidencias registradas para distribuir códigos." />
          ) : (
            <ul className="space-y-2">
              {byHttpStatus.map((item) => {
                const widthPct = Math.max(6, Math.round((item.count / maxHttpCount) * 100));
                const barTone =
                  item.bucket === '2xx'
                    ? 'bg-[var(--accent)]'
                    : item.bucket === 'blocked_no_http'
                      ? 'bg-[var(--num-amber)]'
                      : item.bucket === 'uncertain_no_http'
                        ? 'bg-[var(--num-blue)]'
                        : 'bg-[var(--num-red)]';
                return (
                  <li key={item.bucket} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[var(--text-primary)]">
                        {item.label}
                        {item.localRejectedCount > 0
                          ? ` (${item.localRejectedCount} con rechazo local)`
                          : ''}
                      </span>
                      <span className="font-bold tabular-nums text-[var(--text-primary)]">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className={`h-full rounded-full ${barTone}`}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </article>

        {/* 4. Evolución de latencias */}
        <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">
              Evolución de latencias externas (ms)
            </h3>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Promedio vs. P95 (solo respuestas confirmadas)
            </span>
          </div>

          {latencyPoints.length === 0 ? (
            <EmptyChartNotice message="Sin respuestas externas confirmadas suficientes para calcular latencias." />
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                <svg
                  viewBox="0 0 360 120"
                  role="img"
                  aria-label="Evolución de latencia promedio y percentil 95 en milisegundos"
                  className="h-32 w-full overflow-visible"
                >
                  <line
                    x1="16"
                    y1="100"
                    x2="344"
                    y2="100"
                    stroke="currentColor"
                    strokeOpacity="0.2"
                    strokeWidth="1"
                  />
                  {(() => {
                    const countPts = latencyPoints.length;
                    const xAt = (idx: number) =>
                      countPts === 1 ? 180 : 24 + (idx * 312) / (countPts - 1);
                    const yAt = (ms: number) => 100 - Math.round((ms / maxLatencyMs) * 82);
                    const avgPoly = latencyPoints
                      .map((p, i) => `${xAt(i)},${yAt(p.avgLatencyMs ?? 0)}`)
                      .join(' ');
                    const p95Poly = latencyPoints
                      .map((p, i) => `${xAt(i)},${yAt(p.p95LatencyMs ?? 0)}`)
                      .join(' ');
                    return (
                      <>
                        {countPts > 1 ? (
                          <>
                            <polyline
                              fill="none"
                              stroke="var(--num-amber)"
                              strokeWidth="2"
                              strokeDasharray="4 3"
                              points={p95Poly}
                            />
                            <polyline
                              fill="none"
                              stroke="var(--accent)"
                              strokeWidth="2.5"
                              points={avgPoly}
                            />
                          </>
                        ) : null}
                        {latencyPoints.map((p, i) => (
                          <g key={p.dayYmd}>
                            <circle
                              cx={xAt(i)}
                              cy={yAt(p.p95LatencyMs ?? 0)}
                              r="4"
                              fill="var(--num-amber)"
                            />
                            <circle
                              cx={xAt(i)}
                              cy={yAt(p.avgLatencyMs ?? 0)}
                              r="4"
                              fill="var(--accent)"
                            />
                          </g>
                        ))}
                      </>
                    );
                  })()}
                </svg>
                <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
                    Promedio ({formatLatencyMs(report.indicators.avgLatencyMs)})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--num-amber)]" />
                    P95 ({formatLatencyMs(report.indicators.p95LatencyMs)})
                  </span>
                  <span className="ml-auto tabular-nums">
                    Pico P95: {formatLatencyMs(maxLatencyMs)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </article>
      </div>

      {/* 5. Operaciones bloqueadas e inciertas */}
      <article className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">
            Desglose de operaciones bloqueadas, inciertas y rechazos locales
          </h3>
          <span className="text-[11px] text-[var(--text-secondary)]">
            No incrementan el consumo externo ni se contabilizan dos veces
          </span>
        </div>

        {blockedAndUncertainReasons.length === 0 ? (
          <EmptyChartNotice message="Sin bloqueos, resultados inciertos ni rechazos locales en el período seleccionado." />
        ) : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {blockedAndUncertainReasons.map((item) => {
              const widthPct = Math.max(8, Math.round((item.count / maxReasonCount) * 100));
              const toneColor =
                item.kind === 'uncertain'
                  ? 'bg-[var(--num-blue)]'
                  : item.kind === 'local_after_200'
                    ? 'bg-[var(--num-red)]'
                    : 'bg-[var(--num-amber)]';
              return (
                <li
                  key={`${item.kind}:${item.reason}`}
                  className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5"
                >
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {item.label}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                        {item.reason}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold tabular-nums text-[var(--text-primary)]">
                      {item.count}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className={`h-full rounded-full ${toneColor}`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>
    </section>
  );
}
