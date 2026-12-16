import type {
  PieceFields,
  PieceInfo,
  ReleaseInfo,
  ReleaseLine,
  ReleaseUnitsResponse,
  UnitState,
  WorkStage,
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
import { sanitizeDisplayToken } from './contract-sales';
import type { StatusMeta } from './format';
import {
  BOARD_SALE_PATTERN,
  formatBoardReason,
  getBoardUnitStateMeta,
} from './personalization-board-contract';
import {
  doesPieceReadMatchSelection,
  postPieceHistory,
  postPieceRead,
  type PieceReadResponse,
} from './piece-editor-contract';
import {
  buildWorkPrepareRangesFromOrdinals,
  buildWorkProblemCommand,
  formatRangesListCompact,
  getWorkActionLabel,
  getWorkProblemReasonLabel,
  parseWorkManualRangesText,
  postWorkApplyCommand,
  postWorkHistory,
  postWorkReleases,
  postWorkStatus,
  postWorkUnits,
  validateStrictSortedDisjointRanges,
  WORK_HISTORY_ACTIONS,
  WORK_PROBLEM_REASONS,
  type PendingWorkOperation,
  type WorkApplyCommand,
  type WorkApplyResponse,
  type WorkHistoryActionFilter,
  type WorkHistoryResponse,
  type WorkProblemReason,
  type WorkReleasesResponse,
  type WorkStatusResponse,
  type WorkUnitsResponse,
} from './work-approval-contract';

export {
  buildWorkPrepareRangesFromOrdinals,
  formatRangesListCompact,
  getWorkActionLabel,
  getWorkProblemReasonLabel,
  parseWorkManualRangesText,
  postWorkApplyCommand,
  postWorkHistory,
  postWorkReleases,
  postWorkStatus,
  postWorkUnits,
  validateStrictSortedDisjointRanges,
  WORK_HISTORY_ACTIONS,
  WORK_PROBLEM_REASONS,
  type PendingWorkOperation,
  type WorkApplyCommand,
  type WorkApplyResponse,
  type WorkHistoryActionFilter,
  type WorkHistoryResponse,
  type WorkProblemReason,
  type WorkReleasesResponse,
  type WorkStatusResponse,
  type WorkUnitsResponse,
};

export type ProductionBatchProgressAction = 'START' | 'ENGRAVE' | 'VERIFY' | 'REPLACE';
export type ProductionBatchProblemAction = 'FAIL' | 'INCIDENT';
export type ProductionBatchAction =
  | ProductionBatchProgressAction
  | ProductionBatchProblemAction;
export type ProductionAllAction = ProductionBatchAction | 'FINISH' | 'SUSPEND';

export type ReleaseUnitsRow = ReleaseUnitsResponse['rows'][number];

export const PRODUCTION_ACTIVE_UNIT_STATES: readonly UnitState[] = [
  'PENDING',
  'PREPARED',
  'IN_PROGRESS',
  'ENGRAVED',
  'QUALITY_APPROVED',
  'INCIDENT',
];

export const PRODUCTION_ALLOWED_SOURCES: Record<
  ProductionBatchAction,
  readonly UnitState[]
> = {
  START: ['PREPARED'],
  ENGRAVE: ['IN_PROGRESS'],
  VERIFY: ['ENGRAVED'],
  FAIL: ['ENGRAVED'],
  INCIDENT: ['PENDING', 'PREPARED', 'IN_PROGRESS', 'ENGRAVED'],
  REPLACE: ['INCIDENT'],
};

const VALID_UNIT_STATES_SET = new Set<string>([
  'PENDING',
  'PREPARED',
  'IN_PROGRESS',
  'ENGRAVED',
  'QUALITY_APPROVED',
  'INCIDENT',
  'CANCELLED',
  'SUSPENDED',
]);

const VALID_WORK_ACTIONS_SET = new Set<string>([
  'REVIEW',
  'APPROVE',
  'REJECT',
  'CORRECT',
  'SUSPEND',
  'RELEASE',
  'PREPARE',
  'START',
  'ENGRAVE',
  'VERIFY',
  'FAIL',
  'INCIDENT',
  'REPLACE',
  'FINISH',
]);

const VALID_WORK_STAGES_SET = new Set<string>([
  'UNRELEASED',
  'RELEASED',
  'SUSPENDED',
  'COMPLETED',
  'CANCELLED',
]);

const VALID_APPROVAL_STATES_SET = new Set<string>([
  'UNASSESSED',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'CORRECTION',
]);

const VALID_PROBLEM_REASONS_SET = new Set<string>(WORK_PROBLEM_REASONS);
const HEX64_PATTERN = /^[0-9a-f]{64}$/i;

const STOP_REASON_LABELS: Record<string, string> = {
  PREPARATION: 'Pendiente o detención en preparación',
  DESIGN: 'Pausa operativa de diseño',
  CONTENT: 'Pausa operativa de contenido',
  PROCESS: 'Pausa operativa de proceso',
  BUYER: 'Espera o modificación de comprador',
  RELEASE: 'Detenido en liberación',
  QUALITY: 'Revisión de control de calidad',
  INCIDENT: 'Incidencia física abierta',
  COMPLETION: 'Pendiente de finalización',
  CORRECTION: 'En corrección administrativa o reposición',
  SUPERSEDED: 'Sustituida por una nueva liberación posterior (no es suspensión explícita)',
  SUSPENDED: 'Suspensión explícita registrada',
};

export function formatWorkStopOrReason(reason: string): string {
  if (reason in STOP_REASON_LABELS) {
    return STOP_REASON_LABELS[reason];
  }
  return formatBoardReason(reason);
}

export function getProductionActionDescription(action: ProductionAllAction): string {
  switch (action) {
    case 'START':
      return 'Inicia trabajo físico en piezas PREPARED (pasan a IN_PROGRESS). Piezas PENDING deben prepararse primero en Aprobación.';
    case 'ENGRAVE':
      return 'Registra el grabado físico en piezas IN_PROGRESS (pasan a ENGRAVED). Deja pendiente VERIFY para aprobar calidad.';
    case 'VERIFY':
      return 'Aprueba control de calidad sobre piezas ENGRAVED (pasan a QUALITY_APPROVED).';
    case 'FAIL':
      return 'Registra falla de calidad sobre piezas ENGRAVED (pasan a INCIDENT con motivo cerrado obligatorio).';
    case 'INCIDENT':
      return 'Abre incidencia física sobre piezas PENDING, PREPARED, IN_PROGRESS o ENGRAVED (pasan a INCIDENT).';
    case 'REPLACE':
      return 'Crea nuevo intento (+1) sobre piezas INCIDENT (regresan a PENDING y deben prepararse en Aprobación y preparación antes de iniciar).';
    case 'FINISH':
      return 'Finaliza la liberación completa (stage → COMPLETED). Solo cuando el 100% de unidades elegibles están liberadas y QUALITY_APPROVED.';
    case 'SUSPEND':
      return 'Suspende el trabajo de la liberación vigente con motivo cerrado, conservando el estado físico previo de cada pieza.';
  }
}

export interface ReleaseHistoryBadgeMeta {
  label: string;
  tone: StatusMeta['tone'];
  isSuperseded: boolean;
  isExplicitlySuspended: boolean;
  note: string;
}

export function classifyReleaseHistoryBadge(release: ReleaseInfo, status?: WorkStatusResponse | null): ReleaseHistoryBadgeMeta {
  const hasSuspendedReason = release.reasons.includes('SUSPENDED');
  const hasSupersededReason = release.reasons.includes('SUPERSEDED');

  if (release.current || (release.latest && !hasSupersededReason)) {
    if (hasSuspendedReason) {
      return {
        label: 'Vigente · Suspendida',
        tone: 'danger',
        isSuperseded: false,
        isExplicitlySuspended: true,
        note: 'Liberación vigente actualmente suspendida de forma explícita. Conserva el estado físico previo y espera reanudación mediante aprobación o reinicio en v17.',
      };
    }
    if (release.current) {
      const bound = status?.release === release.id;
      if (!bound || !status?.canWork || status.completed) {
        const done = bound && status?.completed;
        return {
          label: done ? 'Trabajo finalizado' : 'Liberación de solo lectura',
          tone: 'neutral', isSuperseded: false, isExplicitlySuspended: false,
          note: done ? 'Trabajo finalizado. Sin operaciones físicas disponibles.' : 'Sin autorización de trabajo confirmada.',
        };
      }
      return {
        label: release.latest ? 'Vigente (actual)' : 'Vigente',
        tone: 'success',
        isSuperseded: false,
        isExplicitlySuspended: false,
        note: 'Liberación vigente autorizada para registrar transiciones físicas, calidad e incidencias.',
      };
    }
    return {
      label: 'Vigente · Cerrada',
      tone: 'neutral',
      isSuperseded: false,
      isExplicitlySuspended: false,
      note: 'Última liberación emitida en estado no modificable.',
    };
  }

  if (hasSupersededReason) {
    return {
      label: hasSuspendedReason ? 'Sustituida · Antes suspendida' : 'Sustituida (histórica)',
      tone: 'neutral',
      isSuperseded: true,
      isExplicitlySuspended: hasSuspendedReason,
      note: hasSuspendedReason
        ? 'Liberación histórica sustituida por una nueva emisión y marcada previamente como suspendida. Solo lectura.'
        : 'Liberación histórica sustituida por una liberación posterior (SUPERSEDED no equivale a una suspensión explícita). Solo lectura.',
    };
  }

  if (hasSuspendedReason) {
    return {
      label: 'Histórica · Suspendida',
      tone: 'warning',
      isSuperseded: false,
      isExplicitlySuspended: true,
      note: 'Liberación anterior con suspensión explícita (no es la liberación vigente). Solo lectura.',
    };
  }

  return {
    label: 'Histórica',
    tone: 'neutral',
    isSuperseded: false,
    isExplicitlySuspended: false,
    note: 'Liberación histórica en modo exclusivamente de lectura.',
  };
}

function makeContractError(message: string): CatalogClientError {
  return {
    kind: 'contract_error',
    statusCode: 502,
    message,
    securityBarrier: false,
    needsLogin: false,
    isConflict: false,
  };
}

function isReleaseLineObject(val: unknown): val is ReleaseLine {
  if (!isContractObjectRecord(val)) return false;
  return (
    typeof val.line === 'string' &&
    typeof val.eligible === 'number' &&
    Number.isSafeInteger(val.eligible) &&
    val.eligible >= 0 &&
    (val.instructions === null || typeof val.instructions === 'string') &&
    (val.requirementVersion === null ||
      (typeof val.requirementVersion === 'number' &&
        Number.isSafeInteger(val.requirementVersion) &&
        val.requirementVersion >= 0)) &&
    Array.isArray(val.notices) &&
    val.notices.every((n) => typeof n === 'string')
  );
}

export function isValidReleaseInfoRecord(val: unknown): val is ReleaseInfo {
  if (!isContractObjectRecord(val)) return false;
  if (
    typeof val.id !== 'string' ||
    typeof val.version !== 'number' ||
    !Number.isSafeInteger(val.version) ||
    val.version < 0 ||
    typeof val.created !== 'string' ||
    typeof val.approval !== 'string' ||
    typeof val.assessment !== 'string' ||
    typeof val.revision !== 'string' ||
    typeof val.latest !== 'boolean' ||
    typeof val.current !== 'boolean' ||
    !Array.isArray(val.lines) ||
    !Array.isArray(val.stops) ||
    !Array.isArray(val.reasons)
  ) {
    return false;
  }
  return (
    val.lines.every(isReleaseLineObject) &&
    val.stops.every((s) => typeof s === 'string') &&
    val.reasons.every((r) => typeof r === 'string')
  );
}

export function decodeReleaseUnitsPayloadText(
  rawText: string,
  expectedReleaseId?: string,
  expectedLineUuid?: string,
): { ok: true; data: ReleaseUnitsResponse } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: makeContractError('La respuesta de releaseUnits no es un JSON válido.'),
    };
  }
  if (!isContractObjectRecord(parsed)) {
    return {
      ok: false,
      error: makeContractError('Estructura inesperada en releaseUnits.'),
    };
  }
  if (!hasValidContractSecurityFlags(parsed) || parsed.synthetic !== true) {
    return {
      ok: false,
      error: classifyCatalogHttpError(403, 'workRead'),
    };
  }
  if (parsed.readOnly !== true) {
    return {
      ok: false,
      error: makeContractError(
        'Contrato inválido en releaseUnits: readOnly debe ser explícitamente true.',
      ),
    };
  }

  if (
    typeof parsed.version !== 'number' ||
    !Number.isSafeInteger(parsed.version) ||
    parsed.version < 0 ||
    typeof parsed.fingerprint !== 'string' ||
    typeof parsed.approval !== 'string' ||
    !VALID_APPROVAL_STATES_SET.has(parsed.approval) ||
    typeof parsed.stage !== 'string' ||
    !VALID_WORK_STAGES_SET.has(parsed.stage) ||
    typeof parsed.page !== 'number' ||
    !Number.isSafeInteger(parsed.page) ||
    parsed.page < 1 ||
    typeof parsed.size !== 'number' ||
    !Number.isSafeInteger(parsed.size) ||
    parsed.size < 1 ||
    typeof parsed.total !== 'number' ||
    !Number.isSafeInteger(parsed.total) ||
    parsed.total < 0 ||
    typeof parsed.from !== 'number' ||
    !Number.isSafeInteger(parsed.from) ||
    parsed.from < 1 ||
    typeof parsed.to !== 'number' ||
    !Number.isSafeInteger(parsed.to) ||
    parsed.to < parsed.from ||
    !isValidReleaseInfoRecord(parsed.selected) ||
    !isContractObjectRecord(parsed.physical) ||
    !Array.isArray(parsed.rows)
  ) {
    return {
      ok: false,
      error: makeContractError(
        'Campos obligatorios inválidos o faltantes en respuesta releaseUnits.',
      ),
    };
  }

  if (expectedReleaseId && parsed.selected.id !== expectedReleaseId) {
    return {
      ok: false,
      error: makeContractError(
        'La liberación devuelta por releaseUnits no coincide con la liberación seleccionada.',
      ),
    };
  }

  if (
    expectedLineUuid &&
    !parsed.selected.lines.some((lineItem) => lineItem.line === expectedLineUuid)
  ) {
    return {
      ok: false,
      error: makeContractError(
        'La línea consultada no pertenece a la liberación histórica devuelta por el servidor.',
      ),
    };
  }

  for (const [k, v] of Object.entries(parsed.physical)) {
    if (
      !VALID_UNIT_STATES_SET.has(k) ||
      typeof v !== 'number' ||
      !Number.isSafeInteger(v) ||
      v < 0
    ) {
      return {
        ok: false,
        error: makeContractError('Resumen physical inválido en respuesta releaseUnits.'),
      };
    }
  }

  for (const row of parsed.rows) {
    if (!isContractObjectRecord(row)) {
      return {
        ok: false,
        error: makeContractError('Fila inválida en releaseUnits.'),
      };
    }
    if (
      typeof row.piece !== 'number' ||
      !Number.isSafeInteger(row.piece) ||
      row.piece < parsed.from ||
      row.piece > parsed.to ||
      typeof row.state !== 'string' ||
      !VALID_UNIT_STATES_SET.has(row.state) ||
      typeof row.effective !== 'string' ||
      !VALID_UNIT_STATES_SET.has(row.effective) ||
      typeof row.attempt !== 'number' ||
      !Number.isSafeInteger(row.attempt) ||
      row.attempt < 1 ||
      typeof row.incidents !== 'number' ||
      !Number.isSafeInteger(row.incidents) ||
      row.incidents < 0 ||
      typeof row.verified !== 'boolean' ||
      typeof row.last !== 'string' ||
      !VALID_WORK_ACTIONS_SET.has(row.last) ||
      typeof row.lastAt !== 'string'
    ) {
      return {
        ok: false,
        error: makeContractError(
          'Detalle de unidad fuera de rango o con estado inválido en releaseUnits.',
        ),
      };
    }
  }

  return {
    ok: true,
    data: parsed as unknown as ReleaseUnitsResponse,
  };
}

