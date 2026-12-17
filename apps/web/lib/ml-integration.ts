import { formatMexicoDateTime, type StatusMeta } from './format';

export const ML_CONNECTION_STATUSES = [
  'DISCONNECTED',
  'CONNECTED',
  'REFRESH_REQUIRED',
  'REFRESHING',
  'REFRESH_UNCERTAIN',
  'REAUTHORIZATION_REQUIRED',
  'REVOKED',
  'DISABLED',
  'ERROR',
] as const;

export type MlConnectionStatus = (typeof ML_CONNECTION_STATUSES)[number];

export type MlViewKind =
  | 'LOADING'
  | MlConnectionStatus
  | 'NO_VAULT'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'UNAVAILABLE'
  | 'UNKNOWN';

export interface MlConnectionSummaryMinimal {
  hasRow: false;
  status: 'DISCONNECTED';
  reauthorize: false;
  commercial: false;
}

export interface MlConnectionSummaryWithRow {
  hasRow: true;
  status: MlConnectionStatus;
  provider: 'oauthfake';
  environment: 'testing';
  seller: number;
  authorizedAt: string;
  renewedAt: string | null;
  expiresAt: string;
  reviewAt: string;
  scope: string;
  error: string | null;
  endedAt: string | null;
  reauthorize: boolean;
  commercial: false;
}

export type MlConnectionSummary =
  | MlConnectionSummaryMinimal
  | MlConnectionSummaryWithRow;

export type MlParsedSummaryResult =
  | { ok: true; summary: MlConnectionSummary }
  | {
      ok: false;
      reason:
        | 'empty'
        | 'invalid_json'
        | 'invalid_contract'
        | 'incompatible_commercial'
        | 'unknown_status';
    };

export type MlParsedStartResult =
  | { ok: true; url: string }
  | { ok: false; reason: 'empty' | 'invalid_json' | 'invalid_shape' | 'invalid_url' };

export const FIXED_OAUTH_START_ORIGIN = 'http://oauthfake:8080';
export const FIXED_OAUTH_START_PATH = '/authorization';

const KNOWN_STATUS_SET = new Set<string>(ML_CONNECTION_STATUSES);
const REAUTHORIZE_ELIGIBLE_SET = new Set<MlConnectionStatus>([
  'REFRESH_UNCERTAIN',
  'REAUTHORIZATION_REQUIRED',
  'REVOKED',
]);

const ROW_FIELD_KEYS = [
  'provider',
  'environment',
  'seller',
  'authorizedAt',
  'renewedAt',
  'expiresAt',
  'reviewAt',
  'scope',
  'error',
  'endedAt',
] as const;

const ALLOWED_SUMMARY_KEYS = new Set<string>([
  'status',
  'reauthorize',
  'commercial',
  ...ROW_FIELD_KEYS,
]);

const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const SAFE_SCOPE_PATTERN = /^[a-z0-9_.:-]{1,32}$/i;

const ALLOWED_ERROR_CATEGORIES: Record<string, string> = {
  abandoned: 'abandoned · Reserva de renovación expirada sin confirmación',
  crypto: 'crypto · Fallo criptográfico o anillo de claves incompleto',
  timeout: 'timeout · Tiempo de espera agotado al contactar al proveedor ficticio',
  transport: 'transport · Error de transporte con el proveedor ficticio',
  invalid_client: 'invalid_client · Credenciales de cliente rechazadas',
  confirmed_revocation:
    'confirmed_revocation · Revocación explícita confirmada en el proveedor ficticio',
  permissions: 'permissions · Alcance o permisos incompatibles',
  invalid_grant:
    'invalid_grant · Token rechazado o expirado (no constituye prueba de revocación)',
  bad_request: 'bad_request · Solicitud rechazada por el proveedor ficticio',
  rate_limit: 'rate_limit · Límite temporal de solicitudes en el proveedor ficticio',
  provider_unavailable: 'provider_unavailable · Proveedor ficticio temporalmente indisponible',
  malformed: 'malformed · Respuesta inválida del proveedor ficticio',
  identity_or_rotation:
    'identity_or_rotation · Identidad de vendedor o rotación de credenciales inválida',
  persistence: 'persistence · No se pudo confirmar el guardado tras recibir respuesta',
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isValidIsoUtcString(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_UTC_PATTERN.test(value)) {
    return false;
  }
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    return false;
  }
  return new Date(ms).toISOString().slice(0, 10) === value.slice(0, 10);
}

