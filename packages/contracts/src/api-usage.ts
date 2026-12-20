// Shared strict runtime contracts and temporal helpers for the informative API usage monitor (F13.7.1A).

export const API_USAGE_PRESETS = ['today', 'yesterday', 'last7', 'last30', 'month', 'custom'] as const;
export type ApiUsagePreset = (typeof API_USAGE_PRESETS)[number];

export const API_AUDIT_COMPONENTS = [
  'egress_mediator',
  'oauth',
  'oauth_internal',
  'egress_blocked',
  'egress_uncertain',
  'api_audit_fallback',
] as const;
export type ApiAuditComponent = (typeof API_AUDIT_COMPONENTS)[number];

export const API_USAGE_CLASSIFICATIONS = [
  'external_success',
  'external_success_local_reject',
  'external_redirect_rejected',
  'external_auth_error',
  'external_permission_error',
  'external_rate_limit',
  'external_provider_error',
  'external_http_error',
  'blocked_local',
  'uncertain_result',
  'internal_observation',
  'audit_fallback',
] as const;
export type ApiUsageClassification = (typeof API_USAGE_CLASSIFICATIONS)[number];

export const API_USAGE_METHODS = ['GET', 'POST'] as const;
export type ApiUsageMethod = (typeof API_USAGE_METHODS)[number];

export const API_USAGE_LIMITS = [10, 20, 50] as const;
export type ApiUsageLimit = (typeof API_USAGE_LIMITS)[number];

export const API_USAGE_DEFAULT_LIMIT: ApiUsageLimit = 20;
export const API_USAGE_MAX_PAGE = 500;
export const API_USAGE_MAX_CUSTOM_DAYS = 366;

type ReadValue<T> = (input: unknown) => T;
function invalid(): never {
  throw Error('invalid api usage contract');
}
function shape<T extends Record<string, ReadValue<unknown>>>(fields: T) {
  return (value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
    const input = value as Record<string, unknown>;
    if (Object.keys(input).some((k) => !Object.hasOwn(fields, k))) return invalid();
    return Object.fromEntries(
      Object.entries(fields).map(([k, read]) => [k, read(input[k])]),
    ) as { [K in keyof T]: ReturnType<T[K]> };
  };
}
const list = <T>(read: ReadValue<T>) => (v: unknown): T[] =>
  Array.isArray(v) ? v.map(read) : invalid();
const nullable = <T>(read: ReadValue<T>) => (v: unknown): T | null =>
  v === null ? null : read(v);
const exact = <T extends string | boolean | number>(...values: T[]) => (v: unknown): T =>
  values.includes(v as T) ? (v as T) : invalid();
const exactNull = (v: unknown): null => (v === null ? null : invalid());
const str = (re: RegExp) => (v: unknown): string =>
  typeof v === 'string' && re.test(v) ? v : invalid();
function hasControlChars(s: string): boolean {
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}
const text = (maxLen: number) => (v: unknown): string =>
  typeof v === 'string' && v.length > 0 && v.length <= maxLen && !hasControlChars(v)
    ? v
    : invalid();
const count = (v: unknown): number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : invalid();
const httpCode = (v: unknown): number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 100 && v <= 599 ? v : invalid();

const YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_UTC_MS_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const NORMALIZED_PATH_PATTERN = /^\/[a-zA-Z0-9_/{}-]{0,127}$/;
const SAFE_WORD_PATTERN = /^[a-zA-Z0-9_.:-]{1,80}$/;

