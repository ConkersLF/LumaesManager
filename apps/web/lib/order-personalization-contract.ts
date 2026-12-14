import type {
  CatalogClass,
  LocalCatalogCommand,
  LocalDecision,
  LocalOrderHistory,
  LocalSendHistory,
} from '@lumaes/contracts';
import {
  CATALOG_MAX_BODY_BYTES,
  CATALOG_UUID_PATTERN,
  classifyCatalogHttpError,
  getCatalogClassMeta,
  getResolutionReasonLabel,
  hasValidContractSecurityFlags,
  isContractObjectRecord,
  isValidResolution,
  measureUtf8Bytes,
  postCatalogCommand,
  type CatalogClientError,
  type CatalogPostResult,
} from './catalog-contract';
import { sanitizeDisplayToken } from './contract-sales';
import type { StatusMeta } from './format';

export const ORDER_PERSONALIZATION_PAGE_SIZES = [5, 10, 20, 50] as const;
export type OrderPersonalizationPageSize = (typeof ORDER_PERSONALIZATION_PAGE_SIZES)[number];
export const ORDER_PERSONALIZATION_DEFAULT_SIZE: OrderPersonalizationPageSize = 10;
export const ORDER_PERSONALIZATION_MAX_SIZE = 50;

export const PERSONALIZATION_SALE_PATTERN = /^[1-9]\d{0,29}$/;
const NON_NEG_INT_STRING_PATTERN = /^(?:0|[1-9]\d{0,39})$/;

export type OrderPersonalizationRequest = LocalOrderHistory['requests'][number];
export type OrderPersonalizationSend = OrderPersonalizationRequest['sends'][number];

export interface DecisionRecordsResponse {
  source: 'contract';
  commercial: false;
  automationAllowed: false;
  records: LocalDecision[];
}

export interface DraftValidityPresentation {
  isAvailable: boolean;
  draftText: string | null;
  fallbackText: 'Borrador no disponible';
  validityStatus: 'valid_window' | 'expired' | 'invalidated' | 'stale';
  validityLabel: string;
  validityTone: StatusMeta['tone'];
  detailNote: string;
}

export function isValidOrderPersonalizationSaleId(sale: string): boolean {
  return PERSONALIZATION_SALE_PATTERN.test(sale.trim());
}

export function isValidOrderPersonalizationSize(
  value: number,
): value is OrderPersonalizationPageSize {
  return (ORDER_PERSONALIZATION_PAGE_SIZES as readonly number[]).includes(value);
}

export function buildOrderPersonalizationCommand(
  sale: string,
  page = 1,
  size: number = ORDER_PERSONALIZATION_DEFAULT_SIZE,
):
  | { ok: true; command: Extract<LocalCatalogCommand, { op: 'orderPersonalization' }> }
  | { ok: false; message: string } {
  const trimmedSale = sale.trim();
  if (!PERSONALIZATION_SALE_PATTERN.test(trimmedSale)) {
    return {
      ok: false,
      message:
        'El identificador de venta debe contener entre 1 y 30 dígitos numéricos sin ceros a la izquierda.',
    };
  }
  const safePage = Number.isInteger(page) && page >= 1 && page <= 1_000_000 ? page : 1;
  const safeSize =
    Number.isInteger(size) && size >= 1 && size <= ORDER_PERSONALIZATION_MAX_SIZE
      ? size
      : ORDER_PERSONALIZATION_DEFAULT_SIZE;

  const command: Extract<LocalCatalogCommand, { op: 'orderPersonalization' }> = {
    op: 'orderPersonalization',
    sale: trimmedSale,
    page: safePage,
    size: safeSize,
  };
  if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
    return { ok: false, message: 'La solicitud excede el límite máximo de 4096 bytes.' };
  }
  return { ok: true, command };
}

