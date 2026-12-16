import {
  mexicoMidnight,
  type ApprovalState,
  type AssessmentState,
  type BoardFilters,
  type BoardLine,
  type BoardQuery,
  type BoardResponse,
  type BoardRow,
  type BoardState,
  type BoardTotals,
  type PersonalizationResponses,
  type ReleaseInfo,
  type ReplyState,
  type UnitState,
  type WorkStage,
} from '@lumaes/contracts';
import {
  CATALOG_MAX_BODY_BYTES,
  CATALOG_UUID_PATTERN,
  classifyCatalogHttpError,
  getCatalogClassMeta,
  hasValidContractSecurityFlags,
  isContractObjectRecord,
  measureUtf8Bytes,
  postCatalogCommand,
  type CatalogClientError,
  type CatalogPostResult,
} from './catalog-contract';
import { formatDecimalAmountString, sanitizeDisplayToken } from './contract-sales';
import type { StatusMeta } from './format';
import { formatPersonalizationReason } from './order-personalization-contract';

export const BOARD_PAGE_SIZES = [10, 20, 50] as const;
export type BoardPageSize = (typeof BOARD_PAGE_SIZES)[number];
export const BOARD_DEFAULT_SIZE: BoardPageSize = 20;
export const BOARD_MAX_SIZE = 50;
export const BOARD_MAX_PAGE = 1_000_000;
export type BoardSortDirection = 'desc' | 'asc';

export const BOARD_STATES: readonly BoardState[] = [
  'UNKNOWN',
  'WAITING',
  'PARTIAL',
  'INCOMPLETE',
  'REVIEW',
  'READY',
  'APPROVED',
  'RELEASED',
  'PREPARING',
  'ENGRAVING',
  'QUALITY',
  'INCIDENT',
  'SUSPENDED',
  'COMPLETED',
  'CANCELLED',
  'STANDARD',
];

export const APPROVAL_STATES: readonly ApprovalState[] = [
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'CORRECTION_REQUIRED',
  'STALE',
  'CANCELLED',
];

export const UNIT_STATES: readonly UnitState[] = [
  'PENDING',
  'PREPARED',
  'IN_PROGRESS',
  'ENGRAVED',
  'QUALITY_APPROVED',
  'INCIDENT',
  'SUSPENDED',
  'CANCELLED',
];

export const WORK_STAGES: readonly WorkStage[] = [
  'UNRELEASED',
  'RELEASED',
  'SUSPENDED',
  'CANCELLED',
  'COMPLETED',
];

export const ASSESSMENT_STATES: readonly AssessmentState[] = [
  'NOT_REQUIRED',
  'UNASSESSED',
  'UNASSIGNED',
  'PARTIAL_COVERAGE',
  'INCOMPLETE',
  'FILE_PENDING',
  'CONFLICT',
  'MANUAL_REVIEW',
  'SUFFICIENT',
  'STALE',
  'CANCELLED',
];

export const KNOWN_BOARD_COMMERCIAL_STATUSES = [
  { value: 'paid', label: 'Pagada (paid)' },
  { value: 'payment_required', label: 'Pago requerido (payment_required)' },
  { value: 'payment_in_process', label: 'Pago en proceso (payment_in_process)' },
  { value: 'cancelled', label: 'Cancelada (cancelled)' },
] as const;

export const BOARD_SALE_PATTERN = /^[1-9]\d{0,29}$/;
export const BOARD_ITEM_PATTERN = /^MLM[1-9]\d{0,29}$/;
export const BOARD_SKU_PATTERN = /^[\p{L}\d ._/-]{1,100}$/u;
export const BOARD_STATUS_PATTERN = /^[a-z_]{1,40}$/;
export const BOARD_UTC_ISO_PATTERN = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const BOARD_YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface BoardUiFilters {
  sale: string;
  category: BoardState | '';
  status: string;
  fromDate: string;
  toDate: string;
  item: string;
  sku: string;
  approval: ApprovalState | '';
  production: UnitState | '';
  incident: '' | 'true' | 'false';
  pendingMessage: '' | 'true' | 'false';
}

export const EMPTY_BOARD_FILTERS: BoardUiFilters = {
  sale: '',
  category: '',
  status: '',
  fromDate: '',
  toDate: '',
  item: '',
  sku: '',
  approval: '',
  production: '',
  incident: '',
  pendingMessage: '',
};

export interface BoardFilterChip {
  key: keyof BoardUiFilters;
  label: string;
}

const VALID_BOARD_STATES = new Set<string>(BOARD_STATES);
const VALID_APPROVAL_STATES = new Set<string>(APPROVAL_STATES);
const VALID_UNIT_STATES = new Set<string>(UNIT_STATES);
const VALID_WORK_STAGES = new Set<string>(WORK_STAGES);
const VALID_ASSESSMENT_STATES = new Set<string>(ASSESSMENT_STATES);
const VALID_CATALOG_CLASSES = new Set<string>(['standard', 'engraving', 'ambiguous', 'unknown']);
const FORBIDDEN_BOARD_KEYS = new Set<string>(['sealed', 'plan', 'text', 'witness', 'fingerprint']);

export function isValidBoardYmd(ymd: string): boolean {
  const m = BOARD_YMD_PATTERN.exec(ymd);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Convierte el inicio de un día civil YYYY-MM-DD en America/Mexico_City a UTC canónico
 * utilizando exclusivamente `mexicoMidnight` de `@lumaes/contracts`.
 */
export function boardStartYmdToUtcIso(ymd: string): string | null {
  if (!isValidBoardYmd(ymd)) return null;
  try {
    const iso = mexicoMidnight(ymd);
    return BOARD_UTC_ISO_PATTERN.test(iso) ? iso : null;
  } catch {
    return null;
  }
}

/**
 * Calcula el día civil siguiente a un YYYY-MM-DD inclusivo y lo convierte a UTC canónico
 * exclusivo en America/Mexico_City mediante `mexicoMidnight`.
 */
export function boardInclusiveEndYmdToUtcIso(ymd: string): string | null {
  if (!isValidBoardYmd(ymd)) return null;
  const m = BOARD_YMD_PATTERN.exec(ymd)!;
  const next = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1));
  const nextYmd = [
    String(next.getUTCFullYear()).padStart(4, '0'),
    String(next.getUTCMonth() + 1).padStart(2, '0'),
    String(next.getUTCDate()).padStart(2, '0'),
  ].join('-');
  return boardStartYmdToUtcIso(nextYmd);
}

