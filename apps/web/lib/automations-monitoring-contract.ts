import type {
  LocalCatalogCommand,
  LocalDecision,
  LocalMonitoring,
  LocalSendHistory,
  SendStatus,
} from '@lumaes/contracts';
import {
  CATALOG_MAX_BODY_BYTES,
  CATALOG_UUID_PATTERN,
  classifyCatalogHttpError,
  hasValidContractSecurityFlags,
  isContractObjectRecord,
  measureUtf8Bytes,
  postCatalogCommand,
  type CatalogClientError,
  type CatalogPostResult,
} from './catalog-contract';
import {
  formatDecimalAmountString,
  inclusiveEndYmdToMexicoUtcExclusiveIso,
  isValidContractExternalId,
  isValidLocalYmd,
  mexicoLocalYmdToUtcStartIso,
  sanitizeDisplayToken,
} from './contract-sales';
import type { StatusMeta } from './format';
import {
  decodeSendHistoryPayloadText,
  formatPersonalizationReason,
  getDecisionStatusPresentation,
  isValidLocalDecision,
  PERSONALIZATION_SALE_PATTERN,
} from './order-personalization-contract';

export const AUTOMATIONS_PAGE_SIZES = [5, 10, 20, 50] as const;
export type AutomationsPageSize = (typeof AUTOMATIONS_PAGE_SIZES)[number];
export const AUTOMATIONS_DEFAULT_SIZE: AutomationsPageSize = 20;
export const AUTOMATIONS_MAX_SIZE = 50;

export const REVIEW_PAGE_SIZES = [5, 10, 20, 50] as const;
export type ReviewPageSize = (typeof REVIEW_PAGE_SIZES)[number];
export const REVIEW_DEFAULT_SIZE: ReviewPageSize = 10;

export const CATALOG_REASON_PATTERN = /^\w{1,80}$/;

export const AUTOMATIONS_PENDING_STATES = [
  'PREPARED',
  'QUEUED',
  'RESERVED',
  'VALIDATING',
  'SENDING',
] as const satisfies readonly SendStatus[];

export const AUTOMATIONS_ALL_SEND_STATES = [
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
] as const satisfies readonly SendStatus[];

const VALID_SEND_STATE_SET = new Set<string>(AUTOMATIONS_ALL_SEND_STATES);

export const UNCERTAIN_LOCKED_NOTICE =
  'Resultado incierto. No existe confirmación concluyente del proveedor. Los reenvíos automáticos permanecen bloqueados.';

export const REVIEW_COMMON_REASONS = [
  { code: 'previous_contact', label: 'previous_contact · Solicitud/contacto previo' },
  { code: 'contact_manual_review', label: 'contact_manual_review · Revisión de conversación' },
  { code: 'contact_blocked', label: 'contact_blocked · Contacto bloqueado' },
  { code: 'prepared_before', label: 'prepared_before · Borrador previo relacionado' },
  { code: 'template', label: 'template · Sin plantilla compatible activa' },
  { code: 'permission', label: 'permission · Sin permiso de mensajería' },
  { code: 'late_response', label: 'late_response · Evidencia fuera de orden' },
  { code: 'additional_or_instructions', label: 'additional_or_instructions · Regla manual / instrucciones' },
  { code: 'conflict', label: 'conflict · Conflicto de reglas activas' },
  { code: 'unknown_variant', label: 'unknown_variant · Variante no registrada' },
] as const;

export interface AutomationsSendFilters {
  state: SendStatus | '';
  sale: string;
  request: string;
  id: string;
  reason: string;
  fromYmd: string;
  toYmd: string;
}

export const EMPTY_AUTOMATIONS_SEND_FILTERS: AutomationsSendFilters = {
  state: '',
  sale: '',
  request: '',
  id: '',
  reason: '',
  fromYmd: '',
  toYmd: '',
};

export interface DecisionReviewResponse {
  source: 'contract';
  commercial: false;
  automationAllowed: false;
  page: number;
  size: number;
  total: number;
  records: LocalDecision[];
}

export type AutomationSendRow = LocalMonitoring['rows'][number];

