import type { LabListingRule } from './contracts';

export type PersonalizationRuleFilter =
  | 'all'
  | 'custom'
  | 'standard'
  | 'undetermined';

export type GuideRuleFilter = 'all' | 'with' | 'without';

export type RuleKpiKey = 'all' | 'custom' | 'standard' | 'missing';

export interface RuleFilterState {
  q: string;
  personalization: PersonalizationRuleFilter;
  guide: GuideRuleFilter;
}

export type RuleChipKey = 'q' | 'personalization' | 'guide';

export interface ActiveRuleChip {
  key: RuleChipKey;
  label: string;
}

export type RulePersonalizationKind = 'personalized' | 'standard' | 'undetermined';

export interface RuleGuideAttachment {
  id: string;
  filename: string;
  mimeType: 'image/png';
  guidePath: string;
}

export interface RuleClassification {
  kind: RulePersonalizationKind;
  totalVariants: number;
  personalizedVariants: number;
  standardVariants: number;
  hasGuide: boolean;
  missingGuide: boolean;
  variantsList: Array<{ key: string; personalized: boolean }>;
  guideAttachment: RuleGuideAttachment | null;
}

export interface RuleKpiSummary {
  total: number;
  personalized: number;
  standard: number;
  missingGuide: number;
  undetermined: number;
}

export function normalizeRuleSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function dedupeListingRules(
  rules: readonly LabListingRule[],
): LabListingRule[] {
  const seen = new Set<string>();
  const unique: LabListingRule[] = [];
  for (const rule of rules) {
    if (!rule || typeof rule.id !== 'string') continue;
    if (seen.has(rule.id)) continue;
    seen.add(rule.id);
    unique.push(rule);
  }
  return unique;
}

export function classifyRule(rule: LabListingRule): RuleClassification {
  const rawVariants =
    rule.variants && typeof rule.variants === 'object' ? rule.variants : {};
  const variantsList: Array<{ key: string; personalized: boolean }> = [];

  for (const [key, value] of Object.entries(rawVariants)) {
    if (typeof value === 'boolean') {
      variantsList.push({ key, personalized: value });
    }
  }

  const totalVariants = variantsList.length;
  const personalizedVariants = variantsList.filter((v) => v.personalized).length;
  const standardVariants = totalVariants - personalizedVariants;

  const kind: RulePersonalizationKind =
    totalVariants === 0
      ? 'undetermined'
      : personalizedVariants > 0
        ? 'personalized'
        : 'standard';

  const guideId = typeof rule.guide === 'string' ? rule.guide.trim() : '';
  const hasGuide = guideId.length > 0;
  const missingGuide = kind === 'personalized' && !hasGuide;

  const guideAttachment: RuleGuideAttachment | null = hasGuide
    ? {
        id: guideId,
        filename: `${guideId}.png`,
        mimeType: 'image/png',
        guidePath: `/api/v1/lab/guides/${encodeURIComponent(guideId)}`,
      }
    : null;

  return {
    kind,
    totalVariants,
    personalizedVariants,
    standardVariants,
    hasGuide,
    missingGuide,
    variantsList,
    guideAttachment,
  };
}

export function computeRuleKpis(rules: readonly LabListingRule[]): RuleKpiSummary {
  let personalized = 0;
  let standard = 0;
  let missingGuide = 0;
  let undetermined = 0;

  for (const rule of rules) {
    const meta = classifyRule(rule);
    if (meta.kind === 'personalized') personalized += 1;
    else if (meta.kind === 'standard') standard += 1;
    else undetermined += 1;

    if (meta.missingGuide) missingGuide += 1;
  }

  return {
    total: rules.length,
    personalized,
    standard,
    missingGuide,
    undetermined,
  };
}

