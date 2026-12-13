import { readDetail, readSales, type SaleDetail, type SalesList } from '@lumaes/contracts';
import type { StatusMeta } from './format';

export type ContractSaleRow = SalesList['rows'][number];
export type ContractSalePayment = ContractSaleRow['payments'][number];
export type ContractSaleDetail = SaleDetail['order'];
export type ContractSaleLine = ContractSaleDetail['lines'][number];
export type ContractSaleLogistics = NonNullable<ContractSaleDetail['logistics']>;

export const CONTRACT_SALES_LIMIT_OPTIONS = [10, 20, 50] as const;
export type ContractSalesLimit = (typeof CONTRACT_SALES_LIMIT_OPTIONS)[number];
export const CONTRACT_SALES_DEFAULT_LIMIT: ContractSalesLimit = 10;
export const CONTRACT_SALES_MAX_OFFSET = 10000;

export interface ContractSalesFilters {
  external: string;
  status: string;
  payment: string;
  review: '' | 'true' | 'false';
  incomplete: '' | 'true' | 'false';
  from: string;
  to: string;
}

export const EMPTY_CONTRACT_FILTERS: ContractSalesFilters = {
  external: '',
  status: '',
  payment: '',
  review: '',
  incomplete: '',
  from: '',
  to: '',
};

export interface ContractFilterChip {
  key: keyof ContractSalesFilters;
  label: string;
}

export type ContractSalesErrorKind =
  | 'parameters'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'method_not_allowed'
  | 'unavailable'
  | 'timeout'
  | 'contract_error'
  | 'network';

export interface ContractSalesError {
  kind: ContractSalesErrorKind;
  statusCode: number | null;
  code: string | null;
  message: string;
  clearStaleData: boolean;
  needsLogin: boolean;
}

export type FetchContractSalesResult =
  | { ok: true; data: SalesList }
  | { ok: false; error: ContractSalesError }
  | { ok: false; aborted: true };

const EXTERNAL_ID_PATTERN = /^\d{1,30}$/;
const ASCII_WORD_PATTERN = /^[\w.-]{1,80}$/;
const LOCAL_YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ALLOWED_ERROR_CODES = new Set([
  'parameters',
  'session_required',
  'session_invalid',
  'denied',
  'environment',
  'missing',
  'route',
  'method',
  'unavailable',
  'timeout',
]);

const MEXICO_PARTS_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const ORDER_STATUS_META: Record<
  string,
  { label: string; tone: StatusMeta['tone'] }
> = {
  paid: { label: 'Pagada', tone: 'success' },
  payment_required: { label: 'Pago requerido', tone: 'warning' },
  payment_in_process: { label: 'Pago en proceso', tone: 'info' },
  cancelled: { label: 'Cancelada', tone: 'danger' },
};

const PAYMENT_RAW_META: Record<
  string,
  { label: string; tone: StatusMeta['tone'] }
> = {
  approved: { label: 'Aprobado', tone: 'success' },
  pending: { label: 'Pendiente', tone: 'warning' },
  in_process: { label: 'En proceso', tone: 'info' },
  rejected: { label: 'Rechazado', tone: 'danger' },
  cancelled: { label: 'Cancelado', tone: 'danger' },
  refunded: { label: 'Reembolsado', tone: 'neutral' },
  charged_back: { label: 'Contracargo', tone: 'danger' },
};

export function isValidLocalYmd(ymd: string): boolean {
  const match = LOCAL_YMD_PATTERN.exec(ymd);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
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

function getMexicoWallParts(utcMs: number): Record<string, number> {
  const parts = MEXICO_PARTS_FMT.formatToParts(new Date(utcMs));
  const out: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      out[part.type] = Number(part.value);
    }
  }
  return out;
}

/**
 * Convierte una fecha local `YYYY-MM-DD` (00:00:00 en `America/Mexico_City`)
 * a instante ISO UTC exacto con milisegundos sin usar desfases fijos manuales.
 */
export function mexicoLocalYmdToUtcStartIso(ymd: string): string | null {
  if (!isValidLocalYmd(ymd)) return null;
  const [, ys, ms, ds] = LOCAL_YMD_PATTERN.exec(ymd)!;
  const year = Number(ys);
  const month = Number(ms);
  const day = Number(ds);

  const targetLocal = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  let guess = Date.UTC(year, month - 1, day, 6, 0, 0, 0);

  for (let i = 0; i < 2; i += 1) {
    const p = getMexicoWallParts(guess);
    const actualLocal = Date.UTC(
      p.year,
      p.month - 1,
      p.day,
      p.hour,
      p.minute,
      p.second,
      0,
    );
    guess += targetLocal - actualLocal;
  }

  return new Date(guess).toISOString();
}