export interface OldestPendingAgePresentation {
  primary: string;
  detail: string;
  isUnavailable: boolean;
}

export interface AutomationsSendIndicators {
  counts: Record<SendStatus, number>;
  pendingCount: number;
  confirmedCount: number;
  uncertainCount: number;
  rejectedCount: number;
  blockedCount: number;
  acceptedCount: number;
  cancelledCount: number;
  staleCount: number;
  manualReviewCount: number;
  unknownGroups: Array<{ state: string; count: number }>;
  oldestPending: OldestPendingAgePresentation;
}

const SEND_STATUS_DISPLAY_META: Record<SendStatus, StatusMeta> = {
  PREPARED: { label: 'Preparada', tone: 'info', icon: 'clock' },
  QUEUED: { label: 'En cola', tone: 'info', icon: 'clock' },
  RESERVED: { label: 'Reservada', tone: 'info', icon: 'layers' },
  VALIDATING: { label: 'Validando', tone: 'info', icon: 'eye' },
  SENDING: { label: 'Transmitiendo', tone: 'info', icon: 'message' },
  ACCEPTED: { label: 'Aceptada', tone: 'info', icon: 'check' },
  CONFIRMED: { label: 'Confirmada en prueba', tone: 'success', icon: 'check' },
  REJECTED: { label: 'Rechazada', tone: 'danger', icon: 'slash' },
  UNCERTAIN: { label: 'Incierta', tone: 'warning', icon: 'alert' },
  BLOCKED: { label: 'Bloqueada', tone: 'danger', icon: 'slash' },
  CANCELLED: { label: 'Cancelada', tone: 'neutral', icon: 'minus' },
  STALE: { label: 'Obsoleta', tone: 'neutral', icon: 'minus' },
  MANUAL_REVIEW: { label: 'Revisión manual', tone: 'warning', icon: 'eye' },
};

const AUTOMATION_REASON_OVERRIDES: Record<string, string> = {
  no_confirmation: 'Sin confirmación concluyente del proveedor privado (UNCERTAIN)',
  interrupted: 'Transmisión interrumpida antes de obtener confirmación concluyente',
};

function makeAutomationsContractError(message: string): {
  ok: false;
  error: CatalogClientError;
} {
  return {
    ok: false,
    error: {
      kind: 'contract_error',
      statusCode: 200,
      message,
      securityBarrier: true,
      needsLogin: false,
      isConflict: false,
    },
  };
}

function isIsoDateString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && Number.isFinite(Date.parse(value));
}

export function isValidAutomationsPageSize(value: number): value is AutomationsPageSize {
  return (AUTOMATIONS_PAGE_SIZES as readonly number[]).includes(value);
}

export function hasActiveSendFilters(filters: AutomationsSendFilters): boolean {
  return Boolean(
    filters.state ||
      filters.sale.trim() ||
      filters.request.trim() ||
      filters.id.trim() ||
      filters.reason.trim() ||
      filters.fromYmd.trim() ||
      filters.toYmd.trim(),
  );
}

export function describeActiveSendFilters(filters: AutomationsSendFilters): string[] {
  const tags: string[] = [];
  if (filters.state) {
    tags.push(`Estado: ${getAutomationSendStatusPresentation(filters.state).label}`);
  }
  if (filters.sale.trim()) {
    tags.push(`Orden: ${filters.sale.trim()}`);
  }
  if (filters.fromYmd.trim()) {
    tags.push(`Desde: ${filters.fromYmd.trim()} (CDMX)`);
  }
  if (filters.toYmd.trim()) {
    tags.push(`Hasta (incl.): ${filters.toYmd.trim()} (CDMX)`);
  }
  if (filters.request.trim()) {
    tags.push(`Solicitud: ${filters.request.trim().toLowerCase()}`);
  }
  if (filters.id.trim()) {
    tags.push(`Intención: ${filters.id.trim().toLowerCase()}`);
  }
  if (filters.reason.trim()) {
    tags.push(`Motivo exacto: ${filters.reason.trim()}`);
  }
  return tags;
}

