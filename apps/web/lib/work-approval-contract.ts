import type {
  ApprovalState,
  PieceFields,
  PersonalizationResponses,
  PieceInfo,
  ReleaseInfo,
  UnitDetail,
  UnitState,
  WorkAction,
  WorkCommand,
  WorkDetails,
  WorkMeta,
  WorkReason,
  WorkStage,
} from '@lumaes/contracts';
import {
  CATALOG_MAX_BODY_BYTES,
  CATALOG_UUID_PATTERN,
  classifyCatalogHttpError,
  generateCatalogRequestUuid,
  hasValidContractSecurityFlags,
  isContractObjectRecord,
  measureUtf8Bytes,
  postCatalogCommand,
  type CatalogClientError,
  type CatalogPostResult,
} from './catalog-contract';
import { sanitizeDisplayToken } from './contract-sales';
import {
  APPROVAL_STATES,
  BOARD_SALE_PATTERN,
  UNIT_STATES,
  WORK_STAGES,
} from './personalization-board-contract';
import {
  decodeAssessmentCheckPayloadText,
  getPieceFieldLabel,
  PIECE_FIELD_KEYS,
  type AssessmentCurrentResponse,
  type AssessmentPreviewResponse,
  type PieceFieldKey,
} from './piece-editor-contract';

export const WORK_REVIEW_RESOLUTIONS = [
  'UNCHANGED',
  'INCORPORATED',
  'PARTIAL',
  'CORRECTION',
  'AMBIGUOUS',
  'INTERVENTION',
] as const;

export type WorkReviewResolution = (typeof WORK_REVIEW_RESOLUTIONS)[number];

export const WORK_PROBLEM_REASONS = [
  'WRONG_TEXT',
  'DAMAGED',
  'INCOMPLETE',
  'LAYOUT',
  'DESIGN',
  'DEFECT',
  'PREPARATION',
  'LOST',
  'DATE',
  'QUANTITY',
  'AMBIGUOUS',
] as const;

export type WorkProblemReason = (typeof WORK_PROBLEM_REASONS)[number];

export const WORK_HISTORY_ACTIONS = [
  'REVIEW',
  'APPROVE',
  'REJECT',
  'CORRECT',
  'RELEASE',
  'PREPARE',
  'SUSPEND',
] as const;

export type WorkHistoryActionFilter = 'ALL' | (typeof WORK_HISTORY_ACTIONS)[number];

export const WORK_PREPARE_MAX_RANGES = 200;
export const WORK_PREPARE_MAX_LINE_UNITS = 10000;

export type WorkStatusResponse = PersonalizationResponses['workStatus'];
export type WorkMessagesResponse = PersonalizationResponses['workMessages'];
export type WorkHistoryResponse = PersonalizationResponses['workHistory'];
export type WorkUnitsResponse = PersonalizationResponses['workUnits'];
export type WorkReleasesResponse = PersonalizationResponses['workReleases'];
export type WorkApplyResponse = PersonalizationResponses['workApply'];
export type AssessmentSaveResponse = PersonalizationResponses['assessmentSave'];
export type WorkMessageRow = WorkMessagesResponse['rows'][number];
export type WorkHistoryRow = WorkHistoryResponse['rows'][number];

export type WorkApplyCommand = Extract<WorkCommand, { op: 'workApply' }>;

export interface PendingWorkOperation {
  command: WorkApplyCommand;
  actionLabel: string;
  targetSummary: string;
  outcome: 'inflight' | 'uncertain_503' | 'conflict_409';
  errorMessage: string | null;
  serverRefreshState?: 'idle' | 'loading' | 'fresh' | 'error';
  serverRefreshError?: string | null;
  serverVersionAtFailure?: number;
  serverApprovalAtFailure?: ApprovalState;
  serverStageAtFailure?: WorkStage;
}

const VALID_APPROVALS = new Set<string>(APPROVAL_STATES);
const VALID_STAGES = new Set<string>(WORK_STAGES);
const VALID_UNIT_STATES = new Set<string>(UNIT_STATES);
const VALID_WORK_ACTIONS = new Set<string>([
  'REVIEW',
  'APPROVE',
  'REJECT',
  'CORRECT',
  'RELEASE',
  'PREPARE',
  'SUSPEND',
  'START',
  'ENGRAVE',
  'VERIFY',
  'FAIL',
  'INCIDENT',
  'REPLACE',
  'FINISH',
]);
const VALID_PROBLEMS = new Set<string>(WORK_PROBLEM_REASONS);
const VALID_RESOLUTIONS = new Set<string>(WORK_REVIEW_RESOLUTIONS);

const REVIEW_RESOLUTION_META: Record<
  WorkReviewResolution,
  { label: string; description: string; keepsPending: boolean }
> = {
  UNCHANGED: {
    label: 'Sin cambios en instrucciones (UNCHANGED)',
    description:
      'Decisión humana explícita: el mensaje no modifica las instrucciones existentes (cierra revisión del aviso).',
    keepsPending: false,
  },
  INCORPORATED: {
    label: 'Incorporado en revisión vigente (INCORPORATED)',
    description:
      'Acredita que la revisión vigente de instrucciones en UI v16 ya vincula este aviso.',
    keepsPending: false,
  },
  PARTIAL: {
    label: 'Incorporación parcial (PARTIAL)',
    description: 'Mantiene revisión abierta (SOURCE_REVIEW); aún falta completar cambios.',
    keepsPending: true,
  },
  CORRECTION: {
    label: 'Requiere corrección (CORRECTION)',
    description: 'Mantiene revisión abierta (SOURCE_REVIEW); requiere ajustar instrucciones.',
    keepsPending: true,
  },
  AMBIGUOUS: {
    label: 'Contenido ambiguo (AMBIGUOUS)',
    description: 'Mantiene revisión abierta (SOURCE_REVIEW); la solicitud del comprador no es clara.',
    keepsPending: true,
  },
  INTERVENTION: {
    label: 'Requiere intervención (INTERVENTION)',
    description: 'Mantiene revisión abierta (SOURCE_REVIEW); requiere escalamiento humano.',
    keepsPending: true,
  },
};