export function buildBoardCommand(
  draft: BoardUiFilters,
  options: {
    sort: BoardSortDirection;
    page: number;
    size: BoardPageSize;
  },
):
  | { ok: true; command: BoardQuery; normalizedFilters: BoardUiFilters }
  | { ok: false; field?: keyof BoardUiFilters; message: string } {
  const normalized: BoardUiFilters = {
    sale: draft.sale.trim(),
    category: draft.category,
    status: draft.status.trim(),
    fromDate: draft.fromDate.trim(),
    toDate: draft.toDate.trim(),
    item: draft.item.trim(),
    sku: draft.sku.trim(),
    approval: draft.approval,
    production: draft.production,
    incident: draft.incident,
    pendingMessage: draft.pendingMessage,
  };

  const filters: BoardFilters = {};

  if (normalized.sale) {
    if (!BOARD_SALE_PATTERN.test(normalized.sale)) {
      return {
        ok: false,
        field: 'sale',
        message:
          'El identificador de venta debe contener solo dígitos positivos sin ceros iniciales (1 a 30 caracteres).',
      };
    }
    filters.sale = normalized.sale;
  }

  if (normalized.item) {
    if (!BOARD_ITEM_PATTERN.test(normalized.item)) {
      return {
        ok: false,
        field: 'item',
        message:
          'La publicación debe iniciar con MLM seguido de dígitos positivos (ej. MLM101).',
      };
    }
    filters.item = normalized.item;
  }

  if (normalized.sku) {
    if (!BOARD_SKU_PATTERN.test(normalized.sku)) {
      return {
        ok: false,
        field: 'sku',
        message:
          'El SKU admite entre 1 y 100 caracteres alfanuméricos, espacios o signos . _ / -.',
      };
    }
    filters.sku = normalized.sku;
  }

  if (normalized.status) {
    if (!BOARD_STATUS_PATTERN.test(normalized.status)) {
      return {
        ok: false,
        field: 'status',
        message:
          'El estado comercial debe indicarse en minúsculas con guion bajo (ej. paid).',
      };
    }
    filters.status = normalized.status;
  }

  if (normalized.category) {
    if (!VALID_BOARD_STATES.has(normalized.category)) {
      return { ok: false, field: 'category', message: 'Categoría de personalización inválida.' };
    }
    filters.category = normalized.category;
  }

  if (normalized.approval) {
    if (!VALID_APPROVAL_STATES.has(normalized.approval)) {
      return { ok: false, field: 'approval', message: 'Estado de aprobación inválido.' };
    }
    filters.approval = normalized.approval;
  }

  if (normalized.production) {
    if (!VALID_UNIT_STATES.has(normalized.production)) {
      return { ok: false, field: 'production', message: 'Estado de producción inválido.' };
    }
    filters.production = normalized.production;
  }

  if (normalized.incident === 'true' || normalized.incident === 'false') {
    filters.incident = normalized.incident === 'true';
  }

  if (normalized.pendingMessage === 'true' || normalized.pendingMessage === 'false') {
    filters.pendingMessage = normalized.pendingMessage === 'true';
  }

  if (normalized.fromDate) {
    const fromIso = boardStartYmdToUtcIso(normalized.fromDate);
    if (!fromIso) {
      return {
        ok: false,
        field: 'fromDate',
        message: 'La fecha inicial no corresponde a una fecha civil válida (AAAA-MM-DD).',
      };
    }
    filters.from = fromIso;
  }

  if (normalized.toDate) {
    const toIso = boardInclusiveEndYmdToUtcIso(normalized.toDate);
    if (!toIso) {
      return {
        ok: false,
        field: 'toDate',
        message: 'La fecha final no corresponde a una fecha civil válida (AAAA-MM-DD).',
      };
    }
    filters.to = toIso;
  }

  if (filters.from && filters.to && !(filters.from < filters.to)) {
    return {
      ok: false,
      field: 'toDate',
      message: 'La fecha inicial debe ser anterior o igual a la fecha final en Ciudad de México.',
    };
  }

  const page = Number.isInteger(options.page) && options.page >= 1 && options.page <= BOARD_MAX_PAGE
    ? options.page
    : 1;
  const size = BOARD_PAGE_SIZES.includes(options.size) ? options.size : BOARD_DEFAULT_SIZE;
  const sort: BoardSortDirection = options.sort === 'asc' ? 'asc' : 'desc';

  const hasFilters = Object.keys(filters).length > 0;
  const command: BoardQuery = hasFilters
    ? { op: 'personalizationBoard', filters, sort, page, size }
    : { op: 'personalizationBoard', sort, page, size };

  if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
    return {
      ok: false,
      message: 'La consulta supera el límite máximo permitido de 4096 bytes.',
    };
  }

  return { ok: true, command, normalizedFilters: normalized };
}

export function countActiveBoardFilters(filters: BoardUiFilters): number {
  let count = 0;
  if (filters.sale.trim()) count += 1;
  if (filters.category) count += 1;
  if (filters.status.trim()) count += 1;
  if (filters.fromDate.trim()) count += 1;
  if (filters.toDate.trim()) count += 1;
  if (filters.item.trim()) count += 1;
  if (filters.sku.trim()) count += 1;
  if (filters.approval) count += 1;
  if (filters.production) count += 1;
  if (filters.incident) count += 1;
  if (filters.pendingMessage) count += 1;
  return count;
}

