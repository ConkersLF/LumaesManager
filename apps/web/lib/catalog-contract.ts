import type {
  CatalogClass,
  LocalCatalogCommand,
  LocalProducts,
  LocalResolution,
  LocalRule,
  RuleStatus,
} from '@lumaes/contracts';
import { sanitizeDisplayToken } from './contract-sales';
import type { StatusMeta } from './format';

export type CatalogSourceTab = 'contract' | 'templates' | 'lab';
export type CatalogCommandOpKind =
  | 'catalogPage'
  | 'preview'
  | 'revise'
  | 'templateRead'
  | 'templateWrite'
  | 'templatePreview'
  | 'personalizationRead'
  | 'automationsRead'
  | 'boardRead'
  | 'pieceRead'
  | 'pieceWrite'
  | 'pieceImport'
  | 'assessmentSave'
  | 'workRead'
  | 'workWrite';
export type EngravingDesign = 'name' | 'text' | 'logo' | 'design';
export type CatalogSortField = 'item' | 'sku' | 'name';
export type CatalogSortDirection = 'asc' | 'desc';
export type CatalogPageSize = 10 | 20 | 50;

export const CATALOG_MAX_BODY_BYTES = 4096;
export const CATALOG_PAGE_SIZES: readonly CatalogPageSize[] = [10, 20, 50];

// Coincide exactamente con `label` en apps/api/src/market/catalog.ts (1..120 chars unicode + espacio/.,_-)
const CATALOG_LABEL_PATTERN = /^[\p{L}\d .,_-]{1,120}$/u;
const ITEM_MLM_PATTERN = /^MLM[1-9]\d{0,29}$/;
const VARIATION_DIGITS_PATTERN = /^\d{1,30}$/;
export const POSITIVE_INT_STR_PATTERN = /^[1-9]\d{0,29}$/;
export const CATALOG_UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export interface CatalogPageFilters {
  search: string;
  classification: CatalogClass | 'all';
  configuration: RuleStatus | 'all';
  sort: CatalogSortField;
  direction: CatalogSortDirection;
  page: number;
  size: CatalogPageSize;
}

export const DEFAULT_CATALOG_FILTERS: CatalogPageFilters = {
  search: '',
  classification: 'all',
  configuration: 'all',
  sort: 'item',
  direction: 'asc',
  page: 1,
  size: 10,
};

export type CatalogErrorKind =
  | 'parameters'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'payload_too_large'
  | 'unavailable'
  | 'contract_error'
  | 'network';

export interface CatalogClientError {
  kind: CatalogErrorKind;
  statusCode: number | null;
  message: string;
  securityBarrier: boolean;
  needsLogin: boolean;
  isConflict: boolean;
}

export type CatalogPostResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: CatalogClientError }
  | { ok: false; aborted: true };

export type LocalProductRow = LocalProducts['products'][number];

export interface LocalPreviewResponse {
  source: 'contract';
  commercial: false;
  automationAllowed: false;
  line: LocalResolution & { evaluated?: string; automationAllowed?: false };
}

export interface LocalReviseResponse {
  source: 'contract';
  commercial: false;
  automationAllowed: false;
  id: string;
  version: number;
}

const CATALOG_CLASS_META: Record<CatalogClass, StatusMeta & { description: string }> = {
  engraving: {
    label: 'Con grabado',
    tone: 'success',
    icon: 'check',
    description: 'Regla aplicable de grabado (no implica autorización de contacto).',
  },
  standard: {
    label: 'Estándar',
    tone: 'neutral',
    icon: 'minus',
    description: 'Regla explícita sin personalización.',
  },
  unknown: {
    label: 'Desconocida',
    tone: 'warning',
    icon: 'help',
    description: 'Información o configuración insuficiente; requiere revisión.',
  },
  ambiguous: {
    label: 'Ambigua',
    tone: 'danger',
    icon: 'alert',
    description: 'Conflicto u otra ambigüedad comprobada; requiere revisión.',
  },
};

