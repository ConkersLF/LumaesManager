import { describe, expect, it, vi } from 'vitest';
import {
  buildAdminDashboardApiSearchParams,
  decodeAdminDashboardPayloadText,
  fetchAdminSalesDashboard,
  formatDashboardUnitsText,
  getMexicoCurrentYmd,
  isSecurityBarrierError,
  parseSafeDashboardTab,
  resolveDashboardPeriodRange,
  validateDashboardPeriodDraft,
} from './contract-dashboard';

const VALID_DASHBOARD_JSON = {
  commercial: false,
  environment: 'testing',
  source: 'contract',
  automationAllowed: false,
  orders: 54,
  paid: 18,
  pendingPayment: 18,
  cancelled: 18,
  incomplete: 1,
  review: 36,
  units: '144',
  lastSync: '2026-12-13T14:35:50.633Z',
};

describe('Contrato y filtros temporales v10 (/api/admin/dashboard)', () => {
  it('restringe la vista por defecto según autorización del perfil privado', () => {
    expect(parseSafeDashboardTab(null, true)).toBe('contract');
    expect(parseSafeDashboardTab('laboratorio', true)).toBe('lab');
    expect(parseSafeDashboardTab('contrato', true)).toBe('contract');
    expect(parseSafeDashboardTab(null, false)).toBe('lab');
    expect(parseSafeDashboardTab('contrato', false)).toBe('lab');
  });

  it('convierte límites locales America/Mexico_City a UTC incluso cuando difiere el día UTC', () => {
    // 2026-12-14T02:30:00.000Z corresponde a 2026-12-13 20:30 en America/Mexico_City
    const lateEveningMexico = new Date('2026-12-14T02:30:00.000Z');
    expect(getMexicoCurrentYmd(lateEveningMexico)).toBe('2026-12-13');

    const today = resolveDashboardPeriodRange(
      { preset: 'today', startYmd: null, endYmd: null },
      lateEveningMexico,
    );
    expect(today).not.toBeNull();
    expect(today?.fromUtc).toBe('2026-12-13T06:00:00.000Z');
    expect(today?.toUtc).toBe('2026-12-14T06:00:00.000Z');

    const week = resolveDashboardPeriodRange(
      { preset: 'week', startYmd: null, endYmd: null },
      lateEveningMexico,
    );
    expect(week?.startYmd).toBe('2026-12-07');
    expect(week?.endYmd).toBe('2026-12-13');
    expect(week?.fromUtc).toBe('2026-12-07T06:00:00.000Z');
    expect(week?.toUtc).toBe('2026-12-14T06:00:00.000Z');
  });

  it('valida borradores personalizados y construye parámetros sin duplicados ni vacíos', () => {
    const inverted = validateDashboardPeriodDraft({
      preset: 'custom',
      startYmd: '2026-12-14',
      endYmd: '2026-12-13',
    });
    expect(inverted.valid).toBe(false);

    const incomplete = validateDashboardPeriodDraft({
      preset: 'custom',
      startYmd: '2026-12-13',
      endYmd: '',
    });
    expect(incomplete.valid).toBe(false);

    const validSingle = validateDashboardPeriodDraft({
      preset: 'custom',
      startYmd: '2026-12-13',
      endYmd: '2026-12-13',
    });
    expect(validSingle.valid).toBe(true);
    if (validSingle.valid) {
      const sp = buildAdminDashboardApiSearchParams(validSingle.resolved);
      expect(sp.toString()).toBe(
        'from=2026-12-13T06%3A00%3A00.000Z&to=2026-12-14T06%3A00%3A00.000Z',
      );
      expect(sp.getAll('from')).toHaveLength(1);
      expect(sp.getAll('to')).toHaveLength(1);
    }

    const allSp = buildAdminDashboardApiSearchParams({ fromUtc: null, toUtc: null });
    expect(allSp.toString()).toBe('');
  });

  it('decodifica units null/grandes como texto exacto sin coerción numérica y rechaza invariantes rotas', () => {
    expect(formatDashboardUnitsText(null)).toEqual({
      text: 'No disponible',
      isUnavailable: true,
    });
    expect(formatDashboardUnitsText('0')).toEqual({
      text: '0',
      isUnavailable: false,
    });
    expect(formatDashboardUnitsText('9007199254740993123')).toEqual({
      text: '9,007,199,254,740,993,123',
      isUnavailable: false,
    });

    const nullUnitsPayload = decodeAdminDashboardPayloadText(
      JSON.stringify({ ...VALID_DASHBOARD_JSON, units: null, lastSync: null }),
    );
    expect(nullUnitsPayload.ok).toBe(true);
    if (nullUnitsPayload.ok) {
      expect(nullUnitsPayload.data.units).toBeNull();
      expect(nullUnitsPayload.data.lastSync).toBeNull();
    }

    const brokenFlag = decodeAdminDashboardPayloadText(
      JSON.stringify({ ...VALID_DASHBOARD_JSON, commercial: true }),
    );
    expect(brokenFlag.ok).toBe(false);
    if (!brokenFlag.ok) {
      expect(brokenFlag.error.kind).toBe('contract_error');
      expect(isSecurityBarrierError(brokenFlag.error)).toBe(true);
    }

    const extraField = decodeAdminDashboardPayloadText(
      JSON.stringify({ ...VALID_DASHBOARD_JSON, unexpected: 1 }),
    );
    expect(extraField.ok).toBe(false);
  });

  it('distingue errores HTTP 400, 401, 403, 404, 405, 503, 504 y cancelación sin dejar datos previos', async () => {
    for (const [status, expectedKind, expectedBarrier] of [
      [400, 'parameters', false],
      [401, 'unauthenticated', true],
      [403, 'forbidden', true],
      [404, 'not_found', false],
      [405, 'method_not_allowed', false],
      [503, 'unavailable', false],
      [504, 'timeout', false],
    ] as const) {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(status === 405 ? '' : JSON.stringify({ error: 'unavailable' }), { status }),
      );
      const res = await fetchAdminSalesDashboard(
        { preset: 'all', startYmd: null, endYmd: null },
        undefined,
        fetchMock as unknown as typeof fetch,
      );
      expect(res.ok).toBe(false);
      if (!res.ok && !('aborted' in res)) {
        expect(res.error.kind).toBe(expectedKind);
        expect(res.error.clearStaleData).toBe(true);
        expect(isSecurityBarrierError(res.error)).toBe(expectedBarrier);
      }
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/admin/dashboard',
        expect.objectContaining({
          method: 'GET',
          cache: 'no-store',
          credentials: 'same-origin',
        }),
      );
    }

    const ac = new AbortController();
    ac.abort();
    const abortedRes = await fetchAdminSalesDashboard(
      { preset: 'all', startYmd: null, endYmd: null },
      ac.signal,
      (() => Promise.reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }))) as unknown as typeof fetch,
    );
    expect(abortedRes).toEqual({ ok: false, aborted: true });
  });
});
