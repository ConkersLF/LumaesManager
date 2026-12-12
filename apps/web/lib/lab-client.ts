import { sessionHeaders } from './admin-session';
import { apiOrigin, labEnabled, requireOperation, localResources } from '@lumaes/config';
import type { Readiness } from '@lumaes/contracts';
import type {
  DispatchFilter,
  InstructionStatus,
  LabDashboardSummary,
  LabDataSource,
  LabEnvelope,
  LabFetchError,
  LabListingRule,
  LabOrderDetail,
  LabOrdersPage,
  LabOrderSummary,
  LabScenarioCatalogItem,
  LabScenarioRun,
  OrderQueueFilter,
  OrdersViewQueue,
} from './contracts';
import {
  buildLocalPreviewRun,
  computeDemoDashboardSummary,
  DEMO_REFERENCE_CLOCK,
  getDemoOrderDetail,
  LAB_SCENARIO_CATALOG,
  type OrdersQueryParams,
  queryDemoOrders,
} from './demo-data';
import { compareOrdersPriority } from './format';

export function currentAppEnv(
  env: Record<string, string | undefined> = process.env,
): string {
  return env.APP_ENV ?? 'unknown';
}

export function isLabAuthorizedEnv(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return labEnabled(env);
}

function apiBaseUrl(env: Record<string, string | undefined> = process.env): string {
  requireOperation('lab', env);
  return apiOrigin;
}

export async function fetchApiReadiness(): Promise<Readiness | undefined> {
  try {
    localResources();
    const response = await fetch(`${apiOrigin}/health/ready`, {
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(3500),
    });
    if (response.ok) {
      return (await response.json()) as Readiness;
    }
  } catch {
    /* Mostrar el estado degradado mientras se recupera la API. */
  }
  return undefined;
}

type ApiTryResult<T> =
  | { kind: 'ok'; data: T; requestId: string | null }
  | { kind: 'not_implemented'; requestId: string | null }
  | { kind: 'error'; error: LabFetchError };

async function tryLabApiGet<T>(
  path: string,
  fetchImpl: typeof fetch = fetch,
  env: Record<string, string | undefined> = process.env,
): Promise<ApiTryResult<T>> {
  let response: Response;
  try {
    response = await fetchImpl(`${apiBaseUrl(env)}/api/v1/lab${path}`, {
      headers: await sessionHeaders(),
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    return {
      kind: 'error',
      error: {
        message: 'No se pudo conectar con la API del taller.',
        statusCode: 503,
        requestId: null,
        lastUpdatedAt: DEMO_REFERENCE_CLOCK,
      },
    };
  }

  const requestId = response.headers.get('x-request-id');

  if (response.status === 404 && env.LAB_LOCAL_PREVIEW === 'true') {
    return { kind: 'not_implemented', requestId };
  }
  if (!response.ok) {
    return {
      kind: 'error',
      error: {
        message: 'La API devolvió un error temporal al consultar pedidos.',
        statusCode: response.status,
        requestId,
        lastUpdatedAt: DEMO_REFERENCE_CLOCK,
      },
    };
  }

  const data = (await response.json()) as T;
  return { kind: 'ok', data, requestId };
}

export async function loadLabSummary(options?: {
  simulateState?: string;
}): Promise<{ ok: true; result: LabEnvelope<LabDashboardSummary> } | { ok: false; error: LabFetchError }> {
  if (options?.simulateState === 'error') {
    return {
      ok: false,
      error: {
        message: 'Error simulado de conexión con la API de lectura.',
        statusCode: 503,
        requestId: null,
        lastUpdatedAt: DEMO_REFERENCE_CLOCK,
      },
    };
  }

  const remote = await tryLabApiGet<LabDashboardSummary>('/dashboard/summary');
  if (remote.kind === 'ok') {
    return {
      ok: true,
      result: { data: remote.data, source: 'api', requestId: remote.requestId },
    };
  }

  // Si la API respondió 404 (endpoint F4 aún no publicado) o está desconectada sin error forzado,
  // usar proyección determinista de demostración cuando el endpoint no existe todavía.
  if (remote.kind === 'not_implemented') {
    return {
      ok: true,
      result: {
        data: computeDemoDashboardSummary(),
        source: 'demo-projection',
        requestId: remote.requestId,
      },
    };
  }

  return { ok: false, error: remote.error };
}

export interface LabOrdersQueryParams extends Omit<OrdersQueryParams, 'queue'> {
  queue?: OrdersViewQueue;
  dispatch?: DispatchFilter;
  instructionStatus?: InstructionStatus | '';
  simulateState?: string;
}

function matchesDispatchFilter(
  order: LabOrderSummary,
  dispatch: DispatchFilter,
): boolean {
  switch (dispatch) {
    case 'all':
      return true;
    case 'urgent':
      return (
        order.shipping.deadlineStatus === 'overdue' ||
        order.shipping.deadlineStatus === 'near_deadline'
      );
    case 'overdue':
      return order.shipping.deadlineStatus === 'overdue';
    case 'near_deadline':
      return order.shipping.deadlineStatus === 'near_deadline';
    case 'on_time':
      return order.shipping.deadlineStatus === 'on_time';
    case 'unknown':
      return order.shipping.deadlineStatus === 'unknown';
  }
}

function encodeComposedCursor(lastId: string): string {
  return Buffer.from(JSON.stringify({ id: lastId }), 'utf8').toString('base64url');
}

function decodeComposedCursor(cursor: string | undefined): string | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    ) as { id?: unknown };
    return typeof parsed.id === 'string' ? parsed.id : null;
  } catch {
    return null;
  }
}