/**
 * Convierte una fecha final inclusiva `YYYY-MM-DD` de UI al inicio exclusivo del
 * día siguiente en `America/Mexico_City` expresado en UTC ISO.
 */
export function inclusiveEndYmdToMexicoUtcExclusiveIso(ymd: string): string | null {
  if (!isValidLocalYmd(ymd)) return null;
  const [, ys, ms, ds] = LOCAL_YMD_PATTERN.exec(ymd)!;
  const next = new Date(Date.UTC(Number(ys), Number(ms) - 1, Number(ds) + 1));
  const nextYmd = [
    String(next.getUTCFullYear()).padStart(4, '0'),
    String(next.getUTCMonth() + 1).padStart(2, '0'),
    String(next.getUTCDate()).padStart(2, '0'),
  ].join('-');
  return mexicoLocalYmdToUtcStartIso(nextYmd);
}

export function validateContractFilterDraft(
  draft: ContractSalesFilters,
): { valid: true; normalized: ContractSalesFilters } | { valid: false; field: keyof ContractSalesFilters; message: string } {
  const external = draft.external.trim();
  const status = draft.status.trim();
  const payment = draft.payment.trim();
  const from = draft.from.trim();
  const to = draft.to.trim();

  if (external && !EXTERNAL_ID_PATTERN.test(external)) {
    return {
      valid: false,
      field: 'external',
      message:
        'Identificador inválido: introduce exactamente de 1 a 30 cifras numéricas sin espacios.',
    };
  }

  if (status && !ASCII_WORD_PATTERN.test(status)) {
    return {
      valid: false,
      field: 'status',
      message: 'Estado de orden inválido.',
    };
  }

  if (payment && !ASCII_WORD_PATTERN.test(payment)) {
    return {
      valid: false,
      field: 'payment',
      message: 'Estado de pago inválido.',
    };
  }

  if (from && !isValidLocalYmd(from)) {
    return {
      valid: false,
      field: 'from',
      message: 'La fecha inicial de observación no es válida.',
    };
  }

  if (to && !isValidLocalYmd(to)) {
    return {
      valid: false,
      field: 'to',
      message: 'La fecha final de observación no es válida.',
    };
  }

  if (from && to) {
    const fromIso = mexicoLocalYmdToUtcStartIso(from);
    const toIso = inclusiveEndYmdToMexicoUtcExclusiveIso(to);
    if (from > to || !fromIso || !toIso || fromIso >= toIso) {
      return {
        valid: false,
        field: 'from',
        message:
          'Período inválido: la fecha inicial de observación no puede ser posterior a la final.',
      };
    }
  }

  return {
    valid: true,
    normalized: {
      external,
      status,
      payment,
      review: draft.review,
      incomplete: draft.incomplete,
      from,
      to,
    },
  };
}

/**
 * Construye los parámetros exactos para `GET /api/admin/sales` sin claves vacías ni repetidas.
 */
export function buildAdminSalesApiSearchParams(
  filters: ContractSalesFilters,
  limit: ContractSalesLimit,
  offset: number,
): URLSearchParams {
  const sp = new URLSearchParams();
  const safeOffset = Math.max(0, Math.min(CONTRACT_SALES_MAX_OFFSET, Math.floor(offset)));
  sp.set('limit', String(limit));
  sp.set('offset', String(safeOffset));

  const external = filters.external.trim();
  const status = filters.status.trim();
  const payment = filters.payment.trim();
  if (external && EXTERNAL_ID_PATTERN.test(external)) {
    sp.set('external', external);
  }
  if (status && ASCII_WORD_PATTERN.test(status)) {
    sp.set('status', status);
  }
  if (payment && ASCII_WORD_PATTERN.test(payment)) {
    sp.set('payment', payment);
  }
  if (filters.review === 'true' || filters.review === 'false') {
    sp.set('review', filters.review);
  }
  if (filters.incomplete === 'true' || filters.incomplete === 'false') {
    sp.set('incomplete', filters.incomplete);
  }
  if (filters.from) {
    const fromIso = mexicoLocalYmdToUtcStartIso(filters.from);
    if (fromIso) sp.set('from', fromIso);
  }
  if (filters.to) {
    const toIso = inclusiveEndYmdToMexicoUtcExclusiveIso(filters.to);
    if (toIso) sp.set('to', toIso);
  }
  return sp;
}

