import type {
  AssessmentState,
  LocalCatalogCommand,
  PersonalizationResponses,
  PieceFields,
  PieceInfo,
  PiecePlan,
  ReplyPage,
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
import type { StatusMeta } from './format';
import { BOARD_SALE_PATTERN, formatBoardReason } from './personalization-board-contract';

export const PIECE_FIELD_KEYS = [
  'name',
  'text',
  'phrase',
  'date',
  'logo',
  'design',
  'notes',
  'file',
] as const;
export type PieceFieldKey = (typeof PIECE_FIELD_KEYS)[number];

export const PIECE_MAX_FIELD_UTF16 = 256;
export const PIECE_MAX_REASON_CHARS = 200;
export const PIECE_MAX_UNITS = 10_000;
export const PIECE_MAX_NOTICES = 10;
export const PIECE_IMPORT_MAX_ROWS = 500;
export const PIECE_HISTORY_PAGE_SIZE = 20;
export const PIECE_UNITS_PAGE_SIZES = [20, 50] as const;
export type PieceUnitsPageSize = (typeof PIECE_UNITS_PAGE_SIZES)[number];
export type PieceUnitsFilter = 'all' | 'incomplete' | 'complete' | 'files';

export const PIECE_REQ_MAX_ALTERNATIVES = 4;
export const PIECE_REQ_MAX_FIELDS_PER_ALT = 8;
export const PIECE_REQ_MAX_EXCLUSIONS = 12;

export interface PieceFieldMeta {
  key: PieceFieldKey;
  label: string;
  placeholder: string;
  helper: string;
}

const FIELD_META_MAP: Record<PieceFieldKey, PieceFieldMeta> = {
  name: {
    key: 'name',
    label: 'Nombre',
    placeholder: 'Ej. María',
    helper: 'Nombre propio o texto corto individual o compartido.',
  },
  text: {
    key: 'text',
    label: 'Texto',
    placeholder: 'Ej. Feliz aniversario',
    helper: 'Texto principal de grabado.',
  },
  phrase: {
    key: 'phrase',
    label: 'Frase',
    placeholder: 'Ej. Gracias por acompañarnos',
    helper: 'Frase conmemorativa o dedicatoria.',
  },
  date: {
    key: 'date',
    label: 'Fecha',
    placeholder: 'Ej. 15/12/2026',
    helper: 'Fecha o año conmemorativo tal como debe grabarse.',
  },
  logo: {
    key: 'logo',
    label: 'Logotipo',
    placeholder: 'Ej. Escudo institucional',
    helper: 'Descripción del logotipo autorizado.',
  },
  design: {
    key: 'design',
    label: 'Diseño',
    placeholder: 'Ej. Modelo floral B',
    helper: 'Indicador de diseño según catálogo.',
  },
  notes: {
    key: 'notes',
    label: 'Notas',
    placeholder: 'Observaciones de grabado',
    helper: 'Indicaciones adicionales admitidas por toda regla.',
  },
  file: {
    key: 'file',
    label: 'Archivo adjunto',
    placeholder: 'Referencia vinculada a un aviso',
    helper: 'Solo referencias correlacionadas con estado UNVERIFIED (no implica archivo verificado).',
  },
};

export function getPieceFieldMeta(key: PieceFieldKey): PieceFieldMeta {
  return FIELD_META_MAP[key];
}

export function getPieceFieldLabel(rawKey: string): string {
  if ((PIECE_FIELD_KEYS as readonly string[]).includes(rawKey)) {
    return FIELD_META_MAP[rawKey as PieceFieldKey].label;
  }
  return sanitizeDisplayToken(rawKey);
}

/**
 * Replica exactamente la regla efectiva de campos permitidos de `apps/api/src/market/piece-plan.ts`:
 * - si `additional` es true, permite los 8 campos
 * - si `additional` es false, permite `'notes'`, `rule.design` y `'file'` cuando `design` es `'logo'` o `'design'`.
 */
export function getAllowedFieldsForRule(
  rule: { design: string | null; additional: boolean } | null | undefined,
): PieceFieldKey[] {
  if (!rule) return [...PIECE_FIELD_KEYS];
  if (rule.additional) return [...PIECE_FIELD_KEYS];
  const out: PieceFieldKey[] = [];
  if (rule.design && (PIECE_FIELD_KEYS as readonly string[]).includes(rule.design)) {
    out.push(rule.design as PieceFieldKey);
  }
  if (rule.design === 'logo' || rule.design === 'design') {
    if (!out.includes('file')) out.push('file');
  }
  if (!out.includes('notes')) {
    out.push('notes');
  }
  return out;
}

const PIECE_STATE_META: Record<PieceInfo['state'], StatusMeta> = {
  DRAFT: { label: 'Borrador sin asignar', tone: 'neutral', icon: 'clock' },
  PARTIAL: { label: 'Asignación parcial', tone: 'info', icon: 'layers' },
  RECORDED: { label: 'Asignación registrada', tone: 'success', icon: 'check' },
  STALE: { label: 'Obsoleta (STALE)', tone: 'warning', icon: 'alert' },
  SUPERSEDED: { label: 'Histórica reemplazada', tone: 'neutral', icon: 'minus' },
};

export function getPieceStateMeta(state: PieceInfo['state']): StatusMeta {
  return PIECE_STATE_META[state];
}

export function getFieldOriginLabel(origin: string): string {
  if (origin === 'common') return 'Compartido';
  if (origin === 'group') return 'Grupo';
  if (origin === 'unit') return 'Individual';
  return sanitizeDisplayToken(origin);
}

const ACCESS_OUTCOMES = new Set(['OK', 'DAMAGED', 'UNAVAILABLE']);

export function hasControlCharacters(text: string): boolean {
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code < 32 || code === 127) {
      return true;
    }
  }
  return false;
}

