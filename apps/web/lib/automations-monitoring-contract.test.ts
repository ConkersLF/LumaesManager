import { describe, expect, it, vi } from 'vitest';
import type { LocalMonitoring, LocalSendHistory } from '@lumaes/contracts';
import {
  AUTOMATIONS_DEFAULT_SIZE,
  buildDecisionReviewCommand,
  buildSendPageCommand,
  buildVerifiedPersonalizationHref,
  decodeDecisionReviewPayloadText,
  decodeLocalMonitoringPayloadText,
  decodeVerifiedSendHistoryPayloadText,
  deriveSendPageIndicators,
  EMPTY_AUTOMATIONS_SEND_FILTERS,
  formatAutomationReason,
  formatOldestPendingAge,
  getAutomationSendStatusPresentation,
  getServiceSignalPresentation,
  postAutomationsSendHistory,
  postDecisionReview,
  postSendPage,
  UNCERTAIN_LOCKED_NOTICE,
  type DecisionReviewResponse,
} from './automations-monitoring-contract';

const BIG_ORDER_1 = '9007199254740993123';
const BIG_ORDER_2 = '9007199254740993124';
const REQ_UUID = '11111111-1111-4111-8111-111111111101';
const REQ_UUID_2 = '11111111-1111-4111-8111-111111111102';
const INTENT_UUID_1 = '55555555-5555-4555-8555-555555555501';
const INTENT_UUID_2 = '55555555-5555-4555-8555-555555555502';
const DEC_UUID = '22222222-2222-4222-8222-222222222201';
const TPL_UUID = '33333333-3333-4333-8333-333333333301';

const SAMPLE_MONITORING: LocalMonitoring = {
  source: 'contract',
  commercial: false,
  automationAllowed: false,
  page: 2,
  size: 50,
  total: 84,
  pending: 4,
  oldestMs: 245_000,
  duplicates: 3,
  consumer: 'unknown',
  interlock: 'unknown',
  last: {
    id: INTENT_UUID_1,
    state: 'UNCERTAIN',
    updated: '2026-12-14T16:40:00.000Z',
  },
  latest: {
    error: 'no_confirmation',
    updated: '2026-12-14T16:40:00.000Z',
  },
  groups: [
    { state: 'PREPARED', count: 2 },
    { state: 'SENDING', count: 2 },
    { state: 'ACCEPTED', count: 5 },
    { state: 'CONFIRMED', count: 52 },
    { state: 'UNCERTAIN', count: 10 },
    { state: 'REJECTED', count: 6 },
    { state: 'BLOCKED', count: 4 },
    { state: 'CANCELLED', count: 2 },
    { state: 'STALE', count: 1 },
  ],
  rows: [
    {
      id: INTENT_UUID_1,
      request: REQ_UUID,
      state: 'UNCERTAIN',
      created: '2026-12-14T16:35:00.000Z',
      updated: '2026-12-14T16:40:00.000Z',
      error: 'no_confirmation',
      attempts: 1,
      duplicates: 2,
      orders: [BIG_ORDER_1, BIG_ORDER_2],
    },
    {
      id: INTENT_UUID_2,
      request: REQ_UUID_2,
      state: 'CONFIRMED',
      created: '2026-12-14T16:20:00.000Z',
      updated: '2026-12-14T16:21:00.000Z',
      error: null,
      attempts: 1,
      duplicates: 0,
      orders: [BIG_ORDER_2],
    },
  ],
};

const SAMPLE_DECISION_REVIEW: DecisionReviewResponse = {
  source: 'contract',
  commercial: false,
  automationAllowed: false,
  page: 1,
  size: 10,
  total: 14,
  records: [
    {
      id: DEC_UUID,
      version: 1,
      state: 'MANUAL_REVIEW',
      original: 'MANUAL_REVIEW',
      reason: 'contact_manual_review',
      draft: null,
      template: TPL_UUID,
      orders: [BIG_ORDER_1],
      created: '2026-12-14T16:15:00.000Z',
      expires: '2026-12-14T16:20:00.000Z',
      invalidated: null,
    },
  ],
};

const SAMPLE_SEND_HISTORY: LocalSendHistory = {
  source: 'contract',
  commercial: false,
  automationAllowed: false,
  row: {
    id: INTENT_UUID_1,
    request: REQ_UUID,
    state: 'UNCERTAIN',
    created: '2026-12-14T16:35:00.000Z',
    updated: '2026-12-14T16:40:00.000Z',
    error: 'no_confirmation',
    attempts: 1,
    duplicates: 2,
    receipt: 'fake-11111111-1111-4111-8111-111111111101',
    draftVersion: 2,
    templateVersion: 9,
  },
  history: [
    { state: 'PREPARED', at: '2026-12-14T16:35:00.000Z', reason: 'local_only' },
    { state: 'QUEUED', at: '2026-12-14T16:35:10.000Z', reason: null },
    { state: 'SENDING', at: '2026-12-14T16:39:50.000Z', reason: null },
    { state: 'UNCERTAIN', at: '2026-12-14T16:40:00.000Z', reason: 'no_confirmation' },
  ],
};