export function buildContractPageBrowserQuery(
  filters: ContractSalesFilters,
  limit: ContractSalesLimit,
  offset: number,
): string {
  const sp = new URLSearchParams();
  sp.set('fuente', 'contrato');
  if (limit !== CONTRACT_SALES_DEFAULT_LIMIT) {
    sp.set('limit', String(limit));
  }
  if (offset > 0) {
    sp.set('offset', String(Math.min(CONTRACT_SALES_MAX_OFFSET, Math.floor(offset))));
  }
  if (filters.external.trim()) sp.set('external', filters.external.trim());
  if (filters.status.trim()) sp.set('status', filters.status.trim());
  if (filters.payment.trim()) sp.set('payment', filters.payment.trim());
  if (filters.review) sp.set('review', filters.review);
  if (filters.incomplete) sp.set('incomplete', filters.incomplete);
  if (filters.from) sp.set('from', filters.from);
  if (filters.to) sp.set('to', filters.to);
  return sp.toString();
}

export function parseContractLimit(raw: string | null): ContractSalesLimit {
  if (raw === '10') return 10;
  if (raw === '20') return 20;
  if (raw === '50') return 50;
  return CONTRACT_SALES_DEFAULT_LIMIT;
}

export function parseContractOffset(raw: string | null): number {
  if (!raw || !/^(?:0|[1-9]\d{0,4})$/.test(raw)) return 0;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 0) return 0;
  return Math.min(CONTRACT_SALES_MAX_OFFSET, n);
}

export function parseInitialContractQuery(
  pick: (key: string) => string | null,
): {
  filters: ContractSalesFilters;
  limit: ContractSalesLimit;
  offset: number;
} {
  const rawExternal = pick('external')?.trim() ?? '';
  const rawStatus = pick('status')?.trim() ?? '';
  const rawPayment = pick('payment')?.trim() ?? '';
  const rawReview = pick('review');
  const rawIncomplete = pick('incomplete');
  const rawFrom = pick('from')?.trim() ?? '';
  const rawTo = pick('to')?.trim() ?? '';

  const from = isValidLocalYmd(rawFrom) ? rawFrom : '';
  const to = isValidLocalYmd(rawTo) ? rawTo : '';
  const safeRange = !from || !to || from <= to;

  return {
    filters: {
      external: EXTERNAL_ID_PATTERN.test(rawExternal) ? rawExternal : '',
      status: ASCII_WORD_PATTERN.test(rawStatus) ? rawStatus : '',
      payment: ASCII_WORD_PATTERN.test(rawPayment) ? rawPayment : '',
      review: rawReview === 'true' || rawReview === 'false' ? rawReview : '',
      incomplete:
        rawIncomplete === 'true' || rawIncomplete === 'false' ? rawIncomplete : '',
      from: safeRange ? from : '',
      to: safeRange ? to : '',
    },
    limit: parseContractLimit(pick('limit')),
    offset: parseContractOffset(pick('offset')),
  };
}

export function resolveInitialPedidosSource(
  pick: (key: string) => string | null,
  contractEnabled: boolean,
): 'contract' | 'lab' {
  if (!contractEnabled) return 'lab';
  const explicitSource = pick('fuente');
  if (explicitSource === 'laboratorio') return 'lab';
  if (explicitSource === 'contrato') return 'contract';

  const hasLegacyLabParam = Boolean(
    pick('queue') ||
      pick('dispatch') ||
      pick('instructionStatus') ||
      pick('q') ||
      pick('paymentStatus') ||
      pick('personalized') ||
      pick('selected'),
  );
  return hasLegacyLabParam ? 'lab' : 'contract';
}

export function hasActiveContractFilters(filters: ContractSalesFilters): boolean {
  return Boolean(
    filters.external.trim() ||
      filters.status.trim() ||
      filters.payment.trim() ||
      filters.review ||
      filters.incomplete ||
      filters.from ||
      filters.to,
  );
}

export function countSecondaryContractFilters(filters: ContractSalesFilters): number {
  let count = 0;
  if (filters.review) count += 1;
  if (filters.incomplete) count += 1;
  if (filters.from) count += 1;
  if (filters.to) count += 1;
  return count;
}

