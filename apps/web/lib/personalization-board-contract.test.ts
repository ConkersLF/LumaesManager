import assert from 'node:assert/strict';
import { describe, expect, it } from 'vitest';
import type { BoardResponse, BoardRow } from '@lumaes/contracts';
import {
  BOARD_DEFAULT_SIZE,
  BOARD_STATES,
  EMPTY_BOARD_FILTERS,
  boardInclusiveEndYmdToUtcIso,
  boardStartYmdToUtcIso,
  buildBoardApprovalHref,
  buildBoardBrowserQuery,
  buildBoardCommand,
  buildBoardEditorHref,
  buildBoardFilterChips,
  buildBoardOrderDetailHref,
  buildBoardPersonalizationHref,
  buildBoardProductionHref,
  clearBoardFilterKey,
  countActiveBoardFilters,
  countAdvancedBoardFilters,
  decodeBoardResponsePayloadText,
  formatBoardCount,
  formatBoardPercent,
  formatBoardReason,
  getBoardApprovalMeta,
  getBoardAssessmentMeta,
  getBoardCategoryMeta,
  getBoardCommercialStatusMeta,
  getBoardWorkStageMeta,
  parseInitialBoardBrowserState,
  parsePersonalizationDetailView,
  parseSafePersonalizationsReturnHref,
  postBoardAssessmentCurrent,
  postBoardWorkMessages,
  postBoardWorkReleases,
  postBoardWorkStatus,
  postPersonalizationBoard,
  resolveBoardRowOnDemandPolicy,
  summarizeUnitStatesList,
} from './personalization-board-contract';

function makeEmptyCategories(): Record<(typeof BOARD_STATES)[number], number> {
  return {
    UNKNOWN: 0,
    WAITING: 0,
    PARTIAL: 0,
    INCOMPLETE: 0,
    REVIEW: 0,
    READY: 0,
    APPROVED: 0,
    RELEASED: 0,
    PREPARING: 0,
    ENGRAVING: 0,
    QUALITY: 0,
    INCIDENT: 0,
    SUSPENDED: 0,
    COMPLETED: 0,
    CANCELLED: 0,
    STANDARD: 0,
  };
}

function makeEffectiveUnits(overrides: Partial<BoardRow['effective']> = {}): BoardRow['effective'] {
  return {
    PENDING: 0,
    PREPARED: 0,
    IN_PROGRESS: 0,
    ENGRAVED: 0,
    QUALITY_APPROVED: 0,
    INCIDENT: 0,
    SUSPENDED: 0,
    CANCELLED: 0,
    ...overrides,
  };
}

function makeSampleRow(overrides: Partial<BoardRow> = {}): BoardRow {
  return {
    sale: '9007199254740993999',
    observed: '2026-12-14T18:30:00.000Z',
    status: 'paid',
    paid: true,
    lines: [
      {
        line: '11111111-1111-4111-8111-111111111111',
        item: 'MLM101',
        variation: '1',
        sku: 'BAMBU-1',
        quantity: '20',
        classification: 'engraving',
        product: 'Lapiceros de bambú',
        version: 1,
        rule: '22222222-2222-4222-8222-222222222222',
      },
    ],
    eligible: 20,
    assigned: 20,
    complete: 15,
    released: 0,
    verified: 0,
    pending: 20,
    incidents: 0,
    messages: 0,
    pendingMessage: false,
    category: 'INCOMPLETE',
    approval: 'PENDING_APPROVAL',
    stage: 'UNRELEASED',
    assessment: 'INCOMPLETE',
    reasons: ['INCOMPLETE'],
    coverage: 100,
    sufficiency: 75,
    physical: {},
    effective: makeEffectiveUnits(),
    inProduction: false,
    ...overrides,
  };
}

function makeSampleResponse(overrides: Partial<BoardResponse> = {}): BoardResponse {
  const row = makeSampleRow();
  const categories = makeEmptyCategories();
  categories.INCOMPLETE = 1;
  return {
    source: 'contract',
    commercial: false,
    automationAllowed: false,
    page: 1,
    size: 20,
    total: 1,
    sort: 'desc',
    filters: {},
    rows: [row],
    indicators: {
      eligible: 20,
      assigned: 20,
      complete: 15,
      released: 0,
      verified: 0,
      pending: 20,
      incidents: 0,
      categories,
      inProduction: 0,
      withIncident: 0,
      withPendingMessage: 0,
      approvedOrders: 0,
      releasedOrders: 0,
      reviewOrders: 0,
      incompleteOrders: 1,
    },
    ...overrides,
  };
}