export function validatePieceFieldValue(
  rawValue: string,
  fieldKey: PieceFieldKey,
  allowedFields: readonly PieceFieldKey[],
  correlatedFiles?: ReadonlySet<string>,
): { ok: true; value: string } | { ok: false; message: string } {
  if (!allowedFields.includes(fieldKey)) {
    return {
      ok: false,
      message: `El campo «${getPieceFieldLabel(fieldKey)}» no está habilitado por la regla de catálogo vigente.`,
    };
  }
  if (!rawValue.trim()) {
    return {
      ok: false,
      message: `El campo «${getPieceFieldLabel(fieldKey)}» no puede enviarse vacío.`,
    };
  }
  if (rawValue.length > PIECE_MAX_FIELD_UTF16) {
    return {
      ok: false,
      message: `El campo «${getPieceFieldLabel(fieldKey)}» excede las ${PIECE_MAX_FIELD_UTF16} unidades UTF-16 permitidas (${rawValue.length}).`,
    };
  }
  if (hasControlCharacters(rawValue)) {
    return {
      ok: false,
      message: `El campo «${getPieceFieldLabel(fieldKey)}» contiene caracteres de control o saltos de línea no permitidos.`,
    };
  }
  if (fieldKey === 'file' && correlatedFiles && !correlatedFiles.has(rawValue)) {
    return {
      ok: false,
      message:
        'La referencia de archivo debe corresponder a un adjunto elegible incluido en las evidencias seleccionadas.',
    };
  }
  return { ok: true, value: rawValue };
}

export function validatePieceReason(rawReason: string): { ok: true; value: string } | { ok: false; message: string } {
  if (!rawReason.trim()) {
    return { ok: false, message: 'El motivo de la revisión es obligatorio.' };
  }
  if (rawReason.length > PIECE_MAX_REASON_CHARS) {
    return {
      ok: false,
      message: `El motivo no puede superar los ${PIECE_MAX_REASON_CHARS} caracteres (${rawReason.length}).`,
    };
  }
  return { ok: true, value: rawReason };
}

export interface PieceGroupDraft {
  fromText: string;
  toText: string;
  fields: Partial<Record<PieceFieldKey, string>>;
}

export interface PieceUnitDraft {
  pieceText: string;
  fields: Partial<Record<PieceFieldKey, string>>;
}

export interface PieceEditorDraft {
  common: Partial<Record<PieceFieldKey, string>>;
  groups: PieceGroupDraft[];
  units: PieceUnitDraft[];
  notices: string[];
  reason: string;
}

export function createEmptyEditorDraft(): PieceEditorDraft {
  return {
    common: {},
    groups: [],
    units: [],
    notices: [],
    reason: '',
  };
}

export function editorDraftFromReadResult(
  read: PieceReadOkResult,
): PieceEditorDraft {
  const toFields = (src: PieceFields | undefined): Partial<Record<PieceFieldKey, string>> => {
    const out: Partial<Record<PieceFieldKey, string>> = {};
    if (!src) return out;
    for (const key of PIECE_FIELD_KEYS) {
      const val = src[key];
      if (typeof val === 'string' && val.length > 0) {
        out[key] = val;
      }
    }
    return out;
  };
  return {
    common: read.plan.common ? toFields(read.plan.common) : {},
    groups: (read.plan.groups ?? []).map((g) => ({
      fromText: String(g.from),
      toText: String(g.to),
      fields: toFields(g.fields),
    })),
    units: (read.plan.units ?? []).map((u) => ({
      pieceText: String(u.piece),
      fields: toFields(u.fields),
    })),
    notices: [...read.notices],
    reason: '',
  };
}

function buildValidatedFieldsObject(
  src: Partial<Record<PieceFieldKey, string>>,
  allowedFields: readonly PieceFieldKey[],
  correlatedFiles: ReadonlySet<string> | undefined,
  contextLabel: string,
): { ok: true; fields: PieceFields | undefined } | { ok: false; message: string } {
  const result: PieceFields = {};
  let hasAny = false;
  for (const key of PIECE_FIELD_KEYS) {
    const raw = src[key];
    if (raw === undefined || raw === '') continue;
    const checked = validatePieceFieldValue(raw, key, allowedFields, correlatedFiles);
    if (!checked.ok) {
      return { ok: false, message: `${contextLabel}: ${checked.message}` };
    }
    result[key] = checked.value;
    hasAny = true;
  }
  return { ok: true, fields: hasAny ? result : undefined };
}

export interface NormalizedPiecePlanResult {
  plan: PiecePlan;
  reason: string;
  notices: string[];
}

