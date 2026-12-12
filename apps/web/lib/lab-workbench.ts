import type {
  LabConversationMessage,
  LabOrderDetail,
  LabScenarioCatalogItem,
  LabScenarioRun,
  LabTimelineStep,
} from './contracts';
import {
  buildGuideProxyPath,
  getCommercialStatusMeta,
  getContactStatusMeta,
  getPaymentStatusMeta,
  type StatusMeta,
} from './format';

export type LabResultTabKey = 'summary' | 'timeline' | 'messages';

export interface RunOutcomeSummary {
  label: string;
  tone: StatusMeta['tone'];
  detailText: string;
}

export interface RunSummaryFacts {
  orderStatusLabel: string;
  orderSubtext: string | null;
  contactMeta: StatusMeta | null;
  contactLabel: string;
  outcome: RunOutcomeSummary;
  messageCount: number;
  guideCount: number;
}

export function getCatalogCategories(
  catalog: readonly LabScenarioCatalogItem[],
): string[] {
  return ['todas', ...Array.from(new Set(catalog.map((item) => item.category)))];
}

export function filterCatalogByCategory(
  catalog: readonly LabScenarioCatalogItem[],
  category: string,
): LabScenarioCatalogItem[] {
  if (category === 'todas') return [...catalog];
  return catalog.filter((item) => item.category === category);
}

export function resolveScenarioSelection(
  catalog: readonly LabScenarioCatalogItem[],
  category: string,
  currentScenarioId: string,
): string {
  const visible = filterCatalogByCategory(catalog, category);
  if (visible.length === 0) return '';
  if (visible.some((item) => item.id === currentScenarioId)) {
    return currentScenarioId;
  }
  return visible[0].id;
}

export function getInitialScenarioId(
  catalog: readonly LabScenarioCatalogItem[],
): string {
  return (
    catalog.find((c) => c.id === 'guias-mixtas')?.id ??
    catalog.find((c) => c.id === 'B')?.id ??
    catalog[0]?.id ??
    ''
  );
}

export function prependLabRun(
  existing: readonly LabScenarioRun[],
  created: LabScenarioRun,
): LabScenarioRun[] {
  const withoutDuplicate = existing.filter((r) => r.runId !== created.runId);
  return [created, ...withoutDuplicate];
}

export function removeLabRunById(
  existing: readonly LabScenarioRun[],
  runId: string,
  activeRunId: string | null,
): { runs: LabScenarioRun[]; nextActiveRunId: string | null } {
  const remaining = existing.filter((item) => item.runId !== runId);
  const nextActiveRunId =
    activeRunId === runId ? remaining[0]?.runId ?? null : activeRunId;
  return { runs: remaining, nextActiveRunId };
}

export function getNextLabTabKey(
  current: LabResultTabKey,
  key: 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End',
): LabResultTabKey {
  const order: readonly LabResultTabKey[] = ['summary', 'timeline', 'messages'];
  if (key === 'Home') return order[0];
  if (key === 'End') return order[order.length - 1];
  const idx = order.indexOf(current);
  const delta = key === 'ArrowRight' ? 1 : -1;
  return order[(idx + delta + order.length) % order.length];
}

export function deriveRunOutcome(
  run: LabScenarioRun,
  detail: LabOrderDetail | null,
): RunOutcomeSummary {
  const hasErrorStep = run.timeline.some((s) => s.status === 'error');
  const hasUncertain =
    Boolean(detail?.hasUncertainSend) ||
    detail?.contactStatus === 'uncertain' ||
    run.timeline.some((s) => s.status === 'uncertain');
  const hasSellerMessage =
    detail?.contactStatus === 'accepted' ||
    Boolean(detail?.conversation?.messages.some((m) => m.sender === 'seller')) ||
    run.timeline.some((s) => s.stage === 'message' && s.status === 'ok');
  const hasReviewOrRestriction =
    detail?.contactStatus === 'restricted' ||
    detail?.contactStatus === 'rejected' ||
    detail?.contactStatus === 'guide_missing' ||
    detail?.contactStatus === 'review' ||
    detail?.contactStatus === 'unpaid' ||
    detail?.contactStatus === 'prior' ||
    run.timeline.some((s) => s.status === 'warning');

  const fallbackDetail =
    detail?.instructionNote ??
    detail?.contactNote ??
    detail?.conversation?.uncertainSend?.reasonLabel ??
    detail?.conversation?.eligibility.reasonLabel ??
    run.timeline[run.timeline.length - 1]?.detail ??
    'Corrida ejecutada en el simulador.';

  if (hasErrorStep) {
    return {
      label: 'Fallo simulado',
      tone: 'danger',
      detailText: fallbackDetail,
    };
  }
  if (hasUncertain) {
    return {
      label: 'Envío incierto',
      tone: 'warning',
      detailText: fallbackDetail,
    };
  }
  if (hasSellerMessage) {
    return {
      label: 'Mensaje simulado',
      tone: 'success',
      detailText: fallbackDetail,
    };
  }
  if (detail?.contactStatus === 'standard') {
    return {
      label: 'Estándar · sin envío',
      tone: 'neutral',
      detailText: fallbackDetail,
    };
  }
  if (hasReviewOrRestriction) {
    return {
      label: 'Sin envío / revisión',
      tone: 'warning',
      detailText: fallbackDetail,
    };
  }

  return {
    label: 'Corrida ejecutada',
    tone: 'neutral',
    detailText: fallbackDetail,
  };
}

export function deriveRunSummaryFacts(
  run: LabScenarioRun,
  detail: LabOrderDetail | null,
  detailLoading: boolean,
): RunSummaryFacts {
  let orderStatusLabel = run.orderId
    ? detailLoading
      ? 'Consultando pedido…'
      : 'No disponible'
    : 'No generado';
  let orderSubtext: string | null = null;

  if (detail) {
    const commercial = getCommercialStatusMeta(detail.commercialStatus);
    const payment = getPaymentStatusMeta(detail.paymentStatus);
    orderStatusLabel = commercial.label;
    orderSubtext = `Pago: ${payment.label}`;
  }

  const contactMeta = detail
    ? getContactStatusMeta(detail.contactStatus, detail.contactNote)
    : null;
  const contactLabel = contactMeta
    ? contactMeta.label
    : detail?.conversation?.eligibility.reasonLabel ??
      (run.orderId && detailLoading ? 'Consultando…' : 'No evaluado');

  const outcome = deriveRunOutcome(run, detail);

  const messages: readonly LabConversationMessage[] =
    detail?.conversation?.messages ?? [];
  const guideCount = messages.reduce(
    (sum, msg) =>
      sum +
      msg.attachments.filter((att) => buildGuideProxyPath(att) !== null).length,
    0,
  );
  const timelineMessageCount = run.timeline.filter(
    (step) => step.stage === 'message' || step.stage === 'reply',
  ).length;

  return {
    orderStatusLabel,
    orderSubtext,
    contactMeta,
    contactLabel,
    outcome,
    messageCount: detail ? messages.length : timelineMessageCount,
    guideCount,
  };
}

export function getPreservedTimelineSteps(
  run: LabScenarioRun,
): readonly LabTimelineStep[] {
  // Conserva secuencia original exacta, eventos repetidos y marcas temporales reales
  return run.timeline;
}
