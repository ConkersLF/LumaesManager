import type { Readiness } from '@lumaes/contracts';
import type {
  LabDashboardSummary,
  LabOrderSummary,
} from './contracts';
import { compareOrdersPriority, computeUrgentOrdersCount } from './format';

export interface OperationStatusSummary {
  backendConnected: boolean;
  backendLabel: 'Conectado' | 'No disponible';
  backendTone: 'success' | 'danger';
  availabilityText: 'Sistema disponible' | 'Disponibilidad limitada';
  mlLabel: 'No conectado · simulación' | 'Integración deshabilitada' | 'No verificado';
  mlTone: 'neutral';
  safetyNotice: string | null;
  appEnv: string;
  version: string;
  isSimulation: boolean;
}

export function buildOperationStatus({
  ready,
  fallbackAppEnv,
  mlMode,
  labEnabled,
}: {
  ready?: Readiness;
  fallbackAppEnv: string;
  mlMode?: string;
  labEnabled: boolean;
}): OperationStatusSummary {
  const backendConnected = ready?.status === 'ready';
  const appEnv = ready?.environment ?? fallbackAppEnv;
  const version = ready?.version ?? '0.1.0';

  let mlLabel: OperationStatusSummary['mlLabel'] = 'No verificado';
  let safetyNotice: string | null = null;

  if (mlMode === 'disabled' && labEnabled) {
    mlLabel = 'No conectado · simulación';
    safetyNotice = 'Sin envíos de mensajes ni cambios en producción.';
  } else if (mlMode === 'disabled') {
    mlLabel = 'Integración deshabilitada';
    safetyNotice = 'Integración con Mercado Libre deshabilitada en este ambiente.';
  }

  return {
    backendConnected,
    backendLabel: backendConnected ? 'Conectado' : 'No disponible',
    backendTone: backendConnected ? 'success' : 'danger',
    availabilityText: backendConnected
      ? 'Sistema disponible'
      : 'Disponibilidad limitada',
    mlLabel,
    mlTone: 'neutral',
    safetyNotice,
    appEnv,
    version,
    isSimulation: labEnabled,
  };
}

export function selectPriorityUrgentOrders(
  orders: readonly LabOrderSummary[],
  maxItems = 5,
): LabOrderSummary[] {
  const deduped = new Map<string, LabOrderSummary>();
  for (const order of orders) {
    if (
      order.shipping.deadlineStatus !== 'overdue' &&
      order.shipping.deadlineStatus !== 'near_deadline'
    ) {
      continue;
    }
    if (!deduped.has(order.id)) {
      deduped.set(order.id, order);
    }
  }
  return Array.from(deduped.values())
    .sort(compareOrdersPriority)
    .slice(0, maxItems);
}

export function formatUrgentBreakdown(
  counts: LabDashboardSummary['counts'] | null,
): string {
  if (!counts) return 'Sin datos disponibles';
  const overdue = counts.overdue;
  const near = counts.nearDeadline;
  if (!Number.isFinite(overdue) || !Number.isFinite(near) || overdue < 0 || near < 0) {
    return '';
  }
  const total = overdue + near;
  if (total === 0) return 'Sin urgencias';

  const parts: string[] = [];
  if (overdue > 0) {
    parts.push(`${overdue} ${overdue === 1 ? 'vencido' : 'vencidos'}`);
  }
  if (near > 0) {
    parts.push(`${near} ${near === 1 ? 'próximo' : 'próximos'}`);
  }
  return parts.join(' · ');
}

export function buildPriorityFooterText({
  visibleCount,
  urgentOk,
  hasMoreUrgent = false,
  summaryCounts,
}: {
  visibleCount: number;
  urgentOk: boolean;
  hasMoreUrgent?: boolean;
  summaryCounts: LabDashboardSummary['counts'] | null;
}): string {
  if (!urgentOk) return 'Datos no disponibles';
  if (visibleCount === 0) return '0 pedidos urgentes';

  const reliableTotal =
    summaryCounts !== null ? computeUrgentOrdersCount(summaryCounts) : null;

  if (reliableTotal !== null && reliableTotal > visibleCount) {
    return `Mostrando ${visibleCount} de ${reliableTotal} urgentes`;
  }
  if (hasMoreUrgent) {
    return `Mostrando ${visibleCount} pedidos urgentes · Vista resumida`;
  }

  return `${visibleCount} ${
    visibleCount === 1 ? 'pedido urgente' : 'pedidos urgentes'
  } · Vista resumida`;
}