async function fetchSingleBackendOrdersPage(
  params: OrdersQueryParams,
  fetchImpl: typeof fetch,
  env: Record<string, string | undefined>,
): Promise<{ ok: true; result: LabEnvelope<LabOrdersPage> } | { ok: false; error: LabFetchError }> {
  const search = new URLSearchParams();
  if (params.queue && params.queue !== 'all') search.set('queue', params.queue);
  if (params.q) search.set('q', params.q);
  if (params.paymentStatus) search.set('paymentStatus', params.paymentStatus);
  if (params.personalized !== undefined) {
    search.set('personalized', String(params.personalized));
  }
  if (params.cursor) search.set('cursor', params.cursor);
  if (params.limit) search.set('limit', String(params.limit));
  const suffix = search.toString() ? `?${search.toString()}` : '';

  const remote = await tryLabApiGet<LabOrdersPage>(`/orders${suffix}`, fetchImpl, env);
  if (remote.kind === 'ok') {
    return {
      ok: true,
      result: { data: remote.data, source: 'api', requestId: remote.requestId },
    };
  }

  if (remote.kind === 'not_implemented') {
    return {
      ok: true,
      result: {
        data: queryDemoOrders(params),
        source: 'demo-projection',
        requestId: remote.requestId,
      },
    };
  }

  return { ok: false, error: remote.error };
}

async function collectAllOrdersForQueue(
  queue: OrderQueueFilter,
  baseParams: Pick<OrdersQueryParams, 'q' | 'paymentStatus' | 'personalized'>,
  fetchImpl: typeof fetch,
  env: Record<string, string | undefined>,
): Promise<
  | {
      ok: true;
      items: LabOrderSummary[];
      source: LabDataSource;
      requestId: string | null;
      generatedAt: string;
    }
  | { ok: false; error: LabFetchError }