const PROBLEM_REASON_META: Record<WorkProblemReason, string> = {
  WRONG_TEXT: 'Texto o nombres incorrectos (WRONG_TEXT)',
  DAMAGED: 'Daño en archivo o pieza (DAMAGED)',
  INCOMPLETE: 'Instrucciones o datos incompletos (INCOMPLETE)',
  LAYOUT: 'Distribución o rango incorrecto (LAYOUT)',
  DESIGN: 'Diseño gráfico no compatible (DESIGN)',
  DEFECT: 'Defecto físico o material (DEFECT)',
  PREPARATION: 'Incidencia en preparación de lote (PREPARATION)',
  LOST: 'Extravío o referencia faltante (LOST)',
  DATE: 'Fecha de entrega o grabado incompatible (DATE)',
  QUANTITY: 'Cantidad o desglose inconsistente (QUANTITY)',
  AMBIGUOUS: 'Especificación ambigua (AMBIGUOUS)',
};

const WORK_ACTION_LABELS: Record<string, string> = {
  REVIEW: 'Revisión de mensaje',
  APPROVE: 'Aprobación humana',
  REJECT: 'Rechazo',
  CORRECT: 'Solicitud de corrección',
  RELEASE: 'Liberación a preparación',
  PREPARE: 'Preparación de piezas',
  SUSPEND: 'Suspensión de liberación',
  START: 'Inicio de grabado',
  ENGRAVE: 'Grabado registrado',
  VERIFY: 'Calidad verificada',
  FAIL: 'Fallo de calidad',
  INCIDENT: 'Incidencia',
  REPLACE: 'Reposición',
  FINISH: 'Cierre de orden',
};

export function getWorkReviewResolutionMeta(resolution: string): {
  label: string;
  description: string;
  keepsPending: boolean;
} {
  if (resolution in REVIEW_RESOLUTION_META) {
    return REVIEW_RESOLUTION_META[resolution as WorkReviewResolution];
  }
  return {
    label: sanitizeDisplayToken(resolution),
    description: 'Resolución administrativa devuelta por el servidor.',
    keepsPending: true,
  };
}

export function getWorkProblemReasonLabel(reason: string): string {
  if (reason in PROBLEM_REASON_META) {
    return PROBLEM_REASON_META[reason as WorkProblemReason];
  }
  if (reason === 'CHECKED') return 'Verificado (CHECKED)';
  return sanitizeDisplayToken(reason);
}

export function getWorkActionLabel(action: string): string {
  if (action in WORK_ACTION_LABELS) {
    return WORK_ACTION_LABELS[action];
  }
  return sanitizeDisplayToken(action);
}

export function isNonNegativeInt(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

export function isPositiveInt(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    Number.isSafeInteger(value) &&
    value >= 1
  );
}

export function buildWorkPrepareRangesFromOrdinals(
  ordinals: readonly number[],
  lineQuantity: number,
):
  | { ok: true; ranges: [number, number][]; count: number }
  | { ok: false; message: string } {
  if (
    !Number.isInteger(lineQuantity) ||
    lineQuantity < 1 ||
    lineQuantity > WORK_PREPARE_MAX_LINE_UNITS
  ) {
    return {
      ok: false,
      message: 'Cantidad de línea inválida para preparar ordinales.',
    };
  }
  const uniqueSorted = [...new Set(ordinals)].sort((a, b) => a - b);
  if (uniqueSorted.length === 0) {
    return { ok: false, message: 'Selecciona al menos una pieza en estado PENDING.' };
  }
  for (const ord of uniqueSorted) {
    if (!Number.isInteger(ord) || ord < 1 || ord > lineQuantity) {
      return {
        ok: false,
        message: `El ordinal ${ord} queda fuera del rango válido de la línea (1–${lineQuantity}).`,
      };
    }
  }
  const ranges: [number, number][] = [];
  for (const ord of uniqueSorted) {
    const prev = ranges[ranges.length - 1];
    if (prev && prev[1] + 1 === ord) {
      prev[1] = ord;
    } else {
      ranges.push([ord, ord]);
    }
  }
  if (ranges.length > WORK_PREPARE_MAX_RANGES) {
    return {
      ok: false,
      message: `La selección genera ${ranges.length} rangos y supera el máximo de ${WORK_PREPARE_MAX_RANGES} intervalos por lote.`,
    };
  }
  return { ok: true, ranges, count: uniqueSorted.length };
}

