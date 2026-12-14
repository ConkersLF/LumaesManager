import { describe, expect, it, vi } from 'vitest';
import type { LocalProducts, LocalRule } from '@lumaes/contracts';
import {
  buildCatalogPageCommand,
  buildCatalogReviseCommand,
  buildPreviewCommand,
  decodeLocalProductsPayloadText,
  DEFAULT_CATALOG_FILTERS,
  generateCatalogRequestUuid,
  parseSafeCatalogTab,
  postCatalogPage,
  postCatalogRevise,
  resolveRowHistoryContext,
} from './catalog-contract';

const PRODUCT_BASE_UUID = '11111111-1111-4111-8111-111111111101';
const PRODUCT_VAR_UUID = '22222222-2222-4222-8222-222222222107';
const RULE_BASE_UUID = '33333333-3333-4333-8333-333333333301';
const ACTOR_UUID = '44444444-4444-4444-8444-444444444401';
const REQUEST_UUID = '55555555-5555-4555-8555-555555555501';

const BASE_RULE: LocalRule = {
  id: RULE_BASE_UUID,
  product: PRODUCT_BASE_UUID,
  version: 1,
  slot: 1,
  active: true,
  current: true,
  kind: 'standard',
  design: null,
  instructions: null,
  additional: false,
  template: null,
  fallback: true,
  unknownVariants: false,
  actor: ACTOR_UUID,
  reason: 'Fixture F11.1 v1',
  created: '2026-12-13T12:00:00.000Z',
  effective: '2026-12-13T12:00:00.000Z',
};

const INHERITED_ROW: LocalProducts['products'][number] = {
  id: PRODUCT_VAR_UUID,
  item: 'MLM101',
  variation: '7',
  sku: 'BAMBU-7',
  name: 'Lapiceros de bambú',
  version: 1,
  state: 'inherited',
  resolved: {
    classification: 'standard',
    reason: 'publication',
    quantity: '1',
    rule: RULE_BASE_UUID,
    version: 1,
    review: false,
    candidates: [],
  },
};

const BASE_ROW: LocalProducts['products'][number] = {
  id: PRODUCT_BASE_UUID,
  item: 'MLM101',
  variation: '',
  sku: null,
  name: 'Lapiceros de bambú',
  version: 1,
  state: 'active',
  resolved: {
    classification: 'unknown',
    reason: 'missing_variant',
    quantity: '1',
    rule: RULE_BASE_UUID,
    version: 1,
    review: true,
    candidates: [],
  },
};

