import { readDashboard, type SalesDashboard } from '@lumaes/contracts';
import {
  executeAdminSalesGet,
  formatDecimalAmountString,
  inclusiveEndYmdToMexicoUtcExclusiveIso,
  isValidLocalYmd,
  mexicoLocalYmdToUtcStartIso,
  type ContractSalesError,
} from './contract-sales';

export type DashboardSourceTab = 'contract' | 'lab';
export type DashboardPeriodPreset = 'all' | 'today' | 'week' | 'custom';

export interface DashboardPeriodDraft {
  preset: DashboardPeriodPreset;
  startYmd: string;
  endYmd: string;
}

export interface AppliedDashboardPeriod {
  preset: DashboardPeriodPreset;
  startYmd: string | null;
  endYmd: string | null;
}

export interface ResolvedDashboardRange {
  preset: DashboardPeriodPreset;
  startYmd: string | null;
  endYmd: string | null;
  fromUtc: string | null;
  toUtc: string | null;
  label: string;
}

export type ValidateDashboardPeriodResult =
  | { valid: true; period: AppliedDashboardPeriod; resolved: ResolvedDashboardRange }
  | { valid: false; message: string };

export type FetchContractDashboardResult =
  | { ok: true; data: SalesDashboard; resolvedRange: ResolvedDashboardRange }
  | { ok: false; error: ContractSalesError }
  | { ok: false; aborted: true };

const ISO_UTC_MS_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const MEXICO_TODAY_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const SHORT_LOCAL_DAY_FMT = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function parseSafeDashboardTab(
  rawFuente: string | null | undefined,
  contractDashboardEnabled: boolean,
): DashboardSourceTab {
  if (!contractDashboardEnabled) {
    return 'lab';
  }
  if (rawFuente === 'laboratorio') {
    return 'lab';
  }
  return 'contract';
}

/**
 * Obtiene la fecha calendario actual (`YYYY-MM-DD`) en `America/Mexico_City`
 * usando `Intl.DateTimeFormat` sin desfases horarios fijos.
 */
export function getMexicoCurrentYmd(now: Date = new Date()): string {
  const parts = MEXICO_TODAY_FMT.formatToParts(now);
  const byType: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      byType[part.type] = part.value;
    }
  }
  return `${byType.year}-${byType.month}-${byType.day}`;
}