export function validateAndBuildPiecePlanPayload(params: {
  draft: PieceEditorDraft;
  lineQuantity: number;
  allowedFields: readonly PieceFieldKey[];
  correlatedFiles?: ReadonlySet<string>;
  allowEmptyPlan?: boolean;
}): { ok: true; data: NormalizedPiecePlanResult } | { ok: false; message: string } {
  const { draft, lineQuantity, allowedFields, correlatedFiles, allowEmptyPlan = false } = params;

  if (!Number.isInteger(lineQuantity) || lineQuantity < 1 || lineQuantity > PIECE_MAX_UNITS) {
    return {
      ok: false,
      message: `La cantidad discreta de la línea debe encontrarse entre 1 y ${PIECE_MAX_UNITS}.`,
    };
  }

  const reasonCheck = validatePieceReason(draft.reason);
  if (!reasonCheck.ok) return reasonCheck;

  const uniqueNotices: string[] = [];
  const seenNotices = new Set<string>();
  for (const n of draft.notices) {
    const clean = n.trim();
    if (!clean) continue;
    if (!CATALOG_UUID_PATTERN.test(clean)) {
      return { ok: false, message: `Identificador de aviso inválido: ${sanitizeDisplayToken(clean)}.` };
    }
    if (!seenNotices.has(clean)) {
      seenNotices.add(clean);
      uniqueNotices.push(clean);
    }
  }
  if (uniqueNotices.length > PIECE_MAX_NOTICES) {
    return {
      ok: false,
      message: `Solo se pueden vincular hasta ${PIECE_MAX_NOTICES} avisos únicos por revisión.`,
    };
  }

  const commonCheck = buildValidatedFieldsObject(
    draft.common,
    allowedFields,
    correlatedFiles,
    'Instrucciones compartidas',
  );
  if (!commonCheck.ok) return commonCheck;

  const builtGroups: NonNullable<PiecePlan['groups']> = [];
  let prevTo = 0;
  for (let i = 0; i < draft.groups.length; i += 1) {
    const g = draft.groups[i];
    const from = Number(g.fromText.trim());
    const to = Number(g.toText.trim());
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1 || from > lineQuantity || to > lineQuantity) {
      return {
        ok: false,
        message: `Grupo #${i + 1}: los ordinales deben ser enteros entre 1 y ${lineQuantity}.`,
      };
    }
    if (from > to) {
      return {
        ok: false,
        message: `Grupo #${i + 1}: el ordinal inicial (${from}) no puede ser mayor que el final (${to}).`,
      };
    }
    if (from <= prevTo) {
      return {
        ok: false,
        message: `Grupo #${i + 1} (${from}–${to}): los grupos deben ir en orden creciente y sin superposición (anterior termina en ${prevTo}).`,
      };
    }
    prevTo = to;

    const gFields = buildValidatedFieldsObject(
      g.fields,
      allowedFields,
      correlatedFiles,
      `Grupo #${i + 1} (${from}–${to})`,
    );
    if (!gFields.ok) return gFields;
    if (!gFields.fields) {
      return {
        ok: false,
        message: `Grupo #${i + 1} (${from}–${to}): indica al menos un campo de grabado o elimina el grupo.`,
      };
    }
    builtGroups.push({ from, to, fields: gFields.fields });
  }

  const builtUnits: NonNullable<PiecePlan['units']> = [];
  const seenPieces = new Set<number>();
  for (let i = 0; i < draft.units.length; i += 1) {
    const u = draft.units[i];
    const piece = Number(u.pieceText.trim());
    if (!Number.isInteger(piece) || piece < 1 || piece > lineQuantity) {
      return {
        ok: false,
        message: `Pieza individual #${i + 1}: el ordinal debe ser un entero entre 1 y ${lineQuantity}.`,
      };
    }
    if (seenPieces.has(piece)) {
      return {
        ok: false,
        message: `Ordinal individual duplicado: la pieza ${piece} aparece más de una vez en el borrador.`,
      };
    }
    seenPieces.add(piece);

    const uFields = buildValidatedFieldsObject(
      u.fields,
      allowedFields,
      correlatedFiles,
      `Pieza ${piece}`,
    );
    if (!uFields.ok) return uFields;
    if (!uFields.fields) {
      return {
        ok: false,
        message: `Pieza ${piece}: indica al menos un campo o elimina la excepción individual.`,
      };
    }
    builtUnits.push({ piece, fields: uFields.fields });
  }

  const plan: PiecePlan = {};
  if (commonCheck.fields) plan.common = commonCheck.fields;
  if (builtGroups.length > 0) plan.groups = builtGroups;
  if (builtUnits.length > 0) plan.units = builtUnits;

  if (
    !allowEmptyPlan &&
    !plan.common &&
    (!plan.groups || plan.groups.length === 0) &&
    (!plan.units || plan.units.length === 0)
  ) {
    return {
      ok: false,
      message: 'Agrega al menos una instrucción compartida, grupo o unidad antes de guardar (o usa Importar nombres).',
    };
  }

  return {
    ok: true,
    data: {
      plan,
      reason: reasonCheck.value,
      notices: uniqueNotices,
    },
  };
}

/**
 * Vista estructural puramente informativa del borrador sin guardar.
 * No sustituye la validación ni la composición del servidor (`pieceRead` / `assessmentPreview`).
 */
export function computeStructuralDraftAssignmentCount(
  plan: PiecePlan,
  totalQuantity: number,
): number {
  if (!Number.isInteger(totalQuantity) || totalQuantity < 1) return 0;
  if (plan.common && Object.keys(plan.common).length > 0) {
    return totalQuantity;
  }
  const covered = new Set<number>();
  for (const g of plan.groups ?? []) {
    if (Object.keys(g.fields).length === 0) continue;
    for (let n = Math.max(1, g.from); n <= Math.min(totalQuantity, g.to); n += 1) {
      covered.add(n);
    }
  }
  for (const u of plan.units ?? []) {
    if (u.piece >= 1 && u.piece <= totalQuantity && Object.keys(u.fields).length > 0) {
      covered.add(u.piece);
    }
  }
  return covered.size;
}

export interface LocalImportInspection {
  ok: boolean;
  errorMessage?: string;
  rowCount: number;
  numbered: boolean;
  duplicates: number[];
  collidingUnits: number[];
  normalizedText: string;
}

/**
 * Inspecciona una lista pegada para `piecePreview` siguiendo exactamente las reglas de `piece-plan.ts`:
 * - Mantiene comas, acentos, orden y duplicados sin alterar ni deduping automático.
 * - No admite líneas vacías (ni salto de línea final suelto).
 * - Detecta numeración continua `1. valor` o mezcla de formatos.
 * - Detecta colisión ordinal con `plan.units` existentes (`1..rowCount`).
 */