export function buildDecisionReadCommand(
  op: 'decisionCurrent' | 'decisionHistory',
  requestId: string,
):
  | { ok: true; command: { op: 'decisionCurrent' | 'decisionHistory'; request: string } }
  | { ok: false; message: string } {
  if (!CATALOG_UUID_PATTERN.test(requestId)) {
    return { ok: false, message: 'Identificador UUID de solicitud inválido.' };
  }
  const command = { op, request: requestId } as const;
  if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
    return { ok: false, message: 'La solicitud excede el límite máximo de 4096 bytes.' };
  }
  return { ok: true, command };
}

export function buildSendHistoryCommand(
  id: string,
):
  | { ok: true; command: { op: 'sendHistory'; id: string } }
  | { ok: false; message: string } {
  if (!CATALOG_UUID_PATTERN.test(id)) {
    return { ok: false, message: 'Identificador UUID de intención de envío inválido.' };
  }
  const command = { op: 'sendHistory' as const, id };
  if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
    return { ok: false, message: 'La solicitud excede el límite máximo de 4096 bytes.' };
  }
  return { ok: true, command };
}

function makePersonalizationContractError(message: string): {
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

export function isValidLocalDecision(val: unknown): val is LocalDecision {
  if (!isContractObjectRecord(val)) return false;
  if ('source' in val && val.source !== undefined && val.source !== 'contract') return false;
  if ('commercial' in val && val.commercial !== undefined && val.commercial !== false) return false;
  if (
    'automationAllowed' in val &&
    val.automationAllowed !== undefined &&
    val.automationAllowed !== false
  ) {
    return false;
  }
  return (
    typeof val.id === 'string' &&
    CATALOG_UUID_PATTERN.test(val.id) &&
    typeof val.version === 'number' &&
    Number.isSafeInteger(val.version) &&
    val.version >= 1 &&
    typeof val.state === 'string' &&
    val.state.length > 0 &&
    typeof val.original === 'string' &&
    val.original.length > 0 &&
    typeof val.reason === 'string' &&
    (val.draft === null || typeof val.draft === 'string') &&
    (val.template === null ||
      (typeof val.template === 'string' && CATALOG_UUID_PATTERN.test(val.template))) &&
    Array.isArray(val.orders) &&
    val.orders.every((o) => typeof o === 'string') &&
    typeof val.created === 'string' &&
    typeof val.expires === 'string' &&
    (val.invalidated === null || typeof val.invalidated === 'string')
  );
}

function isValidSendHistoryBody(val: unknown): val is LocalSendHistory {
  if (!isContractObjectRecord(val) || !hasValidContractSecurityFlags(val)) return false;
  if (!isContractObjectRecord(val.row) || !Array.isArray(val.history)) return false;

  const r = val.row;
  const rowValid =
    typeof r.id === 'string' &&
    CATALOG_UUID_PATTERN.test(r.id) &&
    typeof r.request === 'string' &&
    CATALOG_UUID_PATTERN.test(r.request) &&
    typeof r.state === 'string' &&
    r.state.length > 0 &&
    typeof r.created === 'string' &&
    typeof r.updated === 'string' &&
    (r.error === null || typeof r.error === 'string') &&
    typeof r.attempts === 'number' &&
    Number.isSafeInteger(r.attempts) &&
    r.attempts >= 0 &&
    typeof r.duplicates === 'number' &&
    Number.isSafeInteger(r.duplicates) &&
    r.duplicates >= 0 &&
    (r.receipt === null || typeof r.receipt === 'string') &&
    typeof r.draftVersion === 'number' &&
    Number.isSafeInteger(r.draftVersion) &&
    typeof r.templateVersion === 'number' &&
    Number.isSafeInteger(r.templateVersion);

  if (!rowValid) return false;

  return val.history.every(
    (entry) =>
      isContractObjectRecord(entry) &&
      typeof entry.state === 'string' &&
      entry.state.length > 0 &&
      typeof entry.at === 'string' &&
      (entry.reason === null || typeof entry.reason === 'string'),
  );
}

function isValidEvaluation(val: unknown): val is OrderPersonalizationRequest['evaluation'] {
  if (!isContractObjectRecord(val)) return false;
  if ('source' in val && val.source !== undefined && val.source !== 'contract') return false;
  if ('commercial' in val && val.commercial !== undefined && val.commercial !== false) return false;
  if (
    'automationAllowed' in val &&
    val.automationAllowed !== undefined &&
    val.automationAllowed !== false
  ) {
    return false;
  }

  if (
    typeof val.evaluated !== 'string' ||
    typeof val.review !== 'boolean' ||
    typeof val.incomplete !== 'boolean' ||
    !Array.isArray(val.lines) ||
    !isContractObjectRecord(val.summary)
  ) {
    return false;
  }

  const s = val.summary;
  const summaryValid =
    typeof s.engraving === 'string' &&
    NON_NEG_INT_STRING_PATTERN.test(s.engraving) &&
    typeof s.standard === 'string' &&
    NON_NEG_INT_STRING_PATTERN.test(s.standard) &&
    typeof s.unknown === 'string' &&
    NON_NEG_INT_STRING_PATTERN.test(s.unknown) &&
    typeof s.ambiguous === 'string' &&
    NON_NEG_INT_STRING_PATTERN.test(s.ambiguous) &&
    (s.units === null ||
      (typeof s.units === 'string' && NON_NEG_INT_STRING_PATTERN.test(s.units))) &&
    typeof s.lineCount === 'number' &&
    Number.isSafeInteger(s.lineCount) &&
    s.lineCount >= 0;

  if (!summaryValid) return false;

  return val.lines.every((line): boolean => {
    if (!isContractObjectRecord(line) || !isValidResolution(line)) return false;
    const rec = line as Record<string, unknown>;
    return (
      typeof rec.item === 'string' &&
      typeof rec.order === 'string' &&
      (rec.variation === null || typeof rec.variation === 'string') &&
      (rec.sku === null || typeof rec.sku === 'string')
    );
  });
}

export function decodeOrderPersonalizationPayloadText(
  rawText: string,
  expectedSale: string,
): { ok: true; data: LocalOrderHistory } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return makePersonalizationContractError(
      'La respuesta de personalización e historial no contiene JSON válido.',
    );
  }

  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return makePersonalizationContractError(
      'La respuesta de personalización incumple las invariantes de seguridad del contrato.',
    );
  }

  if (typeof parsed.sale !== 'string' || parsed.sale !== expectedSale) {
    return makePersonalizationContractError(
      'La respuesta recibida no coincide con la venta solicitada.',
    );
  }

  const validMeta =
    (parsed.pack === null || typeof parsed.pack === 'string') &&
    typeof parsed.page === 'number' &&
    Number.isSafeInteger(parsed.page) &&
    parsed.page >= 1 &&
    typeof parsed.size === 'number' &&
    Number.isSafeInteger(parsed.size) &&
    parsed.size >= 1 &&
    parsed.size <= ORDER_PERSONALIZATION_MAX_SIZE &&
    typeof parsed.total === 'number' &&
    Number.isSafeInteger(parsed.total) &&
    parsed.total >= 0 &&
    Array.isArray(parsed.requests);

  if (!validMeta) {
    return makePersonalizationContractError(
      'La estructura paginada no coincide con el contrato LocalOrderHistory.',
    );
  }

  const validRequests = (parsed.requests as unknown[]).every(
    (item) =>
      isContractObjectRecord(item) &&
      typeof item.request === 'string' &&
      CATALOG_UUID_PATTERN.test(item.request) &&
      isValidEvaluation(item.evaluation) &&
      Array.isArray(item.records) &&
      item.records.every(isValidLocalDecision) &&
      Array.isArray(item.sends) &&
      item.sends.every(
        (send) =>
          isContractObjectRecord(send) &&
          typeof send.decision === 'string' &&
          CATALOG_UUID_PATTERN.test(send.decision) &&
          isValidSendHistoryBody(send),
      ),
  );

  if (!validRequests) {
    return makePersonalizationContractError(
      'Uno o más registros de evaluación, decisión o envío incumplen el contrato LocalOrderHistory.',
    );
  }

  return { ok: true, data: parsed as unknown as LocalOrderHistory };
}

