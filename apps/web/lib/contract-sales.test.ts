import { afterEach, describe, expect, it, vi } from 'vitest';
import { salesRoute } from '@lumaes/contracts';
import {
  buildAdminSalesApiSearchParams,
  buildContractDetailHref,
  buildContractFilterChips,
  computePaginationBounds,
  decodeContractSaleDetailPayloadText,
  decodeContractSalesPayloadText,
  EMPTY_CONTRACT_FILTERS,
  fetchAdminSaleDetail,
  fetchAdminSales,
  formatContractCancellationText,
  formatContractDetailMoney,
  formatContractMoney,
  formatDecimalAmountString,
  getContractLineClassificationPresentation,
  getContractLineQualityPresentation,
  getContractLogisticsStatusPresentation,
  getContractOrderStatusPresentation,
  getContractPaymentsSummary,
  getContractQualityPresentation,
  inclusiveEndYmdToMexicoUtcExclusiveIso,
  isValidContractExternalId,
  mexicoLocalYmdToUtcStartIso,
  parseInitialContractQuery,
  parseSafeContractReturnHref,
  resolveInitialPedidosSource,
  validateContractFilterDraft,
} from './contract-sales';
import { isContractSalesAuthorizedServer } from './contract-sales-server';

const SAMPLE_CONTRACT_RESPONSE = {
  commercial: false,
  environment: 'testing',
  source: 'contract',
  automationAllowed: false,
  limit: 1,
  offset: 0,
  total: 1,
  rows: [
    {
      external: '9007199254740993123',
      status: 'paid',
      pack: '801',
      shipment: '91',
      currency: 'MXN',
      total: '299.94',
      paid: null,
      payments: [
        {
          id: '701',
          order: '9007199254740993123',
          status: { raw: 'approved', known: true },
          amount: '299.94',
          paid: null,
          currency: null,
          approved: null,
        },
      ],
      cancellation: null,
      quality: 'valid',
      reconcile: true,
      reasons: ['rule'],
      synced: '2026-12-13T14:35:49.655Z',
      observed: '2026-12-13T14:35:49.649Z',
      updated: '2026-12-01T00:00:00.000Z',
      automationAllowed: false,
      lineCount: 3,
      units: '6',
    },
  ],
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('v07: decodificación y preservación exacta de contrato', () => {
  it('decodifica muestra real con readSales preservando IDs largos y campos nulos', () => {
    const res = decodeContractSalesPayloadText(JSON.stringify(SAMPLE_CONTRACT_RESPONSE));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.source).toBe('contract');
    expect(res.data.commercial).toBe(false);
    expect(res.data.rows[0].external).toBe('9007199254740993123');
    expect(res.data.rows[0].units).toBe('6');
    expect(res.data.rows[0].paid).toBeNull();
  });

  it('rechaza source ajeno, commercial=true, automationAllowed=true, JSON inválido y llaves extras', () => {
    expect(decodeContractSalesPayloadText('')).toMatchObject({
      ok: false,
      error: { kind: 'contract_error', clearStaleData: true },
    });
    expect(decodeContractSalesPayloadText('{')).toMatchObject({
      ok: false,
      error: { kind: 'contract_error', clearStaleData: true },
    });
    for (const invalidPayload of [
      { ...SAMPLE_CONTRACT_RESPONSE, commercial: true },
      { ...SAMPLE_CONTRACT_RESPONSE, source: 'lab' },
      { ...SAMPLE_CONTRACT_RESPONSE, environment: 'production' },
      { ...SAMPLE_CONTRACT_RESPONSE, automationAllowed: true },
      { ...SAMPLE_CONTRACT_RESPONSE, extraField: 'unexpected' },
    ]) {
      expect(
        decodeContractSalesPayloadText(JSON.stringify(invalidPayload)),
      ).toMatchObject({
        ok: false,
        error: { kind: 'contract_error', clearStaleData: true },
      });
    }
  });

  it('formatea importes decimales textuales sin Number() conservando precisión extrema', () => {
    expect(formatDecimalAmountString('299.94')).toBe('299.94');
    expect(formatDecimalAmountString('9007199254740993.99')).toBe(
      '9,007,199,254,740,993.99',
    );
    expect(formatDecimalAmountString('-12500.50')).toBe('-12,500.50');
    expect(formatContractMoney(null, null)).toEqual({
      primary: 'No disponible',
      secondary: 'Sin moneda',
    });
    expect(formatContractMoney('99.98', 'MXN')).toEqual({
      primary: '$99.98',
      secondary: 'MXN',
    });
  });
});