export function inspectImportListLocal(params: {
  rawList: string;
  column: 'name' | 'text';
  lineQuantity: number;
  allowedFields: readonly PieceFieldKey[];
  existingUnits: readonly { piece: number }[];
}): LocalImportInspection {
  const { rawList, column, lineQuantity, allowedFields, existingUnits } = params;

  if (!allowedFields.includes(column)) {
    return {
      ok: false,
      errorMessage: `La columna «${getPieceFieldLabel(column)}» no está habilitada por la regla de catálogo vigente.`,
      rowCount: 0,
      numbered: false,
      duplicates: [],
      collidingUnits: [],
      normalizedText: rawList,
    };
  }

  if (rawList === '') {
    return {
      ok: false,
      errorMessage: 'Pega al menos una línea con la lista de nombres o textos a importar.',
      rowCount: 0,
      numbered: false,
      duplicates: [],
      collidingUnits: [],
      normalizedText: rawList,
    };
  }

  const normalized = rawList.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  if (lines.length > PIECE_IMPORT_MAX_ROWS) {
    return {
      ok: false,
      errorMessage: `El analizador admite como máximo ${PIECE_IMPORT_MAX_ROWS} filas por importación (${lines.length} detectadas) siempre que el JSON quepa en ${CATALOG_MAX_BODY_BYTES} bytes.`,
      rowCount: lines.length,
      numbered: false,
      duplicates: [],
      collidingUnits: [],
      normalizedText: normalized,
    };
  }

  if (lines.length > lineQuantity) {
    return {
      ok: false,
      errorMessage: `La lista tiene ${lines.length} filas y supera las ${lineQuantity} unidades de la línea.`,
      rowCount: lines.length,
      numbered: false,
      duplicates: [],
      collidingUnits: [],
      normalizedText: normalized,
    };
  }

  const isNumbered = /^\d+\.\s+/u.test(lines[0]);
  const seenValues = new Set<string>();
  const duplicates: number[] = [];
  const collidingSet = new Set(existingUnits.map((u) => u.piece));
  const collidingUnits: number[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const ordinal = i + 1;
    const rawLine = lines[i];
    if (!rawLine.trim()) {
      return {
        ok: false,
        errorMessage: `Fila ${ordinal} vacía (verifica también que no quede un salto de línea al final).`,
        rowCount: lines.length,
        numbered: isNumbered,
        duplicates,
        collidingUnits,
        normalizedText: normalized,
      };
    }

    let extracted = rawLine;
    const numMatch = /^(\d+)\.\s(.+)$/u.exec(rawLine);
    if (isNumbered) {
      if (!numMatch || numMatch[1] !== String(ordinal)) {
        return {
          ok: false,
          errorMessage: `La lista numerada requiere numeración continua desde 1. Revisa la fila ${ordinal}.`,
          rowCount: lines.length,
          numbered: true,
          duplicates,
          collidingUnits,
          normalizedText: normalized,
        };
      }
      extracted = numMatch[2];
    } else if (/^\s*\d+[.)]/.test(rawLine)) {
      return {
        ok: false,
        errorMessage: `Mezcla de formatos detectada en la fila ${ordinal}: usa numeración continua desde 1 en todas o en ninguna.`,
        rowCount: lines.length,
        numbered: false,
        duplicates,
        collidingUnits,
        normalizedText: normalized,
      };
    }

    if (!extracted.trim() || extracted.length > PIECE_MAX_FIELD_UTF16 || hasControlCharacters(extracted)) {
      return {
        ok: false,
        errorMessage: `Fila ${ordinal}: el valor debe ser no vacío, máximo ${PIECE_MAX_FIELD_UTF16} unidades UTF-16 y sin caracteres de control.`,
        rowCount: lines.length,
        numbered: isNumbered,
        duplicates,
        collidingUnits,
        normalizedText: normalized,
      };
    }

    if (seenValues.has(extracted)) {
      duplicates.push(ordinal);
    }
    seenValues.add(extracted);
    if (collidingSet.has(ordinal)) {
      collidingUnits.push(ordinal);
    }
  }

  return {
    ok: true,
    rowCount: lines.length,
    numbered: isNumbered,
    duplicates,
    collidingUnits,
    normalizedText: normalized,
  };
}

export type PiecePreviewCommand = Extract<LocalCatalogCommand, { op: 'piecePreview' }>;
export type PieceSaveCommand = Extract<LocalCatalogCommand, { op: 'pieceSave' }>;
export type PieceRequirementsCommand = Extract<LocalCatalogCommand, { op: 'pieceRequirements' }>;

export function buildPiecePreviewPayloadCheck(params: {
  sale: string;
  line: string;
  expected: number;
  evaluation: string;
  reason: string;
  plan: PiecePlan;
  notices: string[];
  list: string;
  column: 'name' | 'text';
}):
  | {
      ok: true;
      command: PiecePreviewCommand;
      previewBytes: number;
      estimatedSaveBytes: number;
    }
  | {
      ok: false;
      statusCode: 400 | 413;
      bytes?: number;
      message: string;
    } {
  const { sale, line, expected, evaluation, reason, plan, notices, list, column } = params;
  if (
    !BOARD_SALE_PATTERN.test(sale) ||
    !CATALOG_UUID_PATTERN.test(line) ||
    !CATALOG_UUID_PATTERN.test(evaluation) ||
    !Number.isInteger(expected) ||
    expected < 0
  ) {
    return {
      ok: false,
      statusCode: 400,
      message: 'Identificadores o versión esperada inválidos para preparar la previsualización.',
    };
  }

  const command: PiecePreviewCommand = {
    op: 'piecePreview',
    sale,
    line,
    expected,
    evaluation,
    reason,
    plan,
    list,
    column,
    ...(notices.length > 0 ? { notices } : {}),
  };

  const previewBytes = measureUtf8Bytes(JSON.stringify(command));
  // Un confirm token HMAC hex de 64 chars agrega ~74 bytes netos al pasar de piecePreview a pieceSave.
  const estimatedSaveBytes = measureUtf8Bytes(
    JSON.stringify({ ...command, op: 'pieceSave', confirm: '0'.repeat(64) }),
  );

  if (previewBytes > CATALOG_MAX_BODY_BYTES) {
    return {
      ok: false,
      statusCode: 413,
      bytes: previewBytes,
      message: `La solicitud completa de previsualización pesa ${previewBytes} bytes UTF-8 y supera el límite de ${CATALOG_MAX_BODY_BYTES} bytes (413). No se truncará ni dividirá el plan.`,
    };
  }

  return {
    ok: true,
    command,
    previewBytes,
    estimatedSaveBytes,
  };
}