export function decodeDecisionRecordsPayloadText(
  rawText: string,
): { ok: true; data: DecisionRecordsResponse } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return makePersonalizationContractError(
      'La respuesta de decisiones no contiene JSON válido.',
    );
  }

  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return makePersonalizationContractError(
      'La respuesta de decisiones incumple las invariantes de seguridad del contrato.',
    );
  }

  if (!Array.isArray(parsed.records) || !parsed.records.every(isValidLocalDecision)) {
    return makePersonalizationContractError(
      'Los registros devueltos no cumplen con el contrato LocalDecision.',
    );
  }

  return { ok: true, data: parsed as unknown as DecisionRecordsResponse };
}

export function decodeSendHistoryPayloadText(
  rawText: string,
): { ok: true; data: LocalSendHistory } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return makePersonalizationContractError(
      'La auditoría de envío no contiene JSON válido.',
    );
  }

  if (!isValidSendHistoryBody(parsed)) {
    return makePersonalizationContractError(
      'La auditoría de envío incumple las invariantes o estructura LocalSendHistory.',
    );
  }

  return { ok: true, data: parsed };
}

const DECISION_STATUS_META: Record<
  string,
  { label: string; tone: StatusMeta['tone'] }
> = {
  WAITING_PAYMENT: { label: 'Esperando pago', tone: 'warning' },
  CANCELLED: { label: 'Venta cancelada', tone: 'danger' },
  NOT_REQUIRED: { label: 'Sin personalización', tone: 'neutral' },
  WAITING_DATA: { label: 'Información insuficiente', tone: 'warning' },
  WAITING_CONVERSATION: { label: 'Conversación pendiente', tone: 'warning' },
  MANUAL_REVIEW: { label: 'Revisión manual', tone: 'warning' },
  ALREADY_REQUESTED: { label: 'Solicitud previa', tone: 'info' },
  ALREADY_PROVIDED: { label: 'Personalización previamente proporcionada', tone: 'success' },
  DRAFT_READY: { label: 'Borrador preparado', tone: 'info' },
  BLOCKED: { label: 'Bloqueada', tone: 'danger' },
  STALE: { label: 'Obsoleta', tone: 'neutral' },
};