> {
  const collected: LabOrderSummary[] = [];
  let cursor: string | undefined;
  let source: LabDataSource = 'api';
  let requestId: string | null = null;
  let generatedAt = DEMO_REFERENCE_CLOCK;

  for (let page = 0; page < 20; page++) {
    const res = await fetchSingleBackendOrdersPage(
      { ...baseParams, queue, cursor, limit: 50 },
      fetchImpl,
      env,
    );
    if (!res.ok) return res;

    source = res.result.source;
    requestId = res.result.requestId ?? requestId;
    generatedAt = res.result.data.generatedAt;
    collected.push(...res.result.data.items);

    if (!res.result.data.nextCursor || res.result.data.items.length === 0) {
      break;
    }
    cursor = res.result.data.nextCursor;
  }

  return { ok: true, items: collected, source, requestId, generatedAt };
}

export async function loadLabOrders(
  params: LabOrdersQueryParams,
  fetchImpl: typeof fetch = fetch,
  env: Record<string, string | undefined> = process.env,
): Promise<{ ok: true; result: LabEnvelope<LabOrdersPage> } | { ok: false; error: LabFetchError }> {
  if (params.simulateState === 'error') {
    return {
      ok: false,
      error: {
        message: 'No se pudieron cargar los pedidos por fallo simulado de red.',
        statusCode: 503,
        requestId: null,
        lastUpdatedAt: DEMO_REFERENCE_CLOCK,
      },
    };
  }
  if (params.simulateState === 'empty') {
    return {
      ok: true,
      result: {
        data: { items: [], nextCursor: null, generatedAt: DEMO_REFERENCE_CLOCK },
        source: 'demo-projection',
        requestId: null,
      },
    };
  }

  const queue: OrdersViewQueue = params.queue ?? 'all';
  const dispatch: DispatchFilter = params.dispatch ?? 'all';
  const instructionStatus = params.instructionStatus ?? '';
  const limit = Math.min(Math.max(Number(params.limit ?? 20) || 20, 1), 50);

  if (!instructionStatus) {
    if (queue !== 'urgent' && dispatch === 'all') {
      return fetchSingleBackendOrdersPage(
        { ...params, queue, limit },
        fetchImpl,
        env,
      );
    }
    if (
      queue === 'all' &&
      (dispatch === 'overdue' || dispatch === 'near_deadline')
    ) {
      return fetchSingleBackendOrdersPage(
        { ...params, queue: dispatch, limit },
        fetchImpl,
        env,
      );
    }
  }

  let targetQueues: OrderQueueFilter[];
  if (queue === 'urgent') {
    if (dispatch === 'overdue') {
      targetQueues = ['overdue'];
    } else if (dispatch === 'near_deadline') {
      targetQueues = ['near_deadline'];
    } else if (dispatch === 'on_time' || dispatch === 'unknown') {
      return {
        ok: true,
        result: {
          data: { items: [], nextCursor: null, generatedAt: DEMO_REFERENCE_CLOCK },
          source: 'api',
          requestId: null,
        },
      };
    } else {
      targetQueues = ['overdue', 'near_deadline'];
    }
  } else {
    targetQueues = [queue];
  }

  const baseParams: Pick<OrdersQueryParams, 'q' | 'paymentStatus' | 'personalized'> = {
    q: params.q,
    paymentStatus: params.paymentStatus,
    personalized: params.personalized,
  };

  const queueResults = await Promise.all(
    targetQueues.map((q) => collectAllOrdersForQueue(q, baseParams, fetchImpl, env)),
  );

  for (const res of queueResults) {
    if (!res.ok) return res;
  }

  const deduped = new Map<string, LabOrderSummary>();
  let source: LabDataSource = 'api';
  let requestId: string | null = null;
  let generatedAt = DEMO_REFERENCE_CLOCK;

  for (const res of queueResults) {
    if (!res.ok) continue;
    source = res.source;
    requestId = res.requestId ?? requestId;
    generatedAt = res.generatedAt;
    for (const order of res.items) {
      if (!deduped.has(order.id)) {
        deduped.set(order.id, order);
      }
    }
  }

  const filtered = Array.from(deduped.values())
    .filter((order) => {
      if (!matchesDispatchFilter(order, dispatch)) return false;
      if (instructionStatus && order.instructionStatus !== instructionStatus) {
        return false;
      }
      return true;
    })
    .sort(compareOrdersPriority);

  const afterId = decodeComposedCursor(params.cursor);
  let startIndex = 0;
  if (afterId) {
    const idx = filtered.findIndex((item) => item.id === afterId);
    if (idx >= 0) startIndex = idx + 1;
  }

  const slice = filtered.slice(startIndex, startIndex + limit);
  const hasMore = startIndex + limit < filtered.length;
  const lastItem = slice.at(-1);

  return {
    ok: true,
    result: {
      data: {
        items: slice,
        nextCursor: hasMore && lastItem ? encodeComposedCursor(lastItem.id) : null,
        generatedAt,
      },
      source,
      requestId,
    },
  };
}