export async function postReleaseUnits(
  params: {
    sale: string;
    release: string;
    line: string;
    from?: number;
    to?: number;
    page?: number;
    size?: number;
  },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<ReleaseUnitsResponse>> {
  const cleanSale = params.sale.trim();
  if (
    !BOARD_SALE_PATTERN.test(cleanSale) ||
    !CATALOG_UUID_PATTERN.test(params.release) ||
    !CATALOG_UUID_PATTERN.test(params.line)
  ) {
    return { ok: false, error: classifyCatalogHttpError(400, 'workRead') };
  }

  const hasFrom = params.from !== undefined;
  const hasTo = params.to !== undefined;
  if (hasFrom !== hasTo) {
    return {
      ok: false,
      error: {
        kind: 'parameters',
        statusCode: 400,
        message:
          'El intervalo de releaseUnits exige especificar ambos extremos (from y to) u omitir ambos para consultar la línea completa.',
        securityBarrier: false,
        needsLogin: false,
        isConflict: false,
      },
    };
  }
  if (hasFrom && hasTo) {
    const f = params.from as number;
    const t = params.to as number;
    if (!Number.isSafeInteger(f) || !Number.isSafeInteger(t) || f < 1 || f > t || t > 10_000) {
      return { ok: false, error: classifyCatalogHttpError(400, 'workRead') };
    }
  }

  const page = params.page ?? 1;
  const size = params.size ?? 20;
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(size) ||
    size < 1 ||
    size > 50
  ) {
    return { ok: false, error: classifyCatalogHttpError(400, 'workRead') };
  }

  return postCatalogCommand(
    {
      op: 'releaseUnits',
      sale: cleanSale,
      release: params.release,
      line: params.line,
      ...(hasFrom && hasTo ? { from: params.from, to: params.to } : {}),
      page,
      size,
    },
    'workRead',
    (raw) => decodeReleaseUnitsPayloadText(raw, params.release, params.line),
    signal,
    fetchImpl,
  );
}

