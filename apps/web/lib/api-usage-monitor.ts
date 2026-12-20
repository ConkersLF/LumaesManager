import {
  buildApiUsageSearchParams,
  readApiUsageReport,
  resolveMexicoPeriodBounds,
  type ApiAuditComponent,
  type ApiUsageClassification,
  type ApiUsageLimit,
  type ApiUsageMethod,
  type ApiUsagePreset,
  type ApiUsageReport,
} from '@lumaes/contracts';
import { executeAdminSalesGet, type ContractSalesError } from './contract-sales';
import type { StatusMeta } from './format';

export type FetchApiUsageResult =
  | { ok: true; data: ApiUsageReport }
  | { ok: false; error: ContractSalesError }
  | { ok: false; aborted: true };

export interface ApiUsageFilterDraft {
  preset: ApiUsagePreset;
  fromYmd: string;
  toYmd: string;
  component: '' | ApiAuditComponent;
  classification: '' | ApiUsageClassification;
  method: '' | ApiUsageMethod;
  endpoint: string;
  httpStatus: string;
  page: number;
  limit: ApiUsageLimit;
}

export const API_USAGE_PRESET_OPTIONS: ReadonlyArray<{
  value: ApiUsagePreset;
  label: string;
}> = [
  { value: 'today', label: 'Hoy' },
  { value: 'yesterday', label: 'Ayer' },
  { value: 'last7', label: 'Últimos 7 días' },
  { value: 'last30', label: 'Últimos 30 días' },
  { value: 'month', label: 'Mes actual' },
  { value: 'custom', label: 'Personalizado' },
];

export const API_USAGE_COMPONENT_OPTIONS: ReadonlyArray<{
  value: '' | ApiAuditComponent;
  label: string;
}> = [
  { value: '', label: 'Todos los componentes' },
  { value: 'egress_mediator', label: 'egress_mediator (Egreso externo)' },
  { value: 'egress_blocked', label: 'egress_blocked (Bloqueo previo)' },
  { value: 'egress_uncertain', label: 'egress_uncertain (Resultado incierto)' },
  { value: 'oauth_internal', label: 'oauth_internal (Observación interna)' },
  { value: 'oauth', label: 'oauth (Histórico interno)' },
  { value: 'api_audit_fallback', label: 'api_audit_fallback (Fallback stderr)' },
];

export const API_USAGE_CLASSIFICATION_OPTIONS: ReadonlyArray<{
  value: '' | ApiUsageClassification;
  label: string;
}> = [
  { value: '', label: 'Todas las clasificaciones' },
  { value: 'external_success', label: 'Externa HTTP exitosa' },
  { value: 'external_success_local_reject', label: 'HTTP 200 · Rechazo local' },
  { value: 'external_auth_error', label: 'Error HTTP 401 (Auth ML)' },
  { value: 'external_permission_error', label: 'Error HTTP 403 (Permiso ML)' },
  { value: 'external_rate_limit', label: 'HTTP 429 (Límite)' },
  { value: 'external_provider_error', label: 'Error proveedor (5xx)' },
  { value: 'external_http_error', label: 'Otros HTTP 4xx' },
  { value: 'external_redirect_rejected', label: 'HTTP 3xx / tamaño rechazado' },
  { value: 'blocked_local', label: 'Bloqueada antes del egreso' },
  { value: 'uncertain_result', label: 'Resultado incierto' },
  { value: 'internal_observation', label: 'Observación interna' },
  { value: 'audit_fallback', label: 'Registro fallback' },
];

export const EMPTY_API_USAGE_FILTER_DRAFT: ApiUsageFilterDraft = {
  preset: 'last30',
  fromYmd: '',
  toYmd: '',
  component: '',
  classification: '',
  method: '',
  endpoint: '',
  httpStatus: '',
  page: 1,
  limit: 20,
};

export function buildApiUsageQueryUrl(draft: ApiUsageFilterDraft): {
  ok: true;
  url: string;
} | {
  ok: false;
  message: string;
} {
  let httpStatus: number | null = null;
  const cleanHttp = draft.httpStatus.trim();
  if (cleanHttp) {
    if (!/^[1-5]\d{2}$/.test(cleanHttp)) {
      return {
        ok: false,
        message: 'El código HTTP debe ser un entero entre 100 y 599.',
      };
    }
    httpStatus = Number(cleanHttp);
  }

  try {
    if (draft.preset === 'custom') {
      resolveMexicoPeriodBounds('custom', draft.fromYmd, draft.toYmd);
    }
    const sp = buildApiUsageSearchParams({
      preset: draft.preset,
      fromYmd: draft.fromYmd.trim() || undefined,
      toYmd: draft.toYmd.trim() || undefined,
      component: draft.component,
      classification: draft.classification,
      method: draft.method,
      endpoint: draft.endpoint.trim() || undefined,
      httpStatus,
      page: draft.page,
      limit: draft.limit,
    });
    return { ok: true, url: `/api/admin/api-usage?${sp.toString()}` };
  } catch {
    return {
      ok: false,
      message:
        draft.preset === 'custom'
          ? 'Intervalo personalizado inválido en zona America/Mexico_City (máx. 366 días y fecha inicial <= final).'
          : 'Los filtros de consulta contienen parámetros no válidos.',
    };
  }
}

export function decodeApiUsageReportPayloadText(
  rawText: string,
): { ok: true; data: ApiUsageReport } | { ok: false; error: ContractSalesError } {
  if (!rawText.trim()) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message: 'La respuesta del monitor de consumo llegó vacía.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message: 'La respuesta del monitor de consumo no contiene JSON válido.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  try {
    const decoded = readApiUsageReport(parsed);
    if (
      decoded.commercial !== false ||
      decoded.automationAllowed !== false ||
      decoded.readOnly !== true ||
      decoded.synthetic !== true ||
      decoded.environment !== 'testing' ||
      decoded.source !== 'api_usage_monitor'
    ) {
      throw Error('invalid');
    }
    return { ok: true, data: decoded };
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message: 'La respuesta no cumple con el contrato estricto del monitor de consumo API.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }
}

export async function fetchAdminApiUsageReport(
  targetUrl: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<FetchApiUsageResult> {
  return executeAdminSalesGet({
    targetUrl,
    scope: 'integration',
    networkMessage:
      'No se pudo establecer comunicación con el servidor local al consultar el monitor de consumo API.',
    decode: decodeApiUsageReportPayloadText,
    signal,
    fetchImpl,
  });
}

export function getClassificationTone(
  classification: ApiUsageClassification,
): StatusMeta['tone'] {
  switch (classification) {
    case 'external_success':
      return 'success';
    case 'external_success_local_reject':
    case 'uncertain_result':
    case 'external_rate_limit':
    case 'audit_fallback':
      return 'warning';
    case 'blocked_local':
    case 'external_redirect_rejected':
    case 'external_auth_error':
    case 'external_permission_error':
    case 'external_provider_error':
    case 'external_http_error':
      return 'danger';
    case 'internal_observation':
    default:
      return 'info';
  }
}

export function formatLatencyMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return 'Sin datos';
  return `${new Intl.NumberFormat('es-MX').format(ms)} ms`;
}

export function sanitizeUiEndpoint(endpoint: string): string {
  const clean = endpoint
    .replace(/\?.*$/, '')
    .replace(/[^a-zA-Z0-9_/{}-]/g, '')
    .replace(/\/\d{6,}/g, '/{id}')
    .slice(0, 128);
  return clean.startsWith('/') ? clean : `/${clean}`;
}