export function countAdvancedBoardFilters(filters: BoardUiFilters): number {
  let count = 0;
  if (filters.item.trim()) count += 1;
  if (filters.sku.trim()) count += 1;
  if (filters.approval) count += 1;
  if (filters.production) count += 1;
  if (filters.incident) count += 1;
  if (filters.pendingMessage) count += 1;
  return count;
}

export function clearBoardFilterKey(
  filters: BoardUiFilters,
  key: keyof BoardUiFilters,
): BoardUiFilters {
  return { ...filters, [key]: '' };
}

const CATEGORY_META: Record<BoardState, StatusMeta & { description: string }> = {
  WAITING: {
    label: 'Esperando datos',
    tone: 'info',
    icon: 'clock',
    description: 'Orden elegible para grabado sin piezas asignadas.',
  },
  PARTIAL: {
    label: 'Parcial',
    tone: 'info',
    icon: 'layers',
    description: 'Cobertura parcial de piezas respecto a unidades elegibles.',
  },
  INCOMPLETE: {
    label: 'Incompletas',
    tone: 'danger',
    icon: 'alert',
    description: 'Todas las piezas están cubiertas, pero existe insuficiencia conocida.',
  },
  UNKNOWN: {
    label: 'Desconocida',
    tone: 'warning',
    icon: 'help',
    description: 'Falta evidencia verificable de suficiencia.',
  },
  REVIEW: {
    label: 'Por revisar',
    tone: 'warning',
    icon: 'eye',
    description: 'Incertidumbre, avisos pendientes, pago, requisitos o evaluación obsoleta.',
  },
  READY: {
    label: 'Lista',
    tone: 'success',
    icon: 'check',
    description: 'Suficiencia vigente acreditada y lista para revisión de aprobación.',
  },
  APPROVED: {
    label: 'Aprobada',
    tone: 'success',
    icon: 'check',
    description: 'Aprobación vigente antes de emitir liberación al taller.',
  },
  RELEASED: {
    label: 'Liberada',
    tone: 'info',
    icon: 'layers',
    description: 'Trabajo liberado al taller pendiente de iniciar preparación.',
  },
  PREPARING: {
    label: 'En preparación',
    tone: 'info',
    icon: 'layers',
    description: 'Unidades en preparación o con verificación parcial sin cierre.',
  },
  ENGRAVING: {
    label: 'En grabado',
    tone: 'info',
    icon: 'layers',
    description: 'Unidades actualmente en proceso de grabado.',
  },
  QUALITY: {
    label: 'En calidad',
    tone: 'warning',
    icon: 'eye',
    description: 'Unidades grabadas pendientes de inspección o cierre final.',
  },
  INCIDENT: {
    label: 'Con incidencia',
    tone: 'danger',
    icon: 'alert',
    description: 'Incidencia física abierta en la liberación vigente (puede coexistir con grabado).',
  },
  SUSPENDED: {
    label: 'Suspendida',
    tone: 'danger',
    icon: 'slash',
    description: 'Liberación suspendida o invalidada tras cambio; el estado físico se conserva.',
  },
  COMPLETED: {
    label: 'Finalizada',
    tone: 'success',
    icon: 'check',
    description: 'Trabajo concluido tras cierre de calidad.',
  },
  CANCELLED: {
    label: 'Cancelada',
    tone: 'danger',
    icon: 'slash',
    description: 'Venta cancelada comercialmente; consulta estrictamente informativa.',
  },
  STANDARD: {
    label: 'Estándar',
    tone: 'neutral',
    icon: 'minus',
    description: 'Sin unidades elegibles de grabado; no aporta piezas ni requiere taller.',
  },
};

const APPROVAL_META: Record<ApprovalState, StatusMeta> = {
  PENDING_APPROVAL: { label: 'Pendiente de aprobación', tone: 'neutral', icon: 'clock' },
  APPROVED: { label: 'Aprobada', tone: 'success', icon: 'check' },
  REJECTED: { label: 'Rechazada', tone: 'danger', icon: 'slash' },
  CORRECTION_REQUIRED: { label: 'Requiere corrección', tone: 'warning', icon: 'alert' },
  STALE: { label: 'Obsoleta (STALE)', tone: 'warning', icon: 'alert' },
  CANCELLED: { label: 'Cancelada', tone: 'danger', icon: 'slash' },
};

const WORK_STAGE_META: Record<WorkStage, StatusMeta> = {
  UNRELEASED: { label: 'Sin liberar', tone: 'neutral', icon: 'minus' },
  RELEASED: { label: 'Liberada', tone: 'info', icon: 'layers' },
  SUSPENDED: { label: 'Suspendida', tone: 'danger', icon: 'slash' },
  CANCELLED: { label: 'Cancelada', tone: 'danger', icon: 'slash' },
  COMPLETED: { label: 'Finalizada', tone: 'success', icon: 'check' },
};

const UNIT_STATE_META: Record<UnitState, StatusMeta> = {
  PENDING: { label: 'Pendientes', tone: 'neutral', icon: 'clock' },
  PREPARED: { label: 'Preparadas', tone: 'info', icon: 'layers' },
  IN_PROGRESS: { label: 'En grabado', tone: 'info', icon: 'layers' },
  ENGRAVED: { label: 'Grabadas', tone: 'warning', icon: 'eye' },
  QUALITY_APPROVED: { label: 'Verificadas', tone: 'success', icon: 'check' },
  INCIDENT: { label: 'Con incidencia', tone: 'danger', icon: 'alert' },
  SUSPENDED: { label: 'Suspendidas', tone: 'danger', icon: 'slash' },
  CANCELLED: { label: 'Canceladas', tone: 'danger', icon: 'slash' },
};

