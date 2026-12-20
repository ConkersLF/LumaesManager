import { describe, expect, it, vi } from 'vitest';
import {
  buildApiUsageQueryUrl,
  decodeApiUsageReportPayloadText,
  EMPTY_API_USAGE_FILTER_DRAFT,
  fetchAdminApiUsageReport,
  formatLatencyMs,
  getClassificationTone,
  sanitizeUiEndpoint,
} from './api-usage-monitor';

const SAMPLE_REPORT = {
  commercial: false,
  automationAllowed: false,
  readOnly: true,
  synthetic: true,
  environment: 'testing',
  source: 'api_usage_monitor',
  timezone: 'America/Mexico_City',
  integrationState: {
    mode: 'PREPARACION',
    authorized: false,
    tokensCustodied: 0,
    egressState: 'stopped',
    pendingOAuthIncident: {
      code: 'scope_unexpected',
      summary: 'Rechazo OAuth pendiente de acreditación granular',
    },
    providerQuota: {
      accredited: false,
      dailyLimit: null,
      monthlyLimit: null,
      message: 'Límite del proveedor: no acreditado',
    },
    dataNotice: 'Datos sintéticos de laboratorio (lumaes_test).',
  },
  filter: {
    preset: 'last30',
    fromYmd: '2026-11-18',
    toYmd: '2026-12-17',
    fromUtc: '2026-11-18T06:00:00.000Z',
    toUtc: '2026-12-18T06:00:00.000Z',
    component: '',
    classification: '',
    method: '',
    endpoint: '',
    httpStatus: null,
    page: 1,
    limit: 20,
  },
  indicators: {
    confirmedExternal: 2,
    blocked: 1,
    uncertain: 1,
    internalObservations: 2,
    fallbackCount: 0,
    httpSuccess: 2,
    httpSuccessWithLocalRejection: 2,
    httpErrors: 0,
    authErrors: 0,
    permissionErrorsProvider: 0,
    permissionErrorsLocal: 3,
    rateLimitErrors: 0,
    providerErrors: 0,
    localErrors: 3,
    avgLatencyMs: 416,
    medianLatencyMs: 416,
    p95LatencyMs: 445,
    lastOperation: null,
    reconciliationNote: 'Consumo externo = egress_mediator con http_status no nulo.',
  },
  byEndpoint: [],
  charts: {
    daily: [],
    byHttpStatus: [],
    blockedAndUncertainReasons: [],
  },
  events: {
    total: 0,
    page: 1,
    limit: 20,
    rows: [],
  },
};

describe('F13.7.1A: cliente y contrato web de consumo API', () => {
  it('construye rutas válidas y rechaza códigos HTTP o rangos inválidos en borrador', () => {
    const ok = buildApiUsageQueryUrl({
      ...EMPTY_API_USAGE_FILTER_DRAFT,
      preset: 'custom',
      fromYmd: '2026-12-01',
      toYmd: '2026-12-17',
      httpStatus: '429',
    });
    expect(ok).toEqual({
      ok: true,
      url: '/api/admin/api-usage?preset=custom&from=2026-12-01&to=2026-12-17&httpStatus=429&page=1&limit=20',
    });

    expect(
      buildApiUsageQueryUrl({ ...EMPTY_API_USAGE_FILTER_DRAFT, httpStatus: '999' }),
    ).toMatchObject({ ok: false });
    expect(
      buildApiUsageQueryUrl({
        ...EMPTY_API_USAGE_FILTER_DRAFT,
        preset: 'custom',
        fromYmd: '2026-12-20',
        toYmd: '2026-12-10',
      }),
    ).toMatchObject({ ok: false });
  });

  it('decodifica respuestas válidas y rechaza cualquier intento de modo comercial o campos inesperados', () => {
    const withIncident = {
      ...SAMPLE_REPORT,
      integrationState: {
        ...SAMPLE_REPORT.integrationState,
        pendingOAuthIncident: {
          code: 'scope_unexpected',
          summary: 'Incidencia OAuth sintética de prueba.',
        },
      },
    };
    expect(decodeApiUsageReportPayloadText(JSON.stringify(withIncident))).toMatchObject({ ok: true });

    const ok = decodeApiUsageReportPayloadText(JSON.stringify(SAMPLE_REPORT));
    expect(ok.ok).toBe(true);

    expect(decodeApiUsageReportPayloadText('')).toMatchObject({
      ok: false,
      error: { kind: 'contract_error', clearStaleData: true },
    });
    for (const tampered of [
      { ...SAMPLE_REPORT, commercial: true },
      { ...SAMPLE_REPORT, readOnly: false },
      { ...SAMPLE_REPORT, synthetic: false },
      { ...SAMPLE_REPORT, automationAllowed: true },
      { ...SAMPLE_REPORT, unexpected: 'x' },
    ]) {
      expect(decodeApiUsageReportPayloadText(JSON.stringify(tampered))).toMatchObject({
        ok: false,
        error: { kind: 'contract_error', clearStaleData: true },
      });
    }
  });

  it('mapea respuestas HTTP de error sin retener datos obsoletos y formatea latencias', async () => {
    const mockErr = async (status: number) =>
      fetchAdminApiUsageReport(
        '/api/admin/api-usage?preset=today',
        undefined,
        vi.fn(async () => new Response('{"error":"denied"}', { status })) as unknown as typeof fetch,
      );

    expect(await mockErr(401)).toMatchObject({
      ok: false,
      error: { kind: 'unauthenticated', clearStaleData: true },
    });
    expect(await mockErr(403)).toMatchObject({
      ok: false,
      error: { kind: 'forbidden', clearStaleData: true },
    });
    expect(await mockErr(405)).toMatchObject({
      ok: false,
      error: { kind: 'method_not_allowed', clearStaleData: true },
    });
    expect(await mockErr(504)).toMatchObject({
      ok: false,
      error: { kind: 'timeout', clearStaleData: true },
    });

    expect(formatLatencyMs(null)).toBe('Sin datos');
    expect(formatLatencyMs(445)).toBe('445 ms');
    expect(getClassificationTone('external_success')).toBe('success');
    expect(getClassificationTone('external_success_local_reject')).toBe('warning');
    expect(getClassificationTone('blocked_local')).toBe('danger');
    expect(sanitizeUiEndpoint('/oauth/token')).toBe('/oauth/token');
    expect(sanitizeUiEndpoint('/messages/packs/{pack}/sellers/{seller}')).toBe(
      '/messages/packs/{pack}/sellers/{seller}',
    );
    expect(sanitizeUiEndpoint('/orders/123456789?token=secret')).toBe('/orders/{id}');
  });
});
