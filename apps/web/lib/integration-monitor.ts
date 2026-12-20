import { readIntegration, type IntegrationSnapshot } from '@lumaes/contracts';
import {
  executeAdminSalesGet,
  formatDecimalAmountString,
  sanitizeDisplayToken,
  type ContractSalesError,
} from './contract-sales';
import type { StatusMeta } from './format';

export type IntegrationMonitorTab = 'connection' | 'monitor' | 'automations' | 'apiUsage';

export type FetchIntegrationSnapshotResult =
  | { ok: true; data: IntegrationSnapshot }
  | { ok: false; error: ContractSalesError }
  | { ok: false; aborted: true };

export const DOCUMENTED_OBLIGATION_STATUSES = [
  { status: 'PENDING', label: 'Pendientes' },
  { status: 'LEASED', label: 'Reservadas' },
  { status: 'DONE', label: 'Finalizadas' },
  { status: 'FAILED', label: 'Fallidas' },
  { status: 'STALE', label: 'Obsoletas' },
  { status: 'REVIEW', label: 'En revisión' },
] as const;

export type DocumentedObligationStatus =
  (typeof DOCUMENTED_OBLIGATION_STATUSES)[number]['status'];

export interface DerivedObligationSummary {
  unavailable: boolean;
  workPending: number | null;
  counts: Record<DocumentedObligationStatus, number> | null;
  groupsWithError: string[];
  unknownGroups: Array<{ status: string; count: number }>;
}

const KNOWN_STATUS_KEYS = new Set<string>(
  DOCUMENTED_OBLIGATION_STATUSES.map((item) => item.status),
);

const SNAPSHOT_CONNECTION_META: Record<
  string,
  { label: string; tone: StatusMeta['tone']; isUnknown: boolean; note: string }
> = {
  CONNECTED: {
    label: 'Conexión ficticia vinculada',
    tone: 'info',
    isUnknown: false,
    note: 'Identidad de pruebas reportada en la instantánea. No acredita autorización comercial real ni vigencia comprobada en vivo.',
  },
  REFRESHING: {
    label: 'Renovación en curso',
    tone: 'warning',
    isUnknown: false,
    note: 'Existe una renovación registrada en curso sobre credenciales ficticias.',
  },
  UNCERTAIN: {
    label: 'Resultado incierto',
    tone: 'warning',
    isUnknown: false,
    note: 'La última operación de credenciales ficticias arrojó un resultado incierto; requiere revisión.',
  },
  REAUTHORIZE: {
    label: 'Reautorización requerida',
    tone: 'warning',
    isUnknown: false,
    note: 'Se requiere nueva autorización ficticia de prueba; no hay renovación manual disponible desde esta vista.',
  },
  DISCONNECTED: {
    label: 'Desvinculada',
    tone: 'neutral',
    isUnknown: false,
    note: 'Conexión de contrato reportada como desvinculada en la instantánea.',
  },
  REVOKED: {
    label: 'Revocada',
    tone: 'danger',
    isUnknown: false,
    note: 'Credencial de contrato reportada como revocada.',
  },
};

const SERVICE_NAME_LABELS: Record<string, string> = {
  renew: 'Renovación',
  consume: 'Consumidor',
  dispatch: 'Despachador',
  sync: 'Sincronización',
  reconcile: 'Conciliación',
  missed: 'Notificaciones perdidas',
};

const CURSOR_MODE_LABELS: Record<string, string> = {
  initial: 'Inicial',
  incremental: 'Incremental',
  reconcile: 'Conciliación',
  missed: 'Notificaciones perdidas',
};

const ALERT_CATALOG: Record<string, { title: string; description: string; tone: 'warning' | 'danger' }> = {
  stop: {
    title: 'Corte local activo',
    description:
      'El interruptor local de corte está activo; las consultas operativas de proyección están restringidas.',
    tone: 'danger',
  },
  authorization: {
    title: 'Autorización requiere revisión',
    description:
      'El estado reportado de la conexión ficticia requiere revisión antes de continuar pruebas.',
    tone: 'warning',
  },
  expiry: {
    title: 'Vigencia requiere revisión',
    description:
      'La credencial ficticia se encuentra próxima a vencer o superó el margen de revisión.',
    tone: 'warning',
  },
  unavailable: {
    title: 'Componente no disponible',
    description:
      'La instantánea reporta ausencia parcial o indisponibilidad operativa de componentes.',
    tone: 'warning',
  },
  gap: {
    title: 'Cobertura no asegurada (missed_feeds)',
    description:
      'Se detectó un hueco de recuperación (gap) en notificaciones perdidas. Una página completa no garantiza cobertura total.',
    tone: 'warning',
  },
  sync_error: {
    title: 'Error de sincronización',
    description:
      'Uno de los cursores persistidos registra un error histórico de sincronización.',
    tone: 'danger',
  },
  failed: {
    title: 'Obligaciones fallidas',
    description:
      'Existen obligaciones de procesamiento en estado fallido en la instantánea actual.',
    tone: 'danger',
  },
  backlog: {
    title: 'Trabajo acumulado',
    description:
      'La obligación pendiente más antigua supera el umbral de espera configurado.',
    tone: 'warning',
  },
};

const CAPABILITY_LABELS: Record<string, string> = {
  orders: 'Consulta de órdenes',
  shipments: 'Consulta de envíos',
};

export function parseSafeIntegrationTab(
  rawVista: string | null | undefined,
  options: { labConnectionEnabled: boolean; contractMonitorEnabled: boolean },
): IntegrationMonitorTab {
  if (rawVista === 'consumo') {
    return 'apiUsage';
  }
  if (rawVista === 'automatizaciones') {
    return 'automations';
  }
  if (rawVista === 'monitoreo') {
    return 'monitor';
  }
  if (rawVista === 'conexion') {
    return options.labConnectionEnabled ? 'connection' : 'monitor';
  }
  return options.labConnectionEnabled ? 'connection' : 'monitor';
}

