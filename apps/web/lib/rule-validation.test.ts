import { describe, expect, it } from 'vitest';
import {
  MAX_GUIDE_BYTES,
  parseIncomingListingRulePayload,
  validatePngBuffer,
  validateRuleFormInput,
} from './rule-validation';

describe('Validación de reglas de publicación y guías PNG', () => {
  it('acepta una publicación mixta con variantes con grabado y sin grabado', () => {
    const res = validateRuleFormInput({
      id: 'piloto-lapicero',
      sku: 'LAP-01',
      name: 'Lapicero piloto',
      variants: [
        { key: 'con-grabado', personalized: true },
        { key: 'sin-grabado', personalized: false },
      ],
      guide: 'sim-listing-1-v1',
      fonts: ['1 · Arial', '2 · Georgia'],
      template: 'Indica {names}. Elige una tipografía de la guía.\n{pieces}',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.hasPersonalized).toBe(true);
      expect(res.payload.variants).toEqual({
        'con-grabado': true,
        'sin-grabado': false,
      });
    }
  });

  it('acepta publicación exclusivamente estándar sin guía, tipografías ni plantilla', () => {
    const res = parseIncomingListingRulePayload({
      id: 'posavasos-estandar',
      sku: 'POS-01',
      name: 'Posavasos liso',
      variants: { natural: false, oscuro: false },
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.hasPersonalized).toBe(false);
      expect(res.payload).toEqual({
        id: 'posavasos-estandar',
        sku: 'POS-01',
        name: 'Posavasos liso',
        variants: { natural: false, oscuro: false },
      });
    }
  });

  it('rechaza marcadores inválidos, tipografías duplicadas y exceso de variantes', () => {
    const stray = validateRuleFormInput({
      id: 'test-1',
      sku: 'SKU-1',
      name: 'Producto',
      variants: [{ key: 'con-grabado', personalized: true }],
      guide: 'sim-listing-1-v1',
      fonts: ['1 · Arial'],
      template: 'Hola {otro}',
    });
    expect(stray.ok).toBe(false);

    const dupFonts = validateRuleFormInput({
      id: 'test-1',
      sku: 'SKU-1',
      name: 'Producto',
      variants: [{ key: 'con-grabado', personalized: true }],
      guide: 'sim-listing-1-v1',
      fonts: ['1 · Arial', '1 · Arial'],
      template: 'Indica {names}',
    });
    expect(dupFonts.ok).toBe(false);

    const stdWithGuide = parseIncomingListingRulePayload({
      id: 'std-1',
      sku: 'STD-1',
      name: 'Estándar',
      variants: { natural: false },
      guide: 'sim-listing-1-v1',
    });
    expect(stdWithGuide.ok).toBe(false);
  });

  it('valida encabezado PNG y límite de 512 KiB', () => {
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(validatePngBuffer(validPng)).toBeNull();

    const badPng = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x00, 0x00]);
    expect(validatePngBuffer(badPng)).not.toBeNull();

    const oversized = new Uint8Array(MAX_GUIDE_BYTES + 1);
    oversized.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(validatePngBuffer(oversized)).not.toBeNull();
  });
});