export function buildContractFilterChips(
  filters: ContractSalesFilters,
): ContractFilterChip[] {
  const chips: ContractFilterChip[] = [];
  if (filters.external.trim()) {
    chips.push({ key: 'external', label: `Orden: ${filters.external.trim()}` });
  }
  if (filters.status.trim()) {
    const label =
      ORDER_STATUS_META[filters.status.trim()]?.label ?? filters.status.trim();
    chips.push({ key: 'status', label: `Estado orden: ${label}` });
  }
  if (filters.payment.trim()) {
    const label =
      PAYMENT_RAW_META[filters.payment.trim()]?.label ?? filters.payment.trim();
    chips.push({ key: 'payment', label: `Algún pago: ${label}` });
  }
  if (filters.review === 'true' || filters.review === 'false') {
    chips.push({
      key: 'review',
      label:
        filters.review === 'true'
          ? 'Revisión: Requiere revisión'
          : 'Revisión: Sin revisión',
    });
  }
  if (filters.incomplete === 'true' || filters.incomplete === 'false') {
    chips.push({
      key: 'incomplete',
      label:
        filters.incomplete === 'true'
          ? 'Calidad: Incompleta / desconocida'
          : 'Calidad: Válida',
    });
  }
  if (filters.from) {
    chips.push({ key: 'from', label: `Observada desde: ${filters.from}` });
  }
  if (filters.to) {
    chips.push({ key: 'to', label: `Observada hasta (incl.): ${filters.to}` });
  }
  return chips;
}

export function isValidContractExternalId(external: string): boolean {
  return EXTERNAL_ID_PATTERN.test(external);
}

export function buildContractDetailHref(
  external: string,
  currentBrowserQuery?: string,
): string {
  const base = `/pedidos/contrato/${encodeURIComponent(external)}`;
  const trimmed = currentBrowserQuery?.trim() ?? '';
  if (!trimmed || trimmed === 'fuente=contrato') {
    return base;
  }
  return `${base}?volver=${encodeURIComponent(trimmed)}`;
}

/**
 * Valida y normaliza un parámetro `volver` acotado exclusivamente a la bandeja
 * `/pedidos?fuente=contrato`, evitando open redirects o rutas arbitrarias.
 */
export function parseSafeContractReturnHref(
  rawVolver: string | null | undefined,
): string {
  const defaultHref = '/pedidos?fuente=contrato';
  if (!rawVolver) return defaultHref;
  const trimmed = rawVolver.trim();
  const clean = trimmed.startsWith('?') ? trimmed.slice(1) : trimmed;
  if (!clean || !/^[a-zA-Z0-9=&_.%-]{1,600}$/.test(clean)) {
    return defaultHref;
  }

  const sp = new URLSearchParams(clean);
  const parsed = parseInitialContractQuery((k) => sp.get(k));
  const normalizedQs = buildContractPageBrowserQuery(
    parsed.filters,
    parsed.limit,
    parsed.offset,
  );
  return `/pedidos?${normalizedQs}`;
}

/**
 * Formatea una cadena decimal textual sin convertirla jamás a `Number` o `parseFloat`.
 */
export function formatDecimalAmountString(rawAmount: string): string {
  const trimmed = rawAmount.trim();
  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const dotIdx = unsigned.indexOf('.');
  const intPart = dotIdx >= 0 ? unsigned.slice(0, dotIdx) : unsigned;
  const decPart = dotIdx >= 0 ? unsigned.slice(dotIdx + 1) : null;
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const combined = decPart !== null ? `${groupedInt}.${decPart}` : groupedInt;
  return negative ? `-${combined}` : combined;
}

export function formatContractMoney(
  amount: string | null,
  currency: string | null,
): { primary: string; secondary: string } {
  if (amount === null) {
    return {
      primary: 'No disponible',
      secondary: currency ?? 'Sin moneda',
    };
  }
  return {
    primary: `$${formatDecimalAmountString(amount)}`,
    secondary: currency ?? 'Sin moneda',
  };
}

export function sanitizeDisplayToken(raw: string): string {
  return raw.replace(/[^\w .-]/g, '').trim().slice(0, 80) || 'no_especificado';
}

/**
 * Formatea importes monetarios para v08 sin asumir símbolo de moneda cuando `currency`
 * es `null` o distinta de divisas soportadas explícitamente, preservando `'0'` frente a `null`.
 */