describe('v07: presentación de estados, pagos múltiples, calidad y paginación', () => {
  it('conserva estados de orden y pagos desconocidos sin inferir desde status', () => {
    expect(getContractOrderStatusPresentation('paid')).toMatchObject({
      label: 'Pagada',
      tone: 'success',
      isUnknown: false,
    });
    expect(getContractOrderStatusPresentation('partially_paid')).toMatchObject({
      label: 'partially_paid',
      tone: 'neutral',
      isUnknown: true,
    });

    expect(getContractPaymentsSummary([])).toMatchObject({
      badgeLabel: 'No disponible',
      isMissing: true,
    });

    expect(
      getContractPaymentsSummary([
        {
          id: '1',
          order: '10',
          status: { raw: 'custom_hold', known: false },
          amount: null,
          paid: null,
          currency: null,
          approved: null,
        },
      ]),
    ).toMatchObject({
      badgeLabel: 'custom_hold',
      tone: 'neutral',
      isUnknown: true,
    });

    expect(
      getContractPaymentsSummary([
        {
          id: '1',
          order: '10',
          status: { raw: 'approved', known: true },
          amount: '50.00',
          paid: null,
          currency: 'MXN',
          approved: null,
        },
        {
          id: '2',
          order: '10',
          status: { raw: 'pending', known: true },
          amount: '50.00',
          paid: null,
          currency: 'MXN',
          approved: null,
        },
      ]),
    ).toMatchObject({
      badgeLabel: 'Múltiples (2)',
      sublabel: 'approved, pending',
      isMissing: false,
    });

    expect(getContractQualityPresentation('incomplete')).toEqual({
      label: 'Información incompleta',
      isAlert: true,
    });
    expect(getContractQualityPresentation('unknown')).toEqual({
      label: 'Calidad desconocida',
      isAlert: true,
    });
  });

  it('calcula rangos de paginación (50+4), tope 10000 y recuperación de offset fuera de rango', () => {
    expect(
      computePaginationBounds({ limit: 50, offset: 0, total: 54, rowCount: 50 }),
    ).toEqual({
      startIndex: 1,
      endIndex: 50,
      hasPrev: false,
      hasNext: true,
      blockedByMaxOffset: false,
      suggestedRecoveryOffset: null,
    });

    expect(
      computePaginationBounds({ limit: 50, offset: 50, total: 54, rowCount: 4 }),
    ).toEqual({
      startIndex: 51,
      endIndex: 54,
      hasPrev: true,
      hasNext: false,
      blockedByMaxOffset: false,
      suggestedRecoveryOffset: null,
    });

    expect(
      computePaginationBounds({ limit: 50, offset: 9980, total: 10200, rowCount: 50 }),
    ).toMatchObject({
      hasNext: false,
      blockedByMaxOffset: true,
    });

    expect(
      computePaginationBounds({ limit: 10, offset: 60, total: 54, rowCount: 0 }),
    ).toMatchObject({
      suggestedRecoveryOffset: 50,
    });
  });
});