export function shiftMexicoCalendarYmd(ymd: string, deltaDays: number): string | null {
  if (!isValidLocalYmd(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const out = [
    String(shifted.getUTCFullYear()).padStart(4, '0'),
    String(shifted.getUTCMonth() + 1).padStart(2, '0'),
    String(shifted.getUTCDate()).padStart(2, '0'),
  ].join('-');
  return isValidLocalYmd(out) ? out : null;
}

export function formatMexicoYmdLabel(ymd: string): string {
  const utcStart = mexicoLocalYmdToUtcStartIso(ymd);
  if (!utcStart) return ymd;
  const midday = new Date(Date.parse(utcStart) + 12 * 3600 * 1000);
  return SHORT_LOCAL_DAY_FMT.format(midday);
}

/**
 * Convierte un período aplicado (`all`, `today`, `week`, `custom`) al intervalo
 * UTC exacto (`[from, to)`) en `America/Mexico_City` al momento de ejecutar o actualizar.
 */
export function resolveDashboardPeriodRange(
  applied: AppliedDashboardPeriod,
  now: Date = new Date(),
): ResolvedDashboardRange | null {
  if (applied.preset === 'all') {
    return {
      preset: 'all',
      startYmd: null,
      endYmd: null,
      fromUtc: null,
      toUtc: null,
      label: 'Todo el ámbito autorizado',
    };
  }

  if (applied.preset === 'today') {
    const today = getMexicoCurrentYmd(now);
    const fromUtc = mexicoLocalYmdToUtcStartIso(today);
    const toUtc = inclusiveEndYmdToMexicoUtcExclusiveIso(today);
    if (!fromUtc || !toUtc || fromUtc >= toUtc) return null;
    return {
      preset: 'today',
      startYmd: today,
      endYmd: today,
      fromUtc,
      toUtc,
      label: `Hoy (${formatMexicoYmdLabel(today)})`,
    };
  }

  if (applied.preset === 'week') {
    const endYmd = getMexicoCurrentYmd(now);
    const startYmd = shiftMexicoCalendarYmd(endYmd, -6);
    if (!startYmd) return null;
    const fromUtc = mexicoLocalYmdToUtcStartIso(startYmd);
    const toUtc = inclusiveEndYmdToMexicoUtcExclusiveIso(endYmd);
    if (!fromUtc || !toUtc || fromUtc >= toUtc) return null;
    return {
      preset: 'week',
      startYmd,
      endYmd,
      fromUtc,
      toUtc,
      label: `Últimos 7 días (${formatMexicoYmdLabel(startYmd)} – ${formatMexicoYmdLabel(endYmd)})`,
    };
  }

  const startYmd = applied.startYmd ?? '';
  const endYmd = applied.endYmd ?? '';
  if (!isValidLocalYmd(startYmd) || !isValidLocalYmd(endYmd) || startYmd > endYmd) {
    return null;
  }
  const fromUtc = mexicoLocalYmdToUtcStartIso(startYmd);
  const toUtc = inclusiveEndYmdToMexicoUtcExclusiveIso(endYmd);
  if (!fromUtc || !toUtc || fromUtc >= toUtc) return null;

  return {
    preset: 'custom',
    startYmd,
    endYmd,
    fromUtc,
    toUtc,
    label:
      startYmd === endYmd
        ? `Día ${formatMexicoYmdLabel(startYmd)}`
        : `${formatMexicoYmdLabel(startYmd)} – ${formatMexicoYmdLabel(endYmd)}`,
  };
}

export function validateDashboardPeriodDraft(
  draft: DashboardPeriodDraft,
  now: Date = new Date(),
): ValidateDashboardPeriodResult {
  if (draft.preset === 'all' || draft.preset === 'today' || draft.preset === 'week') {
    const period: AppliedDashboardPeriod = {
      preset: draft.preset,
      startYmd: null,
      endYmd: null,
    };
    const resolved = resolveDashboardPeriodRange(period, now);
    if (!resolved) {
      return {
        valid: false,
        message: 'No se pudo resolver la fecha local actual para el período seleccionado.',
      };
    }
    return { valid: true, period, resolved };
  }

  const startYmd = draft.startYmd.trim();
  const endYmd = draft.endYmd.trim();
  if (!startYmd || !endYmd) {
    return {
      valid: false,
      message: 'Selecciona tanto la fecha inicial como la fecha final de observación.',
    };
  }
  if (!isValidLocalYmd(startYmd)) {
    return {
      valid: false,
      message: 'La fecha inicial de observación no es válida.',
    };
  }
  if (!isValidLocalYmd(endYmd)) {
    return {
      valid: false,
      message: 'La fecha final de observación no es válida.',
    };
  }
  if (startYmd > endYmd) {
    return {
      valid: false,
      message:
        'Período inválido: la fecha inicial de observación no puede ser posterior a la fecha final.',
    };
  }

  const period: AppliedDashboardPeriod = {
    preset: 'custom',
    startYmd,
    endYmd,
  };
  const resolved = resolveDashboardPeriodRange(period, now);
  if (!resolved) {
    return {
      valid: false,
      message: 'El rango de observación seleccionado no pudo convertirse a UTC.',
    };
  }
  return { valid: true, period, resolved };
}

/**
 * Construye parámetros exactos `from` / `to` sin valores vacíos ni claves repetidas.
 */
export function buildAdminDashboardApiSearchParams(
  range: Pick<ResolvedDashboardRange, 'fromUtc' | 'toUtc'>,
): URLSearchParams {
  const sp = new URLSearchParams();
  if (!range.fromUtc && !range.toUtc) {
    return sp;
  }
  if (
    range.fromUtc &&
    range.toUtc &&
    ISO_UTC_MS_PATTERN.test(range.fromUtc) &&
    ISO_UTC_MS_PATTERN.test(range.toUtc) &&
    range.fromUtc < range.toUtc
  ) {
    sp.set('from', range.fromUtc);
    sp.set('to', range.toUtc);
  }
  return sp;
}

export function decodeAdminDashboardPayloadText(
  rawText: string,
): { ok: true; data: SalesDashboard } | { ok: false; error: ContractSalesError } {
  if (!rawText.trim()) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message: 'La respuesta del resumen de ventas llegó vacía cuando se esperaba JSON.',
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
        message: 'La respuesta recibida no contiene JSON válido del dashboard de ventas.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  try {
    const decoded = readDashboard(jsonValue);
    if (
      decoded.source !== 'contract' ||
      decoded.environment !== 'testing' ||
      decoded.commercial !== false ||
      decoded.automationAllowed !== false
    ) {
      throw Error('invalid dashboard contract');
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
          'La respuesta recibida no cumple con el contrato administrativo de resumen de ventas.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }
}

export async function fetchAdminSalesDashboard(
  applied: AppliedDashboardPeriod,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<FetchContractDashboardResult> {
  const resolvedRange = resolveDashboardPeriodRange(applied, now);
  if (!resolvedRange) {
    return {
      ok: false,
      error: {
        kind: 'parameters',
        statusCode: 400,
        code: 'parameters',
        message: 'El período de observación aplicado no es válido.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  const sp = buildAdminDashboardApiSearchParams(resolvedRange);
  const qs = sp.toString();
  const targetUrl = qs ? `/api/admin/dashboard?${qs}` : '/api/admin/dashboard';

  const result = await executeAdminSalesGet({
    targetUrl,
    scope: 'dashboard',
    networkMessage:
      'No se pudo establecer comunicación con el servidor local al consultar el resumen de ventas.',
    decode: decodeAdminDashboardPayloadText,
    signal,
    fetchImpl,
  });

  if (!result.ok) {
    return result;
  }
  return { ok: true, data: result.data, resolvedRange };
}

/**
 * Formatea `units` preservando representación textual sin convertir nunca a `Number`.
 */
export function formatDashboardUnitsText(units: string | null): {
  text: string;
  isUnavailable: boolean;
} {
  if (units === null) {
    return { text: 'No disponible', isUnavailable: true };
  }
  return { text: formatDecimalAmountString(units), isUnavailable: false };
}

export function isSecurityBarrierError(error: ContractSalesError): boolean {
  return (
    error.kind === 'unauthenticated' ||
    error.kind === 'forbidden' ||
    error.kind === 'contract_error'
  );
}