export function formatContractDetailMoney(
  amount: string | null,
  currency: string | null,
): {
  primary: string;
  secondary: string;
  inlineText: string;
  isMissing: boolean;
  hasCurrency: boolean;
} {
  const cleanCurrency = currency ? sanitizeDisplayToken(currency) : null;
  if (amount === null) {
    return {
      primary: 'No disponible',
      secondary: cleanCurrency ?? 'Moneda no informada',
      inlineText: 'No disponible',
      isMissing: true,
      hasCurrency: cleanCurrency !== null,
    };
  }

  const formatted = formatDecimalAmountString(amount);
  if (cleanCurrency === 'MXN') {
    return {
      primary: `$${formatted}`,
      secondary: 'MXN',
      inlineText: `$${formatted} MXN`,
      isMissing: false,
      hasCurrency: true,
    };
  }
  if (cleanCurrency === 'USD') {
    return {
      primary: `US$${formatted}`,
      secondary: 'USD',
      inlineText: `US$${formatted} USD`,
      isMissing: false,
      hasCurrency: true,
    };
  }
  if (cleanCurrency === null) {
    return {
      primary: formatted,
      secondary: 'Moneda no informada',
      inlineText: `${formatted} · moneda no informada`,
      isMissing: false,
      hasCurrency: false,
    };
  }

  return {
    primary: formatted,
    secondary: cleanCurrency,
    inlineText: `${formatted} ${cleanCurrency}`,
    isMissing: false,
    hasCurrency: true,
  };
}

export function getContractLineClassificationPresentation(
  classification: string,
): {
  label: string;
  tone: StatusMeta['tone'];
  isUnknown: boolean;
} {
  switch (classification) {
    case 'engraving':
      return { label: 'Con grabado', tone: 'info', isUnknown: false };
    case 'standard':
      return { label: 'Estándar', tone: 'neutral', isUnknown: false };
    case 'unknown':
      return { label: 'Sin determinar', tone: 'warning', isUnknown: false };
    case 'ambiguous':
      return { label: 'Ambigua', tone: 'warning', isUnknown: false };
    default:
      return {
        label: `Clasificación: ${sanitizeDisplayToken(classification)}`,
        tone: 'neutral',
        isUnknown: true,
      };
  }
}

export function getContractLineQualityPresentation(quality: string): {
  label: string;
  tone: StatusMeta['tone'];
  isAlert: boolean;
} {
  if (quality === 'valid') {
    return { label: 'Datos válidos', tone: 'success', isAlert: false };
  }
  if (quality === 'review') {
    return { label: 'Por revisar', tone: 'warning', isAlert: true };
  }
  if (quality === 'incomplete') {
    return { label: 'Información incompleta', tone: 'warning', isAlert: true };
  }
  if (quality === 'unknown') {
    return { label: 'Calidad desconocida', tone: 'warning', isAlert: true };
  }
  return {
    label: `Calidad: ${sanitizeDisplayToken(quality)}`,
    tone: 'warning',
    isAlert: true,
  };
}

const LOGISTICS_STATUS_META: Record<
  string,
  { label: string; tone: StatusMeta['tone'] }
> = {
  pending: { label: 'Pendiente', tone: 'warning' },
  handling: { label: 'En preparación', tone: 'info' },
  ready_to_ship: { label: 'Listo para envío', tone: 'info' },
  shipped: { label: 'Enviado', tone: 'success' },
  delivered: { label: 'Entregado', tone: 'success' },
  not_delivered: { label: 'No entregado', tone: 'danger' },
  cancelled: { label: 'Cancelado', tone: 'danger' },
};

export function getContractLogisticsStatusPresentation(status: string): {
  label: string;
  tone: StatusMeta['tone'];
  isUnknown: boolean;
} {
  const known = LOGISTICS_STATUS_META[status];
  if (known) {
    return { label: known.label, tone: known.tone, isUnknown: false };
  }
  return {
    label: `Estado: ${sanitizeDisplayToken(status)}`,
    tone: 'neutral',
    isUnknown: true,
  };
}

export function formatContractCancellationText(
  cancellation: ContractSaleDetail['cancellation'],
): string {
  if (!cancellation) return 'Sin cancelación registrada';
  const parts = [cancellation.group, cancellation.code]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map(sanitizeDisplayToken);
  return parts.length > 0 ? parts.join(' · ') : 'Registrada sin código';
}

export function getContractOrderStatusPresentation(rawStatus: string): {
  label: string;
  tone: StatusMeta['tone'];
  isUnknown: boolean;
} {
  const known = ORDER_STATUS_META[rawStatus];
  if (known) {
    return { label: known.label, tone: known.tone, isUnknown: false };
  }
  return {
    label: rawStatus,
    tone: 'neutral',
    isUnknown: true,
  };
}

