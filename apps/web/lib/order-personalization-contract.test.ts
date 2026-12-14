import { describe, expect, it, vi } from 'vitest';
import type { LocalDecision, LocalOrderHistory, LocalSendHistory } from '@lumaes/contracts';
import {
  buildDecisionReadCommand,
  buildOrderPersonalizationCommand,
  buildSendHistoryCommand,
  decodeDecisionRecordsPayloadText,
  decodeOrderPersonalizationPayloadText,
  decodeSendHistoryPayloadText,
  formatPersonalizationReason,
  getDecisionStatusPresentation,
  getEvaluationClassificationPresentation,
  getSendStatusPresentation,
  isValidOrderPersonalizationSaleId,
  postDecisionRead,
  postOrderPersonalization,
  postSendHistory,
  resolveDecisionDraftPresentation,
} from './order-personalization-contract';
import { buildContractDetailHref, parseSafeContractReturnHref } from './contract-sales';

const SALE_BIG = '9007199254740993123';
const SALE_PACK_SIBLING = '9007199254740993124';
const REQ_UUID = '11111111-1111-4111-8111-111111111101';
const REQ_UUID_2 = '11111111-1111-4111-8111-111111111102';
const DEC_UUID = '22222222-2222-4222-8222-222222222201';
const TPL_UUID = '33333333-3333-4333-8333-333333333301';
const RULE_UUID = '44444444-4444-4444-8444-444444444401';
const SEND_UUID = '55555555-5555-4555-8555-555555555501';

const VALID_DECISION: LocalDecision = {
  id: DEC_UUID,
  version: 2,
  state: 'DRAFT_READY',
  original: 'DRAFT_READY',
  reason: 'local_only',
  draft: 'Hola, comparte los datos de grabado de 20 × lapiceros de bambú.',
  template: TPL_UUID,
  orders: [SALE_BIG, SALE_PACK_SIBLING],
  created: '2026-12-14T15:00:00.000Z',
  expires: '2026-12-14T15:05:00.000Z',
  invalidated: null,
};

const VALID_SEND: LocalSendHistory & { decision: string } = {
  source: 'contract',
  commercial: false,
  automationAllowed: false,
  decision: DEC_UUID,
  row: {
    id: SEND_UUID,
    request: REQ_UUID,
    state: 'UNCERTAIN',
    created: '2026-12-14T15:01:00.000Z',
    updated: '2026-12-14T15:01:12.000Z',
    error: 'lost_after_arm',
    attempts: 1,
    duplicates: 2,
    receipt: null,
    draftVersion: 2,
    templateVersion: 1,
  },
  history: [
    { state: 'PREPARED', at: '2026-12-14T15:01:00.000Z', reason: 'local_only' },
    { state: 'SENDING', at: '2026-12-14T15:01:05.000Z', reason: null },
    { state: 'UNCERTAIN', at: '2026-12-14T15:01:12.000Z', reason: 'lost_after_arm' },
  ],
};

const VALID_ORDER_HISTORY: LocalOrderHistory = {
  source: 'contract',
  commercial: false,
  automationAllowed: false,
  sale: SALE_BIG,
  pack: '801',
  page: 1,
  size: 10,
  total: 25,
  requests: [
    {
      request: REQ_UUID,
      evaluation: {
        evaluated: '2026-12-14T15:00:00.000Z',
        review: true,
        incomplete: false,
        lines: [
          {
            order: SALE_BIG,
            item: 'MLM101',
            variation: '1',
            sku: 'BAMBU-1',
            classification: 'engraving',
            reason: 'variant',
            quantity: '20',
            rule: RULE_UUID,
            version: 2,
            review: false,
            candidates: [{ id: RULE_UUID, version: 2 }],
          },
          {
            order: SALE_PACK_SIBLING,
            item: 'MLM109',
            variation: null,
            sku: null,
            classification: 'unknown',
            reason: 'unconfigured',
            quantity: '9007199254740993125',
            rule: null,
            version: null,
            review: true,
            candidates: [],
          },
        ],
        summary: {
          engraving: '20',
          standard: '0',
          unknown: '9007199254740993125',
          ambiguous: '0',
          units: '9007199254740993145',
          lineCount: 2,
        },
      },
      records: [VALID_DECISION],
      sends: [VALID_SEND],
    },
    {
      request: REQ_UUID_2,
      evaluation: {
        evaluated: '2026-12-14T14:30:00.000Z',
        review: false,
        incomplete: true,
        lines: [],
        summary: {
          engraving: '0',
          standard: '0',
          unknown: '0',
          ambiguous: '0',
          units: null,
          lineCount: 0,
        },
      },
      records: [],
      sends: [],
    },
  ],
};