const ASSESSMENT_META: Record<AssessmentState, StatusMeta> = {
  NOT_REQUIRED: { label: 'No requerida', tone: 'neutral', icon: 'minus' },
  UNASSESSED: { label: 'Sin evaluación', tone: 'warning', icon: 'clock' },
  UNASSIGNED: { label: 'Sin asignar', tone: 'info', icon: 'clock' },
  PARTIAL_COVERAGE: { label: 'Cobertura parcial', tone: 'info', icon: 'layers' },
  INCOMPLETE: { label: 'Incompleta', tone: 'danger', icon: 'alert' },
  FILE_PENDING: { label: 'Archivo pendiente', tone: 'warning', icon: 'eye' },
  CONFLICT: { label: 'Conflicto', tone: 'danger', icon: 'alert' },
  MANUAL_REVIEW: { label: 'Revisión manual', tone: 'warning', icon: 'eye' },
  SUFFICIENT: { label: 'Suficiente', tone: 'success', icon: 'check' },
  STALE: { label: 'Obsoleta (STALE)', tone: 'warning', icon: 'alert' },
  CANCELLED: { label: 'Cancelada', tone: 'danger', icon: 'slash' },
};

const COMMERCIAL_STATUS_LABELS: Record<string, { label: string; tone: StatusMeta['tone'] }> = {
  paid: { label: 'Pagada', tone: 'success' },
  payment_required: { label: 'Pago requerido', tone: 'warning' },
  payment_in_process: { label: 'Pago en proceso', tone: 'info' },
  cancelled: { label: 'Cancelada', tone: 'danger' },
};

const EXTRA_REASON_LABELS: Record<string, string> = {
  SALE_REVIEW: 'Revisión de venta o calidad comercial requerida',
  NO_REQUIREMENTS: 'Regla de grabado sin requisitos de personalización configurados',
  NO_PLAN: 'Sin plan de piezas guardado',
  NO_EVALUATION: 'Sin evaluación registrada para el plan actual',
  CATALOG_STALE: 'Evaluación previa desactualizada respecto al catálogo vigente',
  RULE_CHANGED: 'Regla de catálogo modificada respecto al plan guardado',
  QUANTITY_CHANGED: 'Cantidad modificada respecto al plan guardado',
  UNKNOWN: 'Clasificación de catálogo desconocida',
  AMBIGUOUS: 'Conflicto o ambigüedad de catálogo',
  INVALID_QUANTITY: 'Cantidad inválida para asignar piezas (máximo 10,000)',
  UNAVAILABLE: 'Contenido de instrucciones no disponible para lectura',
  DAMAGED: 'Integridad dañada en contenido cifrado',
  SOURCE_INVALID: 'Referencias de aviso inconsistentes con el plan',
  SOURCE_REVIEW: 'Evidencia de mensaje con revisión o conflicto pendiente',
  MESSAGE_REVIEW: 'Aviso del comprador pendiente de incorporación o descarte',
  FILE_PENDING: 'Archivo adjunto no verificado pendiente de revisión',
  CONFLICT: 'Conflicto entre avisos o reglas vigentes',
  MANUAL_REVIEW: 'Revisión manual requerida',
  CANCELLED: 'Orden cancelada',
  STALE: 'Evaluación obsoleta, ausente de testigo o incompatible con la revisión vigente',
};

export function getBoardCategoryMeta(category: BoardState): StatusMeta & { description: string } {
  return CATEGORY_META[category];
}

export function getBoardApprovalMeta(approval: ApprovalState): StatusMeta {
  return APPROVAL_META[approval];
}

export function getBoardWorkStageMeta(stage: WorkStage): StatusMeta {
  return WORK_STAGE_META[stage];
}

export function getBoardUnitStateMeta(state: UnitState): StatusMeta {
  return UNIT_STATE_META[state];
}

export function getBoardAssessmentMeta(state: AssessmentState): StatusMeta {
  return ASSESSMENT_META[state];
}

export function getBoardCommercialStatusMeta(
  status: string,
): { label: string; tone: StatusMeta['tone'] } {
  if (status in COMMERCIAL_STATUS_LABELS) {
    return COMMERCIAL_STATUS_LABELS[status];
  }
  return { label: sanitizeDisplayToken(status), tone: 'neutral' };
}

export function formatBoardReason(reason: string): string {
  if (reason in EXTRA_REASON_LABELS) {
    return EXTRA_REASON_LABELS[reason];
  }
  return formatPersonalizationReason(reason);
}

export function buildBoardFilterChips(filters: BoardUiFilters): BoardFilterChip[] {
  const chips: BoardFilterChip[] = [];
  if (filters.sale.trim()) {
    chips.push({ key: 'sale', label: `Venta: ${filters.sale.trim()}` });
  }
  if (filters.category) {
    chips.push({ key: 'category', label: `Categoría: ${getBoardCategoryMeta(filters.category).label}` });
  }
  if (filters.status.trim()) {
    chips.push({ key: 'status', label: `Comercial: ${getBoardCommercialStatusMeta(filters.status.trim()).label}` });
  }
  if (filters.fromDate.trim()) {
    chips.push({ key: 'fromDate', label: `Desde (CDMX): ${filters.fromDate.trim()}` });
  }
  if (filters.toDate.trim()) {
    chips.push({ key: 'toDate', label: `Hasta incl. (CDMX): ${filters.toDate.trim()}` });
  }
  if (filters.item.trim()) {
    chips.push({ key: 'item', label: `Publicación: ${filters.item.trim()}` });
  }
  if (filters.sku.trim()) {
    chips.push({ key: 'sku', label: `SKU: ${filters.sku.trim()}` });
  }
  if (filters.approval) {
    chips.push({ key: 'approval', label: `Aprobación: ${getBoardApprovalMeta(filters.approval).label}` });
  }
  if (filters.production) {
    chips.push({ key: 'production', label: `Producción: ${getBoardUnitStateMeta(filters.production).label}` });
  }
  if (filters.incident === 'true') {
    chips.push({ key: 'incident', label: 'Con incidencia física' });
  } else if (filters.incident === 'false') {
    chips.push({ key: 'incident', label: 'Sin incidencia física' });
  }
  if (filters.pendingMessage === 'true') {
    chips.push({ key: 'pendingMessage', label: 'Mensaje pendiente' });
  } else if (filters.pendingMessage === 'false') {
    chips.push({ key: 'pendingMessage', label: 'Sin mensaje pendiente' });
  }
  return chips;
}