export function parseWorkManualRangesText(
  rawText: string,
  lineQuantity: number,
):
  | { ok: true; ranges: [number, number][]; count: number; ordinals: number[] }
  | { ok: false; message: string } {
  if (
    !Number.isInteger(lineQuantity) ||
    lineQuantity < 1 ||
    lineQuantity > WORK_PREPARE_MAX_LINE_UNITS
  ) {
    return { ok: false, message: 'La línea no tiene una cantidad válida para calcular rangos.' };
  }
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, message: 'Ingresa al menos un ordinal o intervalo (ej. 1-5, 9-10).' };
  }
  const tokens = trimmed
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (tokens.length === 0) {
    return { ok: false, message: 'Formato de rangos vacío.' };
  }
  if (tokens.length > WORK_PREPARE_MAX_RANGES) {
    return {
      ok: false,
      message: `Se permiten como máximo ${WORK_PREPARE_MAX_RANGES} intervalos por comando.`,
    };
  }

  const parsed: [number, number][] = [];
  let prevEnd = 0;
  let totalCount = 0;
  const ordinals: number[] = [];

  for (const token of tokens) {
    const match = /^(\d+)(?:\s*(?:-|–|\.\.)\s*(\d+))?$/.exec(token);
    if (!match) {
      return {
        ok: false,
        message: `Intervalo inválido "${token}". Usa números o rangos cerrados ordenados (ej. 1-5, 9-10).`,
      };
    }
    const start = Number(match[1]);
    const end = match[2] !== undefined ? Number(match[2]) : start;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 1 ||
      end < start ||
      end > lineQuantity
    ) {
      return {
        ok: false,
        message: `El rango ${token} está fuera de los límites autorizados (1–${lineQuantity}) o invertido.`,
      };
    }
    if (start <= prevEnd) {
      return {
        ok: false,
        message: `El rango ${token} se superpone o no mantiene orden creciente respecto a ${prevEnd}.`,
      };
    }
    parsed.push([start, end]);
    prevEnd = end;
    totalCount += end - start + 1;
    if (ordinals.length + (end - start + 1) <= 10000) {
      for (let p = start; p <= end; p += 1) {
        ordinals.push(p);
      }
    }
  }

  return { ok: true, ranges: parsed, count: totalCount, ordinals };
}

export function formatRangesListCompact(ranges: readonly [number, number][]): string {
  if (ranges.length === 0) return '—';
  return ranges.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ');
}

export function validateStrictSortedDisjointRanges(
  ranges: readonly [number, number][],
  expectedCount: number,
  lineQuantity: number,
): { ok: true } | { ok: false; message: string } {
  if (ranges.length < 1 || ranges.length > WORK_PREPARE_MAX_RANGES) {
    return {
      ok: false,
      message: `Debe haber entre 1 y ${WORK_PREPARE_MAX_RANGES} intervalos válidos.`,
    };
  }
  let endPrev = 0;
  let total = 0;
  for (const pair of ranges) {
    if (!Array.isArray(pair) || pair.length !== 2) {
      return { ok: false, message: 'Cada rango debe tener exactamente [inicio, fin].' };
    }
    const [a, b] = pair;
    if (
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a < 1 ||
      b < a ||
      b > lineQuantity
    ) {
      return {
        ok: false,
        message: `Rango [${a}, ${b}] fuera de rango positivo de línea (1–${lineQuantity}).`,
      };
    }
    if (a <= endPrev) {
      return {
        ok: false,
        message: `Los rangos deben ser estrictamente crecientes y disjuntos (conflicto cerca de ${a}).`,
      };
    }
    endPrev = b;
    total += b - a + 1;
  }
  if (total !== expectedCount) {
    return {
      ok: false,
      message: `El conteo exacto (${expectedCount}) no coincide con la suma de rangos (${total}).`,
    };
  }
  return { ok: true };
}

export function buildAssessmentSaveCommand(params: {
  sale: string;
  expectedFingerprint: string;
  page?: number;
  size?: number;
}):
  | { ok: true; command: Extract<WorkCommand | { op: 'assessmentSave'; sale: string; expected: string; page?: number; size?: number }, { op: 'assessmentSave' }> }
  | { ok: false; message: string } {
  const cleanSale = params.sale.trim();
  const cleanFp = params.expectedFingerprint.trim();
  if (!BOARD_SALE_PATTERN.test(cleanSale)) {
    return { ok: false, message: 'Identificador de venta inválido para guardar evaluación.' };
  }
  if (!cleanFp || /^\d+$/.test(cleanFp) || cleanFp.length < 16) {
    return {
      ok: false,
      message:
        'Huella criptográfica de evaluación no disponible. Consulta `assessmentPreview` antes de guardar; no se admite `workStatus.version`.',
    };
  }
  return {
    ok: true,
    command: {
      op: 'assessmentSave',
      sale: cleanSale,
      expected: cleanFp,
      page: params.page ?? 1,
      size: params.size ?? 50,
    },
  };
}

export function buildWorkReviewCommand(params: {
  sale: string;
  notice: string;
  resolution: WorkReviewResolution;
  expectedVersion: number;
  fingerprint: string;
  requestUuid?: string;
}): { ok: true; command: WorkApplyCommand } | { ok: false; message: string } {
  const cleanSale = params.sale.trim();
  const fp = params.fingerprint.trim();
  const reqId = (params.requestUuid ?? generateCatalogRequestUuid()).trim();
  if (!BOARD_SALE_PATTERN.test(cleanSale)) {
    return { ok: false, message: 'Identificador de venta inválido.' };
  }
  if (!CATALOG_UUID_PATTERN.test(params.notice)) {
    return { ok: false, message: 'Identificador UUID del aviso inválido.' };
  }
  if (!VALID_RESOLUTIONS.has(params.resolution)) {
    return { ok: false, message: 'Resolución administrativa de mensaje no admitida.' };
  }
  if (!isNonNegativeInt(params.expectedVersion) || !fp || !CATALOG_UUID_PATTERN.test(reqId)) {
    return { ok: false, message: 'Estado de trabajo o UUID de solicitud incompleto.' };
  }
  const command: WorkApplyCommand = {
    op: 'workApply',
    sale: cleanSale,
    action: 'REVIEW',
    notice: params.notice,
    reason: params.resolution,
    expected: params.expectedVersion,
    fingerprint: fp,
    request: reqId,
  };
  return checkCommandByteSize(command);
}