export function getContractSinglePaymentPresentation(payment: ContractSalePayment): {
  label: string;
  tone: StatusMeta['tone'];
  isUnknown: boolean;
} {
  const known = PAYMENT_RAW_META[payment.status.raw];
  if (payment.status.known && known) {
    return { label: known.label, tone: known.tone, isUnknown: false };
  }
  return {
    label: payment.status.raw,
    tone: 'neutral',
    isUnknown: true,
  };
}

export function getContractPaymentsSummary(payments: readonly ContractSalePayment[]): {
  badgeLabel: string;
  tone: StatusMeta['tone'];
  sublabel: string | null;
  isMissing: boolean;
  isUnknown: boolean;
} {
  if (payments.length === 0) {
    return {
      badgeLabel: 'No disponible',
      tone: 'neutral',
      sublabel: 'Sin pagos registrados',
      isMissing: true,
      isUnknown: false,
    };
  }

  if (payments.length === 1) {
    const single = getContractSinglePaymentPresentation(payments[0]);
    return {
      badgeLabel: single.label,
      tone: single.tone,
      sublabel: single.isUnknown ? 'Estado no reconocido' : null,
      isMissing: false,
      isUnknown: single.isUnknown,
    };
  }

  const distinctRaw = Array.from(new Set(payments.map((p) => p.status.raw)));
  if (distinctRaw.length === 1) {
    const first = getContractSinglePaymentPresentation(payments[0]);
    return {
      badgeLabel: `${first.label} (×${payments.length})`,
      tone: first.tone,
      sublabel: first.isUnknown
        ? `${payments.length} pagos · estado no reconocido`
        : `${payments.length} pagos con mismo estado`,
      isMissing: false,
      isUnknown: first.isUnknown,
    };
  }

  const anyUnknown = payments.some(
    (p) => !p.status.known || !PAYMENT_RAW_META[p.status.raw],
  );
  return {
    badgeLabel: `Múltiples (${payments.length})`,
    tone: 'neutral',
    sublabel: `${distinctRaw.join(', ')}${anyUnknown ? ' · incluye no reconocido' : ''}`,
    isMissing: false,
    isUnknown: anyUnknown,
  };
}

export function getContractQualityPresentation(quality: string): {
  label: string;
  isAlert: boolean;
} {
  if (quality === 'valid') {
    return { label: 'Datos válidos', isAlert: false };
  }
  if (quality === 'incomplete') {
    return { label: 'Información incompleta', isAlert: true };
  }
  if (quality === 'unknown') {
    return { label: 'Calidad desconocida', isAlert: true };
  }
  return { label: `Calidad: ${quality}`, isAlert: true };
}

export interface PaginationBounds {
  startIndex: number;
  endIndex: number;
  hasPrev: boolean;
  hasNext: boolean;
  blockedByMaxOffset: boolean;
  suggestedRecoveryOffset: number | null;
}

export function computePaginationBounds(data: {
  limit: number;
  offset: number;
  total: number;
  rowCount: number;
}): PaginationBounds {
  const { limit, offset, total, rowCount } = data;
  const startIndex = rowCount > 0 ? offset + 1 : 0;
  const endIndex = rowCount > 0 ? offset + rowCount : 0;
  const hasPrev = offset > 0;
  const nextOffset = offset + rowCount;
  const hasRemaining = rowCount > 0 && nextOffset < total;
  const blockedByMaxOffset = hasRemaining && nextOffset > CONTRACT_SALES_MAX_OFFSET;
  const hasNext = hasRemaining && nextOffset <= CONTRACT_SALES_MAX_OFFSET;

  let suggestedRecoveryOffset: number | null = null;
  if (rowCount === 0 && offset > 0 && total > 0) {
    const safeLimit = Math.max(1, limit);
    const lastValid = Math.floor((total - 1) / safeLimit) * safeLimit;
    suggestedRecoveryOffset = Math.min(CONTRACT_SALES_MAX_OFFSET, Math.max(0, lastValid));
    if (suggestedRecoveryOffset === offset) {
      suggestedRecoveryOffset = 0;
    }
  }

  return {
    startIndex,
    endIndex,
    hasPrev,
    hasNext,
    blockedByMaxOffset,
    suggestedRecoveryOffset,
  };
}

function extractSafeErrorCode(rawText: string): string | null {
  if (!rawText.trim()) return null;
  try {
    const parsed = JSON.parse(rawText) as { error?: unknown };
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.error === 'string' &&
      ALLOWED_ERROR_CODES.has(parsed.error)
    ) {
      return parsed.error;
    }
  } catch {
    /* Respuestas sin JSON válidas (405 o proxy) se manejan por código HTTP */
  }
  return null;
}