export function parseReleaseIntervalInputs(
  rawFrom: string,
  rawTo: string,
  lineQuantity: number,
):
  | { ok: true; interval: { from: number; to: number } | null }
  | { ok: false; message: string } {
  const fText = rawFrom.trim();
  const tText = rawTo.trim();
  if (!fText && !tText) {
    return { ok: true, interval: null };
  }
  if (!fText || !tText) {
    return {
      ok: false,
      message:
        'Para consultar un tramo en releaseUnits debes indicar tanto la pieza inicial (from) como la final (to), o dejar ambos campos vacíos.',
    };
  }
  if (!/^\d+$/.test(fText) || !/^\d+$/.test(tText)) {
    return {
      ok: false,
      message: 'Los límites del tramo deben ser números enteros positivos.',
    };
  }
  const from = Number(fText);
  const to = Number(tText);
  if (
    !Number.isSafeInteger(from) ||
    !Number.isSafeInteger(to) ||
    from < 1 ||
    from > to ||
    to > lineQuantity
  ) {
    return {
      ok: false,
      message: `El tramo debe cumplir 1 ≤ desde ≤ hasta ≤ ${lineQuantity}.`,
    };
  }
  return { ok: true, interval: { from, to } };
}

export type BuildWorkCommandResult =
  | { ok: true; command: WorkApplyCommand; bytes: number }
  | { ok: false; message: string };

