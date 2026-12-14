import { describe, expect, it, vi } from 'vitest';
import type { LocalTemplate } from '@lumaes/contracts';
import { parseSafeCatalogTab } from './catalog-contract';
import {
  buildTemplateCreateCommand,
  buildTemplatePreviewCommand,
  buildTemplateReviseCommand,
  buildTemplateToggleCommand,
  countCodePoints,
  decodeTemplateDetailPayloadText,
  decodeTemplateListPayloadText,
  decodeTemplatePreviewPayloadText,
  insertTemplateVariableOnce,
  postTemplateCreate,
  postTemplateList,
  validateTemplateBody,
} from './template-contract';

const SERIES_UUID = '11111111-1111-4111-8111-111111111101';
const REV_UUID = '22222222-2222-4222-8222-222222222101';
const PRODUCT_UUID = '33333333-3333-4333-8333-333333333101';
const ACTOR_UUID = '44444444-4444-4444-8444-444444444401';

const SAMPLE_TEMPLATE: LocalTemplate = {
  id: REV_UUID,
  series: SERIES_UUID,
  name: 'Grabado general',
  body: 'Hola, comparte los datos de {productos}.',
  ceiling: 320,
  version: 5,
  active: true,
  created: '2026-12-14T10:00:00.000Z',
  actor: ACTOR_UUID,
  reason: 'Activación inicial',
  action: 'activate',
  purpose: 'engraving',
  variables: ['productos'],
  required: ['productos'],
};