describe('Contrato v11 Catálogo comercial (POST /api/admin/catalog)', () => {
  it('resuelve fuente por defecto según autorización y preserva enlaces profundos v04', () => {
    const emptyPick = () => null;
    expect(parseSafeCatalogTab(emptyPick, true)).toBe('contract');
    expect(parseSafeCatalogTab(emptyPick, false)).toBe('lab');
    expect(parseSafeCatalogTab((k) => (k === 'fuente' ? 'laboratorio' : null), true)).toBe('lab');
    expect(parseSafeCatalogTab((k) => (k === 'fuente' ? 'contrato' : null), false)).toBe('lab');
    expect(
      parseSafeCatalogTab((k) => (k === 'personalization' ? 'custom' : null), true),
    ).toBe('lab');
  });

  it('construye comandos catalogPage sin filtros vacíos y decodifica respuestas tolerando campos de servidor', () => {
    const cmdAll = buildCatalogPageCommand(DEFAULT_CATALOG_FILTERS);
    expect(cmdAll).toEqual({
      op: 'catalogPage',
      page: 1,
      size: 10,
      sort: 'item',
      direction: 'asc',
    });

    const cmdFiltered = buildCatalogPageCommand({
      search: '  BAMBU-1 ',
      classification: 'engraving',
      configuration: 'active',
      sort: 'sku',
      direction: 'desc',
      page: 2,
      size: 20,
    });
    expect(cmdFiltered).toEqual({
      op: 'catalogPage',
      page: 2,
      size: 20,
      sort: 'sku',
      direction: 'desc',
      search: 'BAMBU-1',
      classification: 'engraving',
      configuration: 'active',
    });

    // El backend agrega created/updated en producto y evaluated/automationAllowed en resolved.
    const validServerPayload = JSON.stringify({
      source: 'contract',
      commercial: false,
      automationAllowed: false,
      page: 1,
      size: 10,
      total: 1,
      products: [
        {
          ...INHERITED_ROW,
          created: '2026-12-13T12:00:00.000Z',
          updated: '2026-12-13T12:00:00.000Z',
          resolved: {
            ...INHERITED_ROW.resolved,
            evaluated: '2026-12-13T12:00:00.000Z',
            automationAllowed: false,
          },
        },
      ],
      history: [BASE_RULE],
      conflicts: [],
      pending: [],
    });
    const decoded = decodeLocalProductsPayloadText(validServerPayload);
    expect(decoded.ok).toBe(true);

    const brokenCommercial = decodeLocalProductsPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: true,
        automationAllowed: false,
        page: 1,
        size: 10,
        total: 0,
        products: [],
        history: [],
        conflicts: [],
        pending: [],
      }),
    );
    expect(brokenCommercial.ok).toBe(false);
    if (!brokenCommercial.ok) {
      expect(brokenCommercial.error.securityBarrier).toBe(true);
    }
  });

  it('distingue historial propio vs regla heredada y protege expected + unknownVariants + slot 2', () => {
    // Una fila heredada no tiene historial propio (expected = 0, no la versión heredada de la base).
    const inheritedCtx = resolveRowHistoryContext(INHERITED_ROW, [BASE_RULE]);
    expect(inheritedCtx.ownHistory).toHaveLength(0);
    expect(inheritedCtx.slotsPresent).toEqual([1]);
    expect(inheritedCtx.latestBySlot[1]).toBeNull();
    expect(inheritedCtx.appliedRule?.id).toBe(RULE_BASE_UUID);

    // No permite crear slot 2 inexistente
    const forbidSlot2 = buildCatalogReviseCommand({
      row: INHERITED_ROW,
      slot: 2,
      expected: 0,
      request: REQUEST_UUID,
      kind: 'standard',
      active: true,
      unknownVariants: false,
      design: 'name',
      additional: false,
      instructions: '',
      template: '',
      reason: 'Intento slot 2',
      slot2Exists: false,
    });
    expect(forbidSlot2.ok).toBe(false);

    // En modo standard limpia design/additional/instructions/template y en variante fuerza unknownVariants=false
    const validVariantStandard = buildCatalogReviseCommand({
      row: INHERITED_ROW,
      slot: 1,
      expected: 0,
      request: REQUEST_UUID,
      kind: 'standard',
      active: true,
      unknownVariants: true, // intentado en variante -> se fuerza a false
      design: 'logo',
      additional: true,
      instructions: 'Texto de prueba',
      template: 'Plantilla X',
      reason: 'Cambio a estandar',
      slot2Exists: false,
    });
    expect(validVariantStandard.ok).toBe(true);
    if (validVariantStandard.ok) {
      expect(validVariantStandard.command.unknownVariants).toBe(false);
      expect(validVariantStandard.command.design).toBeNull();
      expect(validVariantStandard.command.additional).toBe(false);
      expect(validVariantStandard.command.instructions).toBeNull();
      expect(validVariantStandard.command.template).toBeNull();
    }

    // En fila base sí respeta unknownVariants=true
    const validBase = buildCatalogReviseCommand({
      row: BASE_ROW,
      slot: 1,
      expected: 1,
      request: REQUEST_UUID,
      kind: 'standard',
      active: true,
      unknownVariants: true,
      design: 'name',
      additional: false,
      instructions: '',
      template: '',
      reason: 'Permitir variantes nuevas',
      slot2Exists: false,
    });
    expect(validBase.ok).toBe(true);
    if (validBase.ok) {
      expect(validBase.command.unknownVariants).toBe(true);
    }

    // Motivo inválido (signos fuera de [\p{L}\d .,_-]) o vacío falla antes de enviar
    const badReason = buildCatalogReviseCommand({
      row: BASE_ROW,
      slot: 1,
      expected: 1,
      request: REQUEST_UUID,
      kind: 'standard',
      active: false,
      unknownVariants: false,
      design: 'name',
      additional: false,
      instructions: '',
      template: '',
      reason: 'Error!;',
      slot2Exists: false,
    });
    expect(badReason.ok).toBe(false);
  });

  it('valida previsualización y clasifica errores HTTP 400, 401, 403, 404, 409, 413 y 503', async () => {
    expect(
      buildPreviewCommand({ item: 'MLM101', variationText: '', skuText: '', quantityText: '20' }),
    ).toEqual({
      ok: true,
      command: { op: 'preview', item: 'MLM101', variation: null, sku: null, quantity: '20' },
    });
    expect(
      buildPreviewCommand({ item: 'MLM101', variationText: '99', skuText: '', quantityText: '0' }).ok,
    ).toBe(false);
    expect(
      buildPreviewCommand({ item: 'MLM101', variationText: 'abc', skuText: '', quantityText: '1' }).ok,
    ).toBe(false);

    for (const [status, kind, barrier, isConflict] of [
      [400, 'parameters', false, false],
      [401, 'unauthenticated', true, false],
      [403, 'forbidden', true, false],
      [404, 'not_found', false, false],
      [409, 'conflict', false, true],
      [413, 'payload_too_large', false, false],
      [503, 'unavailable', false, false],
    ] as const) {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status }), { status }),
      );
      const res = await postCatalogPage(
        DEFAULT_CATALOG_FILTERS,
        undefined,
        fetchMock as unknown as typeof fetch,
      );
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

    // Revise rechazado localmente si excede 4096 bytes sin disparar red
    const longMock = vi.fn();
    const oversizedRes = await postCatalogRevise(
      {
        op: 'revise',
        request: REQUEST_UUID,
        product: PRODUCT_BASE_UUID,
        slot: 1,
        expected: 1,
        kind: 'engraving',
        active: true,
        unknownVariants: false,
        design: 'name',
        additional: true,
        instructions: 'a'.repeat(4200),
        template: null,
        reason: 'Prueba',
      },
      longMock as unknown as typeof fetch,
    );
    expect(oversizedRes.ok).toBe(false);
    if (!oversizedRes.ok && 'error' in oversizedRes) {
      expect(oversizedRes.error.kind).toBe('payload_too_large');
    }
    expect(longMock).not.toHaveBeenCalled();
  });

  it('genera UUIDv4 idempotentes únicos aun cuando crypto.randomUUID no está disponible', () => {
    const cryptoSpy = vi.spyOn(globalThis, 'crypto', 'get').mockReturnValue({
      getRandomValues: (arr: Uint8Array) => {
        for (let i = 0; i < arr.length; i += 1) {
          arr[i] = (i * 17 + Math.floor(Math.random() * 255)) & 0xff;
        }
        return arr;
      },
    } as unknown as Crypto);

    try {
      const a = generateCatalogRequestUuid();
      const b = generateCatalogRequestUuid();
      expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(b).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(a).not.toBe('00000000-0000-4000-8000-000000000000');
      expect(a).not.toBe(b);
    } finally {
      cryptoSpy.mockRestore();
    }
  });
});