export function buildWorkApproveCommand(params: {
  sale: string;
  expectedVersion: number;
  fingerprint: string;
  requireRestart: boolean;
  restartConfirmed: boolean;
  requestUuid?: string;
}): { ok: true; command: WorkApplyCommand } | { ok: false; message: string } {
  const cleanSale = params.sale.trim();
  const fp = params.fingerprint.trim();
  const reqId = (params.requestUuid ?? generateCatalogRequestUuid()).trim();
  if (!BOARD_SALE_PATTERN.test(cleanSale)) {
    return { ok: false, message: 'Identificador de venta inválido.' };
  }
  if (!isNonNegativeInt(params.expectedVersion) || !fp || !CATALOG_UUID_PATTERN.test(reqId)) {
    return { ok: false, message: 'Faltan versión, huella vigente o UUID de solicitud.' };
  }
  if (params.requireRestart && !params.restartConfirmed) {
    return {
      ok: false,
      message:
        'Existe una liberación anterior; debes aceptar explícitamente el reinicio integral antes de aprobar.',
    };
  }
  const command: WorkApplyCommand = {
    op: 'workApply',
    sale: cleanSale,
    action: 'APPROVE',
    reason: 'CHECKED',
    human: true,
    expected: params.expectedVersion,
    fingerprint: fp,
    request: reqId,
    ...(params.requireRestart && params.restartConfirmed ? { restart: true as const } : {}),
  };
  return checkCommandByteSize(command);
}

export function buildWorkReleaseCommand(params: {
  sale: string;
  expectedVersion: number;
  fingerprint: string;
  requestUuid?: string;
}): { ok: true; command: WorkApplyCommand } | { ok: false; message: string } {
  const cleanSale = params.sale.trim();
  const fp = params.fingerprint.trim();
  const reqId = (params.requestUuid ?? generateCatalogRequestUuid()).trim();
  if (!BOARD_SALE_PATTERN.test(cleanSale)) {
    return { ok: false, message: 'Identificador de venta inválido.' };
  }
  if (!isNonNegativeInt(params.expectedVersion) || !fp || !CATALOG_UUID_PATTERN.test(reqId)) {
    return { ok: false, message: 'Faltan versión vigente, huella o UUID de solicitud.' };
  }
  const command: WorkApplyCommand = {
    op: 'workApply',
    sale: cleanSale,
    action: 'RELEASE',
    reason: 'CHECKED',
    expected: params.expectedVersion,
    fingerprint: fp,
    request: reqId,
  };
  return checkCommandByteSize(command);
}

export function buildWorkProblemCommand(params: {
  sale: string;
  action: 'REJECT' | 'CORRECT' | 'SUSPEND';
  reason: WorkProblemReason;
  fields?: readonly PieceFieldKey[];
  line?: string;
  lineQuantity?: number;
  ranges?: readonly [number, number][];
  count?: number;
  expectedVersion: number;
  fingerprint: string;
  requestUuid?: string;
}): { ok: true; command: WorkApplyCommand } | { ok: false; message: string } {
  const cleanSale = params.sale.trim();
  const fp = params.fingerprint.trim();
  const reqId = (params.requestUuid ?? generateCatalogRequestUuid()).trim();
  if (!BOARD_SALE_PATTERN.test(cleanSale)) {
    return { ok: false, message: 'Identificador de venta inválido.' };
  }
  if (!VALID_PROBLEMS.has(params.reason)) {
    return { ok: false, message: 'Motivo codificado no permitido por el contrato.' };
  }
  if (!isNonNegativeInt(params.expectedVersion) || !fp || !CATALOG_UUID_PATTERN.test(reqId)) {
    return { ok: false, message: 'Falta estado vigente o UUID válido.' };
  }

  if (params.action === 'SUSPEND') {
    const command: WorkApplyCommand = {
      op: 'workApply',
      sale: cleanSale,
      action: 'SUSPEND',
      reason: params.reason,
      expected: params.expectedVersion,
      fingerprint: fp,
      request: reqId,
    };
    return checkCommandByteSize(command);
  }

  const validFields = [...new Set(params.fields ?? [])].filter((k): k is keyof PieceFields =>
    PIECE_FIELD_KEYS.includes(k as PieceFieldKey),
  );
  if (validFields.length < 1 || validFields.length > 8) {
    return {
      ok: false,
      message: 'Selecciona entre 1 y 8 campos afectados de personalización (PieceFields).',
    };
  }

  const hasSelection =
    Boolean(params.line) || Boolean(params.ranges && params.ranges.length > 0);
  if (hasSelection) {
    if (
      !params.line ||
      !CATALOG_UUID_PATTERN.test(params.line) ||
      !params.ranges ||
      params.count === undefined ||
      params.lineQuantity === undefined
    ) {
      return {
        ok: false,
        message: 'Al acotar un rechazo/corrección por piezas debes indicar línea, rangos y conteo exacto.',
      };
    }
    const rangeCheck = validateStrictSortedDisjointRanges(
      params.ranges,
      params.count,
      params.lineQuantity,
    );
    if (!rangeCheck.ok) return rangeCheck;

    const command: WorkApplyCommand = {
      op: 'workApply',
      sale: cleanSale,
      action: params.action,
      reason: params.reason,
      fields: validFields,
      line: params.line,
      ranges: params.ranges.map(([a, b]) => [a, b] as [number, number]),
      count: params.count,
      expected: params.expectedVersion,
      fingerprint: fp,
      request: reqId,
    };
    return checkCommandByteSize(command);
  }

  const command: WorkApplyCommand = {
    op: 'workApply',
    sale: cleanSale,
    action: params.action,
    reason: params.reason,
    fields: validFields,
    expected: params.expectedVersion,
    fingerprint: fp,
    request: reqId,
  };
  return checkCommandByteSize(command);
}