export function formatBoardCount(value: number | null | undefined, unknownLabel = 'Desconocido'): string {
  if (value === null || value === undefined) return unknownLabel;
  return formatDecimalAmountString(String(Math.trunc(value)));
}

export function formatBoardPercent(value: number | null | undefined, nullLabel = 'Sin denominador'): string {
  if (value === null || value === undefined) return nullLabel;
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function summarizeUnitStatesList(
  map: Partial<Record<UnitState, number>>,
): { state: UnitState; label: string; tone: StatusMeta['tone']; count: number }[] {
  const result: { state: UnitState; label: string; tone: StatusMeta['tone']; count: number }[] = [];
  for (const state of UNIT_STATES) {
    const raw = map[state];
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      const meta = getBoardUnitStateMeta(state);
      result.push({ state, label: meta.label, tone: meta.tone, count: raw });
    }
  }
  return result;
}

export interface BoardBrowserState {
  filters: BoardUiFilters;
  sort: BoardSortDirection;
  page: number;
  size: BoardPageSize;
}

export function parseInitialBoardBrowserState(
  pick: (key: string) => string | null,
): BoardBrowserState {
  const rawSale = (pick('venta') ?? '').trim();
  const sale = BOARD_SALE_PATTERN.test(rawSale) ? rawSale : '';

  const rawCategory = (pick('categoria') ?? '').trim();
  const category = VALID_BOARD_STATES.has(rawCategory) ? (rawCategory as BoardState) : '';

  const rawStatus = (pick('estado') ?? '').trim();
  const status = BOARD_STATUS_PATTERN.test(rawStatus) ? rawStatus : '';

  const rawFrom = (pick('desde') ?? '').trim();
  const fromDate = isValidBoardYmd(rawFrom) ? rawFrom : '';

  const rawTo = (pick('hasta') ?? '').trim();
  const toDate = isValidBoardYmd(rawTo) ? rawTo : '';

  const safeFromDate = fromDate && toDate && fromDate > toDate ? '' : fromDate;
  const safeToDate = toDate;

  const rawItem = (pick('item') ?? '').trim();
  const item = BOARD_ITEM_PATTERN.test(rawItem) ? rawItem : '';

  const rawSku = (pick('sku') ?? '').trim();
  const sku = BOARD_SKU_PATTERN.test(rawSku) ? rawSku : '';

  const rawApproval = (pick('aprobacion') ?? '').trim();
  const approval = VALID_APPROVAL_STATES.has(rawApproval)
    ? (rawApproval as ApprovalState)
    : '';

  const rawProduction = (pick('produccion') ?? '').trim();
  const production = VALID_UNIT_STATES.has(rawProduction)
    ? (rawProduction as UnitState)
    : '';

  const rawIncident = (pick('incidencia') ?? '').trim();
  const incident: '' | 'true' | 'false' =
    rawIncident === 'true' || rawIncident === 'false' ? rawIncident : '';

  const rawPendingMessage = (pick('aviso') ?? '').trim();
  const pendingMessage: '' | 'true' | 'false' =
    rawPendingMessage === 'true' || rawPendingMessage === 'false' ? rawPendingMessage : '';

  const sort: BoardSortDirection = pick('orden') === 'asc' ? 'asc' : 'desc';

  const rawPage = Number(pick('pagina'));
  const page =
    Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= BOARD_MAX_PAGE ? rawPage : 1;

  const rawSize = Number(pick('tamano'));
  const size: BoardPageSize =
    rawSize === 10 || rawSize === 20 || rawSize === 50 ? rawSize : BOARD_DEFAULT_SIZE;

  return {
    filters: {
      sale,
      category,
      status,
      fromDate: safeFromDate,
      toDate: safeToDate,
      item,
      sku,
      approval,
      production,
      incident,
      pendingMessage,
    },
    sort,
    page,
    size,
  };
}

export function buildBoardBrowserQuery(state: BoardBrowserState): string {
  const sp = new URLSearchParams();
  const f = state.filters;
  if (f.sale.trim()) sp.set('venta', f.sale.trim());
  if (f.category) sp.set('categoria', f.category);
  if (f.status.trim()) sp.set('estado', f.status.trim());
  if (f.fromDate.trim()) sp.set('desde', f.fromDate.trim());
  if (f.toDate.trim()) sp.set('hasta', f.toDate.trim());
  if (f.item.trim()) sp.set('item', f.item.trim());
  if (f.sku.trim()) sp.set('sku', f.sku.trim());
  if (f.approval) sp.set('aprobacion', f.approval);
  if (f.production) sp.set('produccion', f.production);
  if (f.incident) sp.set('incidencia', f.incident);
  if (f.pendingMessage) sp.set('aviso', f.pendingMessage);
  if (state.sort !== 'desc') sp.set('orden', state.sort);
  if (state.page > 1) sp.set('pagina', String(state.page));
  if (state.size !== BOARD_DEFAULT_SIZE) sp.set('tamano', String(state.size));
  return sp.toString();
}

export function buildBoardOrderDetailHref(sale: string): string {
  return `/pedidos/contrato/${encodeURIComponent(sale)}`;
}

export function buildBoardPersonalizationHref(sale: string): string {
  return `/pedidos/contrato/${encodeURIComponent(sale)}?vista=personalizacion`;
}

export type PersonalizationDetailView = 'instrucciones' | 'aprobacion' | 'produccion';