const SEND_STATUS_META: Record<
  string,
  { label: string; tone: StatusMeta['tone'] }
> = {
  PREPARED: { label: 'Intención registrada', tone: 'info' },
  QUEUED: { label: 'En cola', tone: 'info' },
  RESERVED: { label: 'Reservada', tone: 'info' },
  VALIDATING: { label: 'Validando', tone: 'info' },
  SENDING: { label: 'Transmitiendo', tone: 'info' },
  ACCEPTED: { label: 'Aceptada por simulador', tone: 'info' },
  CONFIRMED: { label: 'Confirmada en ensayo privado', tone: 'success' },
  REJECTED: { label: 'Rechazada', tone: 'danger' },
  UNCERTAIN: { label: 'Resultado incierto', tone: 'warning' },
  BLOCKED: { label: 'Bloqueada', tone: 'danger' },
  CANCELLED: { label: 'Intención cancelada', tone: 'danger' },
  STALE: { label: 'Obsoleta', tone: 'neutral' },
  MANUAL_REVIEW: { label: 'Estado reservado', tone: 'warning' },
};

export function getDecisionStatusPresentation(state: string): {
  label: string;
  tone: StatusMeta['tone'];
  isUnknown: boolean;
} {
  const known = DECISION_STATUS_META[state];
  if (known) {
    return { label: known.label, tone: known.tone, isUnknown: false };
  }
  return {
    label: `Estado: ${sanitizeDisplayToken(state)}`,
    tone: 'neutral',
    isUnknown: true,
  };
}