export function buildWorkPrepareCommand(params: {
  sale: string;
  line: string;
  lineQuantity: number;
  ranges: readonly [number, number][];
  count: number;
  expectedVersion: number;
  fingerprint: string;
  requestUuid?: string;
}): { ok: true; command: WorkApplyCommand } | { ok: false; message: string } {
  const cleanSale = params.sale.trim();
  const fp = params.fingerprint.trim();
  const reqId = (params.requestUuid ?? generateCatalogRequestUuid()).trim();
  if (!BOARD_SALE_PATTERN.test(cleanSale)) {
    return { ok: false, message: 'Identificador de venta inválido.' };
  }
  if (!CATALOG_UUID_PATTERN.test(params.line)) {
    return { ok: false, message: 'Identificador de línea inválido para preparación.' };
  }
  if (!isNonNegativeInt(params.expectedVersion) || !fp || !CATALOG_UUID_PATTERN.test(reqId)) {
    return { ok: false, message: 'Falta estado vigente de liberación o UUID válido.' };
  }
  const rangeCheck = validateStrictSortedDisjointRanges(
    params.ranges,
    params.count,
    params.lineQuantity,
  );
  if (!rangeCheck.ok) return rangeCheck;

  const command: WorkApplyCommand = {
    op: 'workApply',
    sale: cleanSale,
    action: 'PREPARE',
    line: params.line,
    ranges: params.ranges.map(([a, b]) => [a, b] as [number, number]),
    count: params.count,
    reason: 'CHECKED',
    expected: params.expectedVersion,
    fingerprint: fp,
    request: reqId,
  };
  return checkCommandByteSize(command);
}

function checkCommandByteSize(
  command: WorkApplyCommand,
): { ok: true; command: WorkApplyCommand } | { ok: false; message: string } {
  const bytes = measureUtf8Bytes(JSON.stringify(command));
  if (bytes > CATALOG_MAX_BODY_BYTES) {
    return {
      ok: false,
      message: `El cuerpo completo de la operación pesa ${bytes} bytes UTF-8 y supera los ${CATALOG_MAX_BODY_BYTES} bytes permitidos (HTTP 413). No se dividirá ni truncará.`,
    };
  }
  return { ok: true, command };
}

export function summarizeWorkApplyCommandForAudit(cmd: WorkApplyCommand): string[] {
  const out: string[] = [
    `Acción: ${getWorkActionLabel(cmd.action)} (${cmd.action})`,
    `Motivo: ${getWorkProblemReasonLabel(cmd.reason)}`,
    `Versión esperada: ${cmd.expected}`,
  ];
  if ('notice' in cmd && cmd.notice) {
    out.push(`Aviso: ${cmd.notice.slice(0, 8)}…`);
  }
  if ('restart' in cmd && cmd.restart) {
    out.push('Reinicio integral: restart=true');
  }
  if ('fields' in cmd && Array.isArray(cmd.fields)) {
    out.push(`Campos: ${cmd.fields.map((f) => getPieceFieldLabel(f)).join(', ')}`);
  }
  if ('ranges' in cmd && Array.isArray(cmd.ranges) && 'count' in cmd) {
    out.push(`Selección: ${cmd.count} piezas en rangos ${formatRangesListCompact(cmd.ranges)}`);
  }
  out.push(`Solicitud (UUID): ${cmd.request}`);
  return out;
}

export function hasPriorReleaseOnOrder(
  status: WorkStatusResponse | null,
  releases: WorkReleasesResponse | null,
): boolean {
  if (status?.release) return true;
  if (releases && releases.rows.length > 0) return true;
  return false;
}

export interface ApprovalEligibilitySummary {
  canSaveAssessment: boolean;
  canApprove: boolean;
  canRejectOrCorrect: boolean;
  canRelease: boolean;
  canSuspend: boolean;
  canPrepare: boolean;
  requiresRestart: boolean;
  isCancelled: boolean;
  paidStatusText: boolean;
  hasSaleReviewImpediment: boolean;
  hasPendingMessageReview: boolean;
  hasPendingFile: boolean;
  blockers: string[];
}