export async function loadLabOrderDetail(
  id: string,
): Promise<
  | { ok: true; result: LabEnvelope<LabOrderDetail> }
  | { ok: false; notFound: true; error: LabFetchError }
  | { ok: false; notFound: false; error: LabFetchError }
> {
  const remote = await tryLabApiGet<LabOrderDetail>(`/orders/${encodeURIComponent(id)}`);
  if (remote.kind === 'ok') {
    return {
      ok: true,
      result: { data: remote.data, source: 'api', requestId: remote.requestId },
    };
  }

  // En proyección demo local, un ID inexistente sigue devolviendo 404 real.
  if (remote.kind === 'not_implemented') {
    const local = getDemoOrderDetail(id);
    if (!local) {
      return {
        ok: false,
        notFound: true,
        error: {
          message: 'Pedido de demostración no encontrado.',
          statusCode: 404,
          requestId: remote.requestId,
          lastUpdatedAt: DEMO_REFERENCE_CLOCK,
        },
      };
    }
    return {
      ok: true,
      result: {
        data: local,
        source: 'demo-projection',
        requestId: remote.requestId,
      },
    };
  }

  return { ok: false, notFound: remote.error.statusCode === 404, error: remote.error };
}

export async function loadLabCatalog(): Promise<
  LabEnvelope<readonly LabScenarioCatalogItem[]>
> {
  const remote = await tryLabApiGet<LabScenarioCatalogItem[]>('/scenarios');
  if (remote.kind === 'ok') {
    return { data: remote.data, source: 'api', requestId: remote.requestId };
  }
  return {
    data: labEnabled() && process.env.LAB_LOCAL_PREVIEW === 'true' ? LAB_SCENARIO_CATALOG : [],
    source: 'demo-projection',
    requestId: remote.kind === 'error' ? remote.error.requestId : remote.requestId,
  };
}

export async function loadLabListingRules(): Promise<
  { ok: true; result: LabEnvelope<LabListingRule[]> } | { ok: false; error: LabFetchError }
> {
  const remote = await tryLabApiGet<LabListingRule[]>('/listing-rules');
  if (remote.kind === 'ok') {
    return {
      ok: true,
      result: { data: remote.data, source: 'api', requestId: remote.requestId },
    };
  }
  if (remote.kind === 'not_implemented') {
    return {
      ok: true,
      result: { data: [], source: 'demo-projection', requestId: remote.requestId },
    };
  }
  return { ok: false, error: remote.error };
}

const VALID_GUIDE_ID = /^[a-z0-9-]{1,80}$/;

