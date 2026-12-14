import type {
  LocalCatalogCommand,
  LocalPreview,
  LocalTemplate,
  LocalTemplates,
} from '@lumaes/contracts';
import {
  CATALOG_MAX_BODY_BYTES,
  CATALOG_UUID_PATTERN,
  classifyCatalogHttpError,
  hasValidContractSecurityFlags,
  isContractObjectRecord,
  measureUtf8Bytes,
  POSITIVE_INT_STR_PATTERN,
  postCatalogCommand,
  type CatalogPostResult,
} from './catalog-contract';
import { sanitizeDisplayToken } from './contract-sales';

export const TEMPLATE_CEILING_MIN = 1;
export const TEMPLATE_CEILING_MAX = 350;
export const TEMPLATE_DEFAULT_CEILING = 320;
export const TEMPLATE_LABEL_MAX_CHARS = 100;
export const TEMPLATE_PREVIEW_MAX_LINES = 20;
export const TEMPLATE_PAGE_SIZES = [10, 20, 50] as const;
export type TemplatePageSize = (typeof TEMPLATE_PAGE_SIZES)[number];
export const TEMPLATE_DEFAULT_PAGE_SIZE: TemplatePageSize = 20;
export const TEMPLATE_VARIABLE_TOKEN = '{productos}';

// Coincide exactamente con `label` en apps/api/src/market/admin-tools.ts (1..100 chars)
const TEMPLATE_LABEL_PATTERN = /^[\p{L}\d .,_-]{1,100}$/u;
// Coincide exactamente con `validBody` en apps/api/src/market/decision-engine.ts
const TEMPLATE_BODY_PLAIN_PATTERN = /^[\p{L}\p{M}\d .,¡!¿?:;()-]+$/u;

export interface TemplateDetailResponse {
  source: 'contract';
  commercial: false;
  automationAllowed: false;
  head: number;
  current: string | null;
  row: LocalTemplate;
  history: LocalTemplate[];
}

export interface TemplateMutationResponse {
  source: 'contract';
  commercial: false;
  automationAllowed: false;
  id: string;
  head: number;
  affected: number;
}

export function countCodePoints(text: string): number {
  return Array.from(text).length;
}

export function insertTemplateVariableOnce(
  body: string,
  selectionStart?: number | null,
  selectionEnd?: number | null,
): { body: string; inserted: boolean; alreadyPresent: boolean } {
  if (body.includes(TEMPLATE_VARIABLE_TOKEN)) {
    return { body, inserted: false, alreadyPresent: true };
  }
  const len = body.length;
  const start =
    typeof selectionStart === 'number' && selectionStart >= 0 && selectionStart <= len
      ? selectionStart
      : len;
  const end =
    typeof selectionEnd === 'number' && selectionEnd >= start && selectionEnd <= len
      ? selectionEnd
      : start;
  const next = `${body.slice(0, start)}${TEMPLATE_VARIABLE_TOKEN}${body.slice(end)}`;
  return { body: next, inserted: true, alreadyPresent: false };
}

export function validateTemplateLabelInput(
  rawValue: string,
  fieldLabel: string,
): { ok: true; value: string } | { ok: false; message: string } {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return {
      ok: false,
      message: `${fieldLabel} es obligatorio (1 a ${TEMPLATE_LABEL_MAX_CHARS} caracteres).`,
    };
  }
  if (trimmed.length > TEMPLATE_LABEL_MAX_CHARS) {
    return {
      ok: false,
      message: `${fieldLabel} no puede exceder ${TEMPLATE_LABEL_MAX_CHARS} caracteres.`,
    };
  }
  if (!TEMPLATE_LABEL_PATTERN.test(trimmed)) {
    return {
      ok: false,
      message: `${fieldLabel} solo admite texto plano con letras, números, espacios y signos . , _ - (sin HTML ni llaves).`,
    };
  }
  return { ok: true, value: trimmed };
}

export function validateTemplateCeiling(
  rawValue: string | number,
): { ok: true; value: number } | { ok: false; message: string } {
  const parsed =
    typeof rawValue === 'number'
      ? rawValue
      : /^\d+$/.test(rawValue.trim())
        ? Number(rawValue.trim())
        : NaN;
  if (
    !Number.isInteger(parsed) ||
    parsed < TEMPLATE_CEILING_MIN ||
    parsed > TEMPLATE_CEILING_MAX
  ) {
    return {
      ok: false,
      message: `El límite interno debe ser un entero entre ${TEMPLATE_CEILING_MIN} y ${TEMPLATE_CEILING_MAX} puntos de código.`,
    };
  }
  return { ok: true, value: parsed };
}