function validateCommonWorkWriteAuth(params: {
  sale: string;
  expectedVersion: number;
  fingerprint: string;
  requestUuid: string;
}): { ok: true; cleanSale: string } | { ok: false; message: string } {
  const cleanSale = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(cleanSale)) {
    return { ok: false, message: 'Identificador de venta inválido.' };
  }
  if (!Number.isSafeInteger(params.expectedVersion) || params.expectedVersion < 0) {
    return { ok: false, message: 'Versión workStatus (expected) inválida.' };
  }
  if (!HEX64_PATTERN.test(params.fingerprint.trim())) {
    return { ok: false, message: 'Huella criptográfica (fingerprint) inválida o ausente.' };
  }
  if (!CATALOG_UUID_PATTERN.test(params.requestUuid.trim())) {
    return { ok: false, message: 'UUID de solicitud (request) inválido.' };
  }
  return { ok: true, cleanSale };
}

function finalizeBoundedWorkCommand(command: WorkApplyCommand): BuildWorkCommandResult {
  const bytes = measureUtf8Bytes(JSON.stringify(command));
  if (bytes < 1 || bytes > CATALOG_MAX_BODY_BYTES) {
    return {
      ok: false,
      message: `La solicitud supera el límite de 4096 bytes (${bytes} B, HTTP 413). No se dividirá automáticamente; selecciona un bloque más compacto.`,
    };
  }
  return { ok: true, command, bytes };
}