export function classifyAdminSalesHttpError(
  status: number,
  rawText: string,
  scope: 'list' | 'detail' | 'integration' | 'dashboard' = 'list',
): ContractSalesError {
  const code = extractSafeErrorCode(rawText);
  const clearAll = scope !== 'list';

  if (status === 400) {
    const msg =
      scope === 'detail'
        ? 'Parámetros inválidos al consultar el detalle de la orden (400).'
        : scope === 'integration'
          ? 'Parámetros inválidos al consultar el monitoreo de contrato (400).'
          : scope === 'dashboard'
            ? 'Parámetros temporales inválidos al consultar el resumen de ventas (400).'
            : 'Parámetros de consulta inválidos (400). Revisa el identificador exacto, filtros o rango de fechas.';
    return {
      kind: 'parameters',
      statusCode: 400,
      code: code ?? 'parameters',
      message: msg,
      clearStaleData: clearAll,
      needsLogin: false,
    };
  }
  if (status === 401) {
    return {
      kind: 'unauthenticated',
      statusCode: 401,
      code: code ?? 'session_required',
      message:
        'Tu sesión administrativa expiró o no es válida (401). Inicia sesión nuevamente.',
      clearStaleData: true,
      needsLogin: true,
    };
  }
  if (status === 403) {
    return {
      kind: 'forbidden',
      statusCode: 403,
      code: code ?? 'denied',
      message:
        'Acceso denegado para consultar el contrato en este perfil u origen (403).',
      clearStaleData: true,
      needsLogin: false,
    };
  }
  if (status === 404) {
    if (scope === 'detail') {
      const detail404Message =
        code === 'missing'
          ? 'La orden solicitada no está disponible en el ámbito autorizado (404). No se consultará el Laboratorio.'
          : code === 'route'
            ? 'La función o ruta de detalle no está disponible en esta configuración (404). No equivale a ausencia de la venta.'
            : 'Orden o ruta de detalle no disponible en el ámbito autorizado (404). No se consultará el Laboratorio.';
      return {
        kind: 'not_found',
        statusCode: 404,
        code: code ?? null,
        message: detail404Message,
        clearStaleData: true,
        needsLogin: false,
      };
    }
    if (scope === 'integration') {
      return {
        kind: 'not_found',
        statusCode: 404,
        code: code ?? 'route',
        message:
          'La ruta o función de monitoreo de contrato no está disponible en esta configuración (404). No equivale a una conexión desvinculada.',
        clearStaleData: true,
        needsLogin: false,
      };
    }
    if (scope === 'dashboard') {
      return {
        kind: 'not_found',
        statusCode: 404,
        code: code ?? 'route',
        message:
          'La ruta o el ámbito de resumen de ventas no está disponible en esta configuración (404). No equivale a cero órdenes.',
        clearStaleData: true,
        needsLogin: false,
      };
    }
    return {
      kind: 'not_found',
      statusCode: 404,
      code: code ?? 'route',
      message:
        'La ruta o el ámbito de ventas de contrato no está disponible en esta configuración (404). No equivale a cero ventas.',
      clearStaleData: true,
      needsLogin: false,
    };
  }
  if (status === 405) {
    return {
      kind: 'method_not_allowed',
      statusCode: 405,
      code: code ?? 'method',
      message:
        scope === 'integration'
          ? 'Método HTTP no permitido al consultar el monitoreo de contrato (405).'
          : scope === 'dashboard'
            ? 'Método HTTP no permitido al consultar el resumen de ventas (405).'
            : 'Método HTTP no permitido al consultar ventas de contrato (405).',
      clearStaleData: true,
      needsLogin: false,
    };
  }
  if (status === 504) {
    return {
      kind: 'timeout',
      statusCode: 504,
      code: code ?? 'timeout',
      message:
        scope === 'integration'
          ? 'Tiempo de espera agotado al consultar el monitoreo de contrato (504). El estado operativo actual es desconocido.'
          : scope === 'dashboard'
            ? 'Expiró el tiempo de espera del servidor al consultar el resumen de ventas (504). Puedes reintentar manualmente.'
            : 'Expiró el tiempo de espera del servidor al consultar las ventas (504). Puedes reintentar manualmente.',
      clearStaleData: clearAll,
      needsLogin: false,
    };
  }
  return {
    kind: 'unavailable',
    statusCode: status,
    code: code ?? 'unavailable',
    message:
      scope === 'integration'
        ? 'El servicio de monitoreo de contrato no está disponible temporalmente. El estado operativo actual es desconocido.'
        : scope === 'dashboard'
          ? 'El resumen de ventas de contrato no está disponible temporalmente. No equivale a cero órdenes.'
          : 'El servicio de consulta de contrato no está disponible temporalmente. No equivale a cero ventas.',
    clearStaleData: clearAll,
    needsLogin: false,
  };
}