export function validateTemplateBody(
  rawBody: string,
  ceiling: number,
): { ok: true; value: string; codePoints: number } | { ok: false; message: string } {
  if (!rawBody.trim()) {
    return {
      ok: false,
      message: 'El texto de la plantilla no puede estar vacío.',
    };
  }

  const occurrences = rawBody.split(TEMPLATE_VARIABLE_TOKEN).length - 1;
  if (occurrences === 0) {
    return {
      ok: false,
      message: `La plantilla debe incluir exactamente una vez la variable obligatoria ${TEMPLATE_VARIABLE_TOKEN}.`,
    };
  }
  if (occurrences > 1) {
    return {
      ok: false,
      message: `Solo se admite ${TEMPLATE_VARIABLE_TOKEN} una vez en el texto; elimina las apariciones repetidas.`,
    };
  }

  const plain = rawBody.replace(TEMPLATE_VARIABLE_TOKEN, '');
  if (!plain.trim()) {
    return {
      ok: false,
      message: `Agrega texto descriptivo alrededor de ${TEMPLATE_VARIABLE_TOKEN}.`,
    };
  }
  if (/[{}]/.test(plain)) {
    return {
      ok: false,
      message: `No se permiten llaves sobrantes ni variables distintas de ${TEMPLATE_VARIABLE_TOKEN}.`,
    };
  }
  if (/[<>]/.test(plain)) {
    return {
      ok: false,
      message: 'Solo se admite texto plano; no incluyas etiquetas HTML ni scripts.',
    };
  }
  if (!TEMPLATE_BODY_PLAIN_PATTERN.test(plain)) {
    return {
      ok: false,
      message:
        'El texto contiene caracteres o saltos de línea no permitidos. Usa únicamente letras, números, espacios y signos . , ¡ ! ¿ ? : ; ( ) -.',
    };
  }

  const codePoints = countCodePoints(rawBody);
  if (codePoints > TEMPLATE_CEILING_MAX) {
    return {
      ok: false,
      message: `El texto tiene ${codePoints} puntos de código y supera el máximo configurable (${TEMPLATE_CEILING_MAX}). No se truncará automáticamente.`,
    };
  }
  if (codePoints > ceiling) {
    return {
      ok: false,
      message: `El texto tiene ${codePoints} puntos de código y supera el límite interno elegido (${ceiling}). Ajusta el texto o el límite sin truncar.`,
    };
  }

  return { ok: true, value: rawBody, codePoints };
}

function checkCommandByteBudget<T extends LocalCatalogCommand>(
  command: T,
): { ok: true; command: T } | { ok: false; message: string } {
  if (measureUtf8Bytes(JSON.stringify(command)) > CATALOG_MAX_BODY_BYTES) {
    return {
      ok: false,
      message: `La solicitud supera el límite máximo de ${CATALOG_MAX_BODY_BYTES} bytes UTF-8 (413).`,
    };
  }
  return { ok: true, command };
}

export function buildTemplateListCommand(
  page = 1,
  size: number = TEMPLATE_DEFAULT_PAGE_SIZE,
): Extract<LocalCatalogCommand, { op: 'templateList' }> {
  const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
  const safeSize = Number.isInteger(size) && size >= 1 && size <= 50 ? size : TEMPLATE_DEFAULT_PAGE_SIZE;
  return {
    op: 'templateList',
    page: safePage,
    size: safeSize,
  };
}

export function buildTemplateDetailCommand(
  id: string,
):
  | { ok: true; command: { op: 'templateDetail'; id: string } }
  | { ok: false; message: string } {
  if (!CATALOG_UUID_PATTERN.test(id)) {
    return { ok: false, message: 'Identificador de revisión de plantilla inválido.' };
  }
  return { ok: true, command: { op: 'templateDetail', id } };
}

export function buildTemplateCreateCommand(input: {
  expected: number;
  name: string;
  body: string;
  ceiling: string | number;
  reason: string;
}):
  | { ok: true; command: Extract<LocalCatalogCommand, { op: 'templateCreate' }> }
  | { ok: false; message: string } {
  if (!Number.isSafeInteger(input.expected) || input.expected < 0) {
    return {
      ok: false,
      message: 'El head global vigente no está confirmado. Actualiza la consulta.',
    };
  }
  const nameCheck = validateTemplateLabelInput(input.name, 'El nombre de la plantilla');
  if (!nameCheck.ok) return nameCheck;

  const ceilingCheck = validateTemplateCeiling(input.ceiling);
  if (!ceilingCheck.ok) return ceilingCheck;

  const bodyCheck = validateTemplateBody(input.body, ceilingCheck.value);
  if (!bodyCheck.ok) return { ok: false, message: bodyCheck.message };

  const reasonCheck = validateTemplateLabelInput(input.reason, 'El motivo de modificación');
  if (!reasonCheck.ok) return reasonCheck;

  return checkCommandByteBudget({
    op: 'templateCreate',
    expected: input.expected,
    name: nameCheck.value,
    body: bodyCheck.value,
    ceiling: ceilingCheck.value,
    reason: reasonCheck.value,
  });
}