export function matchesRuleFilters(
  rule: LabListingRule,
  filters: RuleFilterState,
): boolean {
  const meta = classifyRule(rule);

  if (filters.personalization === 'custom' && meta.kind !== 'personalized') {
    return false;
  }
  if (filters.personalization === 'standard' && meta.kind !== 'standard') {
    return false;
  }
  if (
    filters.personalization === 'undetermined' &&
    meta.kind !== 'undetermined'
  ) {
    return false;
  }

  if (filters.guide === 'with' && !meta.hasGuide) {
    return false;
  }
  if (filters.guide === 'without' && meta.hasGuide) {
    return false;
  }

  const trimmedQuery = filters.q.trim();
  if (trimmedQuery) {
    const needle = normalizeRuleSearchText(trimmedQuery);
    const haystackParts = [
      rule.name,
      rule.id,
      rule.sku,
      ...meta.variantsList.map((v) => v.key),
    ];
    const haystack = normalizeRuleSearchText(haystackParts.join(' '));
    if (!haystack.includes(needle)) {
      return false;
    }
  }

  return true;
}

export function filterRules(
  rules: readonly LabListingRule[],
  filters: RuleFilterState,
): LabListingRule[] {
  return rules.filter((rule) => matchesRuleFilters(rule, filters));
}

export function inferActiveRuleKpi(
  filters: Pick<RuleFilterState, 'personalization' | 'guide'>,
): RuleKpiKey | null {
  if (filters.personalization === 'all' && filters.guide === 'all') {
    return 'all';
  }
  if (filters.personalization === 'custom' && filters.guide === 'all') {
    return 'custom';
  }
  if (filters.personalization === 'standard' && filters.guide === 'all') {
    return 'standard';
  }
  if (filters.personalization === 'custom' && filters.guide === 'without') {
    return 'missing';
  }
  return null;
}

export function filtersForRuleKpi(
  kpi: RuleKpiKey,
  currentQ: string,
): RuleFilterState {
  switch (kpi) {
    case 'all':
      return { q: currentQ, personalization: 'all', guide: 'all' };
    case 'custom':
      return { q: currentQ, personalization: 'custom', guide: 'all' };
    case 'standard':
      return { q: currentQ, personalization: 'standard', guide: 'all' };
    case 'missing':
      return { q: currentQ, personalization: 'custom', guide: 'without' };
  }
}

export function buildRuleFilterChips(
  filters: RuleFilterState,
): ActiveRuleChip[] {
  const chips: ActiveRuleChip[] = [];
  const trimmedQ = filters.q.trim();
  if (trimmedQ) {
    chips.push({ key: 'q', label: `Búsqueda: ${trimmedQ}` });
  }
  if (filters.personalization === 'custom') {
    chips.push({ key: 'personalization', label: 'Personalización: Con grabado' });
  } else if (filters.personalization === 'standard') {
    chips.push({ key: 'personalization', label: 'Personalización: Estándar' });
  } else if (filters.personalization === 'undetermined') {
    chips.push({
      key: 'personalization',
      label: 'Personalización: Sin determinar',
    });
  }
  if (filters.guide === 'with') {
    chips.push({ key: 'guide', label: 'Guías: Con guía' });
  } else if (filters.guide === 'without') {
    chips.push({ key: 'guide', label: 'Guías: Sin guía' });
  }
  return chips;
}

export function patchForRemovedRuleChip(
  key: RuleChipKey,
): Partial<RuleFilterState> {
  switch (key) {
    case 'q':
      return { q: '' };
    case 'personalization':
      return { personalization: 'all' };
    case 'guide':
      return { guide: 'all' };
  }
}

export function parsePersonalizationRuleParam(
  raw: string | null | undefined,
): PersonalizationRuleFilter {
  if (raw === 'custom' || raw === 'standard' || raw === 'undetermined') {
    return raw;
  }
  return 'all';
}

export function parseGuideRuleParam(
  raw: string | null | undefined,
): GuideRuleFilter {
  if (raw === 'with' || raw === 'without') {
    return raw;
  }
  return 'all';
}

export function buildProductsQueryString(
  filters: RuleFilterState,
  selectedId: string | null,
): string {
  const sp = new URLSearchParams();
  if (filters.q.trim()) sp.set('q', filters.q.trim());
  if (filters.personalization !== 'all') {
    sp.set('personalization', filters.personalization);
  }
  if (filters.guide !== 'all') {
    sp.set('guide', filters.guide);
  }
  if (selectedId) sp.set('selected', selectedId);
  return sp.toString();
}