const RULE_STATUS_META: Record<RuleStatus, StatusMeta> = {
  active: { label: 'Activa', tone: 'success', icon: 'check' },
  inherited: { label: 'Heredada', tone: 'info', icon: 'layers' },
  inactive: { label: 'Inactiva', tone: 'neutral', icon: 'minus' },
  conflict: { label: 'Conflicto', tone: 'danger', icon: 'alert' },
  unconfigured: { label: 'Sin configurar', tone: 'warning', icon: 'clock' },
};

const DESIGN_LABELS: Record<EngravingDesign, string> = {
  name: 'Nombre',
  text: 'Texto',
  logo: 'Logotipo',
  design: 'Diseño',
};

const RESOLUTION_REASON_LABELS: Record<string, string> = {
  publication: 'Regla base predeterminada de la publicación',
  variant: 'Regla específica de la variante',
  missing_variant: 'Publicación base con variantes registradas (requiere especificar variante)',
  unknown_variant: 'Variante no registrada sin permiso explícito en la regla base',
  inactive: 'Regla propia desactivada (impide herencia de la base)',
  no_rule: 'Sin regla activa aplicable',
  conflict: 'Múltiples series activas simultáneas sobre la misma fila',
  sku_mismatch: 'SKU distinto al registrado para esta publicación/variante',
  insufficient: 'Datos insuficientes para clasificar (cantidad o referencia inválida)',
  unconfigured: 'Publicación sin fila base en catálogo',
  invalid_rule: 'Tipo de regla no reconocido por el motor',
};

export function getCatalogClassMeta(classification: CatalogClass): StatusMeta & { description: string } {
  return CATALOG_CLASS_META[classification];
}

export function getRuleStatusMeta(state: RuleStatus): StatusMeta {
  return RULE_STATUS_META[state];
}

export function getEngravingDesignLabel(design: string | null | undefined): string {
  if (!design) return 'No especificado';
  if (design in DESIGN_LABELS) {
    return DESIGN_LABELS[design as EngravingDesign];
  }
  return sanitizeDisplayToken(design);
}

export function getResolutionReasonLabel(reason: string): string {
  if (reason in RESOLUTION_REASON_LABELS) {
    return RESOLUTION_REASON_LABELS[reason];
  }
  return sanitizeDisplayToken(reason);
}

export function parseSafeCatalogTab(
  pick: (key: string) => string | null,
  contractCatalogEnabled: boolean,
): CatalogSourceTab {
  if (!contractCatalogEnabled) {
    return 'lab';
  }
  const fuente = pick('fuente');
  if (fuente === 'laboratorio') return 'lab';

  const hasLegacyLabParam = Boolean(
    pick('q') || pick('personalization') || pick('guide') || pick('selected'),
  );
  if (hasLegacyLabParam && fuente !== 'contrato') {
    return 'lab';
  }

  if (pick('vista') === 'plantillas') {
    return 'templates';
  }
  return 'contract';
}

export function buildCatalogPageCommand(
  filters: CatalogPageFilters,
): Extract<LocalCatalogCommand, { op: 'catalogPage' }> {
  const cmd: Extract<LocalCatalogCommand, { op: 'catalogPage' }> = {
    op: 'catalogPage',
    page: Math.max(1, Math.floor(filters.page)),
    size: filters.size,
    sort: filters.sort,
    direction: filters.direction,
  };
  const trimmedSearch = filters.search.trim().slice(0, 80);
  if (trimmedSearch) {
    cmd.search = trimmedSearch;
  }
  if (filters.classification !== 'all') {
    cmd.classification = filters.classification;
  }
  if (filters.configuration !== 'all') {
    cmd.configuration = filters.configuration;
  }
  return cmd;
}