export function buildSendPageCommand(input: {
  filters: AutomationsSendFilters;
  page: number;
  size: number;
}):
  | {
      ok: true;
      command: Extract<LocalCatalogCommand, { op: 'sendPage' }>;
      normalizedFilters: AutomationsSendFilters;
      activeTags: string[];
    }
  | {
      ok: false;
      field: keyof AutomationsSendFilters | 'page' | 'size' | 'body';
      message: string;
    } {
  if (!Number.isSafeInteger(input.page) || input.page < 1 || input.page > 1_000_000) {
    return {
      ok: false,
      field: 'page',
      message: 'El número de página debe ser un entero positivo (desde 1).',
    };
  }
  if (!Number.isSafeInteger(input.size) || input.size < 1 || input.size > AUTOMATIONS_MAX_SIZE) {
    return {
      ok: false,
      field: 'size',
      message: `El tamaño de página debe estar entre 1 y ${AUTOMATIONS_MAX_SIZE} registros.`,
    };
  }

  const rawState = input.filters.state;
  if (rawState && !VALID_SEND_STATE_SET.has(rawState)) {
    return { ok: false, field: 'state', message: 'El estado seleccionado no es válido.' };
  }

  const sale = input.filters.sale.trim();
  if (sale && !PERSONALIZATION_SALE_PATTERN.test(sale)) {
    return {
      ok: false,
      field: 'sale',
      message:
        'Orden inválida: introduce el identificador exacto de 1 a 30 dígitos numéricos sin ceros iniciales.',
    };
  }

  const request = input.filters.request.trim().toLowerCase();
  if (request && !CATALOG_UUID_PATTERN.test(request)) {
    return {
      ok: false,
      field: 'request',
      message: 'El identificador de solicitud debe tener formato UUID válido.',
    };
  }

  const id = input.filters.id.trim().toLowerCase();
  if (id && !CATALOG_UUID_PATTERN.test(id)) {
    return {
      ok: false,
      field: 'id',
      message: 'El identificador de intención debe tener formato UUID válido.',
    };
  }

  const reason = input.filters.reason.trim();
  if (reason && !CATALOG_REASON_PATTERN.test(reason)) {
    return {
      ok: false,
      field: 'reason',
      message:
        'El motivo exacto solo admite de 1 a 80 caracteres alfanuméricos o guion bajo (p. ej. fixture_lost o previous_contact).',
    };
  }

  const fromYmd = input.filters.fromYmd.trim();
  const toYmd = input.filters.toYmd.trim();
  let fromUtc: string | undefined;
  let toUtc: string | undefined;

  if (fromYmd) {
    if (!isValidLocalYmd(fromYmd)) {
      return {
        ok: false,
        field: 'fromYmd',
        message: 'La fecha inicial no es una fecha calendario válida (AAAA-MM-DD).',
      };
    }
    const iso = mexicoLocalYmdToUtcStartIso(fromYmd);
    if (!iso) {
      return {
        ok: false,
        field: 'fromYmd',
        message: 'No se pudo convertir la fecha inicial usando America/Mexico_City.',
      };
    }
    fromUtc = iso;
  }

  if (toYmd) {
    if (!isValidLocalYmd(toYmd)) {
      return {
        ok: false,
        field: 'toYmd',
        message: 'La fecha final no es una fecha calendario válida (AAAA-MM-DD).',
      };
    }
    const iso = inclusiveEndYmdToMexicoUtcExclusiveIso(toYmd);
    if (!iso) {
      return {
        ok: false,
        field: 'toYmd',
        message: 'No se pudo convertir la fecha final usando America/Mexico_City.',
      };
    }
    toUtc = iso;
  }

  if (fromYmd && toYmd && (fromYmd > toYmd || (fromUtc && toUtc && fromUtc >= toUtc))) {
    return {
      ok: false,
      field: 'fromYmd',
      message: 'Período inválido: la fecha inicial (CDMX) no puede ser posterior a la final.',
    };
  }

  const command: Extract<LocalCatalogCommand, { op: 'sendPage' }> = {
    op: 'sendPage',
    page: input.page,
    size: input.size,
  };
  if (rawState) command.state = rawState;
  if (sale) command.sale = sale;
  if (request) command.request = request;
  if (id) command.id = id;
  if (reason) command.reason = reason;
  if (fromUtc) command.from = fromUtc;
  if (toUtc) command.to = toUtc;

  if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
    return {
      ok: false,
      field: 'body',
      message: 'La solicitud excede el límite máximo permitido de 4096 bytes.',
    };
  }

  const normalizedFilters: AutomationsSendFilters = {
    state: rawState,
    sale,
    request,
    id,
    reason,
    fromYmd,
    toYmd,
  };

  return {
    ok: true,
    command,
    normalizedFilters,
    activeTags: describeActiveSendFilters(normalizedFilters),
  };
}