export function parsePersonalizationDetailView(
  rawVista: string | null | undefined,
): PersonalizationDetailView {
  if (rawVista === 'aprobacion') return 'aprobacion';
  if (rawVista === 'produccion') return 'produccion';
  return 'instrucciones';
}

export function buildBoardEditorHref(
  sale: string,
  boardBrowserQuery?: string,
  vista: PersonalizationDetailView = 'instrucciones',
): string {
  const base = `/personalizaciones/${encodeURIComponent(sale)}?vista=${vista}`;
  const trimmed = (boardBrowserQuery ?? '').trim();
  if (!trimmed) return base;
  return `${base}&desdeBandeja=${encodeURIComponent(trimmed)}`;
}

export function buildBoardApprovalHref(sale: string, boardBrowserQuery?: string): string {
  return buildBoardEditorHref(sale, boardBrowserQuery, 'aprobacion');
}

export function buildBoardProductionHref(sale: string, boardBrowserQuery?: string): string {
  return buildBoardEditorHref(sale, boardBrowserQuery, 'produccion');
}

/**
 * Valida y normaliza un parámetro `desdeBandeja` restringido exclusivamente al módulo `/personalizaciones`,
 * impidiendo open redirects, rutas ajenas (`volver` de `/pedidos`), URLs externas o claves arbitrarias.
 */
export function parseSafePersonalizationsReturnHref(
  rawDesdeBandeja: string | null | undefined,
): string {
  const defaultHref = '/personalizaciones';
  if (!rawDesdeBandeja) return defaultHref;
  const trimmed = rawDesdeBandeja.trim();
  if (!trimmed || trimmed.length > 700) return defaultHref;
  if (/^(?:https?:|javascript:|data:|file:|vbscript:|\/|\\)/i.test(trimmed)) {
    return defaultHref;
  }
  const clean = trimmed.startsWith('?') ? trimmed.slice(1) : trimmed;
  if (
    !clean ||
    clean.includes('/') ||
    clean.includes('\\') ||
    [...clean].some((c) => {
      const code = c.charCodeAt(0);
      return code < 32 || code === 127;
    })
  ) {
    return defaultHref;
  }
  const sp = new URLSearchParams(clean);
  const state = parseInitialBoardBrowserState((k) => sp.get(k));
  const normalized = buildBoardBrowserQuery(state);
  return normalized ? `${defaultHref}?${normalized}` : defaultHref;
}

export type BoardRowOnDemandPolicy =
  | { kind: 'none'; note: string }
  | { kind: 'assessment'; label: string }
  | { kind: 'work_pre_release'; label: string }
  | { kind: 'work_production'; label: string };

export function resolveBoardRowOnDemandPolicy(row: BoardRow): BoardRowOnDemandPolicy {
  if (row.category === 'STANDARD') {
    return {
      kind: 'none',
      note: 'Orden estándar sin unidades de grabado elegibles. No aporta piezas ni requiere flujo de taller.',
    };
  }
  if (row.category === 'CANCELLED') {
    return {
      kind: 'none',
      note: 'Orden cancelada comercialmente. Solo se conserva consulta de referencia histórica.',
    };
  }
  if (
    row.category === 'WAITING' ||
    row.category === 'PARTIAL' ||
    row.category === 'INCOMPLETE' ||
    row.category === 'UNKNOWN' ||
    row.category === 'REVIEW'
  ) {
    return {
      kind: 'assessment',
      label: 'Consultar suficiencia vigente (solo lectura)',
    };
  }
  if (row.category === 'READY' || row.category === 'APPROVED') {
    return {
      kind: 'work_pre_release',
      label: 'Consultar estado de aprobación y avisos (solo lectura)',
    };
  }
  return {
    kind: 'work_production',
    label: 'Consultar estado de taller y liberaciones (solo lectura)',
  };
}

function isNonNegSafeInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
}

function isNullableNonNegSafeInt(v: unknown): v is number | null {
  return v === null || isNonNegSafeInt(v);
}

function isNullablePercent(v: unknown): v is number | null {
  return v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100);
}

function hasForbiddenKeys(val: unknown): boolean {
  if (!isContractObjectRecord(val)) return false;
  for (const key of Object.keys(val)) {
    if (FORBIDDEN_BOARD_KEYS.has(key)) return true;
  }
  return false;
}

function isValidUnitCountsMap(val: unknown, requireAllKeys: boolean): val is Record<UnitState, number> {
  if (!isContractObjectRecord(val)) return false;
  for (const key of Object.keys(val)) {
    if (!VALID_UNIT_STATES.has(key)) return false;
    if (!isNonNegSafeInt(val[key])) return false;
  }
  if (requireAllKeys) {
    for (const k of UNIT_STATES) {
      if (!isNonNegSafeInt(val[k])) return false;
    }
  }
  return true;
}

function isValidBoardLine(val: unknown): val is BoardLine {
  if (!isContractObjectRecord(val) || hasForbiddenKeys(val)) return false;
  if (typeof val.line !== 'string' || !val.line) return false;
  if (typeof val.item !== 'string' || !val.item) return false;
  if (val.variation !== null && typeof val.variation !== 'string') return false;
  if (val.sku !== null && typeof val.sku !== 'string') return false;
  if (val.quantity !== null && typeof val.quantity !== 'string') return false;
  if (!VALID_CATALOG_CLASSES.has(String(val.classification))) return false;
  if (val.product !== null && typeof val.product !== 'string') return false;
  if (val.version !== null && (!isNonNegSafeInt(val.version) || val.version < 1)) return false;
  if (val.rule !== null && typeof val.rule !== 'string') return false;
  return true;
}