export function measureUtf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function generateCatalogRequestUuid(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') {
    return c.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof c?.getRandomValues === 'function') {
    c.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function validateCatalogLabelInput(
  rawValue: string,
  fieldLabel: string,
  required: boolean,
): { ok: true; value: string | null } | { ok: false; message: string } {
  if (!rawValue.trim()) {
    if (required) {
      return {
        ok: false,
        message: `${fieldLabel} es obligatorio antes de guardar la revisión.`,
      };
    }
    return { ok: true, value: null };
  }
  if (rawValue.length > 120) {
    return {
      ok: false,
      message: `${fieldLabel} no puede exceder 120 caracteres.`,
    };
  }
  if (!CATALOG_LABEL_PATTERN.test(rawValue)) {
    return {
      ok: false,
      message: `${fieldLabel} solo admite letras, números, espacios y signos . , _ - (1 a 120 caracteres).`,
    };
  }
  return { ok: true, value: rawValue };
}

export function buildPreviewCommand(input: {
  item: string;
  variationText: string;
  skuText: string;
  quantityText: string;
}):
  | { ok: true; command: Extract<LocalCatalogCommand, { op: 'preview' }> }
  | { ok: false; message: string } {
  const item = input.item.trim();
  if (!ITEM_MLM_PATTERN.test(item)) {
    return {
      ok: false,
      message: 'La publicación debe tener formato válido (ej. MLM101).',
    };
  }

  const varTrim = input.variationText.trim();
  let variation: string | null = null;
  if (varTrim) {
    if (!VARIATION_DIGITS_PATTERN.test(varTrim)) {
      return {
        ok: false,
        message:
          'La variante para previsualizar debe ser numérica o dejarse vacía para evaluar la publicación base.',
      };
    }
    variation = varTrim;
  }

  const qtyTrim = input.quantityText.trim();
  if (!POSITIVE_INT_STR_PATTERN.test(qtyTrim)) {
    return {
      ok: false,
      message:
        'La cantidad para previsualizar debe ser un número entero positivo mayor o igual a 1 (ej. 20).',
    };
  }

  const skuCheck = validateCatalogLabelInput(input.skuText.trim(), 'SKU', false);
  if (!skuCheck.ok) {
    return { ok: false, message: skuCheck.message };
  }

  return {
    ok: true,
    command: {
      op: 'preview',
      item,
      variation,
      sku: skuCheck.value,
      quantity: qtyTrim,
    },
  };
}

export interface RowRuleContext {
  ownHistory: LocalRule[];
  slotsPresent: (1 | 2)[];
  latestBySlot: Record<1 | 2, LocalRule | null>;
  appliedRule: LocalRule | null;
}

export function resolveRowHistoryContext(
  row: LocalProductRow,
  allHistory: readonly LocalRule[],
): RowRuleContext {
  const ownHistory = allHistory
    .filter((r) => r.product === row.id)
    .slice()
    .sort((a, b) => b.version - a.version || a.slot - b.slot);

  const slot1Rules = ownHistory.filter((r) => r.slot === 1);
  const slot2Rules = ownHistory.filter((r) => r.slot === 2);

  const latestSlot1 = slot1Rules[0] ?? null;
  const latestSlot2 = slot2Rules[0] ?? null;

  const slotsPresent: (1 | 2)[] = latestSlot2 ? [1, 2] : [1];
  const appliedRule = row.resolved.rule
    ? allHistory.find((r) => r.id === row.resolved.rule) ?? null
    : null;

  return {
    ownHistory,
    slotsPresent,
    latestBySlot: { 1: latestSlot1, 2: latestSlot2 },
    appliedRule,
  };
}

export function buildCatalogReviseCommand(input: {
  row: LocalProductRow;
  slot: 1 | 2;
  expected: number;
  request: string;
  kind: 'standard' | 'engraving';
  active: boolean;
  unknownVariants: boolean;
  design: EngravingDesign;
  additional: boolean;
  instructions: string;
  template: string;
  reason: string;
  slot2Exists: boolean;
}):
  | { ok: true; command: Extract<LocalCatalogCommand, { op: 'revise' }> }
  | { ok: false; message: string } {
  if (!CATALOG_UUID_PATTERN.test(input.row.id)) {
    return { ok: false, message: 'Identificador interno de producto inválido.' };
  }
  if (!CATALOG_UUID_PATTERN.test(input.request)) {
    return { ok: false, message: 'Identificador de solicitud inválido.' };
  }
  if (!Number.isSafeInteger(input.expected) || input.expected < 0) {
    return {
      ok: false,
      message: 'La versión esperada de la regla no está confirmada. Actualiza el catálogo.',
    };
  }
  if (input.slot === 2 && !input.slot2Exists) {
    return {
      ok: false,
      message: 'No está permitido crear un slot 2 inexistente; solo revisar series existentes.',
    };
  }

  const reasonCheck = validateCatalogLabelInput(input.reason, 'El motivo del cambio', true);
  if (!reasonCheck.ok || !reasonCheck.value) {
    return { ok: false, message: reasonCheck.ok ? 'Motivo requerido.' : reasonCheck.message };
  }

  const isBase = input.row.variation === '';
  const safeUnknownVariants = isBase ? input.unknownVariants : false;

  if (input.kind === 'standard') {
    const command: Extract<LocalCatalogCommand, { op: 'revise' }> = {
      op: 'revise',
      request: input.request,
      product: input.row.id,
      slot: input.slot,
      expected: input.expected,
      kind: 'standard',
      active: input.active,
      unknownVariants: safeUnknownVariants,
      design: null,
      additional: false,
      instructions: null,
      template: null,
      reason: reasonCheck.value,
    };
    if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
      return { ok: false, message: 'La solicitud excede el límite máximo de 4096 bytes.' };
    }
    return { ok: true, command };
  }

  const instrCheck = validateCatalogLabelInput(
    input.instructions,
    'Instrucciones locales',
    false,
  );
  if (!instrCheck.ok) {
    return { ok: false, message: instrCheck.message };
  }

  const tplCheck = validateCatalogLabelInput(
    input.template,
    'Referencia de plantilla',
    false,
  );
  if (!tplCheck.ok) {
    return { ok: false, message: tplCheck.message };
  }

  const command: Extract<LocalCatalogCommand, { op: 'revise' }> = {
    op: 'revise',
    request: input.request,
    product: input.row.id,
    slot: input.slot,
    expected: input.expected,
    kind: 'engraving',
    active: input.active,
    unknownVariants: safeUnknownVariants,
    design: input.design,
    additional: input.additional,
    instructions: instrCheck.value,
    template: tplCheck.value,
    reason: reasonCheck.value,
  };
  if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
    return { ok: false, message: 'La solicitud excede el límite máximo de 4096 bytes.' };
  }
  return { ok: true, command };
}