export function evaluateApprovalWorkflowEligibility(params: {
  preview: AssessmentPreviewResponse | null;
  current: AssessmentCurrentResponse | null;
  workStatus: WorkStatusResponse | null;
  workMessages: WorkMessagesResponse | null;
  workReleases: WorkReleasesResponse | null;
  workHistory?: WorkHistoryResponse | null;
}): ApprovalEligibilitySummary {
  const { preview, current, workStatus, workMessages, workReleases, workHistory } = params;
  const blockers: string[] = [];

  const summary = workStatus?.summary ?? preview?.summary ?? null;
  const reasons = summary?.reasons ?? [];
  const isCancelled =
    summary?.status === 'cancelled' ||
    preview?.status === 'CANCELLED' ||
    workStatus?.stage === 'CANCELLED' ||
    reasons.includes('CANCELLED');

  const paidStatusText = summary?.status === 'paid';
  const hasSaleReviewImpediment = reasons.includes('SALE_REVIEW');
  const hasPendingMessageReview =
    reasons.includes('MESSAGE_REVIEW') ||
    reasons.includes('SOURCE_REVIEW') ||
    reasons.includes('SOURCE_INVALID');
  const hasPendingFile =
    reasons.includes('FILE_PENDING') ||
    reasons.includes('FILE_BLOCKED') ||
    reasons.includes('UNVERIFIED');

  if (isCancelled) blockers.push('La orden comercial está cancelada.');
  if (!paidStatusText) blockers.push('El estado comercial no acredita pago aprobado.');
  if (hasSaleReviewImpediment) blockers.push('Existe impedimento de venta o calidad comercial (SALE_REVIEW).');
  if ((summary?.eligible ?? 0) <= 0) blockers.push('No existen unidades elegibles de grabado en esta orden.');
  if ((summary?.unresolvedLines ?? 0) > 0) blockers.push('Hay líneas con clasificación desconocida, ambigua o cantidad inválida.');
  if (preview && preview.status !== 'SUFFICIENT') {
    blockers.push(`La vista previa actual está en estado ${preview.status}, no en SUFFICIENT.`);
  }
  if (hasPendingMessageReview) {
    blockers.push('Hay avisos o mensajes pendientes de revisión administrativa.');
  }
  if (hasPendingFile) {
    blockers.push('Hay archivos adjuntos marcados UNVERIFIED o bloqueados que impiden suficiencia.');
  }

  const hasMatchingPersistedAssessment = Boolean(
    workStatus?.assessment &&
      current?.saved &&
      preview &&
      current.fingerprint === preview.fingerprint &&
      current.status === 'SUFFICIENT',
  );
  if (!hasMatchingPersistedAssessment && preview?.status === 'SUFFICIENT' && !isCancelled) {
    blockers.push('La vista previa es SUFFICIENT, pero falta guardar una evaluación persistida coincidente (assessmentSave).');
  }

  const needsRevisionAfterRejectOrCorrect =
    workStatus?.approval === 'REJECTED' || workStatus?.approval === 'CORRECTION_REQUIRED';
  if (needsRevisionAfterRejectOrCorrect) {
    blockers.push('La orden fue rechazada o tiene corrección solicitada; guarda una nueva revisión de instrucciones antes de reaprobar.');
  }

  const requiresRestart = hasPriorReleaseOnOrder(workStatus, workReleases);

  const previewSavedMatch = Boolean(
    preview && current?.saved && current.fingerprint === preview.fingerprint,
  );
  const canSaveAssessment = Boolean(
    preview &&
      workStatus &&
      !isCancelled &&
      preview.fingerprint.length > 0 &&
      !previewSavedMatch,
  );

  const latestReleaseVersion =
    workReleases?.rows.find((r) => r.latest)?.version ?? null;
  const activeDecisionEvent = workStatus?.decision
    ? workHistory?.rows.find((e) => e.id === workStatus.decision) ?? null
    : null;
  const reapprovedAfterPriorRelease =
    latestReleaseVersion === null ||
    Boolean(activeDecisionEvent && activeDecisionEvent.version > latestReleaseVersion);

  const alreadyApprovedAndFresh =
    workStatus?.approval === 'APPROVED' &&
    workStatus?.stage !== 'SUSPENDED' &&
    !needsRevisionAfterRejectOrCorrect;

  const alreadyApprovedOverSuspension =
    workStatus?.approval === 'APPROVED' &&
    workStatus?.stage === 'SUSPENDED' &&
    reapprovedAfterPriorRelease;

  const canApprove = Boolean(
    workStatus &&
      preview &&
      !isCancelled &&
      paidStatusText &&
      !hasSaleReviewImpediment &&
      (summary?.eligible ?? 0) > 0 &&
      (summary?.unresolvedLines ?? 0) === 0 &&
      preview.status === 'SUFFICIENT' &&
      hasMatchingPersistedAssessment &&
      !alreadyApprovedAndFresh &&
      !alreadyApprovedOverSuspension &&
      !needsRevisionAfterRejectOrCorrect &&
      workStatus.stage !== 'COMPLETED',
  );

  const canRejectOrCorrect = Boolean(
    workStatus && !isCancelled && workStatus.stage !== 'COMPLETED',
  );

  const canRelease = Boolean(
    workStatus &&
      !isCancelled &&
      paidStatusText &&
      !hasSaleReviewImpediment &&
      workStatus.approval === 'APPROVED' &&
      workStatus.stage !== 'RELEASED' &&
      workStatus.stage !== 'COMPLETED' &&
      (workStatus.stage === 'UNRELEASED' || reapprovedAfterPriorRelease),
  );

  const canSuspend = Boolean(
    workStatus &&
      !isCancelled &&
      workStatus.stage === 'RELEASED' &&
      !workStatus.completed,
  );

  const canPrepare = Boolean(
    workStatus &&
      !isCancelled &&
      workStatus.canWork &&
      workStatus.stage === 'RELEASED' &&
      !workStatus.completed &&
      workStatus.rows.length > 0,
  );

  const accessibleMessagesCount = (workMessages?.rows ?? []).filter(
    (m) => m.state === 'CORRELATED' && m.accessible,
  ).length;
  if (accessibleMessagesCount > 0 && workStatus?.summary.reasons.includes('MESSAGE_REVIEW')) {
    // ya reportado arriba en blockers
  }

  return {
    canSaveAssessment,
    canApprove,
    canRejectOrCorrect,
    canRelease,
    canSuspend,
    canPrepare,
    requiresRestart,
    isCancelled,
    paidStatusText,
    hasSaleReviewImpediment,
    hasPendingMessageReview,
    hasPendingFile,
    blockers,
  };
}