describe('Contrato v12 Plantillas de mensajes (POST /api/admin/catalog)', () => {
  it('resuelve pestañas de Productos preservando v11 predeterminado, v04 profundo y vista plantillas', () => {
    expect(parseSafeCatalogTab(() => null, true)).toBe('contract');
    expect(
      parseSafeCatalogTab(
        (k) => (k === 'fuente' ? 'contrato' : k === 'vista' ? 'plantillas' : null),
        true,
      ),
    ).toBe('templates');
    expect(parseSafeCatalogTab((k) => (k === 'vista' ? 'plantillas' : null), true)).toBe('templates');
    expect(parseSafeCatalogTab((k) => (k === 'vista' ? 'plantillas' : null), false)).toBe('lab');
    expect(parseSafeCatalogTab((k) => (k === 'personalization' ? 'custom' : null), true)).toBe('lab');
  });

  it('valida {productos} único, texto plano, puntos de código y límites sin truncar', () => {
    expect(validateTemplateBody('', 320).ok).toBe(false);
    expect(validateTemplateBody('Hola, comparte tu texto.', 320).ok).toBe(false);
    expect(validateTemplateBody('Para {productos} y {productos}.', 320).ok).toBe(false);
    expect(validateTemplateBody('Para {productos} y {cliente}.', 320).ok).toBe(false);
    expect(validateTemplateBody('<b>Hola</b> {productos}.', 320).ok).toBe(false);
    expect(validateTemplateBody('Hola {productos}\nSiguiente línea.', 320).ok).toBe(false);

    const overCeiling = `Hola {productos} ${'a'.repeat(50)}`;
    expect(countCodePoints(overCeiling)).toBeGreaterThan(50);
    expect(validateTemplateBody(overCeiling, 50).ok).toBe(false);

    const valid = validateTemplateBody('Hola, indica los datos de {productos}.', 320);
    expect(valid.ok).toBe(true);

    const ins1 = insertTemplateVariableOnce('Hola, indica ', 13, 13);
    expect(ins1).toEqual({ body: 'Hola, indica {productos}', inserted: true, alreadyPresent: false });
    const ins2 = insertTemplateVariableOnce(ins1.body, 0, 0);
    expect(ins2).toEqual({ body: ins1.body, inserted: false, alreadyPresent: true });
  });

  it('construye comandos tipados y rechaza expected negativo, ceiling > 350, líneas > 20 y > 4096 B UTF-8', () => {
    expect(
      buildTemplateCreateCommand({
        expected: 0,
        name: 'Solicitud base',
        body: 'Indica los nombres de {productos}.',
        ceiling: 320,
        reason: 'Alta inicial',
      }),
    ).toEqual({
      ok: true,
      command: {
        op: 'templateCreate',
        expected: 0,
        name: 'Solicitud base',
        body: 'Indica los nombres de {productos}.',
        ceiling: 320,
        reason: 'Alta inicial',
      },
    });

    expect(
      buildTemplateCreateCommand({
        expected: 0,
        name: 'Solicitud base',
        body: 'Indica los nombres de {productos}.',
        ceiling: 351,
        reason: 'Techo fuera de rango',
      }).ok,
    ).toBe(false);

    expect(
      buildTemplateReviseCommand({
        expected: -1,
        id: REV_UUID,
        name: 'Grabado',
        body: 'Indica {productos}.',
        ceiling: 320,
        reason: 'Cambio',
      }).ok,
    ).toBe(false);

    expect(
      buildTemplateToggleCommand({
        op: 'templateActivate',
        expected: 2,
        id: REV_UUID,
        reason: 'Activar revision',
      }),
    ).toEqual({
      ok: true,
      command: {
        op: 'templateActivate',
        expected: 2,
        id: REV_UUID,
        reason: 'Activar revision',
      },
    });

    const tooManyLines = Array.from({ length: 21 }, () => ({
      product: PRODUCT_UUID,
      quantity: '1',
    }));
    expect(buildTemplatePreviewCommand({ id: REV_UUID, lines: tooManyLines }).ok).toBe(false);
    expect(
      buildTemplatePreviewCommand({
        id: REV_UUID,
        lines: [{ product: PRODUCT_UUID, quantity: '0' }],
      }).ok,
    ).toBe(false);
  });

  it('decodifica LocalTemplates, detalle y LocalPreview verificando invariantes de seguridad', () => {
    const listOk = decodeTemplateListPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        environment: 'testing',
        head: 5,
        current: REV_UUID,
        page: 1,
        size: 20,
        total: 1,
        rows: [SAMPLE_TEMPLATE],
      }),
    );
    expect(listOk.ok).toBe(true);

    const listBadFlags = decodeTemplateListPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: true,
        automationAllowed: false,
        head: 5,
        current: null,
        page: 1,
        size: 20,
        total: 0,
        rows: [],
      }),
    );
    expect(listBadFlags.ok).toBe(false);

    const detailOk = decodeTemplateDetailPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        head: 5,
        current: REV_UUID,
        row: SAMPLE_TEMPLATE,
        history: [SAMPLE_TEMPLATE],
      }),
    );
    expect(detailOk.ok).toBe(true);

    const previewTooLong = decodeTemplatePreviewPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        text: null,
        length: null,
        limit: 40,
        variables: ['productos'],
        instructions: [],
        warnings: ['standard'],
        errors: ['invalid_or_too_long'],
      }),
    );
    expect(previewTooLong.ok).toBe(true);
  });

  it('clasifica errores HTTP 400/401/403/404/409/413/503 y bloquea envíos > 4096 bytes sin llamar fetch', async () => {
    for (const [status, kind, barrier, isConflict] of [
      [400, 'parameters', false, false],
      [401, 'unauthenticated', true, false],
      [403, 'forbidden', true, false],
      [404, 'not_found', false, false],
      [409, 'conflict', false, true],
      [413, 'payload_too_large', false, false],
      [503, 'unavailable', false, false],
    ] as const) {
      const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status }), { status }));
      const res = await postTemplateList(1, 20, undefined, fetchMock as unknown as typeof fetch);
      expect(res.ok).toBe(false);
      if (!res.ok && 'error' in res) {
        expect(res.error.kind).toBe(kind);
        expect(res.error.securityBarrier).toBe(barrier);
        expect(res.error.isConflict).toBe(isConflict);
      }
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/admin/catalog',
        expect.objectContaining({
          method: 'POST',
          cache: 'no-store',
          credentials: 'same-origin',
        }),
      );
    }

    const neverFetch = vi.fn();
    const hugeRes = await postTemplateCreate(
      {
        op: 'templateCreate',
        expected: 0,
        name: 'N',
        body: `Hola {productos} ${'a'.repeat(4100)}`,
        ceiling: 320,
        reason: 'Prueba de tamano',
      },
      neverFetch as unknown as typeof fetch,
    );
    expect(hugeRes.ok).toBe(false);
    if (!hugeRes.ok && 'error' in hugeRes) {
      expect(hugeRes.error.kind).toBe('payload_too_large');
    }
    expect(neverFetch).not.toHaveBeenCalled();
  });
});