export function classifyCatalogHttpError(
  status: number,
  op: CatalogCommandOpKind,
): CatalogClientError {
  if (status === 401) {
    return {
      kind: 'unauthenticated',
      statusCode: 401,
      message: 'Tu sesión administrativa expiró o fue revocada (401). Inicia sesión nuevamente.',
      securityBarrier: true,
      needsLogin: true,
      isConflict: false,
    };
  }
  if (status === 403) {
    return {
      kind: 'forbidden',
      statusCode: 403,
      message:
        'Acceso o operación denegada en el perfil actual (403). Verifica el perfil de testing, el gate o los permisos de consulta.',
      securityBarrier: true,
      needsLogin: false,
      isConflict: false,
    };
  }
  if (status === 409) {
    return {
      kind: 'conflict',
      statusCode: 409,
      message:
        op === 'templateWrite'
          ? 'Conflicto de versión (409): el head global de plantillas o la revisión de serie cambió en el servidor. Se recargó el estado vigente conservando tu borrador local.'
          : op === 'assessmentSave'
            ? 'La evaluación previa cambió en el servidor antes de guardarse (409). Se reconsultó la vista previa vigente; revisa y confirma nuevamente.'
            : op === 'workWrite'
              ? 'Conflicto o transición rechazada (409): cambió la versión, huella, requisito vigente o se reutilizó un identificador UUID incompatible. Reconsulta el estado vigente y compara sin mezclar cambios automáticamente.'
              : 'Conflicto de versión (409): existe una revisión más reciente en el servidor. Se recargó la versión actual conservando tu borrador local para que revises antes de guardar.',
      securityBarrier: false,
      needsLogin: false,
      isConflict: true,
    };
  }
  if (status === 404) {
    return {
      kind: 'not_found',
      statusCode: 404,
      message:
        op === 'templateRead' || op === 'templateWrite' || op === 'templatePreview'
          ? 'La plantilla o producto indicado no existe o no es accesible en el ámbito autorizado (404).'
          : op === 'personalizationRead'
            ? 'La venta o registro de personalización no existe o no es accesible en el ámbito autorizado (404).'
            : op === 'automationsRead'
              ? 'La intención o referencia de automatización no existe o no es accesible en el ámbito autorizado (404).'
            : op === 'boardRead'
              ? 'La venta o referencia de personalización consultada no existe o no es accesible en el ámbito autorizado (404).'
              : op === 'pieceRead' ||
                  op === 'pieceWrite' ||
                  op === 'pieceImport' ||
                  op === 'assessmentSave' ||
                  op === 'workRead' ||
                  op === 'workWrite'
                ? 'La venta, línea, revisión histórica, liberación o aviso indicado no existe o no es accesible en este ámbito (404).'
                : 'Referencia de producto o regla no encontrada en el ámbito autorizado (404).',
      securityBarrier: false,
      needsLogin: false,
      isConflict: false,
    };
  }
  if (status === 413) {
    return {
      kind: 'payload_too_large',
      statusCode: 413,
      message: 'La solicitud supera el límite máximo permitido de 4096 bytes (413).',
      securityBarrier: false,
      needsLogin: false,
      isConflict: false,
    };
  }
  if (status === 400) {
    const opLabel =
      op === 'revise'
        ? 'al guardar la revisión'
        : op === 'templateWrite'
          ? 'en los datos de la plantilla'
          : op === 'preview' || op === 'templatePreview'
            ? 'en la previsualización'
            : op === 'templateRead'
              ? 'al consultar las plantillas'
              : op === 'personalizationRead'
                ? 'al consultar personalización e historial'
                : op === 'automationsRead'
                  ? 'al consultar las automatizaciones'
                  : op === 'boardRead'
                    ? 'al consultar la bandeja de personalizaciones'
                    : op === 'pieceRead'
                      ? 'al consultar las instrucciones o mensajes'
                      : op === 'pieceImport'
                        ? 'en la previsualización de importación'
                        : op === 'pieceWrite'
                          ? 'al guardar la revisión o los requisitos'
                          : op === 'assessmentSave'
                            ? 'al guardar la evaluación de suficiencia'
                            : op === 'workRead'
                              ? 'al consultar el estado de aprobación y trabajo'
                              : op === 'workWrite'
                                ? 'en la solicitud administrativa de trabajo'
                                : 'al consultar el catálogo';
    return {
      kind: 'parameters',
      statusCode: 400,
      message: `Parámetros o caracteres no válidos ${opLabel} (400). Revisa los campos ingresados.`,
      securityBarrier: false,
      needsLogin: false,
      isConflict: false,
    };
  }
  return {
    kind: 'unavailable',
    statusCode: status,
    message:
      op === 'revise'
        ? 'El servicio no confirmó el guardado (503). Refresca el catálogo antes de repetir exactamente esta intención.'
        : op === 'templateWrite'
          ? 'El servicio no confirmó el cambio en la plantilla (503). Consulta nuevamente el estado vigente antes de reintentar.'
          : op === 'templateRead' || op === 'templatePreview'
            ? 'El servicio de plantillas no está disponible temporalmente (503). No equivale a ausencia de plantillas.'
            : op === 'personalizationRead'
              ? 'La consulta de personalización e historial no está disponible temporalmente (503). No equivale a una venta sin evaluación.'
              : op === 'automationsRead'
                ? 'El monitoreo de automatizaciones no está disponible temporalmente (503). No equivale a ausencia de intenciones ni de revisiones.'
                : op === 'boardRead'
                  ? 'La bandeja de personalizaciones no está disponible temporalmente (503). No equivale a ausencia de órdenes ni de incidencias.'
                  : op === 'pieceWrite'
                    ? 'El servicio no confirmó el guardado ni los requisitos (503). Conserva tu propuesta en memoria, consulta primero el estado vigente y no repitas automáticamente la escritura.'
                    : op === 'pieceImport'
                      ? 'El servicio de previsualización de importación no está disponible temporalmente (503). No se realizó ningún guardado.'
                      : op === 'pieceRead'
                        ? 'La consulta de instrucciones y suficiencia no está disponible temporalmente (503). No equivale a ausencia de instrucciones.'
                        : op === 'assessmentSave'
                          ? 'El servicio no confirmó el guardado de la evaluación (503). No se ejecutó ninguna aprobación; consulta el estado vigente antes de reintentar.'
                          : op === 'workRead'
                            ? 'El estado de aprobación y preparación no está disponible temporalmente (503). No equivale a ausencia de eventos ni autoriza acciones.'
                            : op === 'workWrite'
                              ? 'El servicio no confirmó la operación de trabajo (503). El resultado es incierto: conserva este intento en memoria, consulta estado e historial vigentes y no regeneres un UUID para el mismo intento.'
                              : 'El catálogo administrativo no está disponible temporalmente (503). No equivale a catálogo vacío.',
    securityBarrier: false,
    needsLogin: false,
    isConflict: false,
  };
}