describe('UI v14: construcción de comandos pasivos y validación temporal America/Mexico_City', () => {
  it('convierte fechas CDMX inclusivas/exclusivas a UTC con milisegundos y bloquea rango invertido sin red', () => {
    const built = buildSendPageCommand({
      filters: {
        state: 'UNCERTAIN',
        sale: BIG_ORDER_1,
        request: REQ_UUID.toUpperCase(),
        id: INTENT_UUID_1.toUpperCase(),
        reason: 'no_confirmation',
        fromYmd: '2026-12-14',
        toYmd: '2026-12-14',
      },
      page: 1,
      size: AUTOMATIONS_DEFAULT_SIZE,
    });

    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.command).toEqual({
      op: 'sendPage',
      page: 1,
      size: 20,
      state: 'UNCERTAIN',
      sale: BIG_ORDER_1,
      request: REQ_UUID,
      id: INTENT_UUID_1,
      reason: 'no_confirmation',
      from: '2026-12-14T06:00:00.000Z',
      to: '2026-12-15T06:00:00.000Z',
    });
    expect(built.activeTags.length).toBe(7);

    // Rango invertido rechazado localmente
    const inverted = buildSendPageCommand({
      filters: {
        ...EMPTY_AUTOMATIONS_SEND_FILTERS,
        fromYmd: '2026-12-15',
        toYmd: '2026-12-14',
      },
      page: 1,
      size: 20,
    });
    expect(inverted).toMatchObject({ ok: false, field: 'fromYmd' });
  });

  it('valida parámetros locales estrictos y bloquea llamadas inválidas antes de fetch', async () => {
    const zeroFetch = vi.fn() as unknown as typeof fetch;

    expect(
      buildSendPageCommand({
        filters: { ...EMPTY_AUTOMATIONS_SEND_FILTERS, sale: '0123' },
        page: 1,
        size: 20,
      }),
    ).toMatchObject({ ok: false, field: 'sale' });

    expect(
      buildSendPageCommand({
        filters: { ...EMPTY_AUTOMATIONS_SEND_FILTERS, request: 'no-es-uuid' },
        page: 1,
        size: 20,
      }),
    ).toMatchObject({ ok: false, field: 'request' });

    expect(
      buildSendPageCommand({
        filters: { ...EMPTY_AUTOMATIONS_SEND_FILTERS, id: 'bad-intent' },
        page: 1,
        size: 20,
      }),
    ).toMatchObject({ ok: false, field: 'id' });

    expect(
      buildSendPageCommand({
        filters: { ...EMPTY_AUTOMATIONS_SEND_FILTERS, reason: 'motivo con espacios' },
        page: 1,
        size: 20,
      }),
    ).toMatchObject({ ok: false, field: 'reason' });

    expect(
      buildSendPageCommand({
        filters: EMPTY_AUTOMATIONS_SEND_FILTERS,
        page: 1,
        size: 51,
      }),
    ).toMatchObject({ ok: false, field: 'size' });

    expect(buildDecisionReviewCommand({ reason: 'previous_contact', page: 1, size: 10 })).toEqual({
      ok: true,
      command: { op: 'decisionReview', reason: 'previous_contact', page: 1, size: 10 },
      normalizedReason: 'previous_contact',
    });

    expect(buildDecisionReviewCommand({ reason: 'bad space', page: 1, size: 10 })).toMatchObject({
      ok: false,
      field: 'reason',
    });

    const netResult = await postSendPage(
      {
        filters: { ...EMPTY_AUTOMATIONS_SEND_FILTERS, fromYmd: '2026-12-16', toYmd: '2026-12-10' },
        page: 1,
        size: 20,
      },
      undefined,
      zeroFetch,
    );
    expect(netResult.ok).toBe(false);
    expect(zeroFetch).not.toHaveBeenCalled();
  });
});