export function buildTemplateReviseCommand(input: {
  expected: number;
  id: string;
  name: string;
  body: string;
  ceiling: string | number;
  reason: string;
}):
  | { ok: true; command: Extract<LocalCatalogCommand, { op: 'templateRevise' }> }
  | { ok: false; message: string } {
  if (!Number.isSafeInteger(input.expected) || input.expected < 0) {
    return {
      ok: false,
      message: 'El head global vigente no está confirmado. Actualiza la consulta.',
    };
  }
  if (!CATALOG_UUID_PATTERN.test(input.id)) {
    return { ok: false, message: 'Identificador de la última revisión de plantilla inválido.' };
  }
  const nameCheck = validateTemplateLabelInput(input.name, 'El nombre de la plantilla');
  if (!nameCheck.ok) return nameCheck;

  const ceilingCheck = validateTemplateCeiling(input.ceiling);
  if (!ceilingCheck.ok) return ceilingCheck;

  const bodyCheck = validateTemplateBody(input.body, ceilingCheck.value);
  if (!bodyCheck.ok) return { ok: false, message: bodyCheck.message };

  const reasonCheck = validateTemplateLabelInput(input.reason, 'El motivo de modificación');
  if (!reasonCheck.ok) return reasonCheck;

  return checkCommandByteBudget({
    op: 'templateRevise',
    expected: input.expected,
    id: input.id,
    name: nameCheck.value,
    body: bodyCheck.value,
    ceiling: ceilingCheck.value,
    reason: reasonCheck.value,
  });
}

export function buildTemplateToggleCommand(input: {
  op: 'templateActivate' | 'templateDeactivate';
  expected: number;
  id: string;
  reason: string;
}):
  | { ok: true; command: Extract<LocalCatalogCommand, { op: 'templateActivate' | 'templateDeactivate' }> }
  | { ok: false; message: string } {
  if (!Number.isSafeInteger(input.expected) || input.expected < 0) {
    return {
      ok: false,
      message: 'El head global vigente no está confirmado. Actualiza la consulta.',
    };
  }
  if (!CATALOG_UUID_PATTERN.test(input.id)) {
    return { ok: false, message: 'Identificador de plantilla inválido.' };
  }
  const reasonCheck = validateTemplateLabelInput(input.reason, 'El motivo de modificación');
  if (!reasonCheck.ok) return reasonCheck;

  return checkCommandByteBudget({
    op: input.op,
    expected: input.expected,
    id: input.id,
    reason: reasonCheck.value,
  });
}

export function buildTemplatePreviewCommand(input: {
  id: string;
  lines: { product: string; quantity: string }[];
}):
  | { ok: true; command: Extract<LocalCatalogCommand, { op: 'templatePreview' }> }
  | { ok: false; message: string } {
  if (!CATALOG_UUID_PATTERN.test(input.id)) {
    return { ok: false, message: 'Identificador de revisión de plantilla inválido.' };
  }
  if (input.lines.length < 1 || input.lines.length > TEMPLATE_PREVIEW_MAX_LINES) {
    return {
      ok: false,
      message: `Selecciona entre 1 y ${TEMPLATE_PREVIEW_MAX_LINES} líneas de producto para previsualizar.`,
    };
  }

  const cleanLines: { product: string; quantity: string }[] = [];
  for (let i = 0; i < input.lines.length; i += 1) {
    const line = input.lines[i];
    if (!CATALOG_UUID_PATTERN.test(line.product)) {
      return {
        ok: false,
        message: `La línea ${i + 1} no tiene una referencia interna válida de producto.`,
      };
    }
    const qty = line.quantity.trim();
    if (!POSITIVE_INT_STR_PATTERN.test(qty)) {
      return {
        ok: false,
        message: `La cantidad de la línea ${i + 1} debe ser un entero positivo (sin decimales ni ceros a la izquierda).`,
      };
    }
    cleanLines.push({ product: line.product, quantity: qty });
  }

  return checkCommandByteBudget({
    op: 'templatePreview',
    id: input.id,
    lines: cleanLines,
  });
}