export function buildPieceSaveConfirmFromPreview(
  previewCommand: PiecePreviewCommand,
  confirmToken: string,
):
  | { ok: true; command: PieceSaveCommand; bytes: number }
  | { ok: false; statusCode: 400 | 413; bytes?: number; message: string } {
  if (!confirmToken || typeof confirmToken !== 'string') {
    return {
      ok: false,
      statusCode: 400,
      message: 'Falta la huella de confirmación (`confirm`) de la previsualización vigente.',
    };
  }

  const command: PieceSaveCommand = {
    ...previewCommand,
    op: 'pieceSave',
    confirm: confirmToken,
  };

  const bytes = measureUtf8Bytes(JSON.stringify(command));
  if (bytes > CATALOG_MAX_BODY_BYTES) {
    return {
      ok: false,
      statusCode: 413,
      bytes,
      message: `La confirmación completa de guardado pesa ${bytes} bytes UTF-8 y excede el límite de ${CATALOG_MAX_BODY_BYTES} bytes (413). Reduce o conserva la propuesta sin truncarla.`,
    };
  }

  return { ok: true, command, bytes };
}

export function buildPieceRequirementsPayload(params: {
  sale: string;
  rule: string;
  expected: number;
  alternatives: PieceFieldKey[][];
  exclusions: [PieceFieldKey, PieceFieldKey][];
  allowedFields: readonly PieceFieldKey[];
}):
  | {
      ok: true;
      command: Extract<import('@lumaes/contracts').LocalCatalogCommand, { op: 'pieceRequirements' }>;
      bytes: number;
    }
  | { ok: false; statusCode: 400 | 413; message: string } {
  const { sale, rule, expected, alternatives, exclusions, allowedFields } = params;

  if (!BOARD_SALE_PATTERN.test(sale) || !CATALOG_UUID_PATTERN.test(rule)) {
    return { ok: false, statusCode: 400, message: 'Venta o identificador de regla inválido.' };
  }
  if (!Number.isInteger(expected) || expected < 0) {
    return { ok: false, statusCode: 400, message: 'Versión esperada de requisitos inválida.' };
  }
  if (alternatives.length < 1 || alternatives.length > PIECE_REQ_MAX_ALTERNATIVES) {
    return {
      ok: false,
      statusCode: 400,
      message: `Debe haber entre 1 y ${PIECE_REQ_MAX_ALTERNATIVES} alternativas de requisitos.`,
    };
  }
  for (let i = 0; i < alternatives.length; i += 1) {
    const group = alternatives[i];
    if (
      group.length < 1 ||
      group.length > PIECE_REQ_MAX_FIELDS_PER_ALT ||
      new Set(group).size !== group.length
    ) {
      return {
        ok: false,
        statusCode: 400,
        message: `Alternativa #${i + 1}: debe incluir entre 1 y ${PIECE_REQ_MAX_FIELDS_PER_ALT} campos distintos.`,
      };
    }
    for (const f of group) {
      if (!allowedFields.includes(f)) {
        return {
          ok: false,
          statusCode: 400,
          message: `El campo «${getPieceFieldLabel(f)}» no está permitido por la regla de catálogo.`,
        };
      }
    }
  }

  if (exclusions.length > PIECE_REQ_MAX_EXCLUSIONS) {
    return {
      ok: false,
      statusCode: 400,
      message: `Solo se admiten hasta ${PIECE_REQ_MAX_EXCLUSIONS} pares de exclusiones.`,
    };
  }
  for (let i = 0; i < exclusions.length; i += 1) {
    const pair = exclusions[i];
    if (pair.length !== 2 || pair[0] === pair[1]) {
      return {
        ok: false,
        statusCode: 400,
        message: `Exclusión #${i + 1}: debe relacionar exactamente 2 campos distintos.`,
      };
    }
    if (!allowedFields.includes(pair[0]) || !allowedFields.includes(pair[1])) {
      return {
        ok: false,
        statusCode: 400,
        message: `Exclusión #${i + 1}: contiene un campo no permitido por la regla.`,
      };
    }
  }

  const command = {
    op: 'pieceRequirements' as const,
    sale,
    rule,
    expected,
    alternatives,
    exclusions,
  };
  const bytes = measureUtf8Bytes(JSON.stringify(command));
  if (bytes > CATALOG_MAX_BODY_BYTES) {
    return {
      ok: false,
      statusCode: 413,
      message: `La solicitud de requisitos (${bytes} bytes) supera los ${CATALOG_MAX_BODY_BYTES} bytes.`,
    };
  }

  return { ok: true, command, bytes };
}

// =========================================================================
// Tipos y decodificadores estrictos de respuestas del servidor
// =========================================================================

export type PieceListResponse = PersonalizationResponses['pieceList'];
export type PieceReadResponse = PersonalizationResponses['pieceRead'];
export type PieceReadOkResult = Extract<PieceReadResponse, { outcome: 'OK' }>;
export type PieceHistoryResponse = PersonalizationResponses['pieceHistory'];
export type PiecePreviewResponse = PersonalizationResponses['piecePreview'];
export type PieceSaveResponse = PersonalizationResponses['pieceSave'];
export type PieceRequirementsResponse = PersonalizationResponses['pieceRequirements'];
export type AssessmentPreviewResponse = PersonalizationResponses['assessmentPreview'];
export type AssessmentCurrentResponse = PersonalizationResponses['assessmentCurrent'];
export type AssessmentHistoryResponse = PersonalizationResponses['assessmentHistory'];
export type AssessmentUnitsResponse = PersonalizationResponses['assessmentUnits'];
export type ReplyContentResponse = PersonalizationResponses['replyContent'];
export type ReplyFilesResponse = PersonalizationResponses['replyFiles'];
export type EvaluateResponse = {
  source: 'contract';
  commercial: false;
  automationAllowed: false;
  request: string;
  evaluated: string;
  orderCount: number;
  orders: { external: string; pack: string | null; status: string; revision: string }[];
  lines: { id: string; order: string; item: string; variation: string | null; quantity: string | null; classification: string; rule: string | null; version: number | null }[];
};

const VALID_ASSESSMENT_STATES = new Set<string>([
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
]);

function invalidContractError(message: string): { ok: false; error: CatalogClientError } {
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

function parseJsonSafe(rawText: string): { ok: true; data: Record<string, unknown> } | { ok: false; error: CatalogClientError } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return invalidContractError('La respuesta del servidor no contiene JSON válido.');
  }
  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return invalidContractError(
      'La respuesta del servidor incumple las invariantes de seguridad o el contrato administrativo.',
    );
  }
  return { ok: true, data: parsed };
}