export function decodeContractSalesPayloadText(
  rawText: string,
): { ok: true; data: SalesList } | { ok: false; error: ContractSalesError } {
  if (!rawText.trim()) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message: 'La respuesta del servidor llegó vacía cuando se esperaba un listado JSON.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  let jsonValue: unknown;
  try {
    jsonValue = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message: 'La respuesta recibida no contiene JSON válido de ventas.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  try {
    const decoded = readSales(jsonValue);
    if (
      decoded.source !== 'contract' ||
      decoded.environment !== 'testing' ||
      decoded.commercial !== false ||
      decoded.automationAllowed !== false
    ) {
      throw Error('invalid source');
    }
    return { ok: true, data: decoded };
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message:
          'La respuesta recibida no cumple con el contrato administrativo de ventas.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }
}

export type FetchContractSaleDetailResult =
  | { ok: true; data: SaleDetail }
  | { ok: false; error: ContractSalesError }
  | { ok: false; aborted: true };

export function decodeContractSaleDetailPayloadText(
  rawText: string,
  expectedExternal: string,
): { ok: true; data: SaleDetail } | { ok: false; error: ContractSalesError } {
  if (!rawText.trim()) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message: 'La respuesta del detalle llegó vacía cuando se esperaba JSON.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  let jsonValue: unknown;
  try {
    jsonValue = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message: 'La respuesta del detalle no contiene JSON válido.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  try {
    const decoded = readDetail(jsonValue);
    if (
      decoded.source !== 'contract' ||
      decoded.environment !== 'testing' ||
      decoded.commercial !== false ||
      decoded.automationAllowed !== false ||
      decoded.order.automationAllowed !== false ||
      decoded.order.external !== expectedExternal
    ) {
      throw Error('invalid contract detail');
    }
    return { ok: true, data: decoded };
  } catch {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message:
          'La respuesta del servidor no coincide con el contrato o identificador de la orden solicitada.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }
}

export async function executeAdminSalesGet<T>(options: {
  targetUrl: string;
  scope: 'list' | 'detail' | 'integration' | 'dashboard';
  networkMessage: string;
  decode: (rawText: string) => { ok: true; data: T } | { ok: false; error: ContractSalesError };
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: true; data: T } | { ok: false; error: ContractSalesError } | { ok: false; aborted: true }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(options.targetUrl, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'error',
      signal: options.signal,
    });
    const rawText = await response.text().catch(() => '');

    if (!response.ok) {
      return {
        ok: false,
        error: classifyAdminSalesHttpError(response.status, rawText, options.scope),
      };
    }

    return options.decode(rawText);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, aborted: true };
    }
    return {
      ok: false,
      error: {
        kind: 'network',
        statusCode: null,
        code: null,
        message: options.networkMessage,
        clearStaleData: options.scope !== 'list',
        needsLogin: false,
      },
    };
  }
}

export async function fetchAdminSaleDetail(
  external: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<FetchContractSaleDetailResult> {
  if (!isValidContractExternalId(external)) {
    return {
      ok: false,
      error: {
        kind: 'parameters',
        statusCode: 400,
        code: 'parameters',
        message:
          'Identificador de orden inválido: debe contener entre 1 y 30 cifras numéricas sin espacios.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  return executeAdminSalesGet({
    targetUrl: `/api/admin/sales/${encodeURIComponent(external)}`,
    scope: 'detail',
    networkMessage:
      'No se pudo establecer comunicación con el servidor local al consultar el detalle de la orden.',
    decode: (rawText) => decodeContractSaleDetailPayloadText(rawText, external),
    signal,
    fetchImpl,
  });
}

export async function fetchAdminSales(
  params: URLSearchParams,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<FetchContractSalesResult> {
  const queryString = params.toString();
  const targetUrl = queryString
    ? `/api/admin/sales?${queryString}`
    : '/api/admin/sales';
  return executeAdminSalesGet({
    targetUrl,
    scope: 'list',
    networkMessage:
      'No se pudo establecer comunicación con el servidor local al consultar las ventas.',
    decode: decodeContractSalesPayloadText,
    signal,
    fetchImpl,
  });
}