export function buildDecisionReviewCommand(input: {
  reason: string;
  page: number;
  size: number;
}):
  | { ok: true; command: Extract<LocalCatalogCommand, { op: 'decisionReview' }>; normalizedReason: string }
  | { ok: false; field: 'reason' | 'page' | 'size' | 'body'; message: string } {
  if (!Number.isSafeInteger(input.page) || input.page < 1 || input.page > 1_000_000) {
    return {
      ok: false,
      field: 'page',
      message: 'La página de revisión debe ser un entero positivo (desde 1).',
    };
  }
  if (!Number.isSafeInteger(input.size) || input.size < 1 || input.size > AUTOMATIONS_MAX_SIZE) {
    return {
      ok: false,
      field: 'size',
      message: `El tamaño de revisión debe estar entre 1 y ${AUTOMATIONS_MAX_SIZE}.`,
    };
  }
  const reason = input.reason.trim();
  if (reason && !CATALOG_REASON_PATTERN.test(reason)) {
    return {
      ok: false,
      field: 'reason',
      message:
        'El motivo exacto de revisión solo admite de 1 a 80 caracteres alfanuméricos o guion bajo.',
    };
  }

  const command: Extract<LocalCatalogCommand, { op: 'decisionReview' }> = {
    op: 'decisionReview',
    page: input.page,
    size: input.size,
  };
  if (reason) command.reason = reason;

  if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
    return {
      ok: false,
      field: 'body',
      message: 'La consulta de revisión excede el límite de 4096 bytes.',
    };
  }

  return { ok: true, command, normalizedReason: reason };
}