export function isContractObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function hasValidContractSecurityFlags(obj: Record<string, unknown>): boolean {
  if (obj.source !== 'contract' || obj.commercial !== false || obj.automationAllowed !== false) {
    return false;
  }
  if ('environment' in obj && obj.environment !== undefined && obj.environment !== 'testing') {
    return false;
  }
  return true;
}

const VALID_CLASSES = new Set<string>(['standard', 'engraving', 'ambiguous', 'unknown']);
const VALID_STATES = new Set<string>(['active', 'inactive', 'inherited', 'conflict', 'unconfigured']);

export function isValidResolution(val: unknown): val is LocalResolution {
  if (!isContractObjectRecord(val)) return false;
  if (!VALID_CLASSES.has(String(val.classification))) return false;
  if (typeof val.reason !== 'string') return false;
  if (val.quantity !== null && typeof val.quantity !== 'string') return false;
  if (val.rule !== null && typeof val.rule !== 'string') return false;
  if (val.version !== null && (typeof val.version !== 'number' || !Number.isSafeInteger(val.version))) {
    return false;
  }
  if (typeof val.review !== 'boolean' || !Array.isArray(val.candidates)) return false;
  if ('automationAllowed' in val && val.automationAllowed !== false) return false;
  return val.candidates.every(
    (c) =>
      isContractObjectRecord(c) &&
      typeof c.id === 'string' &&
      typeof c.version === 'number' &&
      Number.isSafeInteger(c.version),
  );
}