function invalidWorkContract(
  message: string,
): { ok: false; error: CatalogClientError } {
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

function parseWorkMetaJson(
  rawText: string,
):
  | { ok: true; obj: Record<string, unknown> }
  | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return invalidWorkContract('Respuesta no válida del BFF administrativo.');
  }
  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return invalidWorkContract('La respuesta administrativa incumple las banderas de seguridad.');
  }
  if (parsed.synthetic !== true) {
    return invalidWorkContract('Invariante inválida: la operación de trabajo requiere `synthetic: true`.');
  }
  return { ok: true, obj: parsed };
}

function hasValidWorkMetaFields(obj: Record<string, unknown>): obj is Record<string, unknown> & WorkMeta {
  return (
    isNonNegativeInt(obj.version) &&
    typeof obj.fingerprint === 'string' &&
    obj.fingerprint.length > 0 &&
    (obj.assessment === null || typeof obj.assessment === 'string') &&
    VALID_APPROVALS.has(String(obj.approval)) &&
    (obj.decision === null || typeof obj.decision === 'string') &&
    (obj.release === null || typeof obj.release === 'string') &&
    VALID_STAGES.has(String(obj.stage))
  );
}

export function decodeWorkStatusPayloadText(
  rawText: string,
  expectedSale: string,
): { ok: true; data: WorkStatusResponse } | { ok: false; error: CatalogClientError } {
  const meta = parseWorkMetaJson(rawText);
  if (!meta.ok) return meta;
  const obj = meta.obj;
  if (!hasValidWorkMetaFields(obj)) {
    return invalidWorkContract('Metadatos inválidos en `workStatus`.');
  }
  if (
    !isContractObjectRecord(obj.summary) ||
    obj.summary.sale !== expectedSale ||
    !Array.isArray(obj.rows) ||
    typeof obj.approved !== 'number' ||
    typeof obj.released !== 'number' ||
    !isContractObjectRecord(obj.states) ||
    typeof obj.canWork !== 'boolean' ||
    typeof obj.completed !== 'boolean'
  ) {
    return invalidWorkContract('La respuesta `workStatus` no coincide con la venta o estructura esperada.');
  }
  return { ok: true, data: obj as unknown as WorkStatusResponse };
}

export function decodeWorkMessagesPayloadText(
  rawText: string,
): { ok: true; data: WorkMessagesResponse } | { ok: false; error: CatalogClientError } {
  const meta = parseWorkMetaJson(rawText);
  if (!meta.ok) return meta;
  const obj = meta.obj;
  if (!hasValidWorkMetaFields(obj) || !Array.isArray(obj.rows) || typeof obj.total !== 'number') {
    return invalidWorkContract('La respuesta `workMessages` no cumple el contrato.');
  }
  for (const row of obj.rows) {
    if (
      !isContractObjectRecord(row) ||
      typeof row.notice !== 'string' ||
      typeof row.accessible !== 'boolean' ||
      (row.resolution !== null && !VALID_RESOLUTIONS.has(String(row.resolution)))
    ) {
      return invalidWorkContract('Registro de mensaje inválido en `workMessages`.');
    }
  }
  return { ok: true, data: obj as unknown as WorkMessagesResponse };
}

export function decodeWorkHistoryPayloadText(
  rawText: string,
): { ok: true; data: WorkHistoryResponse } | { ok: false; error: CatalogClientError } {
  const meta = parseWorkMetaJson(rawText);
  if (!meta.ok) return meta;
  const obj = meta.obj;
  if (!hasValidWorkMetaFields(obj) || !Array.isArray(obj.rows) || typeof obj.total !== 'number') {
    return invalidWorkContract('La respuesta `workHistory` no cumple el contrato.');
  }
  for (const row of obj.rows) {
    if (
      !isContractObjectRecord(row) ||
      typeof row.id !== 'string' ||
      !VALID_WORK_ACTIONS.has(String(row.action)) ||
      !isNonNegativeInt(row.version) ||
      typeof row.created !== 'string' ||
      !isContractObjectRecord(row.details)
    ) {
      return invalidWorkContract('Evento inválido en `workHistory`.');
    }
  }
  return { ok: true, data: obj as unknown as WorkHistoryResponse };
}

export function decodeWorkUnitsPayloadText(
  rawText: string,
): { ok: true; data: WorkUnitsResponse } | { ok: false; error: CatalogClientError } {
  const meta = parseWorkMetaJson(rawText);
  if (!meta.ok) return meta;
  const obj = meta.obj;
  if (!hasValidWorkMetaFields(obj) || !Array.isArray(obj.rows) || typeof obj.total !== 'number') {
    return invalidWorkContract('La respuesta `workUnits` no cumple el contrato.');
  }
  for (const row of obj.rows) {
    if (
      !isContractObjectRecord(row) ||
      !isPositiveInt(row.piece) ||
      !VALID_UNIT_STATES.has(String(row.state)) ||
      !VALID_UNIT_STATES.has(String(row.effective)) ||
      !isPositiveInt(row.attempt) ||
      !isNonNegativeInt(row.incidents)
    ) {
      return invalidWorkContract('Unidad inválida en `workUnits`.');
    }
  }
  return { ok: true, data: obj as unknown as WorkUnitsResponse };
}

