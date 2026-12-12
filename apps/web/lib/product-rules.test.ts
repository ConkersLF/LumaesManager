import { describe, expect, it } from 'vitest';
import type { LabListingRule } from './contracts';
import {
  buildProductsQueryString,
  buildRuleFilterChips,
  classifyRule,
  computeRuleKpis,
  dedupeListingRules,
  filterRules,
  filtersForRuleKpi,
  inferActiveRuleKpi,
  patchForRemovedRuleChip,
} from './product-rules';

const MIXED_RULE: LabListingRule = {
  id: 'sim-listing-1',
  sku: 'SIM-1',
  name: 'Lapicero de bambú',
  variants: {
    natural: true,
    oscuro: true,
    'con-grabado': true,
    'sin-grabado': false,
  },
  guide: 'sim-listing-1-v1',
  template: 'Indica {names}.\n{pieces}',
  fonts: ['1 · Arial', '2 · Georgia'],
};

const STANDARD_RULE: LabListingRule = {
  id: 'sim-listing-4',
  sku: 'SIM-4',
  name: 'Posavasos de bambú',
  variants: {
    natural: false,
    'sin-grabado': false,
  },
};

const MISSING_GUIDE_RULE: LabListingRule = {
  id: 'sim-listing-pendiente',
  sku: 'SIM-1',
  name: 'Lapicero sin guía',
  variants: {
    'con-grabado': true,
    'sin-grabado': false,
  },
  guide: null,
  template: 'Indica {names}.',
  fonts: ['1 · Arial'],
};

const UNDETERMINED_RULE: LabListingRule = {
  id: 'regla-sin-variantes',
  sku: 'UNK-1',
  name: 'Artículo pendiente',
  variants: {},
};

describe('product-rules helpers', () => {
  it('deduplica por ID manteniendo precedencia y clasifica mixtas, estándar e indeterminadas', () => {
    const list = dedupeListingRules([
      MIXED_RULE,
      STANDARD_RULE,
      MISSING_GUIDE_RULE,
      UNDETERMINED_RULE,
      { ...MIXED_RULE, name: 'Duplicado ignorado' },
    ]);

    expect(list).toHaveLength(4);
    expect(classifyRule(list[0])).toMatchObject({
      kind: 'personalized',
      totalVariants: 4,
      personalizedVariants: 3,
      standardVariants: 1,
      hasGuide: true,
      missingGuide: false,
    });
    expect(classifyRule(list[1])).toMatchObject({
      kind: 'standard',
      hasGuide: false,
      missingGuide: false,
    });
    expect(classifyRule(list[2])).toMatchObject({
      kind: 'personalized',
      hasGuide: false,
      missingGuide: true,
    });
    expect(classifyRule(list[3])).toMatchObject({
      kind: 'undetermined',
      totalVariants: 0,
      missingGuide: false,
    });

    expect(computeRuleKpis(list)).toEqual({
      total: 4,
      personalized: 2,
      standard: 1,
      missingGuide: 1,
      undetermined: 1,
    });
  });

  it('filtra por búsqueda insensible a acentos/mayúsculas incluyendo variantes y combina con AND', () => {
    const list = [MIXED_RULE, STANDARD_RULE, MISSING_GUIDE_RULE, UNDETERMINED_RULE];

    expect(
      filterRules(list, { q: 'bambu', personalization: 'all', guide: 'all' }).map(
        (r) => r.id,
      ),
    ).toEqual(['sim-listing-1', 'sim-listing-4']);

    expect(
      filterRules(list, { q: 'oscuro', personalization: 'all', guide: 'all' }).map(
        (r) => r.id,
      ),
    ).toEqual(['sim-listing-1']);

    // Guías: Sin guía por sí solo incluye estándar y personalizada sin guía
    expect(
      filterRules(list, { q: '', personalization: 'all', guide: 'without' }).map(
        (r) => r.id,
      ),
    ).toEqual(['sim-listing-4', 'sim-listing-pendiente', 'regla-sin-variantes']);

    // KPI Sin guía aplica Con grabado + Sin guía (excluye estándar)
    const kpiMissing = filtersForRuleKpi('missing', 'Lapicero');
    expect(kpiMissing).toEqual({
      q: 'Lapicero',
      personalization: 'custom',
      guide: 'without',
    });
    expect(filterRules(list, kpiMissing).map((r) => r.id)).toEqual([
      'sim-listing-pendiente',
    ]);
  });

  it('sincroniza KPI activo, chips removibles y query string sin perder criterios restantes', () => {
    expect(inferActiveRuleKpi({ personalization: 'custom', guide: 'without' })).toBe(
      'missing',
    );
    expect(inferActiveRuleKpi({ personalization: 'all', guide: 'without' })).toBeNull();

    const chips = buildRuleFilterChips({
      q: 'Lapicero',
      personalization: 'custom',
      guide: 'without',
    });
    expect(chips).toEqual([
      { key: 'q', label: 'Búsqueda: Lapicero' },
      { key: 'personalization', label: 'Personalización: Con grabado' },
      { key: 'guide', label: 'Guías: Sin guía' },
    ]);

    const afterRemoveGuide = {
      q: 'Lapicero',
      personalization: 'custom' as const,
      guide: 'without' as const,
      ...patchForRemovedRuleChip('guide'),
    };
    expect(inferActiveRuleKpi(afterRemoveGuide)).toBe('custom');
    expect(buildProductsQueryString(afterRemoveGuide, 'sim-listing-1')).toBe(
      'q=Lapicero&personalization=custom&selected=sim-listing-1',
    );
  });
});