export function decodePieceAccessListPayloadText(
  rawText: string,
): { ok: true; data: PieceListResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (obj.requiresReview !== true || !ACCESS_OUTCOMES.has(String(obj.outcome))) {
    return invalidContractError('Respuesta inválida al consultar lista o historial de revisiones.');
  }
  if (obj.outcome === 'OK' && !Array.isArray(obj.rows)) {
    return invalidContractError('La lista de revisiones no incluye un arreglo `rows` válido.');
  }
  return { ok: true, data: obj as unknown as PieceListResponse };
}

export function decodePieceReadPayloadText(
  rawText: string,
  expectedSale: string,
  expectedLine: string,
): { ok: true; data: PieceReadResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (obj.requiresReview !== true || !ACCESS_OUTCOMES.has(String(obj.outcome))) {
    return invalidContractError('Respuesta inválida al leer la revisión de instrucciones.');
  }
  if (obj.outcome !== 'OK') {
    return { ok: true, data: obj as unknown as PieceReadResponse };
  }
  if (
    obj.line !== expectedLine ||
    !isContractObjectRecord(obj.plan) ||
    !Array.isArray(obj.notices) ||
    typeof obj.version !== 'number' ||
    !Number.isInteger(obj.version) ||
    typeof obj.quantity !== 'number'
  ) {
    return invalidContractError('El contenido descifrado de `pieceRead` no coincide con la línea o forma esperada.');
  }
  if (
    obj.effective !== undefined &&
    (!isContractObjectRecord(obj.effective) ||
      typeof obj.effective.piece !== 'number' ||
      !isContractObjectRecord(obj.effective.fields) ||
      !isContractObjectRecord(obj.effective.origin) ||
      !Array.isArray(obj.effective.replaced))
  ) {
    return invalidContractError('La composición efectiva (`effective`) devuelta por el servidor es inválida.');
  }
  // Nota: `PieceInfo.sale` almacena el uuid interno `SalesOrder.id` en la tabla, por lo cual se valida forma string no vacía.
  if (typeof obj.sale !== 'string' || !obj.sale || !expectedSale) {
    return invalidContractError('Referencia de venta inválida en `pieceRead`.');
  }
  return { ok: true, data: obj as unknown as PieceReadResponse };
}

export function decodeAssessmentCheckPayloadText(
  rawText: string,
  expectedSale: string,
): { ok: true; data: AssessmentPreviewResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (
    obj.approved !== false ||
    obj.production !== false ||
    !VALID_ASSESSMENT_STATES.has(String(obj.status)) ||
    !isContractObjectRecord(obj.summary) ||
    obj.summary.sale !== expectedSale ||
    !Array.isArray(obj.rows) ||
    typeof obj.fingerprint !== 'string'
  ) {
    return invalidContractError('La evaluación de suficiencia no cumple con las invariantes o la venta solicitada.');
  }
  return { ok: true, data: obj as unknown as AssessmentPreviewResponse };
}

export function decodeAssessmentHistoryPayloadText(
  rawText: string,
): { ok: true; data: AssessmentHistoryResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (typeof obj.total !== 'number' || !Array.isArray(obj.rows)) {
    return invalidContractError('El historial de evaluaciones no cumple con el contrato.');
  }
  return { ok: true, data: obj as unknown as AssessmentHistoryResponse };
}

export function decodeAssessmentUnitsPayloadText(
  rawText: string,
): { ok: true; data: AssessmentUnitsResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (
    typeof obj.fingerprint !== 'string' ||
    typeof obj.total !== 'number' ||
    !Array.isArray(obj.rows)
  ) {
    return invalidContractError('El detalle de unidades por evaluación no cumple con el contrato.');
  }
  return { ok: true, data: obj as unknown as AssessmentUnitsResponse };
}

export function decodeReplyPagePayloadText(
  rawText: string,
): { ok: true; data: ReplyPage } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (
    obj.requiresReview !== true ||
    obj.complete !== false ||
    typeof obj.total !== 'number' ||
    !Array.isArray(obj.rows)
  ) {
    return invalidContractError('La lista de mensajes de origen no cumple con las invariantes.');
  }
  return { ok: true, data: obj as unknown as ReplyPage };
}

export function decodeReplyContentPayloadText(
  rawText: string,
): { ok: true; data: ReplyContentResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (obj.requiresReview !== true || !ACCESS_OUTCOMES.has(String(obj.outcome))) {
    return invalidContractError('Respuesta inválida al leer contenido del mensaje.');
  }
  if (obj.outcome === 'OK' && typeof obj.text !== 'string') {
    return invalidContractError('El contenido del mensaje devuelto es inválido.');
  }
  return { ok: true, data: obj as unknown as ReplyContentResponse };
}

export function decodeReplyFilesPayloadText(
  rawText: string,
): { ok: true; data: ReplyFilesResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (obj.requiresReview !== true || !ACCESS_OUTCOMES.has(String(obj.outcome))) {
    return invalidContractError('Respuesta inválida al consultar referencias de archivos.');
  }
  if (obj.outcome === 'OK') {
    if (!Array.isArray(obj.files)) {
      return invalidContractError('La lista de referencias de archivos no es un arreglo válido.');
    }
    for (const f of obj.files) {
      if (
        !isContractObjectRecord(f) ||
        typeof f.id !== 'string' ||
        f.verified !== null ||
        f.digest !== null ||
        (f.state !== 'UNVERIFIED' && f.state !== 'BLOCKED')
      ) {
        return invalidContractError('Metadato de archivo inválido o con verificación no autorizada.');
      }
    }
  }
  return { ok: true, data: obj as unknown as ReplyFilesResponse };
}

export function decodeEvaluatePayloadText(
  rawText: string,
  expectedRequest: string,
  expectedSale: string,
): { ok: true; data: EvaluateResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (
    obj.request !== expectedRequest ||
    !Array.isArray(obj.orders) ||
    !Array.isArray(obj.lines) ||
    !obj.orders.some((o) => isContractObjectRecord(o) && o.external === expectedSale)
  ) {
    return invalidContractError('La evaluación de catálogo devuelta no coincide con la solicitud o venta.');
  }
  return { ok: true, data: obj as unknown as EvaluateResponse };
}