function isValidBoardRow(val: unknown): val is BoardRow {
  if (!isContractObjectRecord(val) || hasForbiddenKeys(val)) return false;
  if (typeof val.sale !== 'string' || !BOARD_SALE_PATTERN.test(val.sale)) return false;
  if (typeof val.observed !== 'string' || Number.isNaN(Date.parse(val.observed))) return false;
  if (typeof val.status !== 'string' || !val.status) return false;
  if (typeof val.paid !== 'boolean') return false;
  if (!Array.isArray(val.lines) || !val.lines.every(isValidBoardLine)) return false;

  if (!VALID_BOARD_STATES.has(String(val.category))) return false;
  if (!VALID_APPROVAL_STATES.has(String(val.approval))) return false;
  if (!VALID_WORK_STAGES.has(String(val.stage))) return false;
  if (!VALID_ASSESSMENT_STATES.has(String(val.assessment))) return false;

  if (!isNullableNonNegSafeInt(val.eligible)) return false;
  if (!isNullableNonNegSafeInt(val.assigned)) return false;
  if (!isNullableNonNegSafeInt(val.complete)) return false;
  if (!isNullableNonNegSafeInt(val.pending)) return false;
  if (!isNonNegSafeInt(val.released)) return false;
  if (!isNonNegSafeInt(val.verified)) return false;
  if (!isNonNegSafeInt(val.incidents)) return false;
  if (!isNonNegSafeInt(val.messages)) return false;
  if (typeof val.pendingMessage !== 'boolean' || typeof val.inProduction !== 'boolean') {
    return false;
  }

  if (!isNullablePercent(val.coverage) || !isNullablePercent(val.sufficiency)) return false;
  if (!Array.isArray(val.reasons) || !val.reasons.every((r) => typeof r === 'string')) return false;
  if (!isValidUnitCountsMap(val.physical, false)) return false;
  if (!isValidUnitCountsMap(val.effective, true)) return false;

  return true;
}

function isValidBoardTotals(val: unknown): val is BoardTotals {
  if (!isContractObjectRecord(val) || hasForbiddenKeys(val)) return false;
  if (!isNullableNonNegSafeInt(val.eligible)) return false;
  if (!isNullableNonNegSafeInt(val.assigned)) return false;
  if (!isNullableNonNegSafeInt(val.complete)) return false;
  if (!isNullableNonNegSafeInt(val.pending)) return false;
  if (!isNonNegSafeInt(val.released)) return false;
  if (!isNonNegSafeInt(val.verified)) return false;
  if (!isNonNegSafeInt(val.incidents)) return false;
  if (!isNonNegSafeInt(val.inProduction)) return false;
  if (!isNonNegSafeInt(val.withIncident)) return false;
  if (!isNonNegSafeInt(val.withPendingMessage)) return false;
  if (!isNonNegSafeInt(val.approvedOrders)) return false;
  if (!isNonNegSafeInt(val.releasedOrders)) return false;
  if (!isNonNegSafeInt(val.reviewOrders)) return false;
  if (!isNonNegSafeInt(val.incompleteOrders)) return false;

  if (!isContractObjectRecord(val.categories)) return false;
  for (const cat of BOARD_STATES) {
    if (!isNonNegSafeInt(val.categories[cat])) return false;
  }
  return true;
}

export function decodeBoardResponsePayloadText(
  rawText: string,
): { ok: true; data: BoardResponse } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La respuesta de la bandeja no contiene JSON válido.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  if (
    !isContractObjectRecord(parsed) ||
    !hasValidContractSecurityFlags(parsed) ||
    !isNonNegSafeInt(parsed.page) ||
    parsed.page < 1 ||
    !isNonNegSafeInt(parsed.size) ||
    parsed.size < 1 ||
    parsed.size > BOARD_MAX_SIZE ||
    !isNonNegSafeInt(parsed.total) ||
    (parsed.sort !== 'asc' && parsed.sort !== 'desc') ||
    !isContractObjectRecord(parsed.filters) ||
    !Array.isArray(parsed.rows) ||
    !parsed.rows.every(isValidBoardRow) ||
    !isValidBoardTotals(parsed.indicators)
  ) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message:
          'La respuesta de la bandeja incumple las invariantes de seguridad o el contrato administrativo.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return { ok: true, data: parsed as unknown as BoardResponse };
}

export async function postPersonalizationBoard(
  command: BoardQuery,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<BoardResponse>> {
  return postCatalogCommand(
    command,
    'boardRead',
    decodeBoardResponsePayloadText,
    signal,
    fetchImpl,
  );
}

export type AssessmentCurrentResult = PersonalizationResponses['assessmentCurrent'];
export type WorkStatusResult = PersonalizationResponses['workStatus'];
export type WorkMessagesResult = PersonalizationResponses['workMessages'];
export type WorkReleasesResult = PersonalizationResponses['workReleases'];

export interface BoardRowOnDemandDetail {
  sale: string;
  assessment?: AssessmentCurrentResult;
  workStatus?: WorkStatusResult;
  workMessages?: WorkMessagesResult;
  workReleases?: WorkReleasesResult;
}

function decodeAssessmentCurrentPayloadText(
  rawText: string,
  expectedSale: string,
): { ok: true; data: AssessmentCurrentResult } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: classifyCatalogHttpError(503, 'boardRead'),
    };
  }

  if (
    !isContractObjectRecord(parsed) ||
    !hasValidContractSecurityFlags(parsed) ||
    parsed.approved !== false ||
    parsed.production !== false ||
    !VALID_ASSESSMENT_STATES.has(String(parsed.status)) ||
    !isContractObjectRecord(parsed.summary) ||
    parsed.summary.sale !== expectedSale ||
    !isNonNegSafeInt(parsed.summary.eligible) ||
    !isNonNegSafeInt(parsed.summary.assigned) ||
    !isNonNegSafeInt(parsed.summary.complete) ||
    !isNonNegSafeInt(parsed.summary.incomplete) ||
    !Array.isArray(parsed.rows)
  ) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La consulta de suficiencia vigente no cumple con el contrato administrativo.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return { ok: true, data: parsed as unknown as AssessmentCurrentResult };
}

