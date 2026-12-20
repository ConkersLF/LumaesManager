import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import {
  type ApiAuditComponent,
  type ApiUsageClassification,
  type ApiUsageEventRow,
  type ApiUsageMethod,
  type ApiUsageParsedQuery,
  type ApiUsageReport,
  isSafeNormalizedEndpointPath,
  parseApiUsageQuery,
  readApiUsageReport,
  shiftCalendarYmd,
} from '@lumaes/contracts';
import { readConfig } from '@lumaes/config';
import { ownerBusiness, ownerRole } from '@lumaes/database/dist/admin';
import { frontendOnly } from './admin-sales';
import type { Database } from './inbox';

export const DEFAULT_TESTING_INSTALLATION_ID = '11111111-1111-4111-8111-111111111111';
const SYNTHETIC_BINDING = {
  businessId: ownerBusiness,
  provider: 'mercadolibre',
  environment: 'testing',
  kind: 'contract',
  application: '88102001',
  seller: '9010200000000000001',
} as const;

const MAX_SCAN_ROWS = 5000;

export interface RawApiAuditRow {
  id: string;
  installationId: string;
  businessId: string;
  environment: 'testing';
  synthetic: boolean;
  integrationMode: 'DESHABILITADO' | 'PREPARACION' | 'AUTORIZACION_PUNTUAL' | 'LECTURA_CONTROLADA';
  at: Date;
  operation: string;
  method: ApiUsageMethod;
  normalizedPath: string;
  durationMs: number;
  httpStatus: number | null;
  blockReason: string | null;
  localOutcome: 'accepted' | 'rejected' | 'uncertain' | 'blocked' | null;
  component: ApiAuditComponent;
  correlationId: string;
  attempt: number;
}

const CLASSIFICATION_LABELS: Record<ApiUsageClassification, string> = {
  external_success: 'Externa HTTP exitosa',
  external_success_local_reject: 'HTTP 200 · Rechazo local',
  external_redirect_rejected: 'HTTP 3xx/tamaño · Rechazada',
  external_auth_error: 'Error HTTP 401 (Auth ML)',
  external_permission_error: 'Error HTTP 403 (Permiso ML)',
  external_rate_limit: 'HTTP 429 (Límite proveedor)',
  external_provider_error: 'Error del proveedor (5xx)',
  external_http_error: 'Error HTTP externo (4xx)',
  blocked_local: 'Bloqueada antes del egreso',
  uncertain_result: 'Resultado incierto',
  internal_observation: 'Observación interna',
  audit_fallback: 'Registro fallback (stderr)',
};

const REASON_LABELS: Record<string, string> = {
  scope_invalid: 'Scope rechazado localmente (formato o valores inválidos)',
  scope_unexpected: 'Permisos OAuth inesperados devueltos por Mercado Libre',
  scope_missing: 'Permisos OAuth indispensables ausentes',
  scope_omitted: 'Campo scope omitido por el proveedor',
  scope_empty: 'Lista de permisos OAuth vacía',
  scope_invalid_type: 'Tipo de scope incompatible',
  scope_invalid_format: 'Caracteres no permitidos en scope',
  scope_too_long: 'Lista de scopes excede longitud máxima',
  refresh_token_missing: 'Refresh Token ausente en respuesta OAuth',
  identity_missing: 'Identificador ausente o inválido en /users/me',
  identity_mismatch: 'Vendedor devuelto distinto al autorizado',
  mode_blocked: 'Modo operativo no habilitado para egreso (PREPARACION)',
  stop_active: 'Corte de emergencia STOP activo',
  refresh_blocked: 'Renovación de tokens bloqueada por política',
  route_denied: 'Ruta o método no permitido por el mediador',
  host_denied: 'Host de destino distinto de api.mercadolibre.com',
  query_denied: 'Parámetros de consulta no autorizados',
  ip_literal_denied: 'Acceso directo por IP rechazado',
  private_ip_denied: 'Resolución DNS hacia red privada bloqueada',
  window_call_limit: 'Presupuesto puntual de ventana agotado',
  window_missing: 'Ventana de autorización ausente o inactiva',
  grant_invalid: 'Concesión o generación inválida',
  grant_expired: 'Ventana o concesión expirada',
  token_binding_mismatch: 'Bearer no vinculado al intercambio de la ventana',
  invalid_client_id: 'Client ID incompatible con la instalación',
  invalid_redirect_uri: 'Redirect URI distinta de la configurada',
  invalid_grant_params: 'Parámetros de canje incompletos o inválidos',
  missing_bearer: 'Encabezado Bearer ausente o mal formado',
  redirect_denied: 'Redirección HTTP 3xx rechazada por el mediador',
  response_oversize: 'Respuesta externa supera límite de tamaño',
  upstream_timeout: 'Tiempo de espera agotado al contactar al proveedor',
  transport_error: 'Fallo de red/transporte tras despacho externo',
  uncertain: 'Resultado incierto sin confirmación local completa',
  audit_db_unavailable: 'Base de auditoría no disponible temporalmente',
  provider_auth: 'Rechazo de autenticación del proveedor (HTTP 401)',
  provider_forbidden: 'Acceso denegado por permisos del proveedor (HTTP 403)',
  provider_rate_limit: 'Límite de tasa del proveedor (HTTP 429)',
  provider_error: 'Error interno o indisponibilidad del proveedor (HTTP 5xx)',
  local_rejected: 'Rechazo local posterior al intercambio HTTP 200',
};