export function buildProductionBatchProgressCommand(params: {
  sale: string;
  action: ProductionBatchProgressAction;
  line: string;
  lineQuantity: number;
  ranges: [number, number][];
  count: number;
  expectedVersion: number;
  fingerprint: string;
  requestUuid: string;
}): BuildWorkCommandResult {
  const base = validateCommonWorkWriteAuth(params);
  if (!base.ok) return base;
  if (!CATALOG_UUID_PATTERN.test(params.line)) {
    return { ok: false, message: 'Identificador de línea inválido.' };
  }
  const normalizedRanges: [number, number][] = params.ranges.map(([a, b]) => [a, b]);
  const rangeCheck = validateStrictSortedDisjointRanges(
    normalizedRanges,
    params.count,
    params.lineQuantity,
  );
  if (!rangeCheck.ok) {
    return { ok: false, message: rangeCheck.message };
  }
  const command: WorkApplyCommand = {
    op: 'workApply',
    sale: base.cleanSale,
    action: params.action,
    line: params.line,
    ranges: normalizedRanges,
    count: params.count,
    reason: 'CHECKED',
    expected: params.expectedVersion,
    fingerprint: params.fingerprint.trim(),
    request: params.requestUuid.trim(),
  };
  return finalizeBoundedWorkCommand(command);
}

export function buildProductionBatchProblemCommand(params: {
  sale: string;
  action: ProductionBatchProblemAction;
  reason: WorkProblemReason;
  line: string;
  lineQuantity: number;
  ranges: [number, number][];
  count: number;
  expectedVersion: number;
  fingerprint: string;
  requestUuid: string;
}): BuildWorkCommandResult {
  const base = validateCommonWorkWriteAuth(params);
  if (!base.ok) return base;
  if (!CATALOG_UUID_PATTERN.test(params.line)) {
    return { ok: false, message: 'Identificador de línea inválido.' };
  }
  if (!VALID_PROBLEM_REASONS_SET.has(params.reason)) {
    return { ok: false, message: 'Selecciona un motivo cerrado válido del contrato.' };
  }
  const normalizedRanges: [number, number][] = params.ranges.map(([a, b]) => [a, b]);
  const rangeCheck = validateStrictSortedDisjointRanges(
    normalizedRanges,
    params.count,
    params.lineQuantity,
  );
  if (!rangeCheck.ok) {
    return { ok: false, message: rangeCheck.message };
  }
  const command: WorkApplyCommand = {
    op: 'workApply',
    sale: base.cleanSale,
    action: params.action,
    line: params.line,
    ranges: normalizedRanges,
    count: params.count,
    reason: params.reason,
    expected: params.expectedVersion,
    fingerprint: params.fingerprint.trim(),
    request: params.requestUuid.trim(),
  };
  return finalizeBoundedWorkCommand(command);
}

export function buildWorkFinishCommand(params: {
  sale: string;
  expectedVersion: number;
  fingerprint: string;
  requestUuid: string;
}): BuildWorkCommandResult {
  const base = validateCommonWorkWriteAuth(params);
  if (!base.ok) return base;
  const command: WorkApplyCommand = {
    op: 'workApply',
    sale: base.cleanSale,
    action: 'FINISH',
    reason: 'CHECKED',
    expected: params.expectedVersion,
    fingerprint: params.fingerprint.trim(),
    request: params.requestUuid.trim(),
  };
  return finalizeBoundedWorkCommand(command);
}