function decodeWorkStatusPayloadText(
  rawText: string,
  expectedSale: string,
): { ok: true; data: WorkStatusResult } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: classifyCatalogHttpError(503, 'boardRead') };
  }

  if (
    !isContractObjectRecord(parsed) ||
    !hasValidContractSecurityFlags(parsed) ||
    parsed.synthetic !== true ||
    !VALID_APPROVAL_STATES.has(String(parsed.approval)) ||
    !VALID_WORK_STAGES.has(String(parsed.stage)) ||
    !isContractObjectRecord(parsed.summary) ||
    parsed.summary.sale !== expectedSale ||
    !isNonNegSafeInt(parsed.version) ||
    !isNonNegSafeInt(parsed.approved) ||
    !isNonNegSafeInt(parsed.released) ||
    !isNonNegSafeInt(parsed.incidents) ||
    typeof parsed.completed !== 'boolean' ||
    typeof parsed.canWork !== 'boolean' ||
    !isValidUnitCountsMap(parsed.states, true) ||
    !Array.isArray(parsed.rows)
  ) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La consulta de estado de taller no cumple con el contrato administrativo.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return { ok: true, data: parsed as unknown as WorkStatusResult };
}

function isValidWorkMessageItem(val: unknown): boolean {
  if (!isContractObjectRecord(val) || hasForbiddenKeys(val)) return false;
  if (typeof val.notice !== 'string' || !CATALOG_UUID_PATTERN.test(val.notice)) return false;
  if (typeof val.state !== 'string') return false;
  if (typeof val.accessible !== 'boolean') return false;
  if (val.resolution !== null && typeof val.resolution !== 'string') return false;
  if (val.version !== null && !isNonNegSafeInt(val.version)) return false;
  return true;
}

function decodeWorkMessagesPayloadText(
  rawText: string,
): { ok: true; data: WorkMessagesResult } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: classifyCatalogHttpError(503, 'boardRead') };
  }

  if (
    !isContractObjectRecord(parsed) ||
    !hasValidContractSecurityFlags(parsed) ||
    parsed.synthetic !== true ||
    !isNonNegSafeInt(parsed.total) ||
    !Array.isArray(parsed.rows) ||
    !parsed.rows.every(isValidWorkMessageItem)
  ) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La consulta de avisos de la orden no cumple con el contrato administrativo.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return { ok: true, data: parsed as unknown as WorkMessagesResult };
}

function isValidReleaseInfoItem(val: unknown): val is ReleaseInfo {
  if (!isContractObjectRecord(val) || hasForbiddenKeys(val)) return false;
  if (typeof val.id !== 'string' || !CATALOG_UUID_PATTERN.test(val.id)) return false;
  if (!isNonNegSafeInt(val.version)) return false;
  if (typeof val.created !== 'string') return false;
  if (typeof val.current !== 'boolean' || typeof val.latest !== 'boolean') return false;
  if (!Array.isArray(val.lines) || !Array.isArray(val.stops) || !Array.isArray(val.reasons)) {
    return false;
  }
  return true;
}

function decodeWorkReleasesPayloadText(
  rawText: string,
): { ok: true; data: WorkReleasesResult } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: classifyCatalogHttpError(503, 'boardRead') };
  }

  if (
    !isContractObjectRecord(parsed) ||
    !hasValidContractSecurityFlags(parsed) ||
    parsed.synthetic !== true ||
    !isNonNegSafeInt(parsed.total) ||
    !Array.isArray(parsed.rows) ||
    !parsed.rows.every(isValidReleaseInfoItem)
  ) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        message: 'La consulta de liberaciones no cumple con el contrato administrativo.',
        securityBarrier: true,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return { ok: true, data: parsed as unknown as WorkReleasesResult };
}

const REPLY_STATE_LABELS: Record<ReplyState, string> = {
  PENDING: 'Pendiente de procesar',
  CORRELATED: 'Correlacionado',
  UNMATCHED: 'Sin coincidencia',
  AMBIGUOUS: 'Ambiguo',
  MANUAL_REVIEW: 'Revisión manual',
  BLOCKED: 'Bloqueado',
  STALE: 'Obsoleto',
};

export function getBoardReplyStateLabel(state: string): string {
  if (state in REPLY_STATE_LABELS) {
    return REPLY_STATE_LABELS[state as ReplyState];
  }
  return sanitizeDisplayToken(state);
}

export async function postBoardAssessmentCurrent(
  sale: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<AssessmentCurrentResult>> {
  const clean = sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'boardRead') };
  }
  return postCatalogCommand(
    { op: 'assessmentCurrent', sale: clean, page: 1, size: 50 },
    'boardRead',
    (raw) => decodeAssessmentCurrentPayloadText(raw, clean),
    signal,
    fetchImpl,
  );
}

export async function postBoardWorkStatus(
  sale: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<WorkStatusResult>> {
  const clean = sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'boardRead') };
  }
  return postCatalogCommand(
    { op: 'workStatus', sale: clean, page: 1, size: 50 },
    'boardRead',
    (raw) => decodeWorkStatusPayloadText(raw, clean),
    signal,
    fetchImpl,
  );
}

export async function postBoardWorkMessages(
  sale: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<WorkMessagesResult>> {
  const clean = sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'boardRead') };
  }
  return postCatalogCommand(
    { op: 'workMessages', sale: clean, page: 1, size: 50 },
    'boardRead',
    decodeWorkMessagesPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postBoardWorkReleases(
  sale: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<WorkReleasesResult>> {
  const clean = sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'boardRead') };
  }
  return postCatalogCommand(
    { op: 'workReleases', sale: clean, page: 1, size: 50 },
    'boardRead',
    decodeWorkReleasesPayloadText,
    signal,
    fetchImpl,
  );
}

export { formatPersonalizationReason, getCatalogClassMeta };