function isValidLocalRule(val: unknown): val is LocalRule {
  if (!isContractObjectRecord(val)) return false;
  return (
    typeof val.id === 'string' &&
    typeof val.product === 'string' &&
    typeof val.version === 'number' &&
    typeof val.slot === 'number' &&
    typeof val.active === 'boolean' &&
    typeof val.current === 'boolean' &&
    (val.kind === 'standard' || val.kind === 'engraving') &&
    (val.design === null || typeof val.design === 'string') &&
    (val.instructions === null || typeof val.instructions === 'string') &&
    typeof val.additional === 'boolean' &&
    (val.template === null || typeof val.template === 'string') &&
    typeof val.fallback === 'boolean' &&
    typeof val.unknownVariants === 'boolean' &&
    typeof val.actor === 'string' &&
    typeof val.reason === 'string' &&
    typeof val.created === 'string' &&
    typeof val.effective === 'string'
  );
}

export function decodeLocalProductsPayloadText(
  rawText: string,
): { ok: true; data: LocalProducts } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La respuesta del catálogo no contiene JSON válido.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La respuesta del catálogo incumple las invariantes de seguridad del contrato.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  const validCounts =
    typeof parsed.page === 'number' &&
    Number.isSafeInteger(parsed.page) &&
    parsed.page >= 1 &&
    typeof parsed.size === 'number' &&
    Number.isSafeInteger(parsed.size) &&
    parsed.size >= 1 &&
    typeof parsed.total === 'number' &&
    Number.isSafeInteger(parsed.total) &&
    parsed.total >= 0;

  const validArrays =
    Array.isArray(parsed.products) &&
    Array.isArray(parsed.history) &&
    Array.isArray(parsed.conflicts) &&
    Array.isArray(parsed.pending) &&
    parsed.conflicts.every((c) => typeof c === 'string') &&
    parsed.pending.every((p) => typeof p === 'string') &&
    parsed.history.every(isValidLocalRule) &&
    parsed.products.every(
      (p) =>
        isContractObjectRecord(p) &&
        typeof p.id === 'string' &&
        typeof p.item === 'string' &&
        typeof p.variation === 'string' &&
        (p.sku === null || typeof p.sku === 'string') &&
        typeof p.name === 'string' &&
        typeof p.version === 'number' &&
        VALID_STATES.has(String(p.state)) &&
        isValidResolution(p.resolved),
    );

  if (!validCounts || !validArrays) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La estructura recibida no coincide con el contrato LocalProducts.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return { ok: true, data: parsed as unknown as LocalProducts };
}