export async function fetchLabGuideBytes(
  id: string,
  fetchImpl: typeof fetch = fetch,
  env: Record<string, string | undefined> = process.env,
): Promise<{
  status: number;
  contentType: string;
  body: ArrayBuffer;
  requestId: string | null;
}> {
  if (!VALID_GUIDE_ID.test(id)) {
    return {
      status: 404,
      contentType: 'application/json; charset=utf-8',
      body: new TextEncoder().encode(
        JSON.stringify({ message: 'Identificador de guía inválido.' }),
      ).buffer,
      requestId: null,
    };
  }

  let response: Response;
  try {
    response = await fetchImpl(
      `${apiBaseUrl(env)}/api/v1/lab/guides/${encodeURIComponent(id)}`,
      {
        headers: await sessionHeaders(),
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch {
    return {
      status: 503,
      contentType: 'application/json; charset=utf-8',
      body: new TextEncoder().encode(
        JSON.stringify({ message: 'No se pudo obtener la guía desde la API.' }),
      ).buffer,
      requestId: null,
    };
  }

  const requestId = response.headers.get('x-request-id');
  const contentType =
    response.headers.get('content-type') ??
    (response.ok ? 'image/png' : 'application/json; charset=utf-8');
  const body = await response.arrayBuffer();
  return {
    status: response.status,
    contentType,
    body,
    requestId,
  };
}

export interface LabUploadGuideResult {
  status: number;
  data?: { id: string; guidePath: string };
  errorMessage?: string;
  requestId: string | null;
}

export async function uploadLabGuidePng(
  bytes: Uint8Array,
  fetchImpl: typeof fetch = fetch,
  env: Record<string, string | undefined> = process.env,
): Promise<LabUploadGuideResult> {
  const base = apiBaseUrl(env);
  let response: Response;
  try {
    response = await fetchImpl(`${base}/api/v1/lab/guides`, {
      method: 'POST',
      redirect: 'error',
      headers: {
        ...await sessionHeaders(), 'x-lumaes-action':'1',
        'content-type': 'image/png',
        'x-lab-key': base === 'http://api:3001' ? env.SIM_KEY ?? '' : '',
      },
      body: new Uint8Array(bytes),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return {
      status: 503,
      errorMessage: 'No se pudo conectar con la API para subir la guía PNG.',
      requestId: null,
    };
  }

  const requestId = response.headers.get('x-request-id');
  if (!response.ok) {
    const errorMessage =
      response.status === 403
        ? 'No autorizado para subir guías en este ambiente (403).'
        : response.status === 400 || response.status === 413
          ? 'La imagen PNG fue rechazada (verifica formato PNG, 512 KiB y 8 millones de píxeles).'
          : 'Error al guardar la guía PNG en el servidor.';
    return { status: response.status, errorMessage, requestId };
  }

  const data = (await response.json()) as { id: string; guidePath: string };
  return { status: response.status, data, requestId };
}

export interface LabCreateRuleResult {
  status: number;
  data?: LabListingRule;
  errorMessage?: string;
  requestId: string | null;
}

export async function createLabListingRule(
  rule: LabListingRule,
  fetchImpl: typeof fetch = fetch,
  env: Record<string, string | undefined> = process.env,
): Promise<LabCreateRuleResult> {
  const base = apiBaseUrl(env);
  let response: Response;
  try {
    response = await fetchImpl(`${base}/api/v1/lab/listing-rules`, {
      method: 'POST',
      redirect: 'error',
      headers: {
        ...await sessionHeaders(), 'x-lumaes-action':'1',
        'content-type': 'application/json',
        'x-lab-key': base === 'http://api:3001' ? env.SIM_KEY ?? '' : '',
      },
      body: JSON.stringify(rule),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return {
      status: 503,
      errorMessage: 'No se pudo conectar con la API para guardar la regla.',
      requestId: null,
    };
  }

  const requestId = response.headers.get('x-request-id');
  if (!response.ok) {
    const errorMessage =
      response.status === 409
        ? `La publicación «${rule.id}» ya tiene una regla registrada. Cambia el ID para crear una nueva.`
        : response.status === 403
          ? 'No autorizado para crear reglas en este ambiente (403).'
          : response.status === 400
            ? 'La regla es inválida o referencia una guía inexistente (400).'
            : 'No se pudo guardar la regla en el servidor.';
    return { status: response.status, errorMessage, requestId };
  }

  const data = (await response.json()) as LabListingRule;
  return { status: response.status, data, requestId };
}

export async function triggerLabScenarioRun(
  scenarioId: string,
  sequenceNumber: number,
): Promise<{ ok: true; run: LabScenarioRun; requestId: string | null } | { ok: false; error: LabFetchError }> {
  if (!LAB_SCENARIO_CATALOG.some((s) => s.id === scenarioId)) {
    return {
      ok: false,
      error: {
        message: 'Escenario fuera del catálogo permitido.',
        statusCode: 400,
        requestId: null,
        lastUpdatedAt: null,
      },
    };
  }

  try {
    const response = await fetch(`${apiBaseUrl()}/api/v1/lab/runs`, {
      method: 'POST',
      redirect: 'error',
      headers: { ...await sessionHeaders(), 'x-lumaes-action':'1', 'content-type': 'application/json', 'x-lab-key': apiBaseUrl() === 'http://api:3001' ? process.env.SIM_KEY ?? '' : '' },
      body: JSON.stringify({ scenarioId }),
      cache: 'no-store',
      signal: AbortSignal.timeout(35000),
    });
    const requestId = response.headers.get('x-request-id');

    if (response.ok) {
      const payload = (await response.json()) as LabScenarioRun;
      return { ok: true, run: { ...payload, source: 'api' }, requestId };
    }
    if (response.status !== 404 || process.env.LAB_LOCAL_PREVIEW !== 'true') {
      return {
        ok: false,
        error: {
          message: 'El controlador del laboratorio rechazó la ejecución.',
          statusCode: response.status,
          requestId,
          lastUpdatedAt: DEMO_REFERENCE_CLOCK,
        },
      };
    }
  } catch {
    return {
      ok: false,
      error: {
        message: 'No se pudo contactar la API para ejecutar la corrida.',
        statusCode: 503,
        requestId: null,
        lastUpdatedAt: DEMO_REFERENCE_CLOCK,
      },
    };
  }

  const localRun = buildLocalPreviewRun(scenarioId, sequenceNumber);
  if (!localRun) {
    return {
      ok: false,
      error: {
        message: 'Escenario no encontrado.',
        statusCode: 404,
        requestId: null,
        lastUpdatedAt: null,
      },
    };
  }
  return { ok: true, run: localRun, requestId: null };
}

export async function triggerWiremockGlobalReset(): Promise<{
  ok: boolean;
  mode: 'api' | 'local-preview';
  message: string;
  requestId: string | null;
}> {
  try {
    requireOperation('reset');
    const response = await fetch(`${apiBaseUrl()}/api/v1/lab/reset`, {
      method: 'POST',
      redirect: 'error',
      headers: { ...await sessionHeaders(), 'x-lumaes-action':'1', 'content-type': 'application/json', 'x-lab-key': apiBaseUrl() === 'http://api:3001' ? process.env.SIM_KEY ?? '' : '' },
      body: JSON.stringify({ scope: 'wiremock', confirm: true }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    const requestId = response.headers.get('x-request-id');
    if (response.ok) {
      return {
        ok: true,
        mode: 'api',
        message:
          'WireMock restablecido por el servidor; los recibos de PostgreSQL se conservaron.',
        requestId,
      };
    }
    if (response.status === 404 && process.env.LAB_LOCAL_PREVIEW === 'true') {
      return {
        ok: true,
        mode: 'local-preview',
        message:
          'Historial de corridas de la vista previa reiniciado en interfaz. El controlador /api/v1/lab/reset aún no está activo en la API.',
        requestId,
      };
    }
    return {
      ok: false,
      mode: 'api',
      message: 'No se pudo restablecer WireMock desde la API.',
      requestId,
    };
  } catch {
    return {
      ok: false,
      mode: 'api',
      message: 'Error de conexión al intentar restablecer el laboratorio.',
      requestId: null,
    };
  }
}