export function buildWorkSuspendCommand(params: {
  sale: string;
  reason: WorkProblemReason;
  expectedVersion: number;
  fingerprint: string;
  requestUuid: string;
}): BuildWorkCommandResult {
  const built = buildWorkProblemCommand({
    sale: params.sale,
    action: 'SUSPEND',
    reason: params.reason,
    expectedVersion: params.expectedVersion,
    fingerprint: params.fingerprint,
    requestUuid: params.requestUuid,
  });
  if (!built.ok) return built;
  return finalizeBoundedWorkCommand(built.command);
}

export interface ProductionSelectionDiagnostic {
  totalSelected: number;
  visibleSelected: number;
  outOfPageSelected: number;
  compatibleVisible: number[];
  incompatibleVisible: { piece: number; effective: UnitState; state: UnitState }[];
  allVisibleMatched: boolean;
}

export function inspectSelectedOrdinalsForAction(params: {
  selectedOrdinals: readonly number[];
  visibleUnits: readonly { piece: number; state: UnitState; effective: UnitState }[];
  action: ProductionBatchAction;
}): ProductionSelectionDiagnostic {
  const allowedSet = new Set<UnitState>(PRODUCTION_ALLOWED_SOURCES[params.action]);
  const visibleMap = new Map<number, { state: UnitState; effective: UnitState }>();
  for (const row of params.visibleUnits) {
    visibleMap.set(row.piece, { state: row.state, effective: row.effective });
  }

  const compatibleVisible: number[] = [];
  const incompatibleVisible: { piece: number; effective: UnitState; state: UnitState }[] = [];
  let outOfPageSelected = 0;

  for (const ord of params.selectedOrdinals) {
    const found = visibleMap.get(ord);
    if (!found) {
      outOfPageSelected += 1;
      continue;
    }
    if (allowedSet.has(found.effective) && allowedSet.has(found.state)) {
      compatibleVisible.push(ord);
    } else {
      incompatibleVisible.push({ piece: ord, state: found.state, effective: found.effective });
    }
  }

  return {
    totalSelected: params.selectedOrdinals.length,
    visibleSelected: compatibleVisible.length + incompatibleVisible.length,
    outOfPageSelected,
    compatibleVisible,
    incompatibleVisible,
    allVisibleMatched: incompatibleVisible.length === 0,
  };
}

export type ProductionPageUnitFilter =
  | 'ALL'
  | UnitState
  | 'INCIDENTS_OPEN_OR_HIST'
  | 'VERIFIED_ONLY'
  | 'UNVERIFIED_ONLY';

export function filterVisibleUnitsLocally<
  T extends { piece: number; state: UnitState; effective: UnitState; incidents: number; verified?: boolean },
>(rows: readonly T[], filter: ProductionPageUnitFilter): T[] {
  if (filter === 'ALL') return [...rows];
  if (filter === 'INCIDENTS_OPEN_OR_HIST') {
    return rows.filter((r) => r.incidents > 0 || r.state === 'INCIDENT' || r.effective === 'INCIDENT');
  }
  if (filter === 'VERIFIED_ONLY') {
    return rows.filter((r) => r.verified === true || r.state === 'QUALITY_APPROVED');
  }
  if (filter === 'UNVERIFIED_ONLY') {
    return rows.filter((r) => r.state === 'ENGRAVED');
  }
  return rows.filter((r) => r.effective === filter || r.state === filter);
}

export interface ProductionWorkspaceEvaluation {
  eligibleTotal: number;
  releasedTotal: number;
  approvedTotal: number;
  qualityApprovedCount: number;
  pendingVerifyCount: number;
  inProgressCount: number;
  preparedCount: number;
  pendingPrepareCount: number;
  activeIncidentCount: number;
  historicalIncidentCount: number;
  attemptsTotal: number;
  additionalAttempts: number;
  isHistoricalReleaseSelected: boolean;
  isCurrentRelease: boolean;
  needsPrepareInApprovalView: boolean;
  canMutatePhysical: boolean;
  canSuspend: boolean;
  canFinish: boolean;
  finishBlockers: string[];
  stateTag: StatusMeta;
}