function isValidLocalTemplate(val: unknown): val is LocalTemplate {
  if (!isContractObjectRecord(val)) return false;
  return (
    typeof val.id === 'string' &&
    CATALOG_UUID_PATTERN.test(val.id) &&
    typeof val.series === 'string' &&
    CATALOG_UUID_PATTERN.test(val.series) &&
    typeof val.name === 'string' &&
    typeof val.body === 'string' &&
    typeof val.ceiling === 'number' &&
    Number.isInteger(val.ceiling) &&
    typeof val.version === 'number' &&
    Number.isSafeInteger(val.version) &&
    val.version >= 1 &&
    typeof val.active === 'boolean' &&
    typeof val.created === 'string' &&
    typeof val.actor === 'string' &&
    (val.reason === null || typeof val.reason === 'string') &&
    (val.action === null || typeof val.action === 'string') &&
    val.purpose === 'engraving' &&
    Array.isArray(val.variables) &&
    val.variables.every((v) => typeof v === 'string') &&
    Array.isArray(val.required) &&
    val.required.every((r) => typeof r === 'string')
  );
}

function makeContractError(message: string) {
  return {
    ok: false as const,
    error: {
      kind: 'contract_error' as const,
      statusCode: 200,
      message,
      securityBarrier: true,
      needsLogin: false,
      isConflict: false,
    },
  };
}

export function decodeTemplateListPayloadText(rawText: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return makeContractError('La respuesta de plantillas no contiene JSON válido.');
  }

  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return makeContractError('La respuesta de plantillas incumple las invariantes de seguridad del contrato.');
  }

  const valid =
    typeof parsed.head === 'number' &&
    Number.isSafeInteger(parsed.head) &&
    parsed.head >= 0 &&
    (parsed.current === null ||
      (typeof parsed.current === 'string' && CATALOG_UUID_PATTERN.test(parsed.current))) &&
    typeof parsed.page === 'number' &&
    Number.isSafeInteger(parsed.page) &&
    parsed.page >= 1 &&
    typeof parsed.size === 'number' &&
    Number.isSafeInteger(parsed.size) &&
    parsed.size >= 1 &&
    typeof parsed.total === 'number' &&
    Number.isSafeInteger(parsed.total) &&
    parsed.total >= 0 &&
    Array.isArray(parsed.rows) &&
    parsed.rows.every(isValidLocalTemplate);

  if (!valid) {
    return makeContractError('La estructura recibida no coincide con el contrato LocalTemplates.');
  }
  return { ok: true as const, data: parsed as unknown as LocalTemplates };
}

export function decodeTemplateDetailPayloadText(rawText: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return makeContractError('El detalle de plantilla no contiene JSON válido.');
  }

  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return makeContractError('El detalle de plantilla incumple las invariantes de seguridad del contrato.');
  }

  const valid =
    typeof parsed.head === 'number' &&
    Number.isSafeInteger(parsed.head) &&
    parsed.head >= 0 &&
    (parsed.current === null ||
      (typeof parsed.current === 'string' && CATALOG_UUID_PATTERN.test(parsed.current))) &&
    isValidLocalTemplate(parsed.row) &&
    Array.isArray(parsed.history) &&
    parsed.history.every(isValidLocalTemplate);

  if (!valid) {
    return makeContractError('El detalle recibido no cumple con el contrato administrativo.');
  }
  return { ok: true as const, data: parsed as unknown as TemplateDetailResponse };
}

export function decodeTemplateMutationPayloadText(rawText: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return makeContractError('La confirmación de plantilla no contiene JSON válido.');
  }

  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return makeContractError('La confirmación de plantilla incumple las invariantes de seguridad.');
  }

  const valid =
    typeof parsed.id === 'string' &&
    CATALOG_UUID_PATTERN.test(parsed.id) &&
    typeof parsed.head === 'number' &&
    Number.isSafeInteger(parsed.head) &&
    parsed.head >= 1 &&
    typeof parsed.affected === 'number' &&
    Number.isSafeInteger(parsed.affected) &&
    parsed.affected >= 0;

  if (!valid) {
    return makeContractError('La respuesta de escritura de plantilla no cumple el contrato esperado.');
  }
  return { ok: true as const, data: parsed as unknown as TemplateMutationResponse };
}