export function decodePiecePreviewPayloadText(
  rawText: string,
): { ok: true; data: PiecePreviewResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (obj.requiresReview !== true || !ACCESS_OUTCOMES.has(String(obj.outcome))) {
    return invalidContractError('Respuesta inválida al previsualizar la importación.');
  }
  if (
    obj.outcome === 'OK' &&
    (!isContractObjectRecord(obj.plan) ||
      !Array.isArray(obj.duplicates) ||
      typeof obj.assigned !== 'number' ||
      typeof obj.pending !== 'number' ||
      typeof obj.confirm !== 'string' ||
      !obj.confirm)
  ) {
    return invalidContractError('La previsualización no devolvió plan y token `confirm` válidos.');
  }
  return { ok: true, data: obj as unknown as PiecePreviewResponse };
}

export function decodePieceSavePayloadText(
  rawText: string,
): { ok: true; data: PieceSaveResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (obj.requiresReview !== true || !ACCESS_OUTCOMES.has(String(obj.outcome))) {
    return invalidContractError('Confirmación inválida al guardar revisión de instrucciones.');
  }
  if (
    obj.outcome === 'OK' &&
    (typeof obj.id !== 'string' ||
      typeof obj.version !== 'number' ||
      !Number.isInteger(obj.version) ||
      obj.version < 1)
  ) {
    return invalidContractError('El guardado devolvió versión o identificador inválido.');
  }
  return { ok: true, data: obj as unknown as PieceSaveResponse };
}

export function decodePieceRequirementsPayloadText(
  rawText: string,
  expectedRule: string,
): { ok: true; data: PieceRequirementsResponse } | { ok: false; error: CatalogClientError } {
  const parsed = parseJsonSafe(rawText);
  if (!parsed.ok) return parsed;
  const obj = parsed.data;
  if (
    typeof obj.id !== 'string' ||
    !CATALOG_UUID_PATTERN.test(obj.id) ||
    obj.rule !== expectedRule ||
    typeof obj.version !== 'number' ||
    !Number.isInteger(obj.version) ||
    obj.version < 1
  ) {
    return invalidContractError('La respuesta al guardar requisitos compartidos no coincide con la regla.');
  }
  return { ok: true, data: obj as unknown as PieceRequirementsResponse };
}

// =========================================================================
// Clientes BFF POST /api/admin/catalog para v16
// =========================================================================