export function evaluateProductionWorkspace(params: {
  workStatus: WorkStatusResponse | null;
  selectedRelease: ReleaseInfo | null;
  writeLocked: boolean;
}): ProductionWorkspaceEvaluation {
  const { workStatus, selectedRelease, writeLocked } = params;
  const eligibleTotal = workStatus?.summary.eligible ?? 0;
  const releasedTotal = workStatus?.released ?? 0;
  const approvedTotal = workStatus?.approved ?? 0;
  const states: Partial<Record<UnitState, number>> = workStatus?.states ?? {};
  const qualityApprovedCount = states.QUALITY_APPROVED ?? 0;
  const pendingVerifyCount = states.ENGRAVED ?? 0;
  const inProgressCount = states.IN_PROGRESS ?? 0;
  const preparedCount = states.PREPARED ?? 0;
  const pendingPrepareCount = states.PENDING ?? 0;
  const activeIncidentCount = states.INCIDENT ?? 0;
  const historicalIncidentCount = workStatus?.incidents ?? 0;
  const attemptsTotal = workStatus?.attempts ?? 0;
  const additionalAttempts = workStatus?.additionalAttempts ?? 0;

  const isSupersededRelease = Boolean(
    selectedRelease &&
      (selectedRelease.reasons.includes('SUPERSEDED') ||
        !selectedRelease.latest ||
        (workStatus?.release !== null &&
          workStatus?.release !== undefined &&
          selectedRelease.id !== workStatus.release)),
  );
  const isHistoricalReleaseSelected = Boolean(
    selectedRelease && workStatus && isSupersededRelease,
  );
  const isCurrentRelease = Boolean(
    selectedRelease && workStatus && !isSupersededRelease,
  );

  const stage: WorkStage = workStatus?.stage ?? 'UNRELEASED';
  const completed = Boolean(workStatus?.completed);
  const canWork = Boolean(workStatus?.canWork);

  const finishBlockers: string[] = [];
  if (!workStatus) {
    finishBlockers.push('Consultando workStatus del servidor.');
  } else {
    if (isHistoricalReleaseSelected) {
      finishBlockers.push('Estás consultando una liberación histórica (solo lectura).');
    }
    if (completed || stage === 'COMPLETED') {
      finishBlockers.push('El trabajo de la liberación ya se encuentra finalizado (COMPLETED).');
    } else if (stage === 'CANCELLED') {
      finishBlockers.push('Orden cancelada comercialmente (CANCELLED).');
    } else if (stage === 'SUSPENDED') {
      finishBlockers.push('Liberación suspendida explícitamente (SUSPENDED).');
    } else if (stage !== 'RELEASED') {
      finishBlockers.push('La orden aún no tiene trabajo liberado (stage ≠ RELEASED).');
    } else {
      if (!canWork) {
        finishBlockers.push('canWork=false en servidor: no admite cierre en este estado.');
      }
      if (eligibleTotal < 1 || releasedTotal !== eligibleTotal) {
        finishBlockers.push(
          `Faltan unidades preparadas y liberadas (${releasedTotal} de ${eligibleTotal} elegibles).`,
        );
      }
      if (pendingPrepareCount > 0) {
        finishBlockers.push(
          `${pendingPrepareCount} unidad(es) en PENDING requieren PREPARE en Aprobación y preparación.`,
        );
      }
      if (preparedCount > 0 || inProgressCount > 0) {
        finishBlockers.push(
          `${preparedCount + inProgressCount} unidad(es) siguen preparadas o en proceso de taller.`,
        );
      }
      if (pendingVerifyCount > 0) {
        finishBlockers.push(
          `${pendingVerifyCount} unidad(es) en ENGRAVED requieren verificación explícita de calidad (VERIFY).`,
        );
      }
      if (activeIncidentCount > 0) {
        finishBlockers.push(
          `${activeIncidentCount} incidencia(s) activa(s) requieren reposición (REPLACE) y verificación.`,
        );
      }
      if (qualityApprovedCount !== eligibleTotal) {
        finishBlockers.push(
          `Calidad aprobada en ${qualityApprovedCount} de ${eligibleTotal} unidades elegibles (requiere 100%).`,
        );
      }
    }
  }

  const canMutatePhysical =
    !writeLocked &&
    !isHistoricalReleaseSelected &&
    Boolean(workStatus) &&
    canWork &&
    stage === 'RELEASED' &&
    !completed;

  const canSuspend =
    !writeLocked &&
    !isHistoricalReleaseSelected &&
    Boolean(workStatus) &&
    canWork &&
    !completed &&
    stage === 'RELEASED';

  const canFinish = !writeLocked && finishBlockers.length === 0;

  const needsPrepareInApprovalView =
    !isHistoricalReleaseSelected &&
    Boolean(workStatus) &&
    stage === 'RELEASED' &&
    !completed &&
    canWork &&
    (pendingPrepareCount > 0 || releasedTotal < eligibleTotal || approvedTotal > releasedTotal);

  let stateTag: StatusMeta = { label: 'Sin liberar', tone: 'neutral', icon: 'clock' };
  if (isHistoricalReleaseSelected) {
    stateTag = { label: 'Liberación histórica · Solo lectura', tone: 'neutral', icon: 'eye' };
  } else if (stage === 'COMPLETED' || completed) {
    stateTag = { label: 'Completado', tone: 'success', icon: 'check' };
  } else if (stage === 'CANCELLED') {
    stateTag = { label: 'Cancelado', tone: 'danger', icon: 'slash' };
  } else if (stage === 'SUSPENDED') {
    stateTag = { label: 'Suspendido', tone: 'danger', icon: 'alert' };
  } else if (stage === 'RELEASED' && canWork) {
    stateTag = { label: 'Liberado · Taller activo', tone: 'info', icon: 'layers' };
  }

  return {
    eligibleTotal,
    releasedTotal,
    approvedTotal,
    qualityApprovedCount,
    pendingVerifyCount,
    inProgressCount,
    preparedCount,
    pendingPrepareCount,
    activeIncidentCount,
    historicalIncidentCount,
    attemptsTotal,
    additionalAttempts,
    isHistoricalReleaseSelected,
    isCurrentRelease,
    needsPrepareInApprovalView,
    canMutatePhysical,
    canSuspend,
    canFinish,
    finishBlockers,
    stateTag,
  };
}