describe('v07: parámetros, fechas America/Mexico_City y errores HTTP', () => {
  it('convierte fechas locales a UTC ISO exactas compatibles con salesRoute', () => {
    const fromIso = mexicoLocalYmdToUtcStartIso('2026-12-01');
    const toIso = inclusiveEndYmdToMexicoUtcExclusiveIso('2026-12-13');
    expect(fromIso).toBe('2026-12-01T06:00:00.000Z');
    expect(toIso).toBe('2026-12-14T06:00:00.000Z');

    const sp = buildAdminSalesApiSearchParams(
      {
        ...EMPTY_CONTRACT_FILTERS,
        external: '9007199254740993123',
        status: 'paid',
        review: 'true',
        from: '2026-12-01',
        to: '2026-12-13',
      },
      10,
      0,
    );
    expect(() => salesRoute('sales', sp)).not.toThrow();
    expect(sp.get('limit')).toBe('10');
    expect(sp.get('external')).toBe('9007199254740993123');
    expect(sp.has('payment')).toBe(false);
  });

  it('valida external de hasta 30 cifras y rango de fechas en formulario', () => {
    expect(
      validateContractFilterDraft({
        ...EMPTY_CONTRACT_FILTERS,
        external: '123abc',
      }),
    ).toMatchObject({ valid: false, field: 'external' });

    expect(
      validateContractFilterDraft({
        ...EMPTY_CONTRACT_FILTERS,
        external: '9'.repeat(31),
      }),
    ).toMatchObject({ valid: false, field: 'external' });

    expect(
      validateContractFilterDraft({
        ...EMPTY_CONTRACT_FILTERS,
        from: '2026-12-14',
        to: '2026-12-13',
      }),
    ).toMatchObject({ valid: false, field: 'from' });

    expect(
      validateContractFilterDraft({
        ...EMPTY_CONTRACT_FILTERS,
        from: '2026-12-13',
        to: '2026-12-13',
      }),
    ).toMatchObject({ valid: true });
  });

  it('construye chips removibles y resuelve fuente inicial conservando enlaces de Laboratorio', () => {
    const chips = buildContractFilterChips({
      external: '9007199254740993123',
      status: 'cancelled',
      payment: 'pending',
      review: 'true',
      incomplete: 'false',
      from: '2026-12-01',
      to: '2026-12-13',
    });
    expect(chips).toHaveLength(7);

    const pickFrom = (obj: Record<string, string>) => (k: string) => obj[k] ?? null;
    expect(resolveInitialPedidosSource(pickFrom({}), true)).toBe('contract');
    expect(resolveInitialPedidosSource(pickFrom({ queue: 'urgent' }), true)).toBe('lab');
    expect(
      resolveInitialPedidosSource(pickFrom({ fuente: 'laboratorio' }), true),
    ).toBe('lab');
    expect(resolveInitialPedidosSource(pickFrom({}), false)).toBe('lab');

    const parsed = parseInitialContractQuery(
      pickFrom({ limit: '50', offset: '20', external: '9007199254740993123' }),
    );
    expect(parsed.limit).toBe(50);
    expect(parsed.offset).toBe(20);
    expect(parsed.filters.external).toBe('9007199254740993123');
  });

  it('maneja errores HTTP (400/401/403/404/405 sin cuerpo/503/504) y transporte sin traducir a 0 ventas', async () => {
    const mockFetch = (status: number, body: string) =>
      vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch;

    expect(
      await fetchAdminSales(new URLSearchParams(), undefined, mockFetch(401, '{"error":"session_required"}')),
    ).toMatchObject({
      ok: false,
      error: { kind: 'unauthenticated', statusCode: 401, needsLogin: true, clearStaleData: true },
    });

    expect(
      await fetchAdminSales(new URLSearchParams(), undefined, mockFetch(403, '{"error":"denied"}')),
    ).toMatchObject({
      ok: false,
      error: { kind: 'forbidden', statusCode: 403, clearStaleData: true },
    });

    expect(
      await fetchAdminSales(new URLSearchParams(), undefined, mockFetch(405, '')),
    ).toMatchObject({
      ok: false,
      error: { kind: 'method_not_allowed', statusCode: 405, clearStaleData: true },
    });

    expect(
      await fetchAdminSales(new URLSearchParams(), undefined, mockFetch(503, '{"error":"unavailable"}')),
    ).toMatchObject({
      ok: false,
      error: { kind: 'unavailable', statusCode: 503, clearStaleData: false },
    });

    expect(
      await fetchAdminSales(new URLSearchParams(), undefined, mockFetch(504, '{"error":"timeout"}')),
    ).toMatchObject({
      ok: false,
      error: { kind: 'timeout', statusCode: 504 },
    });
  });
});