/**
 * Valida estrictamente el resumen JSON devuelto por `/auth/mercadolibre/connection`.
 * Rechaza conversiones implícitas, campos privados inesperados, estados desconocidos
 * y cualquier valor `commercial !== false`.
 */
export function parseConnectionSummaryText(rawText: string): MlParsedSummaryResult {
  if (!rawText.trim()) {
    return { ok: false, reason: 'empty' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  if (!isPlainRecord(parsed)) {
    return { ok: false, reason: 'invalid_contract' };
  }

  const keys = Object.keys(parsed);
  if (keys.some((key) => !ALLOWED_SUMMARY_KEYS.has(key))) {
    return { ok: false, reason: 'invalid_contract' };
  }

  if (parsed.commercial !== false) {
    return { ok: false, reason: 'incompatible_commercial' };
  }

  if (typeof parsed.status !== 'string' || !KNOWN_STATUS_SET.has(parsed.status)) {
    return { ok: false, reason: 'unknown_status' };
  }
  const status = parsed.status as MlConnectionStatus;

  if (typeof parsed.reauthorize !== 'boolean') {
    return { ok: false, reason: 'invalid_contract' };
  }
  const reauthorize = parsed.reauthorize;

  if (reauthorize && !REAUTHORIZE_ELIGIBLE_SET.has(status)) {
    return { ok: false, reason: 'invalid_contract' };
  }

  const hasAnyRowKey = ROW_FIELD_KEYS.some((key) => parsed[key] !== undefined);
  if (!hasAnyRowKey) {
    if (status !== 'DISCONNECTED' || reauthorize) {
      return { ok: false, reason: 'invalid_contract' };
    }
    return {
      ok: true,
      summary: {
        hasRow: false,
        status: 'DISCONNECTED',
        reauthorize: false,
        commercial: false,
      },
    };
  }

  if (ROW_FIELD_KEYS.some((key) => parsed[key] === undefined)) {
    return { ok: false, reason: 'invalid_contract' };
  }

  if (parsed.provider !== 'oauthfake' || parsed.environment !== 'testing') {
    return { ok: false, reason: 'incompatible_commercial' };
  }

  if (
    typeof parsed.seller !== 'number' ||
    !Number.isSafeInteger(parsed.seller) ||
    parsed.seller < 1
  ) {
    return { ok: false, reason: 'invalid_contract' };
  }

  if (typeof parsed.scope !== 'string' || !SAFE_SCOPE_PATTERN.test(parsed.scope)) {
    return { ok: false, reason: 'invalid_contract' };
  }

  if (
    !isValidIsoUtcString(parsed.authorizedAt) ||
    !isValidIsoUtcString(parsed.expiresAt) ||
    !isValidIsoUtcString(parsed.reviewAt)
  ) {
    return { ok: false, reason: 'invalid_contract' };
  }

  if (parsed.renewedAt !== null && !isValidIsoUtcString(parsed.renewedAt)) {
    return { ok: false, reason: 'invalid_contract' };
  }

  if (parsed.endedAt !== null && !isValidIsoUtcString(parsed.endedAt)) {
    return { ok: false, reason: 'invalid_contract' };
  }

  if (parsed.error !== null && typeof parsed.error !== 'string') {
    return { ok: false, reason: 'invalid_contract' };
  }

  const authorizedMs = Date.parse(parsed.authorizedAt);
  const expiresMs = Date.parse(parsed.expiresAt);
  const reviewMs = Date.parse(parsed.reviewAt);

  if (expiresMs <= authorizedMs || reviewMs > expiresMs) {
    return { ok: false, reason: 'invalid_contract' };
  }

  if (status === 'CONNECTED' && parsed.endedAt !== null) {
    return { ok: false, reason: 'invalid_contract' };
  }

  if (status === 'DISCONNECTED' && parsed.endedAt === null) {
    return { ok: false, reason: 'invalid_contract' };
  }

  return {
    ok: true,
    summary: {
      hasRow: true,
      status,
      provider: 'oauthfake',
      environment: 'testing',
      seller: parsed.seller,
      authorizedAt: parsed.authorizedAt,
      renewedAt: parsed.renewedAt,
      expiresAt: parsed.expiresAt,
      reviewAt: parsed.reviewAt,
      scope: parsed.scope,
      error: parsed.error,
      endedAt: parsed.endedAt,
      reauthorize,
      commercial: false,
    },
  };
}

/**
 * Valida en memoria que la URL de inicio OAuth apunte exactamente al origen y ruta
 * fijos del proveedor ficticio (`http://oauthfake:8080/authorization?...`), sin
 * credenciales embebidas ni fragmentos, preservando intacta la consulta del servidor.
 */
export function validateFixedOAuthStartUrl(rawUrl: string): string | null {
  if (
    !rawUrl ||
    // eslint-disable-next-line no-control-regex
    /[\s\x00-\x1f\x7f\\]/.test(rawUrl) ||
    !rawUrl.startsWith(`${FIXED_OAUTH_START_ORIGIN}${FIXED_OAUTH_START_PATH}?`)
  ) {
    return null;
  }

  const queryStart = rawUrl.indexOf('?');
  if (queryStart <= 0 || rawUrl.slice(0, queryStart).includes('@')) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (
    parsed.protocol !== 'http:' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.origin !== FIXED_OAUTH_START_ORIGIN ||
    parsed.host !== 'oauthfake:8080' ||
    parsed.pathname !== FIXED_OAUTH_START_PATH ||
    parsed.hash !== '' ||
    parsed.search.length <= 1
  ) {
    return null;
  }

  return rawUrl;
}

/**
 * Valida la respuesta JSON de `POST /auth/mercadolibre/start`.
 * El contrato válido entrega únicamente la propiedad `url`.
 */
export function validateOAuthStartResponseText(rawText: string): MlParsedStartResult {
  if (!rawText.trim()) {
    return { ok: false, reason: 'empty' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  if (!isPlainRecord(parsed)) {
    return { ok: false, reason: 'invalid_shape' };
  }

  const keys = Object.keys(parsed);
  if (keys.length !== 1 || keys[0] !== 'url' || typeof parsed.url !== 'string') {
    return { ok: false, reason: 'invalid_shape' };
  }

  const validUrl = validateFixedOAuthStartUrl(parsed.url);
  if (!validUrl) {
    return { ok: false, reason: 'invalid_url' };
  }

  return { ok: true, url: validUrl };
}

/**
 * Sanea categorías de error mediante lista permitida explícita del servicio de custodia.
 * Nunca expone texto arbitrario ni detalles crudos del servidor.
 */
export function sanitizeErrorCategory(
  rawCategory: string | null | undefined,
): { key: string; label: string; isKnown: boolean } | null {
  if (!rawCategory) {
    return null;
  }
  const normalized = rawCategory.trim();
  if (Object.prototype.hasOwnProperty.call(ALLOWED_ERROR_CATEGORIES, normalized)) {
    return {
      key: normalized,
      label: ALLOWED_ERROR_CATEGORIES[normalized],
      isKnown: true,
    };
  }
  return {
    key: 'unclassified',
    label: 'Categoría no clasificada (omitida por seguridad)',
    isKnown: false,
  };
}

export function isHistoricalConnection(summary: MlConnectionSummary | null): boolean {
  if (!summary || !summary.hasRow) {
    return false;
  }
  return (
    summary.status === 'DISCONNECTED' ||
    summary.status === 'REVOKED' ||
    summary.endedAt !== null
  );
}

export interface MlDerivedActions {
  canRefresh: boolean;
  canAuthorize: boolean;
  authorizeLabel: 'Autorizar prueba' | 'Reautorizar prueba';
  canDisconnect: boolean;
  showDetailsGrid: boolean;
  isHistorical: boolean;
  custodyAvailable: boolean | null;
}

export function deriveConnectionCapabilities(
  summary: MlConnectionSummary | null,
  viewKind: MlViewKind,
): MlDerivedActions {
  if (
    viewKind === 'LOADING' ||
    viewKind === 'NO_VAULT' ||
    viewKind === 'UNAUTHENTICATED' ||
    viewKind === 'FORBIDDEN' ||
    viewKind === 'UNAVAILABLE' ||
    viewKind === 'UNKNOWN' ||
    !summary
  ) {
    return {
      canRefresh:
        viewKind === 'NO_VAULT' || viewKind === 'UNAVAILABLE' || viewKind === 'UNKNOWN',
      canAuthorize: false,
      authorizeLabel: 'Autorizar prueba',
      canDisconnect: false,
      showDetailsGrid: false,
      isHistorical: false,
      custodyAvailable: viewKind === 'NO_VAULT' ? false : null,
    };
  }

  const isHistorical = isHistoricalConnection(summary);
  const canAuthorizeInitial = summary.status === 'DISCONNECTED';
  const canReauthorize =
    REAUTHORIZE_ELIGIBLE_SET.has(summary.status) && summary.reauthorize === true;

  const canDisconnect =
    summary.hasRow &&
    summary.status !== 'DISCONNECTED' &&
    summary.endedAt === null;

  const canDisconnectHistoricalRevoked =
    summary.hasRow && summary.status === 'REVOKED';

  return {
    canRefresh: true,
    canAuthorize: canAuthorizeInitial || canReauthorize,
    authorizeLabel: canAuthorizeInitial ? 'Autorizar prueba' : 'Reautorizar prueba',
    canDisconnect: canDisconnect || canDisconnectHistoricalRevoked,
    showDetailsGrid: true,
    isHistorical,
    custodyAvailable: true,
  };
}

export interface MlViewPresentation {
  title: string;
  badgeLabel: string;
  tone: StatusMeta['tone'];
  description: string;
  alert: { tone: 'warning' | 'danger' | 'info'; title: string; text: string } | null;
}

export function getConnectionViewMeta(
  viewKind: MlViewKind,
  summary: MlConnectionSummary | null,
  failedActionContext: 'get' | 'start' | 'disconnect' | null = null,
): MlViewPresentation {
  switch (viewKind) {
    case 'LOADING':
      return {
        title: 'Consultando conexión…',
        badgeLabel: 'Cargando',
        tone: 'neutral',
        description:
          'Consultando el estado actual en el BFF para el perfil de pruebas.',
        alert: null,
      };
    case 'NO_VAULT':
      return {
        title: 'Custodia no disponible',
        badgeLabel: 'No disponible',
        tone: 'neutral',
        description:
          'El componente de custodia no está habilitado en este servidor. No es posible confirmar vinculación ni iniciar autorizaciones persistentes desde esta vista.',
        alert: {
          tone: 'warning',
          title: 'Sin overlay de custodia (HTTP 404)',
          text: 'Esta respuesta no equivale a una cuenta desconectada. Aunque un flujo de inicio/retorno sin custodia descarte credenciales, la pantalla no ofrecerá autorización hasta habilitar la custodia.',
        },
      };
    case 'UNAUTHENTICATED':
      return {
        title: 'Sesión administrativa requerida',
        badgeLabel: 'Sesión expirada',
        tone: 'neutral',
        description:
          'Tu sesión administrativa no está vigente o fue revocada. Se limpiaron los datos previos de la vista.',
        alert: {
          tone: 'warning',
          title: 'Autenticación requerida (HTTP 401)',
          text: 'Inicia sesión nuevamente desde el acceso administrativo para consultar o gestionar la integración de prueba.',
        },
      };
    case 'FORBIDDEN':
      return {
        title: 'Acceso no autorizado',
        badgeLabel: 'Restringido',
        tone: 'danger',
        description:
          'Esta operación fue rechazada para la sesión, rol u origen actuales.',
        alert: {
          tone: 'danger',
          title: 'Operación denegada (HTTP 403)',
          text: 'Las acciones sobre esta integración permanecen deshabilitadas para el perfil u origen actuales.',
        },
      };
    case 'UNAVAILABLE':
      return {
        title: 'No se pudo consultar la conexión',
        badgeLabel: 'No verificada',
        tone: 'warning',
        description:
          failedActionContext === 'disconnect'
            ? 'No fue posible confirmar si la desvinculación local se completó debido a un fallo del servicio o transporte.'
            : failedActionContext === 'start'
              ? 'No se recibió confirmación del inicio de autorización de prueba.'
              : 'El servicio no está disponible o falló la comunicación temporalmente. No se muestran datos obsoletos.',
        alert: {
          tone: 'warning',
          title: 'Consulta requerida antes de reintentar',
          text:
            failedActionContext === 'disconnect' || failedActionContext === 'start'
              ? 'Usa «Actualizar estado» (solo lectura GET) para verificar la situación real en custodia antes de decidir otra acción. No se repiten solicitudes automáticamente.'
              : 'Pulsa «Actualizar estado» cuando el servicio esté disponible para obtener el resumen actual.',
        },
      };
    case 'UNKNOWN':
      return {
        title: 'Respuesta no verificable',
        badgeLabel: 'No verificado',
        tone: 'warning',
        description:
          'La respuesta recibida no coincide con el contrato esperado o reportó una naturaleza incompatible.',
        alert: {
          tone: 'danger',
          title: 'Contrato no verificable · mutaciones bloqueadas',
          text: 'Por seguridad no se representa ninguna cuenta vinculada y las acciones permanecen bloqueadas hasta obtener un resumen GET válido.',
        },
      };
    case 'DISCONNECTED': {
      const historical = isHistoricalConnection(summary);
      return {
        title: 'Sin cuenta vinculada',
        badgeLabel: 'Desconectada',
        tone: 'neutral',
        description: historical
          ? 'La autorización de prueba anterior se desvinculó localmente. Las fechas conservadas son solo referencia histórica y no acreditan una conexión activa.'
          : 'No hay autorización de prueba almacenada. La custodia está disponible si deseas iniciar una autorización ficticia.',
        alert: null,
      };
    }
    case 'CONNECTED':
      return {
        title: 'Cuenta de prueba vinculada',
        badgeLabel: 'Conectada · Ficticia',
        tone: 'success',
        description:
          'La autorización de prueba está almacenada en custodia ficticia. No permite operar en Mercado Libre real ni vincula una cuenta comercial.',
        alert: null,
      };
    case 'REFRESH_REQUIRED':
      return {
        title: 'Renovación pendiente',
        badgeLabel: 'Pendiente',
        tone: 'warning',
        description:
          'La revisión programada ya venció al momento de la consulta. Espera al proceso automático de renovación en segundo plano.',
        alert: null,
      };
    case 'REFRESHING':
      return {
        title: 'Renovando credenciales',
        badgeLabel: 'En proceso',
        tone: 'info',
        description:
          'Existe un intento de renovación reservado actualmente. No inicies una renovación adicional.',
        alert: {
          tone: 'info',
          title: 'Renovación en curso',
          text: 'Puedes consultar nuevamente en unos segundos con «Actualizar estado». Si decides desvincular ahora, se invalidará el trabajo en curso y las credenciales locales.',
        },
      };
    case 'REFRESH_UNCERTAIN':
      return {
        title: 'Renovación incierta',
        badgeLabel: 'Requiere atención',
        tone: 'warning',
        description:
          'El resultado del último intercambio automático fue incierto. El servicio no repetirá automáticamente esta versión de credenciales.',
        alert: {
          tone: 'warning',
          title: 'Acción recomendada',
          text: summary?.reauthorize
            ? 'Inicia una nueva autorización de prueba o desvincula localmente si deseas descartar el registro. No existe renovación manual.'
            : 'Consulta el diagnóstico saneado o realiza la baja local si deseas limpiar el registro.',
        },
      };
    case 'REAUTHORIZATION_REQUIRED':
      return {
        title: 'Requiere nueva autorización',
        badgeLabel: 'Reautorizar',
        tone: 'warning',
        description:
          'Las credenciales ficticias actuales ya no son utilizables. Un error invalid_grant no constituye por sí solo prueba de revocación definitiva.',
        alert: {
          tone: 'warning',
          title: 'Acción recomendada',
          text: summary?.reauthorize
            ? 'Consulta la categoría saneada en Diagnóstico e inicia una nueva autorización de prueba o desvincula localmente.'
            : 'Consulta la categoría saneada en Diagnóstico o realiza la baja local si deseas limpiar el registro.',
        },
      };
    case 'REVOKED':
      return {
        title: 'Autorización revocada en simulación',
        badgeLabel: 'Revocada',
        tone: 'danger',
        description:
          'El emisor ficticio confirmó explícitamente la revocación. Se limpiaron las credenciales locales cifradas.',
        alert: {
          tone: 'danger',
          title: 'Autorización finalizada en el proveedor ficticio',
          text: summary?.reauthorize
            ? 'Puedes iniciar una nueva autorización ficticia cuando corresponda o registrar la baja local de los datos restantes.'
            : 'Puedes registrar la baja local de los datos restantes en custodia.',
        },
      };
    case 'DISABLED':
      return {
        title: 'Integración deshabilitada',
        badgeLabel: 'Deshabilitada',
        tone: 'neutral',
        description:
          'El cliente o la configuración de prueba fue rechazada. No se ofrecerá autorización hasta corregir la configuración técnica.',
        alert: {
          tone: 'warning',
          title: 'Configuración técnica requerida',
          text: 'Revisa los parámetros del perfil de testing antes de intentar autorizar nuevamente. Si ya existe una fila local, puedes ejecutar la baja local.',
        },
      };
    case 'ERROR':
      return {
        title: 'Requiere atención técnica',
        badgeLabel: 'Error técnico',
        tone: 'danger',
        description:
          'Se detectó un bloqueo técnico al operar con las credenciales en custodia. No se ofrece autorización por defecto.',
        alert: {
          tone: 'danger',
          title: 'Revisión técnica necesaria',
          text: 'Consulta la categoría saneada en Diagnóstico. Si existe una fila local, puedes desvincularla localmente mientras se corrige el bloqueo.',
        },
      };
  }
}

export function formatIntegrationDate(
  isoUtc: string | null | undefined,
  nullText: string,
): string {
  if (isoUtc === null) {
    return nullText;
  }
  if (isoUtc === undefined) {
    return 'Sin registro';
  }
  return formatMexicoDateTime(isoUtc, 'Fecha inválida');
}

export type CommercialQuarantineState =
  | 'DESHABILITADO'
  | 'PREPARACION'
  | 'AUTORIZACION_PUNTUAL'
  | 'CUENTA_EN_CUARENTENA'
  | 'IDENTIDAD_VALIDADA'
  | 'ERROR'
  | 'REVOCACION';

export interface CommercialQuarantinePresentation {
  state: CommercialQuarantineState;
  title: string;
  badgeLabel: string;
  tone: StatusMeta['tone'];
  description: string;
  commerciallyActive: false;
  connectEnabled: false;
}

/**
 * Presentación saneada de estados de cuarentena comercial (F10.2B.2A).
 * Nunca expone tokens ni muestra una autorización en cuarentena como activa comercialmente.
 */
export function getCommercialQuarantinePresentation(input: {
  stopped: boolean;
  mode: string;
  flowStatus?:
    | 'pending'
    | 'returned'
    | 'exchanging'
    | 'held'
    | 'rejected'
    | 'uncertain'
    | 'revoked'
    | null;
  identityValidated?: boolean;
  reason?: string | null;
}): CommercialQuarantinePresentation {
  if (input.stopped || input.mode === 'DESHABILITADO') {
    return {
      state: 'DESHABILITADO',
      title: 'Integración deshabilitada',
      badgeLabel: input.stopped ? 'Corte STOP activo' : 'Deshabilitada',
      tone: 'danger',
      description: input.stopped
        ? 'Corte de emergencia STOP activo. Egreso, OAuth y vinculación comercial bloqueados.'
        : 'La integración comercial permanece deshabilitada.',
      commerciallyActive: false,
      connectEnabled: false,
    };
  }
  if (!input.flowStatus) {
    return {
      state: 'PREPARACION',
      title: 'Preparación',
      badgeLabel: 'Preparación privada',
      tone: 'neutral',
      description:
        'Entorno comercial en preparación sin autorización vinculada. Botón de conexión real deshabilitado.',
      commerciallyActive: false,
      connectEnabled: false,
    };
  }
  if (
    input.flowStatus === 'pending' ||
    input.flowStatus === 'returned' ||
    input.flowStatus === 'exchanging'
  ) {
    return {
      state: 'AUTORIZACION_PUNTUAL',
      title: 'Autorización puntual',
      badgeLabel: 'En curso',
      tone: 'info',
      description:
        'Flujo puntual de autorización en cuarentena. No habilita consultas ni operaciones comerciales.',
      commerciallyActive: false,
      connectEnabled: false,
    };
  }
  if (input.flowStatus === 'held') {
    if (input.identityValidated) {
      return {
        state: 'IDENTIDAD_VALIDADA',
        title: 'Identidad validada',
        badgeLabel: 'En cuarentena · Identidad validada',
        tone: 'warning',
        description:
          'Identidad validada contra el vendedor esperado; tokens custodiados en cuarentena sin conexión comercial activa.',
        commerciallyActive: false,
        connectEnabled: false,
      };
    }
    return {
      state: 'CUENTA_EN_CUARENTENA',
      title: 'Cuenta en cuarentena',
      badgeLabel: 'En cuarentena',
      tone: 'warning',
      description:
        'Credenciales almacenadas en cuarentena; sin conexión comercial activa ni permisos de lectura.',
      commerciallyActive: false,
      connectEnabled: false,
    };
  }
  if (input.flowStatus === 'revoked') {
    return {
      state: 'REVOCACION',
      title: 'Revocación',
      badgeLabel: 'Revocada',
      tone: 'danger',
      description:
        'La autorización en cuarentena fue revocada y se eliminaron los tokens cifrados.',
      commerciallyActive: false,
      connectEnabled: false,
    };
  }
  const safeReason = sanitizeErrorCategory(input.reason);
  return {
    state: 'ERROR',
    title: 'Error',
    badgeLabel: 'Rechazada / Incierta',
    tone: 'danger',
    description: safeReason
      ? `Autorización bloqueada: ${safeReason.label}.`
      : 'Autorización rechazada o con intercambio incierto sin reintento automático.',
    commerciallyActive: false,
    connectEnabled: false,
  };
}

export interface MlApiConsumptionEntry {
  operation: string;
  method: 'GET' | 'POST';
  normalizedPath: string;
  at: string;
  durationMs: number;
  httpStatus: number | null;
  blockReason: string | null;
  component: string;
  correlationId: string;
  attempt: number;
  outcome: 'allowed' | 'blocked';
}

export interface MlApiConsumptionSummary {
  total: number;
  allowed: number;
  blocked: number;
  entries: MlApiConsumptionEntry[];
}

const ALLOWED_AUDIT_KEYS = new Set<string>([
  'operation',
  'method',
  'normalizedPath',
  'at',
  'durationMs',
  'httpStatus',
  'blockReason',
  'component',
  'correlationId',
  'attempt',
]);

/**
 * Valida y sanea un registro individual para el futuro monitor de consumo API
 * dentro de `/integracion/mercadolibre`, rechazando rutas con query string o secretos.
 */
export function parseApiConsumptionEntry(raw: unknown): MlApiConsumptionEntry | null {
  if (!isPlainRecord(raw)) return null;
  if (Object.keys(raw).some((k) => !ALLOWED_AUDIT_KEYS.has(k))) return null;
  if (
    typeof raw.operation !== 'string' ||
    !/^[a-z0-9_/-]{1,64}$/i.test(raw.operation) ||
    (raw.method !== 'GET' && raw.method !== 'POST') ||
    typeof raw.normalizedPath !== 'string' ||
    !raw.normalizedPath.startsWith('/') ||
    raw.normalizedPath.includes('?') ||
    raw.normalizedPath.length > 128 ||
    !isValidIsoUtcString(raw.at) ||
    typeof raw.durationMs !== 'number' ||
    !Number.isFinite(raw.durationMs) ||
    raw.durationMs < 0 ||
    typeof raw.component !== 'string' ||
    !/^[a-z0-9_-]{1,32}$/i.test(raw.component) ||
    typeof raw.correlationId !== 'string' ||
    !/^[a-z0-9_-]{1,64}$/i.test(raw.correlationId) ||
    typeof raw.attempt !== 'number' ||
    !Number.isInteger(raw.attempt) ||
    raw.attempt < 1
  ) {
    return null;
  }
  const httpStatus =
    raw.httpStatus === null
      ? null
      : typeof raw.httpStatus === 'number' &&
          Number.isInteger(raw.httpStatus) &&
          raw.httpStatus >= 100 &&
          raw.httpStatus <= 599
        ? raw.httpStatus
        : undefined;
  if (httpStatus === undefined) return null;
  const blockReason =
    raw.blockReason === null
      ? null
      : typeof raw.blockReason === 'string' && /^[a-z0-9_-]{1,64}$/i.test(raw.blockReason)
        ? raw.blockReason
        : undefined;
  if (blockReason === undefined) return null;

  return {
    operation: raw.operation,
    method: raw.method,
    normalizedPath: raw.normalizedPath,
    at: raw.at,
    durationMs: Math.round(raw.durationMs),
    httpStatus,
    blockReason,
    component: raw.component,
    correlationId: raw.correlationId,
    attempt: raw.attempt,
    outcome: blockReason === null && httpStatus !== null ? 'allowed' : 'blocked',
  };
}

export function summarizeApiConsumption(items: readonly unknown[]): MlApiConsumptionSummary {
  const entries: MlApiConsumptionEntry[] = [];
  for (const item of items) {
    const parsed = parseApiConsumptionEntry(item);
    if (parsed) entries.push(parsed);
  }
  const allowed = entries.filter((e) => e.outcome === 'allowed').length;
  return {
    total: entries.length,
    allowed,
    blocked: entries.length - allowed,
    entries,
  };
}