export function getSendStatusPresentation(state: string): {
  label: string;
  tone: StatusMeta['tone'];
  isUnknown: boolean;
} {
  const known = SEND_STATUS_META[state];
  if (known) {
    return { label: known.label, tone: known.tone, isUnknown: false };
  }
  return {
    label: `Estado: ${sanitizeDisplayToken(state)}`,
    tone: 'neutral',
    isUnknown: true,
  };
}

const DOMAIN_REASON_LABELS: Record<string, string> = {
  local_only: 'Borrador preparado en evaluación local; no autoriza transmisión comercial',
  payment_pending: 'No se ha verificado la acreditación completa del pago',
  payment_incomplete: 'Datos de pago incompletos o sin liquidación consistente',
  commercial_state: 'Estado comercial sujeto a revisión manual',
  cancelled: 'Orden o intención cancelada',
  unrelated_orders: 'Las órdenes incluidas no comparten un mismo paquete coherente',
  line_coverage: 'Las líneas actuales difieren respecto a la evaluación registrada',
  missing_quantity: 'Cantidad faltante en una o más líneas de la evaluación',
  order_revision: 'La orden cambió de revisión desde la evaluación registrada',
  catalog_revision: 'Las reglas o productos del catálogo cambiaron tras la evaluación',
  additional_or_instructions: 'La regla requiere manejo manual, instrucciones o plantilla específica',
  standard: 'Todos los artículos de la evaluación son estándar sin grabado',
  partial_pack: 'Evaluación parcial que no cubre todas las órdenes del paquete',
  late_response: 'Evidencia recibida fuera de orden temporal respecto a una versión posterior',
  missing_evidence: 'Aún no hay evidencia verificada de conversación disponible',
  package_proof: 'La evidencia no acredita el paquete completo o todas sus órdenes',
  unverified: 'Evidencia de conversación aún sin verificar',
  permission: 'Permiso de mensajería no disponible en la conexión de prueba',
  expired_evidence: 'La evidencia observada superó su vigencia interna',
  generation_reconciliation: 'Conflicto de reconciliación con otra generación o ámbito',
  previous_contact: 'Existe contacto o registro previo incompatible',
  prepared_before: 'Ya existía un borrador preparado relacionado anteriormente',
  template: 'Sin plantilla activa válida compatible para componer el mensaje',
  template_or_limit: 'El texto excede el límite aplicable o no se pudo componer con la plantilla',
  contact_already_requested: 'Solicitud previa comprobada en la conversación verificada',
  contact_already_provided: 'El comprador ya proporcionó los datos de personalización',
  contact_manual_review: 'Estado de conversación ambiguo o inconcluso (requiere revisión manual)',
  contact_blocked: 'Contacto bloqueado por reglas de evidencia o permisos',
  lost_after_arm: 'Sin respuesta concluyente del proveedor privado tras iniciar el envío',
  revalidation: 'La revalidación previa al envío detectó cambios o bloqueo de reglas',
  fence: 'La decisión perdió vigencia al intentar reservar la transmisión',
  invalidated: 'Decisión invalidada o vencida antes de completar el envío',
  fixture_rejected: 'El proveedor privado rechazó la solicitud en el ensayo',
  fixture_lost: 'El proveedor privado simuló respuesta inconclusa (UNCERTAIN)',
  fixture_confirmed: 'Confirmación registrada únicamente dentro del proveedor privado de ensayo',
};

export function formatPersonalizationReason(
  reason: string | null | undefined,
  fallback = 'Sin motivo especificado',
): string {
  if (!reason || !reason.trim()) return fallback;
  const trimmed = reason.trim();
  if (trimmed in DOMAIN_REASON_LABELS) {
    return DOMAIN_REASON_LABELS[trimmed];
  }
  if (
    trimmed === 'publication' ||
    trimmed === 'variant' ||
    trimmed === 'missing_variant' ||
    trimmed === 'unknown_variant' ||
    trimmed === 'inactive' ||
    trimmed === 'no_rule' ||
    trimmed === 'conflict' ||
    trimmed === 'sku_mismatch' ||
    trimmed === 'insufficient' ||
    trimmed === 'unconfigured' ||
    trimmed === 'invalid_rule'
  ) {
    return getResolutionReasonLabel(trimmed);
  }
  return sanitizeDisplayToken(trimmed);
}