describe('v07: disponibilidad en servidor F10.2A (FRONTEND_TEST=private + web:3000)', () => {
  const mkHeaders = (host: string | null) => ({
    get: (name: string) => (name.toLowerCase() === 'host' ? host : null),
  });

  it('habilita contrato únicamente en testing + simulación + FRONTEND_TEST=private + host web:3000', () => {
    vi.stubEnv('APP_ENV', 'testing');
    vi.stubEnv('RESOURCE_ENV', 'testing');
    vi.stubEnv('ML_MODE', 'disabled');
    vi.stubEnv('SIM_BASE_URL', 'http://wiremock:8080');
    vi.stubEnv('SIM_KEY', 'fixture');
    vi.stubEnv('FRONTEND_TEST', 'private');

    expect(isContractSalesAuthorizedServer(mkHeaders('web:3000'))).toBe(true);
    expect(isContractSalesAuthorizedServer(mkHeaders('localhost:3000'))).toBe(false);
    expect(isContractSalesAuthorizedServer(mkHeaders(null))).toBe(false);
  });

  it('deshabilita contrato fuera del perfil F10.2A sin tocar desarrollo ni producción', () => {
    vi.stubEnv('APP_ENV', 'development');
    vi.stubEnv('RESOURCE_ENV', 'development');
    vi.stubEnv('ML_MODE', 'disabled');
    vi.stubEnv('SIM_BASE_URL', 'http://wiremock:8080');
    vi.stubEnv('SIM_KEY', 'fixture');
    vi.stubEnv('FRONTEND_TEST', 'private');
    expect(isContractSalesAuthorizedServer(mkHeaders('web:3000'))).toBe(false);

    vi.stubEnv('APP_ENV', 'production');
    vi.stubEnv('RESOURCE_ENV', 'production');
    expect(isContractSalesAuthorizedServer(mkHeaders('web:3000'))).toBe(false);

    vi.stubEnv('APP_ENV', 'testing');
    vi.stubEnv('RESOURCE_ENV', 'testing');
    vi.stubEnv('FRONTEND_TEST', '');
    expect(isContractSalesAuthorizedServer(mkHeaders('web:3000'))).toBe(false);
  });
});

const SAMPLE_DETAIL_RESPONSE = {
  commercial: false,
  environment: 'testing',
  source: 'contract',
  automationAllowed: false,
  order: {
    ...SAMPLE_CONTRACT_RESPONSE.rows[0],
    lines: [
      {
        item: 'MLM101',
        variation: '7',
        sku: 'BAMBU-7',
        quantity: '2',
        price: '49.99',
        currency: 'MXN',
        classification: 'unknown',
        quality: 'review',
      },
      {
        item: 'MLM101',
        variation: '1',
        sku: 'BAMBU-1',
        quantity: '2',
        price: '49.99',
        currency: 'MXN',
        classification: 'engraving',
        quality: 'valid',
      },
      {
        item: 'MLM102',
        variation: '2',
        sku: 'ALUMINIO-2',
        quantity: '2',
        price: '49.99',
        currency: 'MXN',
        classification: 'engraving',
        quality: 'valid',
      },
    ],
    logistics: {
      external: '91',
      status: 'shipped',
      substatus: null,
      mode: 'me2',
      logisticType: null,
      updated: '2026-12-12T00:00:00.000Z',
      observed: '2026-12-13T14:35:50.647Z',
      reconcile: false,
    },
  },
};