const MEXICO_DAY_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const MEXICO_MIDNIGHT_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function isValidMexicoYmd(ymd: string): boolean {
  const m = YMD_PATTERN.exec(ymd);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

export function getMexicoCurrentDateYmd(now: Date = new Date()): string {
  const map: Record<string, string> = {};
  for (const part of MEXICO_DAY_FMT.formatToParts(now)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  return `${map.year}-${map.month}-${map.day}`;
}

export function shiftCalendarYmd(ymd: string, deltaDays: number): string {
  if (!isValidMexicoYmd(ymd)) invalid();
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const next = [
    String(dt.getUTCFullYear()).padStart(4, '0'),
    String(dt.getUTCMonth() + 1).padStart(2, '0'),
    String(dt.getUTCDate()).padStart(2, '0'),
  ].join('-');
  if (!isValidMexicoYmd(next)) invalid();
  return next;
}

export function calendarDaysDiff(fromYmd: string, toYmd: string): number {
  if (!isValidMexicoYmd(fromYmd) || !isValidMexicoYmd(toYmd)) invalid();
  const [fy, fm, fd] = fromYmd.split('-').map(Number);
  const [ty, tm, td] = toYmd.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

export function mexicoYmdToUtcMidnightIso(ymd: string): string {
  if (!isValidMexicoYmd(ymd)) invalid();
  const target = Date.parse(`${ymd}T00:00:00.000Z`);
  let t = target;
  for (let i = 0; i < 3; i += 1) {
    const p = Object.fromEntries(MEXICO_MIDNIGHT_FMT.formatToParts(t).map((x) => [x.type, x.value]));
    const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    if (local === target) return new Date(t).toISOString();
    t += target - local;
  }
  invalid();
}

export function resolveMexicoPeriodBounds(
  preset: ApiUsagePreset,
  customFromYmd?: string | null,
  customToYmd?: string | null,
  now: Date = new Date(),
): { preset: ApiUsagePreset; fromYmd: string; toYmd: string; fromUtc: string; toUtc: string } {
  const today = getMexicoCurrentDateYmd(now);
  let fromYmd: string;
  let toYmd: string;

  switch (preset) {
    case 'today':
      fromYmd = today;
      toYmd = today;
      break;
    case 'yesterday':
      fromYmd = shiftCalendarYmd(today, -1);
      toYmd = fromYmd;
      break;
    case 'last7':
      fromYmd = shiftCalendarYmd(today, -6);
      toYmd = today;
      break;
    case 'last30':
      fromYmd = shiftCalendarYmd(today, -29);
      toYmd = today;
      break;
    case 'month': {
      const [y, m] = today.split('-').map(Number);
      fromYmd = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`;
      const nextYear = m === 12 ? y + 1 : y;
      const nextMonth = m === 12 ? 1 : m + 1;
      const nextMonthFirst = `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-01`;
      toYmd = shiftCalendarYmd(nextMonthFirst, -1);
      break;
    }
    case 'custom': {
      const rawFrom = (customFromYmd ?? '').trim();
      const rawTo = (customToYmd ?? '').trim();
      if (!isValidMexicoYmd(rawFrom) || !isValidMexicoYmd(rawTo)) invalid();
      const span = calendarDaysDiff(rawFrom, rawTo);
      if (span < 0 || span + 1 > API_USAGE_MAX_CUSTOM_DAYS) invalid();
      fromYmd = rawFrom;
      toYmd = rawTo;
      break;
    }
  }

  const fromUtc = mexicoYmdToUtcMidnightIso(fromYmd);
  const toUtc = mexicoYmdToUtcMidnightIso(shiftCalendarYmd(toYmd, 1));
  if (fromUtc >= toUtc) invalid();
  return { preset, fromYmd, toYmd, fromUtc, toUtc };
}

export function isSafeNormalizedEndpointPath(path: string): boolean {
  if (!NORMALIZED_PATH_PATTERN.test(path) || path.includes('..') || path.includes('//')) return false;
  // Never allow long numeric IDs in endpoint paths (must use normalized placeholders like {id}).
  if (/\d{6,}/.test(path)) return false;
  return true;
}

const isoDate = str(ISO_UTC_MS_PATTERN);
const ymdDate = (v: unknown): string => {
  if (typeof v !== 'string' || !isValidMexicoYmd(v)) invalid();
  return v;
};
const normalizedPath = (v: unknown): string => {
  if (typeof v !== 'string' || !isSafeNormalizedEndpointPath(v)) invalid();
  return v;
};
const word = str(SAFE_WORD_PATTERN);
const flag = exact(true, false);
const componentType = exact(...API_AUDIT_COMPONENTS);
const classificationType = exact(...API_USAGE_CLASSIFICATIONS);
const methodType = exact(...API_USAGE_METHODS);
const presetType = exact(...API_USAGE_PRESETS);
const limitType = exact(...API_USAGE_LIMITS);

const eventRowShape = shape({
  id: str(/^\d{1,20}$/),
  at: isoDate,
  operation: word,
  method: methodType,
  normalizedPath,
  component: componentType,
  classification: classificationType,
  classificationLabel: text(96),
  countsAsExternalConsumption: flag,
  pairedLocalRejectionReason: nullable(word),
  httpStatus: nullable(httpCode),
  durationMs: count,
  attempt: count,
  sanitizedCorrelation: str(/^[A-Za-z0-9._:…-]{1,40}$/),
  reasonCode: nullable(word),
  reasonLabel: nullable(text(160)),
  synthetic: exact(true),
});

export const readApiUsageReport = shape({
  commercial: exact(false),
  automationAllowed: exact(false),
  readOnly: exact(true),
  synthetic: exact(true),
  environment: exact('testing'),
  source: exact('api_usage_monitor'),
  timezone: exact('America/Mexico_City'),
  integrationState: shape({
    mode: exact('DESHABILITADO', 'PREPARACION', 'AUTORIZACION_PUNTUAL', 'LECTURA_CONTROLADA'),
    authorized: exact(false),
    tokensCustodied: exact(0),
    egressState: exact('stopped'),
    pendingOAuthIncident: nullable(
      shape({
        code: word,
        summary: text(180),
      }),
    ),
    providerQuota: shape({
      accredited: exact(false),
      dailyLimit: exactNull,
      monthlyLimit: exactNull,
      message: exact('Límite del proveedor: no acreditado'),
    }),
    dataNotice: text(200),
  }),
  filter: shape({
    preset: presetType,
    fromYmd: ymdDate,
    toYmd: ymdDate,
    fromUtc: isoDate,
    toUtc: isoDate,
    component: exact('', ...API_AUDIT_COMPONENTS),
    classification: exact('', ...API_USAGE_CLASSIFICATIONS),
    method: exact('', ...API_USAGE_METHODS),
    endpoint: (v: unknown): string => (v === '' ? '' : normalizedPath(v)),
    httpStatus: nullable(httpCode),
    page: (v: unknown): number => {
      const n = count(v);
      if (n < 1 || n > API_USAGE_MAX_PAGE) invalid();
      return n;
    },
    limit: limitType,
  }),
  indicators: shape({
    confirmedExternal: count,
    blocked: count,
    uncertain: count,
    internalObservations: count,
    fallbackCount: count,
    httpSuccess: count,
    httpSuccessWithLocalRejection: count,
    httpErrors: count,
    authErrors: count,
    permissionErrorsProvider: count,
    permissionErrorsLocal: count,
    rateLimitErrors: count,
    providerErrors: count,
    localErrors: count,
    avgLatencyMs: nullable(count),
    medianLatencyMs: nullable(count),
    p95LatencyMs: nullable(count),
    lastOperation: nullable(eventRowShape),
    reconciliationNote: text(260),
  }),
  byEndpoint: list(
    shape({
      endpoint: normalizedPath,
      method: methodType,
      confirmedExternal: count,
      blocked: count,
      uncertain: count,
      httpSuccess: count,
      httpErrors: count,
      localRejectionsAfter200: count,
      avgLatencyMs: nullable(count),
      p95LatencyMs: nullable(count),
      lastActivityAt: nullable(isoDate),
    }),
  ),
  charts: shape({
    daily: list(
      shape({
        dayYmd: ymdDate,
        label: text(40),
        confirmedSuccess: count,
        confirmedError: count,
        blocked: count,
        uncertain: count,
        avgLatencyMs: nullable(count),
        p95LatencyMs: nullable(count),
      }),
    ),
    byHttpStatus: list(
      shape({
        bucket: exact('2xx', '3xx_rejected', '401', '403', '429', '5xx', 'other_4xx', 'blocked_no_http', 'uncertain_no_http'),
        label: text(64),
        count,
        localRejectedCount: count,
      }),
    ),
    blockedAndUncertainReasons: list(
      shape({
        reason: word,
        label: text(140),
        kind: exact('blocked', 'uncertain', 'local_after_200'),
        count,
      }),
    ),
  }),
  events: shape({
    total: count,
    page: (v: unknown): number => {
      const n = count(v);
      if (n < 1 || n > API_USAGE_MAX_PAGE) invalid();
      return n;
    },
    limit: limitType,
    rows: list(eventRowShape),
  }),
});

export type ApiUsageReport = ReturnType<typeof readApiUsageReport>;
export type ApiUsageEventRow = ApiUsageReport['events']['rows'][number];
export type ApiUsageEndpointRow = ApiUsageReport['byEndpoint'][number];
export type ApiUsageParsedQuery = {
  preset: ApiUsagePreset;
  fromYmd: string;
  toYmd: string;
  fromUtc: string;
  toUtc: string;
  component: '' | ApiAuditComponent;
  classification: '' | ApiUsageClassification;
  method: '' | ApiUsageMethod;
  endpoint: string;
  httpStatus: number | null;
  page: number;
  limit: ApiUsageLimit;
};

const ALLOWED_QUERY_KEYS = new Set([
  'preset',
  'from',
  'to',
  'component',
  'classification',
  'method',
  'endpoint',
  'httpStatus',
  'page',
  'limit',
]);

export function parseApiUsageQuery(
  params: URLSearchParams,
  now: Date = new Date(),
): ApiUsageParsedQuery {
  for (const [key] of params) {
    if (!ALLOWED_QUERY_KEYS.has(key) || params.getAll(key).length !== 1) {
      invalid();
    }
  }

  const rawPreset = params.get('preset') ?? 'last30';
  if (!(API_USAGE_PRESETS as readonly string[]).includes(rawPreset)) invalid();
  const preset = rawPreset as ApiUsagePreset;

  const rawFrom = params.get('from');
  const rawTo = params.get('to');
  if (preset !== 'custom' && (rawFrom !== null || rawTo !== null)) invalid();
  if (preset === 'custom' && (rawFrom === null || rawTo === null)) invalid();
  const bounds = resolveMexicoPeriodBounds(preset, rawFrom, rawTo, now);

  const component = params.get('component') ?? '';
  if (component !== '' && !(API_AUDIT_COMPONENTS as readonly string[]).includes(component)) invalid();

  const classification = params.get('classification') ?? '';
  if (
    classification !== '' &&
    !(API_USAGE_CLASSIFICATIONS as readonly string[]).includes(classification)
  ) {
    invalid();
  }

  const method = params.get('method') ?? '';
  if (method !== '' && !(API_USAGE_METHODS as readonly string[]).includes(method)) invalid();

  const endpoint = params.get('endpoint') ?? '';
  if (endpoint !== '' && !isSafeNormalizedEndpointPath(endpoint)) invalid();

  const rawStatus = params.get('httpStatus');
  let httpStatus: number | null = null;
  if (rawStatus !== null) {
    if (!/^[1-5]\d{2}$/.test(rawStatus)) invalid();
    httpStatus = Number(rawStatus);
  }

  const rawPage = params.get('page') ?? '1';
  if (!/^[1-9]\d{0,2}$/.test(rawPage)) invalid();
  const page = Number(rawPage);
  if (page < 1 || page > API_USAGE_MAX_PAGE) invalid();

  const rawLimit = params.get('limit') ?? String(API_USAGE_DEFAULT_LIMIT);
  if (rawLimit !== '10' && rawLimit !== '20' && rawLimit !== '50') invalid();
  const limit = Number(rawLimit) as ApiUsageLimit;

  return {
    ...bounds,
    component: component as '' | ApiAuditComponent,
    classification: classification as '' | ApiUsageClassification,
    method: method as '' | ApiUsageMethod,
    endpoint,
    httpStatus,
    page,
    limit,
  };
}

export function buildApiUsageSearchParams(query: {
  preset: ApiUsagePreset;
  fromYmd?: string;
  toYmd?: string;
  component?: string;
  classification?: string;
  method?: string;
  endpoint?: string;
  httpStatus?: number | null;
  page?: number;
  limit?: ApiUsageLimit;
}): URLSearchParams {
  const sp = new URLSearchParams();
  sp.set('preset', query.preset);
  if (query.preset === 'custom') {
    if (!query.fromYmd || !query.toYmd) invalid();
    sp.set('from', query.fromYmd);
    sp.set('to', query.toYmd);
  }
  if (query.component) sp.set('component', query.component);
  if (query.classification) sp.set('classification', query.classification);
  if (query.method) sp.set('method', query.method);
  if (query.endpoint) sp.set('endpoint', query.endpoint);
  if (query.httpStatus !== undefined && query.httpStatus !== null) {
    sp.set('httpStatus', String(query.httpStatus));
  }
  sp.set('page', String(query.page ?? 1));
  sp.set('limit', String(query.limit ?? API_USAGE_DEFAULT_LIMIT));
  return sp;
}