describe('Contrato v13 Personalización e historial (POST /api/admin/catalog)', () => {
  it('valida parámetros pasivos y conserva href de regreso sin open redirect', () => {
    expect(isValidOrderPersonalizationSaleId(SALE_BIG)).toBe(true);
    expect(isValidOrderPersonalizationSaleId('0')).toBe(false);
    expect(isValidOrderPersonalizationSaleId('abc')).toBe(false);

    expect(buildOrderPersonalizationCommand(SALE_BIG, 2, 10)).toEqual({
      ok: true,
      command: { op: 'orderPersonalization', sale: SALE_BIG, page: 2, size: 10 },
    });
    expect(buildOrderPersonalizationCommand('0', 1, 10).ok).toBe(false);
    expect(buildOrderPersonalizationCommand(SALE_BIG, 1, 99)).toEqual({
      ok: true,
      command: { op: 'orderPersonalization', sale: SALE_BIG, page: 1, size: 10 },
    });

    expect(buildDecisionReadCommand('decisionCurrent', REQ_UUID)).toEqual({
      ok: true,
      command: { op: 'decisionCurrent', request: REQ_UUID },
    });
    expect(buildDecisionReadCommand('decisionHistory', 'invalido').ok).toBe(false);
    expect(buildSendHistoryCommand(SEND_UUID)).toEqual({
      ok: true,
      command: { op: 'sendHistory', id: SEND_UUID },
    });
    expect(buildSendHistoryCommand('bad-id').ok).toBe(false);

    const href = buildContractDetailHref(SALE_BIG, 'fuente=contrato&status=paid&offset=10');
    const url = new URL(`https://example.invalid${href}`);
    expect(parseSafeContractReturnHref(url.searchParams.get('volver'))).toBe(
      '/pedidos?fuente=contrato&offset=10&status=paid',
    );
    expect(parseSafeContractReturnHref('https://evil.test/steal')).toBe('/pedidos?fuente=contrato');
  });

  it('decodifica LocalOrderHistory multipágina preservando cadenas grandes y bloquea anomalías', () => {
    const decoded = decodeOrderPersonalizationPayloadText(
      JSON.stringify(VALID_ORDER_HISTORY),
      SALE_BIG,
    );
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.data.sale).toBe(SALE_BIG);
      expect(decoded.data.total).toBe(25);
      expect(decoded.data.requests).toHaveLength(2);
      expect(decoded.data.requests[0].evaluation.summary.units).toBe('9007199254740993145');
      expect(decoded.data.requests[1].evaluation.summary.units).toBeNull();
    }

    const wrongSale = decodeOrderPersonalizationPayloadText(
      JSON.stringify({ ...VALID_ORDER_HISTORY, sale: SALE_PACK_SIBLING }),
      SALE_BIG,
    );
    expect(wrongSale.ok).toBe(false);

    const commercialTrue = decodeOrderPersonalizationPayloadText(
      JSON.stringify({ ...VALID_ORDER_HISTORY, commercial: true }),
      SALE_BIG,
    );
    expect(commercialTrue.ok).toBe(false);

    const autoAllowed = decodeOrderPersonalizationPayloadText(
      JSON.stringify({ ...VALID_ORDER_HISTORY, automationAllowed: true }),
      SALE_BIG,
    );
    expect(autoAllowed.ok).toBe(false);

    const badJson = decodeOrderPersonalizationPayloadText('{invalid', SALE_BIG);
    expect(badJson.ok).toBe(false);

    const decListOk = decodeDecisionRecordsPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        records: [VALID_DECISION],
      }),
    );
    expect(decListOk.ok).toBe(true);

    const sendOk = decodeSendHistoryPayloadText(JSON.stringify(VALID_SEND));
    expect(sendOk.ok).toBe(true);
  });

  it('oculta borradores vencidos o invalidados conservadoramente sin reconstrucción', () => {
    const validTime = Date.parse('2026-12-14T15:02:00.000Z');
    const activeRes = resolveDecisionDraftPresentation(VALID_DECISION, validTime);
    expect(activeRes.isAvailable).toBe(true);
    expect(activeRes.draftText).toBe(VALID_DECISION.draft);
    expect(activeRes.validityStatus).toBe('valid_window');

    // Aunque el wire todavía incluya texto, si el reloj local alcanzó `expires` debe ocultarse
    const expiredTime = Date.parse('2026-12-14T15:05:00.000Z');
    const expiredRes = resolveDecisionDraftPresentation(VALID_DECISION, expiredTime);
    expect(expiredRes.isAvailable).toBe(false);
    expect(expiredRes.draftText).toBeNull();
    expect(expiredRes.fallbackText).toBe('Borrador no disponible');
    expect(expiredRes.validityStatus).toBe('expired');

    const invalidatedRes = resolveDecisionDraftPresentation(
      { ...VALID_DECISION, invalidated: '2026-12-14T15:01:00.000Z', draft: null },
      validTime,
    );
    expect(invalidatedRes.isAvailable).toBe(false);
    expect(invalidatedRes.validityStatus).toBe('invalidated');

    const staleRes = resolveDecisionDraftPresentation(
      { ...VALID_DECISION, state: 'STALE', draft: null },
      validTime,
    );
    expect(staleRes.isAvailable).toBe(false);
    expect(staleRes.validityStatus).toBe('stale');
  });

  it('presenta todos los estados de decisión, envío, clasificación y motivos en español', () => {
    const decisionStates = [
      'WAITING_PAYMENT',
      'CANCELLED',
      'NOT_REQUIRED',
      'WAITING_DATA',
      'WAITING_CONVERSATION',
      'MANUAL_REVIEW',
      'ALREADY_REQUESTED',
      'ALREADY_PROVIDED',
      'DRAFT_READY',
      'BLOCKED',
      'STALE',
    ] as const;
    for (const s of decisionStates) {
      const pres = getDecisionStatusPresentation(s);
      expect(pres.isUnknown).toBe(false);
      expect(pres.label.length).toBeGreaterThan(2);
    }

    const sendStates = [
      'PREPARED',
      'QUEUED',
      'RESERVED',
      'VALIDATING',
      'SENDING',
      'ACCEPTED',
      'CONFIRMED',
      'REJECTED',
      'UNCERTAIN',
      'BLOCKED',
      'CANCELLED',
      'STALE',
      'MANUAL_REVIEW',
    ] as const;
    for (const s of sendStates) {
      const pres = getSendStatusPresentation(s);
      expect(pres.isUnknown).toBe(false);
      expect(pres.label.length).toBeGreaterThan(2);
    }
    expect(getSendStatusPresentation('UNCERTAIN').label).toBe('Resultado incierto');
    expect(getSendStatusPresentation('CONFIRMED').label).toBe('Confirmada en ensayo privado');
    expect(getEvaluationClassificationPresentation('engraving').label).toBe('Con grabado');
    expect(getEvaluationClassificationPresentation('unknown').label).toBe('Desconocida');
    expect(formatPersonalizationReason('lost_after_arm')).toContain('Sin respuesta concluyente');
    expect(formatPersonalizationReason('<script>x</script>')).not.toContain('<');
  });

  it('clasifica errores HTTP 400/401/403/404/409/413/503 y red enviando solo operaciones pasivas', async () => {
    const sentOps: string[] = [];
    for (const status of [400, 401, 403, 404, 409, 413, 503]) {
      const mockFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? '{}'));
        sentOps.push(body.op);
        return new Response(JSON.stringify({ status }), { status });
      }) as unknown as typeof fetch;

      const res = await postOrderPersonalization(SALE_BIG, 1, 10, undefined, mockFetch);
      expect(res.ok).toBe(false);
      if (!res.ok && 'error' in res) {
        expect(res.error.statusCode).toBe(status);
        expect(res.error.securityBarrier).toBe(status === 401 || status === 403);
        expect(res.error.needsLogin).toBe(status === 401);
      }
    }

    const netFetch = vi.fn(async () => {
      throw new TypeError('network down');
    }) as unknown as typeof fetch;
    const decErr = await postDecisionRead('decisionCurrent', REQ_UUID, undefined, netFetch);
    expect(decErr.ok).toBe(false);
    const sendErr = await postSendHistory(SEND_UUID, undefined, netFetch);
    expect(sendErr.ok).toBe(false);

    expect(sentOps.every((op) => op === 'orderPersonalization')).toBe(true);
    // Cero llamadas fetch ante parámetros locales inválidos
    const zeroFetch = vi.fn() as unknown as typeof fetch;
    const localInvalid = await postOrderPersonalization('abc', 1, 10, undefined, zeroFetch);
    expect(localInvalid.ok).toBe(false);
    expect(zeroFetch).not.toHaveBeenCalled();
  });
});