export async function postPieceList(
  sale: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<PieceListResponse>> {
  const clean = sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    { op: 'pieceList', sale: clean },
    'pieceRead',
    decodePieceAccessListPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postPieceRead(
  params: { sale: string; line: string; version?: number; piece?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<PieceReadResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean) || !CATALOG_UUID_PATTERN.test(params.line)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    {
      op: 'pieceRead',
      sale: clean,
      line: params.line,
      ...(params.version !== undefined ? { version: params.version } : {}),
      ...(params.piece !== undefined ? { piece: params.piece } : {}),
    },
    'pieceRead',
    (raw) => decodePieceReadPayloadText(raw, clean, params.line),
    signal,
    fetchImpl,
  );
}

export async function postPieceHistory(
  params: { sale: string; line: string; before?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<PieceHistoryResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean) || !CATALOG_UUID_PATTERN.test(params.line)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    {
      op: 'pieceHistory',
      sale: clean,
      line: params.line,
      ...(params.before !== undefined ? { before: params.before } : {}),
    },
    'pieceRead',
    decodePieceAccessListPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postAssessmentPreview(
  params: { sale: string; page?: number; size?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<AssessmentPreviewResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    {
      op: 'assessmentPreview',
      sale: clean,
      page: params.page ?? 1,
      size: params.size ?? 50,
    },
    'pieceRead',
    (raw) => decodeAssessmentCheckPayloadText(raw, clean),
    signal,
    fetchImpl,
  );
}

export async function postAssessmentCurrentForEditor(
  params: { sale: string; page?: number; size?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<AssessmentCurrentResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    {
      op: 'assessmentCurrent',
      sale: clean,
      page: params.page ?? 1,
      size: params.size ?? 50,
    },
    'pieceRead',
    (raw) => decodeAssessmentCheckPayloadText(raw, clean),
    signal,
    fetchImpl,
  );
}

export async function postAssessmentHistory(
  params: { sale: string; page?: number; size?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<AssessmentHistoryResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    {
      op: 'assessmentHistory',
      sale: clean,
      page: params.page ?? 1,
      size: params.size ?? 20,
    },
    'pieceRead',
    decodeAssessmentHistoryPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postAssessmentUnits(
  params: {
    sale: string;
    line: string;
    page?: number;
    size?: PieceUnitsPageSize;
    filter?: PieceUnitsFilter;
  },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<AssessmentUnitsResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean) || !CATALOG_UUID_PATTERN.test(params.line)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    {
      op: 'assessmentUnits',
      sale: clean,
      line: params.line,
      page: params.page ?? 1,
      size: params.size ?? 20,
      filter: params.filter ?? 'all',
    },
    'pieceRead',
    decodeAssessmentUnitsPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postReplyPageForSale(
  params: { sale: string; page?: number; size?: number },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<ReplyPage>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    {
      op: 'replyPage',
      sale: clean,
      page: params.page ?? 1,
      size: params.size ?? 20,
    },
    'pieceRead',
    decodeReplyPagePayloadText,
    signal,
    fetchImpl,
  );
}

export async function postReplyContent(
  params: { sale: string; notice: string },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<ReplyContentResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean) || !CATALOG_UUID_PATTERN.test(params.notice)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    { op: 'replyContent', sale: clean, notice: params.notice },
    'pieceRead',
    decodeReplyContentPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postReplyFiles(
  params: { sale: string; notice: string },
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<ReplyFilesResponse>> {
  const clean = params.sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean) || !CATALOG_UUID_PATTERN.test(params.notice)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceRead') };
  }
  return postCatalogCommand(
    { op: 'replyFiles', sale: clean, notice: params.notice },
    'pieceRead',
    decodeReplyFilesPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postExplicitEvaluateOrder(
  sale: string,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<EvaluateResponse>> {
  const clean = sale.trim();
  if (!BOARD_SALE_PATTERN.test(clean)) {
    return { ok: false, error: classifyCatalogHttpError(400, 'pieceWrite') };
  }
  const requestUuid = generateCatalogRequestUuid();
  return postCatalogCommand(
    { op: 'evaluate', request: requestUuid, orders: [clean] },
    'pieceWrite',
    (raw) => decodeEvaluatePayloadText(raw, requestUuid, clean),
    undefined,
    fetchImpl,
  );
}

export async function postPiecePreviewCommand(
  command: PiecePreviewCommand,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<PiecePreviewResponse>> {
  return postCatalogCommand(
    command,
    'pieceImport',
    decodePiecePreviewPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postPieceSaveCommand(
  command: PieceSaveCommand,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<PieceSaveResponse>> {
  // Escritura: no adjuntar AbortSignal para no perder trazabilidad tras corte.
  return postCatalogCommand(
    command,
    'pieceWrite',
    decodePieceSavePayloadText,
    undefined,
    fetchImpl,
  );
}

export async function postPieceRequirementsCommand(
  command: PieceRequirementsCommand,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<PieceRequirementsResponse>> {
  return postCatalogCommand(
    command,
    'pieceWrite',
    (raw) => decodePieceRequirementsPayloadText(raw, command.rule),
    undefined,
    fetchImpl,
  );
}

export function formatAssessmentReasonLabel(reason: string): string {
  if (reason.startsWith('MISSING_')) {
    const rawKey = reason.slice('MISSING_'.length).toLowerCase();
    return `Falta campo obligatorio: ${getPieceFieldLabel(rawKey)}`;
  }
  if (reason === 'FILE_BLOCKED') {
    return 'Archivo adjunto bloqueado o no admitido';
  }
  if (reason === 'UNASSIGNED') {
    return 'Pieza sin ninguna instrucción asignada';
  }
  return formatBoardReason(reason);
}

export function isStaleReasonPresent(reasons: readonly string[]): boolean {
  return reasons.includes('STALE') || reasons.includes('CATALOG_STALE') || reasons.includes('RULE_CHANGED');
}

export function getUnitFilterLabel(filter: PieceUnitsFilter): string {
  switch (filter) {
    case 'incomplete':
      return 'Incompletas';
    case 'complete':
      return 'Suficientes';
    case 'files':
      return 'Con archivo';
    default:
      return 'Todas';
  }
}

export function getAssessmentStatusShortNote(status: AssessmentState): string {
  switch (status) {
    case 'SUFFICIENT':
      return 'Suficiencia de información acreditada (no equivale a aprobación ni liberación a taller).';
    case 'STALE':
      return 'Evaluación previa obsoleta respecto al plan, mensajes o reglas actuales.';
    case 'UNASSESSED':
      return 'Sin evaluación persistida todavía (esta vista previa no guarda aprobación).';
    case 'INCOMPLETE':
      return 'Cobertura completa o parcial con campos obligatorios faltantes.';
    case 'PARTIAL_COVERAGE':
      return 'Faltan piezas por cubrir dentro de la cantidad elegible.';
    case 'FILE_PENDING':
      return 'Hay archivos adjuntos marcados UNVERIFIED; el diseño aún requiere verificación.';
    default:
      return 'Revisión o estado diagnóstico pendiente de validar antes de v17.';
  }
}

export interface PieceReadCacheEntry {
  sale: string;
  line: string;
  version: number | null;
  ordinal: number;
  data: PieceReadResponse;
}

export function doesPieceReadMatchSelection(
  entry: PieceReadCacheEntry | null | undefined,
  selection: {
    sale: string;
    line: string | null;
    version: number | null;
    ordinal: number;
  },
): entry is PieceReadCacheEntry {
  if (!entry || !selection.line) return false;
  if (
    entry.sale !== selection.sale ||
    entry.line !== selection.line ||
    entry.version !== selection.version ||
    entry.ordinal !== selection.ordinal
  ) {
    return false;
  }
  if (entry.data.outcome === 'OK') {
    // `entry.data.sale` es el UUID interno de SalesOrder en PieceInfo; la venta externa validada reside en `entry.sale`.
    if (entry.data.line !== selection.line) {
      return false;
    }
    if (selection.version !== null && entry.data.version !== selection.version) {
      return false;
    }
    if (entry.data.effective && entry.data.effective.piece !== selection.ordinal) {
      return false;
    }
  }
  return true;
}

export function summarizePiecePlanComparison(
  plan: PiecePlan | null | undefined,
  notices: readonly string[] = [],
): string[] {
  const safePlan = plan ?? {};
  const lines: string[] = [];
  const commonEntries = safePlan.common
    ? PIECE_FIELD_KEYS.filter(
        (k) => typeof safePlan.common?.[k] === 'string' && safePlan.common[k]!.length > 0,
      ).map((k) => `${getPieceFieldLabel(k)}: ${safePlan.common![k]}`)
    : [];
  lines.push(
    commonEntries.length > 0
      ? `Compartido: ${commonEntries.join(' · ')}`
      : 'Compartido: ninguno',
  );
  const groups = safePlan.groups ?? [];
  lines.push(
    groups.length > 0
      ? `Grupos (${groups.length}): ${groups
          .slice(0, 3)
          .map((g) => `#${g.from}-${g.to}`)
          .join(', ')}${groups.length > 3 ? '…' : ''}`
      : 'Grupos: ninguno',
  );
  const units = safePlan.units ?? [];
  lines.push(
    units.length > 0
      ? `Individuales (${units.length}): piezas ${units
          .slice(0, 4)
          .map((u) => `#${u.piece}`)
          .join(', ')}${units.length > 4 ? '…' : ''}`
      : 'Individuales: ninguno',
  );
  lines.push(`Avisos vinculados: ${notices.length}`);
  return lines;
}