export function decodeLocalMonitoringPayloadText(
  rawText: string,
): { ok: true; data: LocalMonitoring } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return makeAutomationsContractError(
      'La respuesta de seguimiento de automatizaciones no contiene JSON válido.',
    );
  }

  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return makeAutomationsContractError(
      'La respuesta de automatizaciones incumple las invariantes de seguridad del contrato.',
    );
  }

  const validTopMetrics =
    typeof parsed.page === 'number' &&
    Number.isSafeInteger(parsed.page) &&
    parsed.page >= 1 &&
    typeof parsed.size === 'number' &&
    Number.isSafeInteger(parsed.size) &&
    parsed.size >= 1 &&
    parsed.size <= AUTOMATIONS_MAX_SIZE &&
    typeof parsed.total === 'number' &&
    Number.isSafeInteger(parsed.total) &&
    parsed.total >= 0 &&
    typeof parsed.pending === 'number' &&
    Number.isSafeInteger(parsed.pending) &&
    parsed.pending >= 0 &&
    typeof parsed.duplicates === 'number' &&
    Number.isSafeInteger(parsed.duplicates) &&
    parsed.duplicates >= 0 &&
    (parsed.oldestMs === null ||
      (typeof parsed.oldestMs === 'number' &&
        Number.isFinite(parsed.oldestMs) &&
        parsed.oldestMs >= 0)) &&
    typeof parsed.consumer === 'string' &&
    parsed.consumer.length > 0 &&
    typeof parsed.interlock === 'string' &&
    parsed.interlock.length > 0;

  if (!validTopMetrics || !Array.isArray(parsed.rows) || !Array.isArray(parsed.groups)) {
    return makeAutomationsContractError(
      'La estructura devuelta no coincide con el contrato LocalMonitoring.',
    );
  }

  const validRows = (parsed.rows as unknown[]).every(
    (row) =>
      isContractObjectRecord(row) &&
      typeof row.id === 'string' &&
      CATALOG_UUID_PATTERN.test(row.id) &&
      typeof row.request === 'string' &&
      CATALOG_UUID_PATTERN.test(row.request) &&
      typeof row.state === 'string' &&
      row.state.length > 0 &&
      isIsoDateString(row.created) &&
      isIsoDateString(row.updated) &&
      (row.error === null || typeof row.error === 'string') &&
      typeof row.attempts === 'number' &&
      Number.isSafeInteger(row.attempts) &&
      row.attempts >= 0 &&
      typeof row.duplicates === 'number' &&
      Number.isSafeInteger(row.duplicates) &&
      row.duplicates >= 0 &&
      Array.isArray(row.orders) &&
      row.orders.every((o) => typeof o === 'string' && o.length > 0),
  );

  const validGroups = (parsed.groups as unknown[]).every(
    (g) =>
      isContractObjectRecord(g) &&
      typeof g.state === 'string' &&
      g.state.length > 0 &&
      typeof g.count === 'number' &&
      Number.isSafeInteger(g.count) &&
      g.count >= 0,
  );

  const validLast =
    parsed.last === null ||
    (isContractObjectRecord(parsed.last) &&
      typeof parsed.last.id === 'string' &&
      CATALOG_UUID_PATTERN.test(parsed.last.id) &&
      typeof parsed.last.state === 'string' &&
      parsed.last.state.length > 0 &&
      isIsoDateString(parsed.last.updated));

  const validLatest =
    parsed.latest === null ||
    (isContractObjectRecord(parsed.latest) &&
      typeof parsed.latest.error === 'string' &&
      parsed.latest.error.length > 0 &&
      isIsoDateString(parsed.latest.updated));

  if (!validRows || !validGroups || !validLast || !validLatest) {
    return makeAutomationsContractError(
      'Uno o más registros o agregados de automatizaciones incumplen el contrato LocalMonitoring.',
    );
  }

  return { ok: true, data: parsed as unknown as LocalMonitoring };
}

export function decodeDecisionReviewPayloadText(
  rawText: string,
): { ok: true; data: DecisionReviewResponse } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return makeAutomationsContractError(
      'La respuesta de decisiones para revisión no contiene JSON válido.',
    );
  }

  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return makeAutomationsContractError(
      'La respuesta de decisiones para revisión incumple las invariantes de seguridad.',
    );
  }

  const validMeta =
    typeof parsed.page === 'number' &&
    Number.isSafeInteger(parsed.page) &&
    parsed.page >= 1 &&
    typeof parsed.size === 'number' &&
    Number.isSafeInteger(parsed.size) &&
    parsed.size >= 1 &&
    parsed.size <= AUTOMATIONS_MAX_SIZE &&
    typeof parsed.total === 'number' &&
    Number.isSafeInteger(parsed.total) &&
    parsed.total >= 0 &&
    Array.isArray(parsed.records) &&
    parsed.records.every(isValidLocalDecision);

  if (!validMeta) {
    return makeAutomationsContractError(
      'La estructura de decisiones para revisión no coincide con el contrato paginado.',
    );
  }

  return { ok: true, data: parsed as unknown as DecisionReviewResponse };
}

export function decodeVerifiedSendHistoryPayloadText(
  rawText: string,
  expectedIntentId: string,
  expectedRequestId?: string,
): { ok: true; data: LocalSendHistory } | { ok: false; error: CatalogClientError } {
  const decoded = decodeSendHistoryPayloadText(rawText);
  if (!decoded.ok) {
    return decoded;
  }
  if (decoded.data.row.id !== expectedIntentId) {
    return makeAutomationsContractError(
      'La respuesta de historial no corresponde a la intención seleccionada.',
    );
  }
  if (expectedRequestId && decoded.data.row.request !== expectedRequestId) {
    return makeAutomationsContractError(
      'La solicitud asociada al historial no coincide con el registro consultado.',
    );
  }
  return decoded;
}