describe('UI v14: decodificación estricta, invariantes e indicadores del conjunto completo', () => {
  it('decodifica LocalMonitoring >50 registros preservando IDs grandes múltiples y flags', () => {
    const decoded = decodeLocalMonitoringPayloadText(JSON.stringify(SAMPLE_MONITORING));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.data.total).toBe(84);
    expect(decoded.data.page).toBe(2);
    expect(decoded.data.size).toBe(50);
    expect(decoded.data.rows[0].orders).toEqual([BIG_ORDER_1, BIG_ORDER_2]);

    expect(buildVerifiedPersonalizationHref(BIG_ORDER_1)).toBe(
      `/pedidos/contrato/${BIG_ORDER_1}?vista=personalizacion`,
    );
    expect(buildVerifiedPersonalizationHref('pack-801')).toBeNull();
  });

  it('rechaza respuestas con commercial=true, automationAllowed=true, source incorrecto o historial ajeno', () => {
    for (const bad of [
      { ...SAMPLE_MONITORING, commercial: true },
      { ...SAMPLE_MONITORING, automationAllowed: true },
      { ...SAMPLE_MONITORING, source: 'lab' },
      { ...SAMPLE_MONITORING, environment: 'production' },
      { ...SAMPLE_MONITORING, size: 51 },
    ]) {
      expect(decodeLocalMonitoringPayloadText(JSON.stringify(bad))).toMatchObject({
        ok: false,
        error: { kind: 'contract_error', securityBarrier: true },
      });
    }

    expect(
      decodeDecisionReviewPayloadText(
        JSON.stringify({ ...SAMPLE_DECISION_REVIEW, commercial: true }),
      ),
    ).toMatchObject({ ok: false, error: { securityBarrier: true } });

    expect(decodeDecisionReviewPayloadText(JSON.stringify(SAMPLE_DECISION_REVIEW))).toMatchObject({
      ok: true,
      data: { total: 14, page: 1, size: 10 },
    });

    const matchedHistory = decodeVerifiedSendHistoryPayloadText(
      JSON.stringify(SAMPLE_SEND_HISTORY),
      INTENT_UUID_1,
      REQ_UUID,
    );
    expect(matchedHistory.ok).toBe(true);

    const mismatchedHistory = decodeVerifiedSendHistoryPayloadText(
      JSON.stringify(SAMPLE_SEND_HISTORY),
      INTENT_UUID_2,
    );
    expect(mismatchedHistory).toMatchObject({
      ok: false,
      error: { kind: 'contract_error', securityBarrier: true },
    });
  });

  it('calcula indicadores desde groups/total excluyendo ACCEPTED/UNCERTAIN de pendientes y distinguiendo oldestMs null', () => {
    const indicators = deriveSendPageIndicators(SAMPLE_MONITORING);
    expect(indicators.pendingCount).toBe(4);
    expect(indicators.confirmedCount).toBe(52);
    expect(indicators.uncertainCount).toBe(10);
    expect(indicators.rejectedCount).toBe(6);
    expect(indicators.blockedCount).toBe(4);
    expect(indicators.acceptedCount).toBe(5);
    expect(indicators.cancelledCount).toBe(2);
    expect(indicators.staleCount).toBe(1);
    expect(indicators.manualReviewCount).toBe(0);
    expect(indicators.oldestPending.primary).toBe('4 min 5 s');

    expect(formatOldestPendingAge(null, 0)).toMatchObject({
      primary: 'Sin pendientes',
      isUnavailable: false,
    });
    expect(formatOldestPendingAge(null, 3)).toMatchObject({
      primary: 'No disponible',
      isUnavailable: true,
    });

    const withUnknownGroup = deriveSendPageIndicators({
      ...SAMPLE_MONITORING,
      groups: [
        ...SAMPLE_MONITORING.groups,
        { state: 'FUTURE_STATE' as unknown as LocalMonitoring['groups'][number]['state'], count: 3 },
      ],
    });
    expect(withUnknownGroup.unknownGroups).toEqual([{ state: 'FUTURE_STATE', count: 3 }]);
  });

  it('presenta los 13 estados de envío, servicios unknown y motivos sanitizados en español', () => {
    const states = [
      ['PREPARED', 'Preparada'],
      ['QUEUED', 'En cola'],
      ['RESERVED', 'Reservada'],
      ['VALIDATING', 'Validando'],
      ['SENDING', 'Transmitiendo'],
      ['ACCEPTED', 'Aceptada'],
      ['CONFIRMED', 'Confirmada en prueba'],
      ['REJECTED', 'Rechazada'],
      ['UNCERTAIN', 'Incierta'],
      ['BLOCKED', 'Bloqueada'],
      ['CANCELLED', 'Cancelada'],
      ['STALE', 'Obsoleta'],
      ['MANUAL_REVIEW', 'Revisión manual'],
    ] as const;

    for (const [code, label] of states) {
      const pres = getAutomationSendStatusPresentation(code);
      expect(pres.isUnknown).toBe(false);
      expect(pres.label).toBe(label);
    }

    expect(getAutomationSendStatusPresentation('UNEXPECTED_CODE').isUnknown).toBe(true);
    expect(getServiceSignalPresentation('consumer', 'unknown').badgeLabel).toBe('Desconocido');
    expect(getServiceSignalPresentation('interlock', 'unknown').badgeLabel).toBe('Desconocido');
    expect(formatAutomationReason('no_confirmation')).toContain('UNCERTAIN');
    expect(formatAutomationReason('<b>bad</b>')).not.toContain('<');
    expect(UNCERTAIN_LOCKED_NOTICE).toContain('Los reenvíos automáticos permanecen bloqueados');
  });

  it('clasifica errores HTTP 400/401/403/404/409/413/503, red y aborto sobre POST /api/admin/catalog', async () => {
    for (const status of [400, 401, 403, 404, 409, 413, 503]) {
      const mockFetch = vi.fn(
        async () => new Response(JSON.stringify({ status }), { status }),
      ) as unknown as typeof fetch;

      const sendErr = await postSendPage(
        { filters: EMPTY_AUTOMATIONS_SEND_FILTERS, page: 1, size: 20 },
        undefined,
        mockFetch,
      );
      expect(sendErr.ok).toBe(false);
      if (!sendErr.ok && 'error' in sendErr) {
        expect(sendErr.error.statusCode).toBe(status);
        expect(sendErr.error.securityBarrier).toBe(status === 401 || status === 403);
        expect(sendErr.error.needsLogin).toBe(status === 401);
      }

      const revErr = await postDecisionReview(
        { reason: '', page: 1, size: 10 },
        undefined,
        mockFetch,
      );
      expect(revErr.ok).toBe(false);
      if (!revErr.ok && 'error' in revErr) {
        expect(revErr.error.statusCode).toBe(status);
      }
    }

    const abortErrorFetch = vi.fn(async () => {
      const err = new Error('aborted');
      err.name = 'AbortError';
      throw err;
    }) as unknown as typeof fetch;
    const abortedRes = await postAutomationsSendHistory(
      INTENT_UUID_1,
      REQ_UUID,
      undefined,
      abortErrorFetch,
    );
    expect(abortedRes).toEqual({ ok: false, aborted: true });
  });

  it('cancela solicitudes anteriores con AbortController y rechaza respuestas con invariantes o fechas inválidas', async () => {
    const seenSignals: AbortSignal[] = [];
    const slowFetch = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      const sig = init?.signal as AbortSignal;
      seenSignals.push(sig);
      return new Promise<Response>((resolve, reject) => {
        sig.addEventListener('abort', () => {
          const e = new Error('aborted');
          e.name = 'AbortError';
          reject(e);
        });
        setTimeout(() => {
          resolve(new Response(JSON.stringify(SAMPLE_MONITORING), { status: 200 }));
        }, 25);
      });
    }) as unknown as typeof fetch;

    const ac1 = new AbortController();
    const ac2 = new AbortController();
    const first = postSendPage(
      { filters: EMPTY_AUTOMATIONS_SEND_FILTERS, page: 1, size: 20 },
      ac1.signal,
      slowFetch,
    );
    ac1.abort();
    const second = postSendPage(
      { filters: { ...EMPTY_AUTOMATIONS_SEND_FILTERS, state: 'CONFIRMED' }, page: 1, size: 20 },
      ac2.signal,
      slowFetch,
    );

    expect(await first).toEqual({ ok: false, aborted: true });
    expect((await second).ok).toBe(true);
    expect(seenSignals[0].aborted).toBe(true);
    expect(seenSignals[1].aborted).toBe(false);

    // Respuesta con campos inválidos / oldestMs negativo / consumer/interlock vacíos
    expect(
      decodeLocalMonitoringPayloadText(JSON.stringify({ ...SAMPLE_MONITORING, oldestMs: -5 })),
    ).toMatchObject({ ok: false, error: { kind: 'contract_error', securityBarrier: true } });

    expect(
      decodeLocalMonitoringPayloadText(JSON.stringify({ ...SAMPLE_MONITORING, consumer: '' })),
    ).toMatchObject({ ok: false, error: { kind: 'contract_error', securityBarrier: true } });

    // Verifica independencia del servicio reportado no reconocido sin convertirlo en activo
    expect(getServiceSignalPresentation('consumer', 'custom_state')).toMatchObject({
      isUnknown: false,
      tone: 'warning',
    });
  });
});