export function getEvaluationClassificationPresentation(classification: CatalogClass) {
  return getCatalogClassMeta(classification);
}

/**
 * Determina de manera conservadora la vigencia y disponibilidad del borrador
 * de una decisión sin reconstruir texto ni extender ventanas temporales.
 */
export function resolveDecisionDraftPresentation(
  decision: LocalDecision,
  nowMs: number,
): DraftValidityPresentation {
  const isInvalidated = decision.invalidated !== null;
  const isServerStale = decision.state === 'STALE';
  const expiresMs = Date.parse(decision.expires);
  const hasValidExpiry = Number.isFinite(expiresMs);
  const isExpiredAtNow = !hasValidExpiry || nowMs >= expiresMs;
  const hasDraft = typeof decision.draft === 'string' && decision.draft.length > 0;

  if (isInvalidated) {
    return {
      isAvailable: false,
      draftText: null,
      fallbackText: 'Borrador no disponible',
      validityStatus: 'invalidated',
      validityLabel: 'Invalidada',
      validityTone: 'neutral',
      detailNote:
        'Decisión invalidada en el servidor (una invalidación de plantilla o edición oculta el borrador; nunca revierte transmisiones ya realizadas).',
    };
  }

  if (isServerStale) {
    return {
      isAvailable: false,
      draftText: null,
      fallbackText: 'Borrador no disponible',
      validityStatus: 'stale',
      validityLabel: 'Obsoleta',
      validityTone: 'neutral',
      detailNote:
        'El servidor marcó esta decisión como obsoleta; si devolvió null, el texto no se reconstruye desde plantillas ni historial.',
    };
  }

  if (isExpiredAtNow) {
    return {
      isAvailable: false,
      draftText: null,
      fallbackText: 'Borrador no disponible',
      validityStatus: 'expired',
      validityLabel: 'Vencida',
      validityTone: 'warning',
      detailNote:
        'La vigencia interna registrada ya venció; el texto se oculta de forma conservadora sin modificar el estado del backend.',
    };
  }

  if (!hasDraft) {
    return {
      isAvailable: false,
      draftText: null,
      fallbackText: 'Borrador no disponible',
      validityStatus: 'valid_window',
      validityLabel: 'Sin borrador generado',
      validityTone: 'neutral',
      detailNote:
        decision.state === 'DRAFT_READY'
          ? 'El estado es DRAFT_READY pero el servidor devolvió draft null; el texto no se reconstruye.'
          : 'El estado registrado no generó un borrador para esta evaluación.',
    };
  }

  return {
    isAvailable: true,
    draftText: decision.draft,
    fallbackText: 'Borrador no disponible',
    validityStatus: 'valid_window',
    validityLabel: 'Vigencia dentro de ventana',
    validityTone: 'info',
    detailNote:
      'Borrador vigente devuelto por el servidor dentro de la ventana actual (política interna, no límite universal). No acredita envío.',
  };
}

export async function postOrderPersonalization(
  sale: string,
  page = 1,
  size: number = ORDER_PERSONALIZATION_DEFAULT_SIZE,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<LocalOrderHistory>> {
  const built = buildOrderPersonalizationCommand(sale, page, size);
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
    'personalizationRead',
    (raw) => decodeOrderPersonalizationPayloadText(raw, built.command.sale),
    signal,
    fetchImpl,
  );
}

export async function postDecisionRead(
  op: 'decisionCurrent' | 'decisionHistory',
  requestId: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<DecisionRecordsResponse>> {
  const built = buildDecisionReadCommand(op, requestId);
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
    'personalizationRead',
    decodeDecisionRecordsPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postSendHistory(
  id: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<LocalSendHistory>> {
  const built = buildSendHistoryCommand(id);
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
    'personalizationRead',
    decodeSendHistoryPayloadText,
    signal,
    fetchImpl,
  );
}

export { classifyCatalogHttpError };