describe('v15 personalization-board-contract', () => {
  it('construye la consulta inicial sin filters y con paginación por defecto 1/20 desc', () => {
    const built = buildBoardCommand(EMPTY_BOARD_FILTERS, {
      sort: 'desc',
      page: 1,
      size: BOARD_DEFAULT_SIZE,
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.command).toEqual({
      op: 'personalizationBoard',
      sort: 'desc',
      page: 1,
      size: 20,
    });
    expect('filters' in built.command).toBe(false);
  });

  it('convierte límites civiles de America/Mexico_City usando mexicoMidnight (invierno y verano histórico)', () => {
    expect(boardStartYmdToUtcIso('2026-12-14')).toBe('2026-12-14T06:00:00.000Z');
    expect(boardInclusiveEndYmdToUtcIso('2026-12-14')).toBe('2026-12-15T06:00:00.000Z');
    // Verano histórico (DST CDMX 2021 UTC-5)
    expect(boardStartYmdToUtcIso('2021-06-15')).toBe('2021-06-15T05:00:00.000Z');
    expect(boardInclusiveEndYmdToUtcIso('2021-06-15')).toBe('2021-06-16T05:00:00.000Z');
    // Rechaza fechas inexistentes
    expect(boardStartYmdToUtcIso('2026-02-30')).toBeNull();
  });

  it('combina todos los filtros válidos del contrato y rechaza entradas inválidas antes de red', () => {
    const full = buildBoardCommand(
      {
        sale: '86010',
        category: 'INCIDENT',
        status: 'paid',
        fromDate: '2026-12-14',
        toDate: '2026-12-14',
        item: 'MLM101',
        sku: 'BAMBU-1',
        approval: 'APPROVED',
        production: 'INCIDENT',
        incident: 'true',
        pendingMessage: 'false',
      },
      { sort: 'asc', page: 2, size: 50 },
    );
    expect(full.ok).toBe(true);
    if (full.ok) {
      expect(full.command).toEqual({
        op: 'personalizationBoard',
        sort: 'asc',
        page: 2,
        size: 50,
        filters: {
          sale: '86010',
          category: 'INCIDENT',
          status: 'paid',
          from: '2026-12-14T06:00:00.000Z',
          to: '2026-12-15T06:00:00.000Z',
          item: 'MLM101',
          sku: 'BAMBU-1',
          approval: 'APPROVED',
          production: 'INCIDENT',
          incident: true,
          pendingMessage: false,
        },
      });
    }

    const badSaleZero = buildBoardCommand(
      { ...EMPTY_BOARD_FILTERS, sale: '0123' },
      { sort: 'desc', page: 1, size: 20 },
    );
    expect(badSaleZero.ok).toBe(false);

    const badItem = buildBoardCommand(
      { ...EMPTY_BOARD_FILTERS, item: '101' },
      { sort: 'desc', page: 1, size: 20 },
    );
    expect(badItem.ok).toBe(false);

    const badRange = buildBoardCommand(
      { ...EMPTY_BOARD_FILTERS, fromDate: '2026-12-15', toDate: '2026-12-14' },
      { sort: 'desc', page: 1, size: 20 },
    );
    expect(badRange.ok).toBe(false);

    const badStatusUpper = buildBoardCommand(
      { ...EMPTY_BOARD_FILTERS, status: 'PAID' },
      { sort: 'desc', page: 1, size: 20 },
    );
    expect(badStatusUpper.ok).toBe(false);
  });

  it('calcula conteos y chips removibles de filtros básicos y avanzados', () => {
    const active = {
      ...EMPTY_BOARD_FILTERS,
      category: 'REVIEW' as const,
      item: 'MLM101',
      sku: 'BAMBU-1',
      incident: 'true' as const,
    };
    expect(countActiveBoardFilters(active)).toBe(4);
    expect(countAdvancedBoardFilters(active)).toBe(3);
    const chips = buildBoardFilterChips(active);
    expect(chips.map((c) => c.key)).toEqual(['category', 'item', 'sku', 'incident']);
    const afterClear = clearBoardFilterKey(active, 'item');
    expect(afterClear.item).toBe('');
    expect(afterClear.sku).toBe('BAMBU-1');
  });

  it('mapea las 16 categorías y distingue cobertura, suficiencia, suspensión física y nulos sin colapsar a 0', () => {
    expect(BOARD_STATES.length).toBe(16);
    for (const st of BOARD_STATES) {
      expect(getBoardCategoryMeta(st).label.length).toBeGreaterThan(2);
    }
    expect(getBoardCategoryMeta('WAITING').label).toBe('Esperando datos');
    expect(getBoardCategoryMeta('INCIDENT').label).toBe('Con incidencia');
    expect(getBoardApprovalMeta('STALE').label).toContain('STALE');
    expect(getBoardWorkStageMeta('SUSPENDED').label).toBe('Suspendida');
    expect(getBoardAssessmentMeta('SUFFICIENT').label).toBe('Suficiente');
    expect(getBoardCommercialStatusMeta('paid').label).toBe('Pagada');
    expect(formatBoardReason('NO_REQUIREMENTS')).toContain('requisitos');

    expect(formatBoardCount(null)).toBe('Desconocido');
    expect(formatBoardCount(0)).toBe('0');
    expect(formatBoardCount(1500)).toBe('1,500');
    expect(formatBoardPercent(null)).toBe('Sin denominador');
    expect(formatBoardPercent(0)).toBe('0%');
    expect(formatBoardPercent(75)).toBe('75%');

    const suspendedPhysical = summarizeUnitStatesList({ ENGRAVED: 20 });
    const suspendedEffective = summarizeUnitStatesList(makeEffectiveUnits({ SUSPENDED: 20 }));
    expect(suspendedPhysical).toEqual([
      { state: 'ENGRAVED', label: 'Grabadas', tone: 'warning', count: 20 },
    ]);
    expect(suspendedEffective).toEqual([
      { state: 'SUSPENDED', label: 'Suspendidas', tone: 'danger', count: 20 },
    ]);
  });

  it('conserva sale string largo, valida invariantes de seguridad y rechaza payload corrupto o filtrado', () => {
    const valid = makeSampleResponse();
    const decoded = decodeBoardResponsePayloadText(JSON.stringify(valid));
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.data.rows[0].sale).toBe('9007199254740993999');
    }

    const tamperedFlag = makeSampleResponse({ commercial: true } as unknown as Partial<BoardResponse>);
    expect(decodeBoardResponsePayloadText(JSON.stringify(tamperedFlag)).ok).toBe(false);

    const leakedRow = makeSampleResponse({
      rows: [{ ...makeSampleRow(), sealed: 'secret' } as unknown as BoardRow],
    });
    expect(decodeBoardResponsePayloadText(JSON.stringify(leakedRow)).ok).toBe(false);
  });

  it('enruta v08/v13 sin pasar parámetro volver incompatible y restringe lecturas por categoría', () => {
    expect(buildBoardOrderDetailHref('9007199254740993123')).toBe(
      '/pedidos/contrato/9007199254740993123',
    );
    expect(buildBoardPersonalizationHref('9007199254740993123')).toBe(
      '/pedidos/contrato/9007199254740993123?vista=personalizacion',
    );

    expect(resolveBoardRowOnDemandPolicy(makeSampleRow({ category: 'STANDARD' })).kind).toBe('none');
    expect(resolveBoardRowOnDemandPolicy(makeSampleRow({ category: 'CANCELLED' })).kind).toBe('none');
    expect(resolveBoardRowOnDemandPolicy(makeSampleRow({ category: 'WAITING' })).kind).toBe('assessment');
    expect(resolveBoardRowOnDemandPolicy(makeSampleRow({ category: 'READY' })).kind).toBe('work_pre_release');
    expect(resolveBoardRowOnDemandPolicy(makeSampleRow({ category: 'SUSPENDED' })).kind).toBe('work_production');
  });

  it('clasifica errores HTTP 400/401/403/404/409/413/503 y AbortError en POST /api/admin/catalog', async () => {
    for (const status of [400, 401, 403, 404, 409, 413, 503]) {
      const res = await postPersonalizationBoard(
        { op: 'personalizationBoard', page: 1, size: 20, sort: 'desc' },
        undefined,
        async () => new Response(JSON.stringify({ status }), { status }),
      );
      expect(res.ok).toBe(false);
      if (!res.ok && 'error' in res) {
        expect(res.error.statusCode).toBe(status);
        expect(res.error.securityBarrier).toBe(status === 401 || status === 403);
      }
    }

    const abortRes = await postPersonalizationBoard(
      { op: 'personalizationBoard', page: 1, size: 20, sort: 'desc' },
      undefined,
      async () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        throw err;
      },
    );
    expect(abortRes).toEqual({ ok: false, aborted: true });
  });

  it('decodifica consultas auxiliares de solo lectura y rechaza venta distinta en la respuesta', async () => {
    const mismatchAssessment = await postBoardAssessmentCurrent(
      '86002',
      undefined,
      async () =>
        new Response(
          JSON.stringify({
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            approved: false,
            production: false,
            status: 'PARTIAL_COVERAGE',
            fingerprint: 'abc',
            saved: null,
            page: 1,
            size: 50,
            total: 0,
            rows: [],
            summary: {
              sale: '99999',
              eligible: 20,
              assigned: 15,
              complete: 15,
              incomplete: 0,
            },
          }),
          { status: 200 },
        ),
    );
    assert.equal(mismatchAssessment.ok, false);

    const validWorkStatus = await postBoardWorkStatus(
      '86011',
      undefined,
      async () =>
        new Response(
          JSON.stringify({
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            synthetic: true,
            version: 6,
            fingerprint: 'fp',
            assessment: '33333333-3333-4333-8333-333333333333',
            approval: 'STALE',
            decision: '44444444-4444-4444-8444-444444444444',
            release: '55555555-5555-4555-8555-555555555555',
            stage: 'SUSPENDED',
            approved: 0,
            released: 0,
            attempts: 20,
            additionalAttempts: 0,
            incidents: 0,
            completed: false,
            canWork: false,
            states: makeEffectiveUnits({ SUSPENDED: 20 }),
            page: 1,
            size: 50,
            total: 0,
            rows: [],
            summary: { sale: '86011' },
          }),
          { status: 200 },
        ),
    );
    expect(validWorkStatus.ok).toBe(true);

    const validWorkMessages = await postBoardWorkMessages(
      '86019',
      undefined,
      async () =>
        new Response(
          JSON.stringify({
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            synthetic: true,
            page: 1,
            size: 50,
            total: 1,
            rows: [
              {
                notice: '66666666-6666-4666-8666-666666666666',
                state: 'CORRELATED',
                accessible: true,
                resolution: null,
                version: null,
              },
            ],
          }),
          { status: 200 },
        ),
    );
    expect(validWorkMessages.ok).toBe(true);

    const validReleases = await postBoardWorkReleases(
      '86016',
      undefined,
      async () =>
        new Response(
          JSON.stringify({
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            synthetic: true,
            page: 1,
            size: 50,
            total: 1,
            rows: [
              {
                id: '77777777-7777-4777-8777-777777777777',
                version: 2,
                created: '2026-12-14T18:30:00.000Z',
                approval: 'APPROVED',
                assessment: '88888888-8888-4888-8888-888888888888',
                revision: 'rev1',
                current: true,
                latest: true,
                lines: [],
                stops: [],
                reasons: [],
              },
            ],
          }),
          { status: 200 },
        ),
    );
    expect(validReleases.ok).toBe(true);
  });

  it('conserva filtros, orden, página y tamaño al ir/regresar de v16 y bloquea destinos externos', () => {
    const query = buildBoardBrowserQuery({
      filters: {
        ...EMPTY_BOARD_FILTERS,
        category: 'INCIDENT',
        status: 'paid',
        sku: 'BAMBU-1',
        incident: 'true',
      },
      sort: 'asc',
      page: 2,
      size: 50,
    });
    const editorHref = buildBoardEditorHref('86010', query);
    expect(editorHref.startsWith('/personalizaciones/86010?vista=instrucciones&desdeBandeja=')).toBe(
      true,
    );

    const parsedSp = new URLSearchParams(query);
    const parsedState = parseInitialBoardBrowserState((k) => parsedSp.get(k));
    expect(parsedState.filters.category).toBe('INCIDENT');
    expect(parsedState.filters.sku).toBe('BAMBU-1');
    expect(parsedState.sort).toBe('asc');
    expect(parsedState.page).toBe(2);
    expect(parsedState.size).toBe(50);

    expect(parseSafePersonalizationsReturnHref(query)).toBe(`/personalizaciones?${query}`);
    expect(parseSafePersonalizationsReturnHref('https://evil.example/phish')).toBe(
      '/personalizaciones',
    );
    expect(parseSafePersonalizationsReturnHref('//evil.example')).toBe('/personalizaciones');
    expect(parseSafePersonalizationsReturnHref('/pedidos?fuente=contrato')).toBe(
      '/personalizaciones',
    );
    const approvalHref = buildBoardApprovalHref('86006', query);
    expect(approvalHref.startsWith('/personalizaciones/86006?vista=aprobacion&desdeBandeja=')).toBe(
      true,
    );
    const productionHref = buildBoardProductionHref('86014', query);
    expect(productionHref.startsWith('/personalizaciones/86014?vista=produccion&desdeBandeja=')).toBe(
      true,
    );
    expect(parsePersonalizationDetailView('aprobacion')).toBe('aprobacion');
    expect(parsePersonalizationDetailView('produccion')).toBe('produccion');
    expect(parsePersonalizationDetailView('otra-vista')).toBe('instrucciones');
    expect(parsePersonalizationDetailView(undefined)).toBe('instrucciones');
  });
});