const PERMISSION_LOCAL_REASONS = new Set([
  'scope_invalid',
  'scope_unexpected',
  'scope_missing',
  'scope_omitted',
  'scope_empty',
  'scope_invalid_type',
  'scope_invalid_format',
  'scope_too_long',
  'identity_missing',
  'identity_mismatch',
  'mode_blocked',
  'refresh_blocked',
  'route_denied',
  'op_denied',
  'token_binding_mismatch',
  'grant_invalid',
  'grant_expired',
  'window_call_limit',
  'window_missing',
  'window_inactive',
  'window_denied',
  'stop_active',
]);

const SHORT_DAY_LABEL_FMT = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  day: 'numeric',
  month: 'short',
});

const MEXICO_DAY_KEY_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function toMexicoDayKey(at: Date): string {
  const parts: Record<string, string> = {};
  for (const p of MEXICO_DAY_KEY_FMT.formatToParts(at)) {
    if (p.type !== 'literal') parts[p.type] = p.value;
  }
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatShortMexicoDay(ymd: string): string {
  const dt = new Date(Date.parse(`${ymd}T18:00:00.000Z`));
  return SHORT_DAY_LABEL_FMT.format(dt);
}

export function sanitizeCorrelationDisplay(raw: string): string {
  const clean = raw.replace(/[^A-Za-z0-9._:-]/g, '');
  if (!clean) return 'sin_correlacion';
  return clean.length > 16 ? `${clean.slice(0, 16)}…` : clean;
}

export function sanitizeReasonCode(raw: string | null): string | null {
  if (!raw) return null;
  const clean = raw.replace(/[^a-z0-9_.-]/gi, '').slice(0, 64);
  return clean || null;
}

export function describeAuditReason(code: string | null): string | null {
  const clean = sanitizeReasonCode(code);
  if (!clean) return null;
  return REASON_LABELS[clean] ?? `Incidencia registrada (${clean})`;
}

export function computeLatencyStats(durations: number[]): {
  avg: number | null;
  median: number | null;
  p95: number | null;
} {
  const valid = durations
    .filter((n) => Number.isFinite(n) && n >= 0)
    .sort((a, b) => a - b);
  const n = valid.length;
  if (n === 0) return { avg: null, median: null, p95: null };
  const sum = valid.reduce((acc, v) => acc + v, 0);
  const avg = Math.round(sum / n);
  const median =
    n % 2 === 1
      ? Math.round(valid[(n - 1) / 2]!)
      : Math.round((valid[n / 2 - 1]! + valid[n / 2]!) / 2);
  const p95 = Math.round(valid[Math.max(0, Math.ceil(0.95 * n) - 1)]!);
  return { avg, median, p95 };
}

function defaultReasonForRow(classification: ApiUsageClassification): string | null {
  switch (classification) {
    case 'external_auth_error':
      return 'provider_auth';
    case 'external_permission_error':
      return 'provider_forbidden';
    case 'external_rate_limit':
      return 'provider_rate_limit';
    case 'external_provider_error':
      return 'provider_error';
    default:
      return null;
  }
}

export function aggregateApiUsageReport(
  rows: readonly RawApiAuditRow[],
  query: ApiUsageParsedQuery,
  options: {
    activeInstallationId: string;
    activeBusinessId: string;
    stopped?: boolean;
  },
): ApiUsageReport {
  const fromMs = Date.parse(query.fromUtc);
  const toMs = Date.parse(query.toUtc);

  // Enforce tenant & installation boundary even in pure aggregation.
  const scoped = rows.filter(
    (r) =>
      r.synthetic === true &&
      r.environment === 'testing' &&
      r.businessId === options.activeBusinessId &&
      r.installationId === options.activeInstallationId &&
      isSafeNormalizedEndpointPath(r.normalizedPath),
  );

  // Index internal observations across the installation so a paired HTTP 200 -> local reject
  // is still reconciled cleanly even across a millisecond date boundary.
  const pairedInternalRejects = new Map<string, string>();
  for (const r of scoped) {
    if (r.component === 'oauth' || r.component === 'oauth_internal') {
      const rejectCode = sanitizeReasonCode(
        r.localOutcome === 'rejected' ? r.blockReason ?? 'local_rejected' : r.blockReason,
      );
      if (rejectCode) {
        pairedInternalRejects.set(`${r.correlationId}|${r.attempt}`, rejectCode);
      }
    }
  }

  const inWindow = scoped
    .filter((r) => {
      const t = r.at.getTime();
      return t >= fromMs && t < toMs;
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime() || Number(BigInt(b.id) - BigInt(a.id)));

  const classifiedRows: ApiUsageEventRow[] = [];
  const pairedKeysInWindow = new Set<string>();

  for (const r of inWindow) {
    const corrKey = `${r.correlationId}|${r.attempt}`;
    let classification: ApiUsageClassification;
    let countsAsExternalConsumption = false;
    let pairedLocalRejectionReason: string | null = null;
    let effectiveReasonCode = sanitizeReasonCode(r.blockReason);

    if (r.component === 'api_audit_fallback') {
      classification = 'audit_fallback';
    } else if (r.component === 'oauth' || r.component === 'oauth_internal') {
      classification = 'internal_observation';
    } else if (r.component === 'egress_blocked') {
      classification = 'blocked_local';
    } else if (r.component === 'egress_uncertain') {
      classification = 'uncertain_result';
    } else if (r.httpStatus === null) {
      classification = 'uncertain_result';
    } else {
      countsAsExternalConsumption = true;
      if (
        (r.httpStatus >= 300 && r.httpStatus < 400) ||
        effectiveReasonCode === 'redirect_denied' ||
        effectiveReasonCode === 'response_oversize'
      ) {
        classification = 'external_redirect_rejected';
      } else if (r.httpStatus >= 200 && r.httpStatus < 300) {
        const directReject =
          r.localOutcome === 'rejected' ? effectiveReasonCode ?? 'local_rejected' : null;
        const paired = directReject ?? pairedInternalRejects.get(corrKey) ?? null;
        if (paired) {
          classification = 'external_success_local_reject';
          pairedLocalRejectionReason = paired;
          effectiveReasonCode = paired;
          pairedKeysInWindow.add(corrKey);
        } else {
          classification = 'external_success';
        }
      } else if (r.httpStatus === 401) {
        classification = 'external_auth_error';
      } else if (r.httpStatus === 403) {
        classification = 'external_permission_error';
      } else if (r.httpStatus === 429) {
        classification = 'external_rate_limit';
      } else if (r.httpStatus >= 500) {
        classification = 'external_provider_error';
      } else {
        classification = 'external_http_error';
      }
    }

    if (!effectiveReasonCode) {
      effectiveReasonCode = defaultReasonForRow(classification);
    }

    classifiedRows.push({
      id: String(r.id),
      at: r.at.toISOString(),
      operation: r.operation.slice(0, 80),
      method: r.method,
      normalizedPath: r.normalizedPath,
      component: r.component,
      classification,
      classificationLabel: CLASSIFICATION_LABELS[classification],
      countsAsExternalConsumption,
      pairedLocalRejectionReason,
      httpStatus: r.httpStatus,
      durationMs: Math.max(0, Math.round(r.durationMs)),
      attempt: Math.max(1, Math.round(r.attempt)),
      sanitizedCorrelation: sanitizeCorrelationDisplay(r.correlationId),
      reasonCode: effectiveReasonCode,
      reasonLabel: describeAuditReason(effectiveReasonCode),
      synthetic: true,
    });
  }

  let confirmedExternal = 0;
  let blocked = 0;
  let uncertain = 0;
  let internalObservations = 0;
  let fallbackCount = 0;
  let httpSuccess = 0;
  let httpSuccessWithLocalRejection = 0;
  let httpErrors = 0;
  let authErrors = 0;
  let permissionErrorsProvider = 0;
  let permissionErrorsLocal = 0;
  let rateLimitErrors = 0;
  let providerErrors = 0;
  let localErrors = 0;
  const externalDurations: number[] = [];

  type EndpointAgg = {
    endpoint: string;
    method: ApiUsageMethod;
    confirmedExternal: number;
    blocked: number;
    uncertain: number;
    httpSuccess: number;
    httpErrors: number;
    localRejectionsAfter200: number;
    durations: number[];
    lastActivityMs: number;
    lastActivityAt: string | null;
  };
  const endpointMap = new Map<string, EndpointAgg>();

  type DayAgg = {
    dayYmd: string;
    confirmedSuccess: number;
    confirmedError: number;
    blocked: number;
    uncertain: number;
    durations: number[];
  };
  const dayMap = new Map<string, DayAgg>();

  // Populate contiguous calendar buckets up to 31 days for daily presets so timeline is continuous.
  const totalCalendarDays =
    Math.round(
      (Date.parse(`${query.toYmd}T00:00:00.000Z`) - Date.parse(`${query.fromYmd}T00:00:00.000Z`)) /
        86400000,
    ) + 1;
  if (totalCalendarDays >= 1 && totalCalendarDays <= 31) {
    for (let i = 0; i < totalCalendarDays; i += 1) {
      const dayYmd = shiftCalendarYmd(query.fromYmd, i);
      dayMap.set(dayYmd, {
        dayYmd,
        confirmedSuccess: 0,
        confirmedError: 0,
        blocked: 0,
        uncertain: 0,
        durations: [],
      });
    }
  }

  const httpBucketCounts = new Map<
    ApiUsageReport['charts']['byHttpStatus'][number]['bucket'],
    { label: string; count: number; localRejectedCount: number }
  >([
    ['2xx', { label: 'HTTP 2xx', count: 0, localRejectedCount: 0 }],
    ['3xx_rejected', { label: '3xx / tamaño rechazado', count: 0, localRejectedCount: 0 }],
    ['401', { label: 'HTTP 401 (Auth)', count: 0, localRejectedCount: 0 }],
    ['403', { label: 'HTTP 403 (Permisos)', count: 0, localRejectedCount: 0 }],
    ['429', { label: 'HTTP 429 (Límite)', count: 0, localRejectedCount: 0 }],
    ['5xx', { label: 'HTTP 5xx (Proveedor)', count: 0, localRejectedCount: 0 }],
    ['other_4xx', { label: 'Otros HTTP 4xx', count: 0, localRejectedCount: 0 }],
    ['blocked_no_http', { label: 'Bloqueadas sin HTTP', count: 0, localRejectedCount: 0 }],
    ['uncertain_no_http', { label: 'Inciertas sin HTTP', count: 0, localRejectedCount: 0 }],
  ]);

  const reasonCounts = new Map<
    string,
    { reason: string; kind: 'blocked' | 'uncertain' | 'local_after_200'; count: number }
  >();

  const bumpReason = (reason: string, kind: 'blocked' | 'uncertain' | 'local_after_200') => {
    const key = `${kind}|${reason}`;
    const prev = reasonCounts.get(key);
    if (prev) prev.count += 1;
    else reasonCounts.set(key, { reason, kind, count: 1 });
  };

  for (let idx = 0; idx < classifiedRows.length; idx += 1) {
    const row = classifiedRows[idx]!;
    const raw = inWindow[idx]!;
    const epKey = `${row.normalizedPath}|${row.method}`;
    let ep = endpointMap.get(epKey);
    if (!ep) {
      ep = {
        endpoint: row.normalizedPath,
        method: row.method,
        confirmedExternal: 0,
        blocked: 0,
        uncertain: 0,
        httpSuccess: 0,
        httpErrors: 0,
        localRejectionsAfter200: 0,
        durations: [],
        lastActivityMs: -1,
        lastActivityAt: null,
      };
      endpointMap.set(epKey, ep);
    }
    const atMs = raw.at.getTime();
    if (atMs > ep.lastActivityMs) {
      ep.lastActivityMs = atMs;
      ep.lastActivityAt = row.at;
    }

    const dayYmd = toMexicoDayKey(raw.at);
    let day = dayMap.get(dayYmd);
    if (!day) {
      day = {
        dayYmd,
        confirmedSuccess: 0,
        confirmedError: 0,
        blocked: 0,
        uncertain: 0,
        durations: [],
      };
      dayMap.set(dayYmd, day);
    }

    if (row.classification === 'internal_observation') {
      internalObservations += 1;
      const rawKey = `${raw.correlationId}|${raw.attempt}`;
      // Only count standalone internal rejection if no paired external 200 already counted it.
      if (raw.localOutcome === 'rejected' && !pairedKeysInWindow.has(rawKey)) {
        localErrors += 1;
        const rc = row.reasonCode ?? 'local_rejected';
        if (PERMISSION_LOCAL_REASONS.has(rc)) permissionErrorsLocal += 1;
        bumpReason(rc, 'local_after_200');
      }
      continue;
    }

    if (row.classification === 'audit_fallback') {
      fallbackCount += 1;
      continue;
    }

    if (row.classification === 'blocked_local') {
      blocked += 1;
      localErrors += 1;
      ep.blocked += 1;
      day.blocked += 1;
      httpBucketCounts.get('blocked_no_http')!.count += 1;
      const rc = row.reasonCode ?? 'mode_blocked';
      if (PERMISSION_LOCAL_REASONS.has(rc)) permissionErrorsLocal += 1;
      bumpReason(rc, 'blocked');
      continue;
    }

    if (row.classification === 'uncertain_result') {
      uncertain += 1;
      ep.uncertain += 1;
      day.uncertain += 1;
      httpBucketCounts.get('uncertain_no_http')!.count += 1;
      bumpReason(row.reasonCode ?? 'uncertain', 'uncertain');
      continue;
    }

    // Confirmed external contact (`component='egress_mediator' AND http_status IS NOT NULL`)
    confirmedExternal += 1;
    ep.confirmedExternal += 1;
    externalDurations.push(row.durationMs);
    ep.durations.push(row.durationMs);
    day.durations.push(row.durationMs);

    if (
      row.classification === 'external_success' ||
      row.classification === 'external_success_local_reject'
    ) {
      httpSuccess += 1;
      ep.httpSuccess += 1;
      day.confirmedSuccess += 1;
      const b200 = httpBucketCounts.get('2xx')!;
      b200.count += 1;
      if (row.classification === 'external_success_local_reject') {
        httpSuccessWithLocalRejection += 1;
        ep.localRejectionsAfter200 += 1;
        localErrors += 1;
        b200.localRejectedCount += 1;
        const rc = row.pairedLocalRejectionReason ?? row.reasonCode ?? 'local_rejected';
        if (PERMISSION_LOCAL_REASONS.has(rc)) permissionErrorsLocal += 1;
        bumpReason(rc, 'local_after_200');
      }
    } else if (row.classification === 'external_redirect_rejected') {
      localErrors += 1;
      day.confirmedError += 1;
      httpBucketCounts.get('3xx_rejected')!.count += 1;
      bumpReason(row.reasonCode ?? 'redirect_denied', 'blocked');
    } else {
      httpErrors += 1;
      ep.httpErrors += 1;
      day.confirmedError += 1;
      if (row.classification === 'external_auth_error') {
        authErrors += 1;
        httpBucketCounts.get('401')!.count += 1;
      } else if (row.classification === 'external_permission_error') {
        permissionErrorsProvider += 1;
        httpBucketCounts.get('403')!.count += 1;
      } else if (row.classification === 'external_rate_limit') {
        rateLimitErrors += 1;
        httpBucketCounts.get('429')!.count += 1;
      } else if (row.classification === 'external_provider_error') {
        providerErrors += 1;
        httpBucketCounts.get('5xx')!.count += 1;
      } else {
        httpBucketCounts.get('other_4xx')!.count += 1;
      }
    }
  }

  const latency = computeLatencyStats(externalDurations);

  const byEndpoint = [...endpointMap.values()]
    .map((ep) => {
      const epLat = computeLatencyStats(ep.durations);
      return {
        endpoint: ep.endpoint,
        method: ep.method,
        confirmedExternal: ep.confirmedExternal,
        blocked: ep.blocked,
        uncertain: ep.uncertain,
        httpSuccess: ep.httpSuccess,
        httpErrors: ep.httpErrors,
        localRejectionsAfter200: ep.localRejectionsAfter200,
        avgLatencyMs: epLat.avg,
        p95LatencyMs: epLat.p95,
        lastActivityAt: ep.lastActivityAt,
      };
    })
    .sort(
      (a, b) =>
        b.confirmedExternal - a.confirmedExternal ||
        b.blocked - a.blocked ||
        a.endpoint.localeCompare(b.endpoint) ||
        a.method.localeCompare(b.method),
    );

  const daily = [...dayMap.values()]
    .sort((a, b) => a.dayYmd.localeCompare(b.dayYmd))
    .map((d) => {
      const dLat = computeLatencyStats(d.durations);
      return {
        dayYmd: d.dayYmd,
        label: formatShortMexicoDay(d.dayYmd),
        confirmedSuccess: d.confirmedSuccess,
        confirmedError: d.confirmedError,
        blocked: d.blocked,
        uncertain: d.uncertain,
        avgLatencyMs: dLat.avg,
        p95LatencyMs: dLat.p95,
      };
    });

  const byHttpStatus = [...httpBucketCounts.entries()]
    .map(([bucket, item]) => ({
      bucket,
      label: item.label,
      count: item.count,
      localRejectedCount: item.localRejectedCount,
    }))
    .filter((b) => b.count > 0);

  const blockedAndUncertainReasons = [...reasonCounts.values()]
    .map((item) => ({
      reason: item.reason,
      label: describeAuditReason(item.reason) ?? item.reason,
      kind: item.kind,
      count: item.count,
    }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  const filteredEvents = classifiedRows.filter((row) => {
    if (query.component && row.component !== query.component) return false;
    if (query.classification && row.classification !== query.classification) return false;
    if (query.method && row.method !== query.method) return false;
    if (query.endpoint && row.normalizedPath !== query.endpoint) return false;
    if (query.httpStatus !== null && row.httpStatus !== query.httpStatus) return false;
    return true;
  });

  const offset = (query.page - 1) * query.limit;
  const pageRows = filteredEvents.slice(offset, offset + query.limit);

  // Derive read-only integration posture strictly from current state/observations without enabling commerce.
  const latestLocalOAuthReject = classifiedRows.find(
    (r) =>
      r.operation === 'oauth_exchange' &&
      (r.classification === 'external_success_local_reject' ||
        r.pairedLocalRejectionReason !== null),
  );
  const pendingOAuthIncident = latestLocalOAuthReject
    ? {
        code:
          latestLocalOAuthReject.pairedLocalRejectionReason ??
          latestLocalOAuthReject.reasonCode ??
          'scope_unexpected',
        summary:
          latestLocalOAuthReject.reasonLabel ??
          'Rechazo OAuth pendiente de acreditación granular; sin tokens en custodia',
      }
    : null;

  return readApiUsageReport({
    commercial: false,
    automationAllowed: false,
    readOnly: true,
    synthetic: true,
    environment: 'testing',
    source: 'api_usage_monitor',
    timezone: 'America/Mexico_City',
    integrationState: {
      mode: options.stopped ? 'DESHABILITADO' : 'PREPARACION',
      authorized: false,
      tokensCustodied: 0,
      egressState: 'stopped',
      pendingOAuthIncident,
      providerQuota: {
        accredited: false,
        dailyLimit: null,
        monthlyLimit: null,
        message: 'Límite del proveedor: no acreditado',
      },
      dataNotice:
        'Datos sintéticos de laboratorio (lumaes_test). La instalación comercial no se consulta ni modifica desde esta vista.',
    },
    filter: {
      preset: query.preset,
      fromYmd: query.fromYmd,
      toYmd: query.toYmd,
      fromUtc: query.fromUtc,
      toUtc: query.toUtc,
      component: query.component,
      classification: query.classification,
      method: query.method,
      endpoint: query.endpoint,
      httpStatus: query.httpStatus,
      page: query.page,
      limit: query.limit,
    },
    indicators: {
      confirmedExternal,
      blocked,
      uncertain,
      internalObservations,
      fallbackCount,
      httpSuccess,
      httpSuccessWithLocalRejection,
      httpErrors,
      authErrors,
      permissionErrorsProvider,
      permissionErrorsLocal,
      rateLimitErrors,
      providerErrors,
      localErrors,
      avgLatencyMs: latency.avg,
      medianLatencyMs: latency.median,
      p95LatencyMs: latency.p95,
      lastOperation: classifiedRows[0] ?? null,
      reconciliationNote:
        'Consumo externo = egress_mediator con http_status no nulo. Observaciones internas, bloqueos y resultados inciertos no duplican consumo ni garantizan ausencia de transmisión cuando existen fallbacks.',
    },
    byEndpoint,
    charts: {
      daily,
      byHttpStatus,
      blockedAndUncertainReasons,
    },
    events: {
      total: filteredEvents.length,
      page: query.page,
      limit: query.limit,
      rows: pageRows,
    },
  });
}

function cookieDigestFromHeader(cookieHeader: string | undefined): string | null {
  const values = (cookieHeader ?? '')
    .split(';')
    .map((v) => v.trim())
    .filter((v) => v.startsWith('lumaes_session='));
  if (values.length !== 1) return null;
  const raw = values[0]!.slice('lumaes_session='.length);
  if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) return null;
  return createHash('sha256').update(raw).digest('hex');
}

export async function fetchApiUsageReportFromDb(
  db: Database,
  query: ApiUsageParsedQuery,
  sessionDigest: string,
  options: { useReadOnlyRole?: boolean; enforceFrontendPin?: boolean } = {},
): Promise<ApiUsageReport> {
  const runtimePrefix = readConfig().prefix;
  const useReadOnlyRole = options.useReadOnlyRole ?? true;
  const enforceFrontendPin = options.enforceFrontendPin ?? true;

  let pinBinding: string | null = null;
  let pinGate: string | null = null;
  if (enforceFrontendPin) {
    pinBinding = readFileSync('/frontend/binding', 'utf8').trim();
    pinGate = readFileSync('/frontend/gate', 'utf8').trim();
  }

  // Session verification outside role downgrade (AdminSession/User are not granted to lumaes_audit_ro).
  const now = new Date();
  const actor = await db.adminSession.findFirst({
    where: {
      digest: sessionDigest,
      scope: runtimePrefix,
      revokedAt: null,
      expiresAt: { gt: now },
      idleUntil: { gt: now },
      user: {
        businessId: ownerBusiness,
        active: true,
        roles: { some: { role: { code: ownerRole } } },
      },
    },
    select: { userId: true, user: { select: { businessId: true } } },
  });
  if (!actor || actor.user.businessId !== ownerBusiness) {
    throw Object.assign(Error('owner_required'), { statusCode: 403 });
  }

  // Resolve synthetic installation id before switching to lumaes_audit_ro so the read-only SQL role
  // never needs column access to connection identifiers, tokens, or seller metadata.
  const conn = await db.marketConnection.findFirst({
    where: {
      businessId: ownerBusiness,
      provider: SYNTHETIC_BINDING.provider,
      environment: SYNTHETIC_BINDING.environment,
      kind: SYNTHETIC_BINDING.kind,
      application: SYNTHETIC_BINDING.application,
      seller: SYNTHETIC_BINDING.seller,
    },
    select: { id: true },
  });

  const connId = conn?.id ?? DEFAULT_TESTING_INSTALLATION_ID;
  if (enforceFrontendPin && conn?.id && pinBinding) {
    if (!pinBinding.startsWith(`${conn.id}/`)) {
      throw Object.assign(Error('installation_pin_mismatch'), { statusCode: 503 });
    }
  }

  const fromBuffer = new Date(Date.parse(query.fromUtc) - 60000);
  const toBuffer = new Date(Date.parse(query.toUtc) + 60000);

  return db.$transaction(
    async (tx) => {
      if (useReadOnlyRole) {
        await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
        await tx.$executeRawUnsafe('SET LOCAL ROLE lumaes_audit_ro');
      }

      const dbRows = await tx.$queryRaw<
        Array<{
          id: string;
          installation_id: string;
          business_id: string;
          environment: string;
          synthetic: boolean;
          integration_mode: string;
          at: Date;
          operation: string;
          method: string;
          normalized_path: string;
          duration_ms: number;
          http_status: number | null;
          block_reason: string | null;
          local_outcome: string | null;
          component: string;
          correlation_id: string;
          attempt: number;
        }>
      >`
        SELECT
          id::text,
          installation_id::text,
          business_id::text,
          environment,
          synthetic,
          integration_mode,
          at,
          operation,
          method,
          normalized_path,
          duration_ms,
          http_status,
          block_reason,
          local_outcome,
          component,
          correlation_id,
          attempt
        FROM public."ApiUsageAudit"
        WHERE business_id = ${actor.user.businessId}::uuid
          AND installation_id = ${connId}::uuid
          AND environment = 'testing'
          AND synthetic = true
          AND at >= ${fromBuffer}
          AND at < ${toBuffer}
        ORDER BY at DESC, id DESC
        LIMIT ${MAX_SCAN_ROWS + 1}
      `;

      if (dbRows.length > MAX_SCAN_ROWS) {
        throw Object.assign(Error('window_oversize'), { statusCode: 400 });
      }

      const normalized: RawApiAuditRow[] = dbRows.map((r) => ({
        id: r.id,
        installationId: r.installation_id,
        businessId: r.business_id,
        environment: 'testing',
        synthetic: r.synthetic,
        integrationMode:
          (r.integration_mode as RawApiAuditRow['integrationMode']) || 'PREPARACION',
        at: r.at instanceof Date ? r.at : new Date(r.at),
        operation: r.operation,
        method: r.method === 'POST' ? 'POST' : 'GET',
        normalizedPath: r.normalized_path,
        durationMs: Number(r.duration_ms),
        httpStatus: r.http_status === null ? null : Number(r.http_status),
        blockReason: r.block_reason,
        localOutcome: r.local_outcome as RawApiAuditRow['localOutcome'],
        component: r.component as ApiAuditComponent,
        correlationId: r.correlation_id,
        attempt: Number(r.attempt),
      }));

      return aggregateApiUsageReport(normalized, query, {
        activeInstallationId: connId,
        activeBusinessId: actor.user.businessId,
        stopped: pinGate === 'STOP',
      });
    },
    { isolationLevel: 'RepeatableRead' },
  );
}

export function registerApiUsage(server: FastifyInstance, db: Database): void {
  server.route({
    method: 'GET',
    exposeHeadRoute: false,
    url: '/admin/api-usage',
    handler: async (req, res) => {
      res.header('Cache-Control', 'private, no-store');
      res.header('Referrer-Policy', 'no-referrer');
      try {
        frontendOnly();
      } catch {
        return res.code(403).send();
      }

      if (
        Object.keys(req.headers).some((k) =>
          /^x-(user|seller|business|connection|generation|owner|role|identity|lumaes)/i.test(k),
        )
      ) {
        return res.code(403).send({ error: 'denied' });
      }

      const rawSearch = req.url.includes('?') ? req.url.slice(req.url.indexOf('?') + 1) : '';
      let parsedQuery: ApiUsageParsedQuery;
      try {
        parsedQuery = parseApiUsageQuery(new URLSearchParams(rawSearch));
      } catch {
        return res.code(400).send({ error: 'parameters' });
      }

      const sessionDigest = cookieDigestFromHeader(req.headers.cookie);
      if (!sessionDigest) {
        return res.code(401).send({ error: 'session_required' });
      }

      try {
        const report = await fetchApiUsageReportFromDb(db, parsedQuery, sessionDigest);
        return res.send(report);
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'statusCode' in err ? Number(err.statusCode) : 503;
        return res.code(code === 400 || code === 401 || code === 403 ? code : 503).send();
      }
    },
  });
}