export function decodeIntegrationSnapshotPayloadText(
  rawText: string,
): { ok: true; data: IntegrationSnapshot } | { ok: false; error: ContractSalesError } {
  if (!rawText.trim()) {
    return {
      ok: false,
      error: {
        kind: 'contract_error',
        statusCode: 200,
        code: null,
        message: 'La respuesta del monitoreo llegó vacía cuando se esperaba JSON.',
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
        message: 'La respuesta recibida no contiene JSON válido de monitoreo.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }

  try {
    const decoded = readIntegration(jsonValue);
    if (
      decoded.source !== 'contract' ||
      decoded.environment !== 'testing' ||
      decoded.commercial !== false ||
      decoded.automationAllowed !== false ||
      (decoded.summary !== null && decoded.summary.automationAllowed !== false)
    ) {
      throw Error('invalid integration contract');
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
          'La respuesta recibida no cumple con el contrato administrativo de monitoreo.',
        clearStaleData: true,
        needsLogin: false,
      },
    };
  }
}

export async function fetchAdminIntegrationSnapshot(
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<FetchIntegrationSnapshotResult> {
  return executeAdminSalesGet({
    targetUrl: '/api/admin/integration',
    scope: 'integration',
    networkMessage:
      'No se pudo establecer comunicación con el servidor local al consultar el monitoreo de contrato.',
    decode: decodeIntegrationSnapshotPayloadText,
    signal,
    fetchImpl,
  });
}

export function deriveObligationGroupSummary(
  summary: IntegrationSnapshot['summary'],
): DerivedObligationSummary {
  if (summary === null) {
    return {
      unavailable: true,
      workPending: null,
      counts: null,
      groupsWithError: [],
      unknownGroups: [],
    };
  }

  const counts: Record<DocumentedObligationStatus, number> = {
    PENDING: 0,
    LEASED: 0,
    DONE: 0,
    FAILED: 0,
    STALE: 0,
    REVIEW: 0,
  };
  const unknownMap = new Map<string, number>();
  const errorSet = new Set<string>();

  for (const group of summary.groups) {
    if (KNOWN_STATUS_KEYS.has(group.status)) {
      const key = group.status as DocumentedObligationStatus;
      counts[key] += group._count;
    } else {
      const safeKey = sanitizeDisplayToken(group.status);
      unknownMap.set(safeKey, (unknownMap.get(safeKey) ?? 0) + group._count);
    }

    if (group.error && group.error.trim()) {
      errorSet.add(sanitizeDisplayToken(group.error));
    }
  }

  return {
    unavailable: false,
    workPending: counts.PENDING + counts.LEASED,
    counts,
    groupsWithError: Array.from(errorSet),
    unknownGroups: Array.from(unknownMap.entries()).map(([status, count]) => ({
      status,
      count,
    })),
  };
}

export function formatOldestObligationDuration(oldestMs: number | null): string {
  if (oldestMs === null) return 'No disponible';
  const groupedMs = formatDecimalAmountString(String(oldestMs));
  if (oldestMs >= 1000) {
    const wholeSec = Math.floor(oldestMs / 1000);
    return `${groupedMs} ms (${formatDecimalAmountString(String(wholeSec))} s)`;
  }
  return `${groupedMs} ms`;
}

export function getSnapshotConnectionPresentation(
  connection: IntegrationSnapshot['connection'],
): {
  label: string;
  tone: StatusMeta['tone'];
  isUnknown: boolean;
  note: string;
} {
  if (connection === null) {
    return {
      label: 'Sin información de conexión',
      tone: 'neutral',
      isUnknown: false,
      note: 'No existe registro de conexión en la instantánea; no implica desvinculación automática.',
    };
  }
  const known = SNAPSHOT_CONNECTION_META[connection.status];
  if (known) return known;
  return {
    label: sanitizeDisplayToken(connection.status),
    tone: 'neutral',
    isUnknown: true,
    note: 'Estado de conexión no reconocido en el catálogo actual.',
  };
}

export function getSnapshotServicePresentation(
  service: IntegrationSnapshot['services'][number],
): {
  nameLabel: string;
  stateLabel: string;
  tone: StatusMeta['tone'];
} {
  const nameLabel =
    SERVICE_NAME_LABELS[service.name] ?? sanitizeDisplayToken(service.name);
  if (service.state === 'stopped') {
    return { nameLabel, stateLabel: 'Detenido por corte', tone: 'warning' };
  }
  if (service.state === 'unknown') {
    return { nameLabel, stateLabel: 'Desconocido', tone: 'neutral' };
  }
  return {
    nameLabel,
    stateLabel: sanitizeDisplayToken(service.state),
    tone: 'neutral',
  };
}

export function getSnapshotCursorModeLabel(mode: string): string {
  return CURSOR_MODE_LABELS[mode] ?? `Modo: ${sanitizeDisplayToken(mode)}`;
}

export function getSnapshotAlertPresentation(code: string): {
  code: string;
  title: string;
  description: string;
  tone: 'warning' | 'danger';
  isKnown: boolean;
} {
  const known = ALERT_CATALOG[code];
  if (known) {
    return { code, ...known, isKnown: true };
  }
  return {
    code: sanitizeDisplayToken(code),
    title: sanitizeDisplayToken(code),
    description:
      'Señal de incidencia no catalogada reportada en la instantánea; requiere revisión.',
    tone: 'warning',
    isKnown: false,
  };
}

export function getSnapshotCapabilityLabel(capability: string): string {
  return CAPABILITY_LABELS[capability] ?? sanitizeDisplayToken(capability);
}