export async function postSendPage(
  input: { filters: AutomationsSendFilters; page: number; size: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<LocalMonitoring>> {
  const built = buildSendPageCommand(input);
  if (!built.ok) {
    return {
      ok: false,
      error: {
        kind: 'parameters',
        statusCode: 400,
        message: built.message,
        securityBarrier: false,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return postCatalogCommand(
    built.command,
    'automationsRead',
    decodeLocalMonitoringPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postDecisionReview(
  input: { reason: string; page: number; size: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<DecisionReviewResponse>> {
  const built = buildDecisionReviewCommand(input);
  if (!built.ok) {
    return {
      ok: false,
      error: {
        kind: 'parameters',
        statusCode: 400,
        message: built.message,
        securityBarrier: false,
        needsLogin: false,
        isConflict: false,
      },
    };
  }

  return postCatalogCommand(
    built.command,
    'automationsRead',
    decodeDecisionReviewPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postAutomationsSendHistory(
  intentId: string,
  expectedRequestId?: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<LocalSendHistory>> {
  const trimmed = intentId.trim().toLowerCase();
  if (!CATALOG_UUID_PATTERN.test(trimmed)) {
    return {
      ok: false,
      error: {
        kind: 'parameters',
        statusCode: 400,
        message: 'Identificador UUID de intención inválido.',
        securityBarrier: false,
        needsLogin: false,
        isConflict: false,
      },
    };
  }
  const command: { op: 'sendHistory'; id: string } = {
    op: 'sendHistory',
    id: trimmed,
  };
  if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
    return { ok: false, error: classifyCatalogHttpError(413, 'automationsRead') };
  }
  return postCatalogCommand(
    command,
    'automationsRead',
    (raw) => decodeVerifiedSendHistoryPayloadText(raw, trimmed, expectedRequestId),
    signal,
    fetchImpl,
  );
}

export function getAutomationSendStatusPresentation(state: string): {
  label: string;
  tone: StatusMeta['tone'];
  icon: StatusMeta['icon'];
  isUnknown: boolean;
} {
  if (VALID_SEND_STATE_SET.has(state)) {
    const meta = SEND_STATUS_DISPLAY_META[state as SendStatus];
    return { ...meta, isUnknown: false };
  }
  return {
    label: `Estado: ${sanitizeDisplayToken(state)}`,
    tone: 'neutral',
    icon: 'help',
    isUnknown: true,
  };
}

export function formatAutomationReason(
  reason: string | null | undefined,
  fallback = 'Sin motivo registrado',
): string {
  if (!reason || !reason.trim()) return fallback;
  const trimmed = reason.trim();
  if (trimmed in AUTOMATION_REASON_OVERRIDES) {
    return AUTOMATION_REASON_OVERRIDES[trimmed];
  }
  return formatPersonalizationReason(trimmed, fallback);
}

export function formatOldestPendingAge(
  oldestMs: number | null,
  pendingCount: number,
): OldestPendingAgePresentation {
  if (oldestMs === null) {
    if (pendingCount === 0) {
      return {
        primary: 'Sin pendientes',
        detail: 'No existen intenciones pendientes dentro del conjunto consultado.',
        isUnavailable: false,
      };
    }
    return {
      primary: 'No disponible',
      detail: 'El servidor reportó trabajo pendiente pero no indicó antigüedad.',
      isUnavailable: true,
    };
  }

  const wholeSeconds = Math.floor(oldestMs / 1000);
  const groupedMs = `${formatDecimalAmountString(String(Math.round(oldestMs)))} ms`;
  if (wholeSeconds < 60) {
    return {
      primary: `${formatDecimalAmountString(String(wholeSeconds))} s`,
      detail: `Antigüedad mínima de creación pendiente (${groupedMs})`,
      isUnavailable: false,
    };
  }
  const totalMinutes = Math.floor(wholeSeconds / 60);
  if (totalMinutes < 60) {
    const remSec = wholeSeconds % 60;
    return {
      primary: `${formatDecimalAmountString(String(totalMinutes))} min ${remSec} s`,
      detail: `Antigüedad mínima de creación pendiente (${groupedMs})`,
      isUnavailable: false,
    };
  }
  const hours = Math.floor(totalMinutes / 60);
  const remMin = totalMinutes % 60;
  return {
    primary: `${formatDecimalAmountString(String(hours))} h ${remMin} min`,
    detail: `Antigüedad mínima de creación pendiente (${groupedMs})`,
    isUnavailable: false,
  };
}

export function deriveSendPageIndicators(data: LocalMonitoring): AutomationsSendIndicators {
  const counts: Record<SendStatus, number> = {
    PREPARED: 0,
    QUEUED: 0,
    RESERVED: 0,
    VALIDATING: 0,
    SENDING: 0,
    ACCEPTED: 0,
    CONFIRMED: 0,
    REJECTED: 0,
    UNCERTAIN: 0,
    BLOCKED: 0,
    CANCELLED: 0,
    STALE: 0,
    MANUAL_REVIEW: 0,
  };
  const unknownMap = new Map<string, number>();

  for (const g of data.groups) {
    if (VALID_SEND_STATE_SET.has(g.state)) {
      const k = g.state as SendStatus;
      counts[k] += g.count;
    } else {
      const safeKey = sanitizeDisplayToken(g.state);
      unknownMap.set(safeKey, (unknownMap.get(safeKey) ?? 0) + g.count);
    }
  }

  // Solo PREPARED, QUEUED, RESERVED, VALIDATING y SENDING son pendientes (nunca ACCEPTED/UNCERTAIN).
  const pendingFromGroups =
    counts.PREPARED + counts.QUEUED + counts.RESERVED + counts.VALIDATING + counts.SENDING;
  const pendingCount = Number.isSafeInteger(data.pending) ? data.pending : pendingFromGroups;

  return {
    counts,
    pendingCount,
    confirmedCount: counts.CONFIRMED,
    uncertainCount: counts.UNCERTAIN,
    rejectedCount: counts.REJECTED,
    blockedCount: counts.BLOCKED,
    acceptedCount: counts.ACCEPTED,
    cancelledCount: counts.CANCELLED,
    staleCount: counts.STALE,
    manualReviewCount: counts.MANUAL_REVIEW,
    unknownGroups: Array.from(unknownMap.entries()).map(([state, count]) => ({ state, count })),
    oldestPending: formatOldestPendingAge(data.oldestMs, pendingCount),
  };
}

export function getServiceSignalPresentation(
  kind: 'consumer' | 'interlock',
  value: string,
): {
  title: string;
  badgeLabel: string;
  tone: StatusMeta['tone'];
  description: string;
  isUnknown: boolean;
} {
  if (value === 'unknown') {
    if (kind === 'consumer') {
      return {
        title: 'Consumidor',
        badgeLabel: 'Desconocido',
        tone: 'neutral',
        description:
          'Sin señal verificable de actividad actual ni heartbeat persistido. No implica ejecución activa ni detenida.',
        isUnknown: true,
      };
    }
    return {
      title: 'Interruptor de emergencia',
      badgeLabel: 'Desconocido',
      tone: 'neutral',
      description:
        'No existe evidencia verificable del estado operativo instantáneo en este contrato; sin control de cambio.',
      isUnknown: true,
    };
  }

  // Jamás presentar un estado no acreditado como activo/saludable
  return {
    title: kind === 'consumer' ? 'Consumidor' : 'Interruptor de emergencia',
    badgeLabel: sanitizeDisplayToken(value),
    tone: 'warning',
    description:
      'Señal no catalogada en este cliente; requiere validación explícita en futura fase de backend.',
    isUnknown: false,
  };
}

export function buildVerifiedPersonalizationHref(externalOrderId: string): string | null {
  const trimmed = externalOrderId.trim();
  if (!isValidContractExternalId(trimmed) || !PERSONALIZATION_SALE_PATTERN.test(trimmed)) {
    return null;
  }
  return `/pedidos/contrato/${encodeURIComponent(trimmed)}?vista=personalizacion`;
}

export { getDecisionStatusPresentation };