export interface AuthorizedLineInstructionsResult {
  releaseId: string;
  lineUuid: string;
  instructionsId: string;
  expectedVersion: number;
  matchedMeta: PieceInfo;
  readResponse: PieceReadResponse;
  groups: { from: number; to: number; fields: PieceFields }[];
}

export async function fetchAuthorizedLineInstructionsRevision(params: {
  sale: string;
  releaseId: string;
  line: ReleaseLine;
  pieceOrdinal?: number;
  signal?: AbortSignal;
  maxHistoryPages?: number;
  fetchHistoryImpl?: typeof postPieceHistory;
  fetchReadImpl?: typeof postPieceRead;
}): Promise<CatalogPostResult<AuthorizedLineInstructionsResult>> {
  if (!params.line.instructions) {
    return {
      ok: false,
      error: makeContractError(
        'Esta línea de liberación no tiene un identificador de revisión de instrucciones asociado.',
      ),
    };
  }
  const targetInstructionsId = params.line.instructions;
  const fetchHistory = params.fetchHistoryImpl ?? postPieceHistory;
  const fetchRead = params.fetchReadImpl ?? postPieceRead;
  const maxPages = params.maxHistoryPages ?? 20;
  const ordinal =
    params.pieceOrdinal && params.pieceOrdinal >= 1 && params.pieceOrdinal <= params.line.eligible
      ? params.pieceOrdinal
      : 1;

  let before: number | undefined = undefined;
  let matchedMeta: PieceInfo | null = null;

  for (let pageIndex = 0; pageIndex < maxPages; pageIndex += 1) {
    const histRes = await fetchHistory(
      { sale: params.sale, line: params.line.line, before },
      params.signal,
    );
    if (!histRes.ok) {
      return histRes;
    }
    if (histRes.data.outcome !== 'OK') {
      return {
        ok: false,
        error: makeContractError(
          `El historial pieceHistory no está disponible para lectura (${histRes.data.outcome}).`,
        ),
      };
    }
    const found = histRes.data.rows.find((row) => row.id === targetInstructionsId);
    if (found) {
      matchedMeta = found;
      break;
    }
    const lastRow = histRes.data.rows[histRes.data.rows.length - 1];
    if (!lastRow || histRes.data.rows.length === 0 || lastRow.version <= 1) {
      break;
    }
    const nextBefore = lastRow.version - 1;
    if (before !== undefined && nextBefore >= before) {
      break;
    }
    before = nextBefore;
  }

  if (!matchedMeta) {
    return {
      ok: false,
      error: makeContractError(
        `No se localizó la revisión de instrucciones ${targetInstructionsId} en pieceHistory para la línea seleccionada.`,
      ),
    };
  }

  const readRes = await fetchRead(
    {
      sale: params.sale,
      line: params.line.line,
      version: matchedMeta.version,
      piece: ordinal,
    },
    params.signal,
  );
  if (!readRes.ok) {
    return readRes;
  }

  const cacheCandidate = {
    sale: params.sale.trim(),
    line: params.line.line,
    version: matchedMeta.version,
    ordinal,
    data: readRes.data,
  };
  if (
    !doesPieceReadMatchSelection(cacheCandidate, {
      sale: params.sale.trim(),
      line: params.line.line,
      version: matchedMeta.version,
      ordinal,
    })
  ) {
    return {
      ok: false,
      error: makeContractError(
        'La lectura pieceRead recibida no corresponde con la venta, línea, versión u ordinal solicitados.',
      ),
    };
  }

  const groups: { from: number; to: number; fields: PieceFields }[] =
    readRes.data.outcome === 'OK' && readRes.data.plan.groups ? readRes.data.plan.groups : [];

  return {
    ok: true,
    data: {
      releaseId: params.releaseId,
      lineUuid: params.line.line,
      instructionsId: targetInstructionsId,
      expectedVersion: matchedMeta.version,
      matchedMeta,
      readResponse: readRes.data,
      groups,
    },
  };
}

export function summarizeUnitBadgeShort(state: UnitState): {
  label: string;
  tone: StatusMeta['tone'];
} {
  return getBoardUnitStateMeta(state);
}

export function sanitizeProductionDisplay(value: string | null | undefined, fallback = '—'): string {
  if (!value) return fallback;
  const cleaned = sanitizeDisplayToken(value);
  return cleaned || fallback;
}