export function decodeLocalPreviewPayloadText(
  rawText: string,
): { ok: true; data: LocalPreviewResponse } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La respuesta de vista previa no contiene JSON válido.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  if (
    !isContractObjectRecord(parsed) ||
    !hasValidContractSecurityFlags(parsed) ||
    !isValidResolution(parsed.line)
  ) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La respuesta de vista previa no cumple con el contrato esperado.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return { ok: true, data: parsed as unknown as LocalPreviewResponse };
}

export function decodeLocalRevisePayloadText(
  rawText: string,
): { ok: true; data: LocalReviseResponse } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La confirmación del guardado no contiene JSON válido.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  if (
    !isContractObjectRecord(parsed) ||
    !hasValidContractSecurityFlags(parsed) ||
    typeof parsed.id !== 'string' ||
    !CATALOG_UUID_PATTERN.test(parsed.id) ||
    typeof parsed.version !== 'number' ||
    !Number.isSafeInteger(parsed.version) ||
    parsed.version < 1
  ) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La respuesta del guardado no cumple con el contrato administrativo.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return { ok: true, data: parsed as unknown as LocalReviseResponse };
}

export async function postCatalogCommand<T>(
  command: LocalCatalogCommand,
  opKind: CatalogCommandOpKind,
  decode: (raw: string) => { ok: true; data: T } | { ok: false; error: CatalogClientError },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<T>> {
  const body = JSON.stringify(command);
  const bytes = measureUtf8Bytes(body);
  if (bytes < 1 || bytes > CATALOG_MAX_BODY_BYTES) {
    return { ok: false, error: classifyCatalogHttpError(413, opKind) };
  }

  try {
    const response = await fetchImpl('/api/admin/catalog', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'error',
      headers: { 'content-type': 'application/json' },
      body,
      signal,
    });
    const rawText = await response.text().catch(() => '');
    if (!response.ok) {
      return { ok: false, error: classifyCatalogHttpError(response.status, opKind) };
    }
    return decode(rawText);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, aborted: true };
    }
    return {
      ok: false,
      error: {
        kind: 'network',
        statusCode: null,
        message:
          opKind === 'revise' || opKind === 'templateWrite'
            ? 'No se recibió confirmación del guardado (posible corte de red). Consulta el estado vigente antes de repetir la operación.'
            : 'No se pudo establecer comunicación con el catálogo administrativo local.',
        securityBarrier: false,
        needsLogin: false,
        isConflict: false,
      },
    };
  }
}

export async function postCatalogPage(
  filters: CatalogPageFilters,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<LocalProducts>> {
  return postCatalogCommand(
    buildCatalogPageCommand(filters),
    'catalogPage',
    decodeLocalProductsPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postCatalogPreview(
  command: Extract<LocalCatalogCommand, { op: 'preview' }>,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<LocalPreviewResponse>> {
  return postCatalogCommand(
    command,
    'preview',
    decodeLocalPreviewPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postCatalogRevise(
  command: Extract<LocalCatalogCommand, { op: 'revise' }>,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<LocalReviseResponse>> {
  // Escritura: no adjuntar AbortSignal cancelable por navegación para evitar asumir aborto sin confirmar estado.
  return postCatalogCommand(
    command,
    'revise',
    decodeLocalRevisePayloadText,
    undefined,
    fetchImpl,
  );
}