describe('v08: decodificación de detalle, navegación segura y presentadores', () => {
  it('decodifica SaleDetail con readDetail y rechaza external distinto o contrato alterado', () => {
    const ok = decodeContractSaleDetailPayloadText(
      JSON.stringify(SAMPLE_DETAIL_RESPONSE),
      '9007199254740993123',
    );
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.data.order.lines).toHaveLength(3);
    expect(ok.data.order.logistics?.status).toBe('shipped');

    expect(
      decodeContractSaleDetailPayloadText(
        JSON.stringify(SAMPLE_DETAIL_RESPONSE),
        '9007199254740993124',
      ),
    ).toMatchObject({ ok: false, error: { kind: 'contract_error', clearStaleData: true } });

    expect(decodeContractSaleDetailPayloadText('', '9007199254740993123')).toMatchObject({
      ok: false,
      error: { kind: 'contract_error', clearStaleData: true },
    });
    expect(
      decodeContractSaleDetailPayloadText(
        JSON.stringify({ ...SAMPLE_DETAIL_RESPONSE, commercial: true }),
        '9007199254740993123',
      ),
    ).toMatchObject({ ok: false, error: { kind: 'contract_error', clearStaleData: true } });
    expect(
      decodeContractSaleDetailPayloadText(
        JSON.stringify({ ...SAMPLE_DETAIL_RESPONSE, extraKey: 1 }),
        '9007199254740993123',
      ),
    ).toMatchObject({ ok: false, error: { kind: 'contract_error', clearStaleData: true } });
  });

  it('valida external sin consulta previa y clasifica 404 missing/route/neutro y errores de transporte', async () => {
    expect(isValidContractExternalId('9007199254740993123')).toBe(true);
    expect(isValidContractExternalId('abc-123')).toBe(false);
    expect(isValidContractExternalId('9'.repeat(31))).toBe(false);

    const spy = vi.fn(async () => new Response('', { status: 404 }));
    const invalidRes = await fetchAdminSaleDetail(
      'abc-123',
      undefined,
      spy as unknown as typeof fetch,
    );
    expect(invalidRes).toMatchObject({
      ok: false,
      error: { kind: 'parameters', statusCode: 400, clearStaleData: true },
    });
    expect(spy).not.toHaveBeenCalled();

    const okFetch = vi.fn(
      async () => new Response(JSON.stringify(SAMPLE_DETAIL_RESPONSE), { status: 200 }),
    );
    const okRes = await fetchAdminSaleDetail(
      '9007199254740993123',
      undefined,
      okFetch as unknown as typeof fetch,
    );
    expect(okRes.ok).toBe(true);
    expect(okFetch).toHaveBeenCalledWith(
      '/api/admin/sales/9007199254740993123',
      expect.objectContaining({ method: 'GET', cache: 'no-store', credentials: 'same-origin' }),
    );

    const mkErr = (status: number, body: string) =>
      fetchAdminSaleDetail(
        '9007199254740993123',
        undefined,
        vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch,
      );

    expect(await mkErr(404, '{"error":"missing"}')).toMatchObject({
      ok: false,
      error: { kind: 'not_found', code: 'missing', clearStaleData: true },
    });
    expect(await mkErr(404, '{"error":"route"}')).toMatchObject({
      ok: false,
      error: { kind: 'not_found', code: 'route', clearStaleData: true },
    });
    expect(await mkErr(404, '')).toMatchObject({
      ok: false,
      error: { kind: 'not_found', code: null, clearStaleData: true },
    });
    expect(await mkErr(401, '{"error":"session_required"}')).toMatchObject({
      ok: false,
      error: { kind: 'unauthenticated', needsLogin: true, clearStaleData: true },
    });
    expect(await mkErr(403, '{"error":"denied"}')).toMatchObject({
      ok: false,
      error: { kind: 'forbidden', clearStaleData: true },
    });
    expect(await mkErr(405, '')).toMatchObject({
      ok: false,
      error: { kind: 'method_not_allowed', clearStaleData: true },
    });
    expect(await mkErr(503, '{"error":"unavailable"}')).toMatchObject({
      ok: false,
      error: { kind: 'unavailable', statusCode: 503 },
    });
    expect(await mkErr(504, '{"error":"timeout"}')).toMatchObject({
      ok: false,
      error: { kind: 'timeout', statusCode: 504 },
    });
  });

  it('evita open redirects en volver y preserva filtros/página acotados al contrato', () => {
    expect(parseSafeContractReturnHref(null)).toBe('/pedidos?fuente=contrato');
    expect(parseSafeContractReturnHref('https://evil.example/phish')).toBe(
      '/pedidos?fuente=contrato',
    );
    expect(parseSafeContractReturnHref('//evil.example')).toBe('/pedidos?fuente=contrato');
    expect(parseSafeContractReturnHref('/laboratorio?selected=1')).toBe('/pedidos?fuente=contrato');

    const safe = parseSafeContractReturnHref(
      'fuente=contrato&limit=50&offset=50&status=paid&review=true',
    );
    expect(safe).toBe('/pedidos?fuente=contrato&limit=50&offset=50&status=paid&review=true');

    expect(buildContractDetailHref('9007199254740993123', 'fuente=contrato')).toBe(
      '/pedidos/contrato/9007199254740993123',
    );
    expect(
      buildContractDetailHref('9007199254740993123', 'fuente=contrato&limit=50&offset=50'),
    ).toBe(
      '/pedidos/contrato/9007199254740993123?volver=fuente%3Dcontrato%26limit%3D50%26offset%3D50',
    );
  });

  it('formatea moneda en detalle sin asumir símbolo y distingue 0 de null y clasificaciones', () => {
    expect(formatContractDetailMoney(null, null)).toMatchObject({
      primary: 'No disponible',
      secondary: 'Moneda no informada',
      inlineText: 'No disponible',
      isMissing: true,
    });
    expect(formatContractDetailMoney('0', 'MXN')).toMatchObject({
      primary: '$0',
      secondary: 'MXN',
      inlineText: '$0 MXN',
      isMissing: false,
    });
    expect(formatContractDetailMoney('299.94', null)).toMatchObject({
      primary: '299.94',
      secondary: 'Moneda no informada',
      inlineText: '299.94 · moneda no informada',
      hasCurrency: false,
    });
    expect(formatContractDetailMoney('1234.50', 'EUR')).toMatchObject({
      primary: '1,234.50',
      secondary: 'EUR',
      inlineText: '1,234.50 EUR',
    });

    expect(getContractLineClassificationPresentation('engraving')).toMatchObject({
      label: 'Con grabado',
      tone: 'info',
    });
    expect(getContractLineClassificationPresentation('standard')).toMatchObject({
      label: 'Estándar',
      tone: 'neutral',
    });
    expect(getContractLineClassificationPresentation('unknown')).toMatchObject({
      label: 'Sin determinar',
      tone: 'warning',
    });
    expect(getContractLineClassificationPresentation('ambiguous')).toMatchObject({
      label: 'Ambigua',
      tone: 'warning',
    });
    expect(getContractLineQualityPresentation('review')).toMatchObject({
      label: 'Por revisar',
      isAlert: true,
    });
    expect(getContractLogisticsStatusPresentation('shipped')).toMatchObject({
      label: 'Enviado',
      tone: 'success',
    });
    expect(getContractLogisticsStatusPresentation('custom_carrier_state')).toMatchObject({
      label: 'Estado: custom_carrier_state',
      isUnknown: true,
    });
    expect(formatContractCancellationText(null)).toBe('Sin cancelación registrada');
    expect(formatContractCancellationText({ group: 'buyer', code: 'changed_mind' })).toBe(
      'buyer · changed_mind',
    );
  });
});