export function decodeTemplatePreviewPayloadText(rawText: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return makeContractError('La vista previa de plantilla no contiene JSON válido.');
  }

  if (!isContractObjectRecord(parsed) || !hasValidContractSecurityFlags(parsed)) {
    return makeContractError('La vista previa de plantilla incumple las invariantes de seguridad.');
  }

  const valid =
    (parsed.text === null || typeof parsed.text === 'string') &&
    (parsed.length === null ||
      (typeof parsed.length === 'number' && Number.isSafeInteger(parsed.length) && parsed.length >= 0)) &&
    typeof parsed.limit === 'number' &&
    Number.isSafeInteger(parsed.limit) &&
    parsed.limit >= 1 &&
    Array.isArray(parsed.variables) &&
    parsed.variables.every((v) => typeof v === 'string') &&
    Array.isArray(parsed.instructions) &&
    parsed.instructions.every((i) => typeof i === 'string') &&
    Array.isArray(parsed.warnings) &&
    parsed.warnings.every((w) => typeof w === 'string') &&
    Array.isArray(parsed.errors) &&
    parsed.errors.every((e) => typeof e === 'string');

  if (!valid) {
    return makeContractError('La respuesta de vista previa no cumple con el contrato LocalPreview.');
  }
  return { ok: true as const, data: parsed as unknown as LocalPreview };
}

export function getTemplateActionLabel(action: string | null | undefined): string {
  switch (action) {
    case 'create':
      return 'Creación';
    case 'revise':
      return 'Revisión';
    case 'activate':
      return 'Activación';
    case 'deactivate':
      return 'Desactivación';
    default:
      return action ? sanitizeDisplayToken(action) : 'Registro';
  }
}

export function getTemplatePreviewWarningLabel(code: string): string {
  switch (code) {
    case 'standard':
      return `Se excluyó producto estándar sin grabado (${code})`;
    case 'unknown':
      return `Se excluyó producto con clasificación desconocida (${code})`;
    case 'ambiguous':
      return `Se excluyó producto con clasificación ambigua (${code})`;
    default:
      return sanitizeDisplayToken(code);
  }
}

export function getTemplatePreviewErrorLabel(code: string): string {
  switch (code) {
    case 'no_engraving':
      return 'Ninguna línea seleccionada tiene regla de grabado activa; no es posible componer la solicitud (no_engraving).';
    case 'invalid_or_too_long':
      return 'El mensaje resultante supera el límite interno aplicado o contiene datos no renderizables; no se trunca automáticamente (invalid_or_too_long).';
    default:
      return sanitizeDisplayToken(code);
  }
}

export function classifyTemplateClientError(status: number, isWrite: boolean) {
  return classifyCatalogHttpError(status, isWrite ? 'templateWrite' : 'templateRead');
}

export async function postTemplateList(
  page: number,
  size: number = TEMPLATE_DEFAULT_PAGE_SIZE,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<LocalTemplates>> {
  return postCatalogCommand(
    buildTemplateListCommand(page, size),
    'templateRead',
    decodeTemplateListPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postTemplateDetail(
  id: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<TemplateDetailResponse>> {
  const built = buildTemplateDetailCommand(id);
  if (!built.ok) {
    return {
      ok: false,
      error: {
        kind: 'parameters',
        statusCode: null,
        message: built.message,
        securityBarrier: false,
        needsLogin: false,
        isConflict: false,
      },
    };
  }
  return postCatalogCommand(
    built.command,
    'templateRead',
    decodeTemplateDetailPayloadText,
    signal,
    fetchImpl,
  );
}

export async function postTemplateCreate(
  command: Extract<LocalCatalogCommand, { op: 'templateCreate' }>,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<TemplateMutationResponse>> {
  return postCatalogCommand(
    command,
    'templateWrite',
    decodeTemplateMutationPayloadText,
    undefined,
    fetchImpl,
  );
}

export async function postTemplateRevise(
  command: Extract<LocalCatalogCommand, { op: 'templateRevise' }>,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<TemplateMutationResponse>> {
  return postCatalogCommand(
    command,
    'templateWrite',
    decodeTemplateMutationPayloadText,
    undefined,
    fetchImpl,
  );
}

export async function postTemplateToggle(
  command: Extract<LocalCatalogCommand, { op: 'templateActivate' | 'templateDeactivate' }>,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<TemplateMutationResponse>> {
  return postCatalogCommand(
    command,
    'templateWrite',
    decodeTemplateMutationPayloadText,
    undefined,
    fetchImpl,
  );
}

export async function postTemplatePreview(
  command: Extract<LocalCatalogCommand, { op: 'templatePreview' }>,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogPostResult<LocalPreview>> {
  return postCatalogCommand(
    command,
    'templatePreview',
    decodeTemplatePreviewPayloadText,
    signal,
    fetchImpl,
  );
}