export function decodeWorkReleasesPayloadText(
  rawText: string,
): { ok: true; data: WorkReleasesResponse } | { ok: false; error: CatalogClientError } {
  const meta = parseWorkMetaJson(rawText);
  if (!meta.ok) return meta;
  const obj = meta.obj;
  if (!hasValidWorkMetaFields(obj) || !Array.isArray(obj.rows) || typeof obj.total !== 'number') {
    return invalidWorkContract('La respuesta `workReleases` no cumple el contrato.');
  }
  for (const row of obj.rows) {
    if (
      !isContractObjectRecord(row) ||
      typeof row.id !== 'string' ||
      !isPositiveInt(row.version) ||
      typeof row.latest !== 'boolean' ||
      typeof row.current !== 'boolean' ||
      !Array.isArray(row.lines)
    ) {
      return invalidWorkContract('Registro inválido en `workReleases`.');
    }
  }
  return { ok: true, data: obj as unknown as WorkReleasesResponse };
}

export function decodeWorkApplyPayloadText(
  rawText: string,
  expectedAction: WorkAction,
): { ok: true; data: WorkApplyResponse } | { ok: false; error: CatalogClientError } {
  const meta = parseWorkMetaJson(rawText);
  if (!meta.ok) return meta;
  const obj = meta.obj;
  if (
    !CATALOG_UUID_PATTERN.test(String(obj.id ?? '')) ||
    !isPositiveInt(obj.version) ||
    obj.action !== expectedAction ||
    typeof obj.replay !== 'boolean'
  ) {
    return invalidWorkContract('Recibo de `workApply` inválido o no corresponde a la acción enviada.');
  }
  return { ok: true, data: obj as unknown as WorkApplyResponse };
}

export async function postAssessmentSaveCommand(
  command: Extract<
    WorkCommand | { op: 'assessmentSave'; sale: string; expected: string; page?: number; size?: number },
    { op: 'assessmentSave' }
  >,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<AssessmentSaveResponse>> {
  return postCatalogCommand(
    command,
    'assessmentSave',
    (raw) => {
      const base = decodeAssessmentCheckPayloadText(raw, command.sale);
      if (!base.ok) return base;
      if (!base.data.saved) {
        return invalidWorkContract('`assessmentSave` no devolvió registro persistido (`saved`).');
      }
      return base;
    },
    undefined,
    fetchImpl,
  );
}

export async function postWorkStatus(
  params: { sale: string; page?: number; size?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<WorkStatusResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'workRead') };
  }
  return postCatalogCommand(
    {
      op: 'workStatus',
      sale: clean,
      page: params.page ?? 1,
      size: params.size ?? 50,
    },
    'workRead',
    (raw) => decodeWorkStatusPayloadText(raw, clean),
    signal,
    fetchImpl,
  );
}

export async function postWorkMessages(
  params: { sale: string; page?: number; size?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<WorkMessagesResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'workRead') };
  }
  return postCatalogCommand(
    {
      op: 'workMessages',
      sale: clean,
      page: params.page ?? 1,
      size: params.size ?? 20,
    },
    'workRead',
    decodeWorkMessagesPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postWorkHistory(
  params: { sale: string; action?: WorkHistoryActionFilter; page?: number; size?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<WorkHistoryResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'workRead') };
  }
  return postCatalogCommand(
    {
      op: 'workHistory',
      sale: clean,
      ...(params.action && params.action !== 'ALL' ? { action: params.action } : {}),
      page: params.page ?? 1,
      size: params.size ?? 20,
    },
    'workRead',
    decodeWorkHistoryPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postWorkUnits(
  params: { sale: string; line: string; page?: number; size?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<WorkUnitsResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean) || !CATALOG_UUID_PATTERN.test(params.line)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'workRead') };
  }
  return postCatalogCommand(
    {
      op: 'workUnits',
      sale: clean,
      line: params.line,
      page: params.page ?? 1,
      size: params.size ?? 20,
    },
    'workRead',
    decodeWorkUnitsPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postWorkReleases(
  params: { sale: string; page?: number; size?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<WorkReleasesResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'workRead') };
  }
  return postCatalogCommand(
    {
      op: 'workReleases',
      sale: clean,
      page: params.page ?? 1,
      size: params.size ?? 20,
    },
    'workRead',
    decodeWorkReleasesPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postWorkApplyCommand(
  command: WorkApplyCommand,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<WorkApplyResponse>> {
  return postCatalogCommand(
    command,
    'workWrite',
    (raw) => decodeWorkApplyPayloadText(raw, command.action),
    undefined,
    fetchImpl,
  );
}

export type { ReleaseInfo, UnitDetail, UnitState, WorkAction, WorkDetails, WorkReason, WorkStage, PieceInfo };

export function needsFreshWorkStatus(pending: Pick<PendingWorkOperation,'outcome'|'serverRefreshState'> | null) {
  return !!pending && (pending.outcome === 'uncertain_503' || pending.outcome === 'conflict_409') &&
    pending.serverRefreshState !== 'fresh';
}
