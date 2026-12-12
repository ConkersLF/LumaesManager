import type {
  CommercialStatus,
  DeadlineStatus,
  EligibilityStatus,
  InstructionStatus,
  LabContactStatus,
  LabConversationMessage,
  LabDashboardSummary,
  LabOrderDetail,
  LabOrderSummary,
  PaymentStatus,
  ProductionStatus,
} from './contracts';

export interface StatusMeta {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info';
  icon: 'check' | 'clock' | 'alert' | 'slash' | 'eye' | 'layers' | 'minus' | 'help' | 'message';
}

const COMMERCIAL_META: Record<CommercialStatus, StatusMeta> = {
  paid: { label: 'Pagado', tone: 'success', icon: 'check' },
  pending: { label: 'Venta pendiente', tone: 'warning', icon: 'clock' },
  cancelled: { label: 'Cancelado', tone: 'danger', icon: 'slash' },
};

const PAYMENT_META: Record<PaymentStatus, StatusMeta> = {
  confirmed: { label: 'Pago confirmado', tone: 'success', icon: 'check' },
  pending: { label: 'Pago pendiente', tone: 'warning', icon: 'clock' },
  unpaid: { label: 'Sin pago acreditado', tone: 'neutral', icon: 'minus' },
  unknown: { label: 'Pago sin confirmar', tone: 'neutral', icon: 'help' },
};

const INSTRUCTION_META: Record<InstructionStatus, StatusMeta> = {
  not_required: { label: 'Sin personalización', tone: 'neutral', icon: 'minus' },
  awaiting_request: { label: 'Por solicitar', tone: 'info', icon: 'message' },
  awaiting_reply: { label: 'Esperando respuesta', tone: 'info', icon: 'clock' },
  needs_review: { label: 'Por revisar', tone: 'warning', icon: 'eye' },
  incomplete: { label: 'Incompletas', tone: 'danger', icon: 'alert' },
  confirmed: { label: 'Instrucciones listas', tone: 'success', icon: 'check' },
};

const PRODUCTION_META: Record<ProductionStatus, StatusMeta> = {
  not_applicable: { label: 'Ruta estándar', tone: 'neutral', icon: 'minus' },
  pending_release: { label: 'Pendiente de liberar', tone: 'neutral', icon: 'layers' },
  in_engraving: { label: 'En grabado', tone: 'info', icon: 'layers' },
  ready: { label: 'Lista para empaque', tone: 'success', icon: 'check' },
};

const ELIGIBILITY_META: Record<EligibilityStatus, StatusMeta> = {
  allowed: { label: 'Contacto permitido', tone: 'success', icon: 'check' },
  restricted: { label: 'Contacto restringido', tone: 'danger', icon: 'slash' },
  unknown: { label: 'Elegibilidad desconocida', tone: 'warning', icon: 'help' },
};

const CONTACT_META: Record<LabContactStatus, StatusMeta> = {
  accepted: {
    label: 'Solicitud automática enviada',
    tone: 'success',
    icon: 'check',
  },
  standard: {
    label: 'Producto estándar, sin solicitud de personalización',
    tone: 'neutral',
    icon: 'minus',
  },
  unpaid: {
    label: 'Sin envío por estado de la venta',
    tone: 'warning',
    icon: 'clock',
  },
  restricted: {
    label: 'Contacto restringido',
    tone: 'danger',
    icon: 'slash',
  },
  uncertain: {
    label: 'Entrega incierta, requiere revisión',
    tone: 'warning',
    icon: 'alert',
  },
  rejected: {
    label: 'Solicitud rechazada, requiere revisión',
    tone: 'danger',
    icon: 'alert',
  },
  guide_missing: {
    label: 'Guía no disponible, requiere revisión',
    tone: 'danger',
    icon: 'alert',
  },
  prior: {
    label: 'Conversación previa, requiere revisión',
    tone: 'info',
    icon: 'eye',
  },
  review: {
    label: 'Revisión de catálogo o pedido requerida',
    tone: 'warning',
    icon: 'eye',
  },
};

export function getCommercialStatusMeta(status: CommercialStatus): StatusMeta {
  return COMMERCIAL_META[status];
}

export function getPaymentStatusMeta(status: PaymentStatus): StatusMeta {
  return PAYMENT_META[status];
}

export function getInstructionStatusMeta(status: InstructionStatus): StatusMeta {
  return INSTRUCTION_META[status];
}

export function getProductionStatusMeta(status: ProductionStatus): StatusMeta {
  return PRODUCTION_META[status];
}

export function getEligibilityStatusMeta(status: EligibilityStatus): StatusMeta {
  return ELIGIBILITY_META[status];
}

export function getContactStatusMeta(
  status?: LabContactStatus,
  note?: string,
): StatusMeta | null {
  if (!status && !note) return null;
  const base: StatusMeta = status
    ? CONTACT_META[status]
    : { label: note ?? '', tone: 'neutral', icon: 'message' };
  return {
    ...base,
    label: note?.trim() ? note.trim() : base.label,
  };
}

const GUIDE_ID_PATTERN = /^[a-z0-9-]{1,80}$/;

export function buildGuideProxyPath(
  attachment: Pick<LabConversationMessage['attachments'][number], 'id' | 'guidePath'>,
): string | null {
  if (!attachment.guidePath) return null;
  if (!attachment.guidePath.startsWith('/api/v1/lab/guides/')) return null;
  if (!GUIDE_ID_PATTERN.test(attachment.id)) return null;
  return `/api/lab/guides/${encodeURIComponent(attachment.id)}`;
}

export function resolveImageElementStatus(
  img: { complete: boolean; naturalWidth: number } | null | undefined,
): 'loading' | 'loaded' | 'error' {
  if (!img || !img.complete) return 'loading';
  return img.naturalWidth > 0 ? 'loaded' : 'error';
}

export function getDeadlineBadgeMeta(
  deadlineStatus: DeadlineStatus,
  deadlineAt: string | null,
): StatusMeta & { formattedDate: string | null } {
  if (!deadlineAt || deadlineStatus === 'unknown') {
    return {
      label: 'Sin fecha de despacho',
      tone: 'neutral',
      icon: 'clock',
      formattedDate: null,
    };
  }
  const formattedDate = formatMexicoDateTime(deadlineAt, 'Sin fecha de despacho');
  if (deadlineStatus === 'overdue') {
    return {
      label: 'Vencido',
      tone: 'danger',
      icon: 'alert',
      formattedDate,
    };
  }
  if (deadlineStatus === 'near_deadline') {
    return {
      label: 'Próximo a vencer',
      tone: 'warning',
      icon: 'clock',
      formattedDate,
    };
  }
  return {
    label: 'En tiempo',
    tone: 'success',
    icon: 'check',
    formattedDate,
  };
}

export function formatMXN(decimalText: string): string {
  const numeric = Number(decimalText);
  if (!Number.isFinite(numeric)) {
    return `$${decimalText} MXN`;
  }
  const formatted = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
  return `$${formatted} MXN`;
}

export function formatMexicoDateTime(
  isoUtc: string | null | undefined,
  fallback: string,
): string {
  if (!isoUtc) return fallback;
  const parsed = new Date(isoUtc);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
}

export function formatMexicoShortTime(isoUtc: string | null | undefined): string {
  if (!isoUtc) return '—';
  const parsed = new Date(isoUtc);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
}

export function deliveryResultLabel(
  result: 'accepted' | 'rejected' | 'uncertain' | null,
): string | null {
  if (result === 'accepted') return 'Aceptado por el simulador';
  if (result === 'rejected') return 'Rechazado por el canal';
  if (result === 'uncertain') return 'Resultado incierto';
  return null;
}

const MEXICO_CALENDAR_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const MEXICO_DAY_MONTH = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  day: 'numeric',
  month: 'short',
});

const MEXICO_TIME_ONLY = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

export function formatCompactDeadline(
  deadlineStatus: DeadlineStatus,
  deadlineAt: string | null,
  referenceClock?: string | null,
): {
  label: string;
  sublabel: string | null;
  tone: StatusMeta['tone'];
} {
  if (!deadlineAt || deadlineStatus === 'unknown') {
    return {
      label: 'Sin fecha',
      sublabel: null,
      tone: 'neutral',
    };
  }

  const parsed = new Date(deadlineAt);
  const sublabel = Number.isNaN(parsed.getTime()) ? null : formatMexicoShortTime(deadlineAt);

  if (deadlineStatus === 'overdue') {
    return { label: 'Vencido', sublabel, tone: 'danger' };
  }
  if (deadlineStatus === 'near_deadline') {
    return { label: 'Próximo a vencer', sublabel, tone: 'warning' };
  }

  if (Number.isNaN(parsed.getTime())) {
    return { label: 'En plazo', sublabel: null, tone: 'neutral' };
  }

  if (referenceClock) {
    const refParsed = new Date(referenceClock);
    if (!Number.isNaN(refParsed.getTime())) {
      const targetDay = MEXICO_CALENDAR_DAY.format(parsed);
      const refDay = MEXICO_CALENDAR_DAY.format(refParsed);
      if (targetDay === refDay) {
        return {
          label: 'Hoy',
          sublabel: MEXICO_TIME_ONLY.format(parsed),
          tone: 'neutral',
        };
      }
      if (targetDay === addDaysYmd(refDay, 1)) {
        return {
          label: 'Mañana',
          sublabel: MEXICO_TIME_ONLY.format(parsed),
          tone: 'neutral',
        };
      }
    }
  }

  return {
    label: MEXICO_DAY_MONTH.format(parsed),
    sublabel: MEXICO_TIME_ONLY.format(parsed),
    tone: 'neutral',
  };
}

export function computeUrgentOrdersCount(
  counts: LabDashboardSummary['counts'],
  orders?: readonly Pick<LabOrderSummary, 'id' | 'shipping'>[],
): number {
  if (orders) {
    const uniqueUrgentIds = new Set<string>();
    for (const order of orders) {
      if (
        order.shipping.deadlineStatus === 'overdue' ||
        order.shipping.deadlineStatus === 'near_deadline'
      ) {
        uniqueUrgentIds.add(order.id);
      }
    }
    return uniqueUrgentIds.size;
  }
  return counts.overdue + counts.nearDeadline;
}

function orderPriorityRank(
  order: Pick<
    LabOrderSummary,
    'shipping' | 'instructionStatus' | 'hasUncertainSend' | 'commercialStatus'
  >,
): number {
  if (order.shipping.deadlineStatus === 'overdue') return 0;
  if (order.shipping.deadlineStatus === 'near_deadline') return 1;
  if (order.instructionStatus === 'incomplete') return 2;
  if (order.instructionStatus === 'needs_review') return 3;
  if (order.hasUncertainSend) return 4;
  if (order.instructionStatus === 'awaiting_reply') return 5;
  if (order.commercialStatus === 'cancelled') return 7;
  return 6;
}

export function compareOrdersPriority(
  a: Pick<
    LabOrderSummary,
    'id' | 'shipping' | 'instructionStatus' | 'hasUncertainSend' | 'commercialStatus'
  >,
  b: Pick<
    LabOrderSummary,
    'id' | 'shipping' | 'instructionStatus' | 'hasUncertainSend' | 'commercialStatus'
  >,
): number {
  const rankDiff = orderPriorityRank(a) - orderPriorityRank(b);
  if (rankDiff !== 0) return rankDiff;

  const aDeadline = a.shipping.deadlineAt
    ? Date.parse(a.shipping.deadlineAt)
    : Number.POSITIVE_INFINITY;
  const bDeadline = b.shipping.deadlineAt
    ? Date.parse(b.shipping.deadlineAt)
    : Number.POSITIVE_INFINITY;
  if (aDeadline !== bDeadline) return aDeadline - bDeadline;

  return a.id.localeCompare(b.id);
}

export function getOrderAttentionLevel(
  order: Pick<LabOrderSummary, 'shipping' | 'instructionStatus' | 'hasUncertainSend'>,
): 'overdue' | 'urgent' | 'attention' | 'normal' {
  if (order.shipping.deadlineStatus === 'overdue') return 'overdue';
  if (order.shipping.deadlineStatus === 'near_deadline' || order.hasUncertainSend) {
    return 'urgent';
  }
  if (order.instructionStatus === 'incomplete') return 'attention';
  return 'normal';
}

export interface OrderHistoryEvent {
  id: string;
  at: string | null;
  title: string;
  detail: string;
  tone: StatusMeta['tone'];
  meta?: string;
}

export function buildOrderActionHistory(order: LabOrderDetail): OrderHistoryEvent[] {
  const events: OrderHistoryEvent[] = [];

  events.push({
    id: `${order.id}-sale`,
    at: order.soldAt,
    title:
      order.commercialStatus === 'cancelled'
        ? 'Venta cancelada'
        : 'Venta registrada en Mercado Libre',
    detail: `${getCommercialStatusMeta(order.commercialStatus).label} · ${getPaymentStatusMeta(order.paymentStatus).label} · ${formatMXN(order.total)}`,
    tone:
      order.commercialStatus === 'cancelled'
        ? 'danger'
        : order.paymentStatus === 'confirmed'
          ? 'success'
          : 'warning',
    meta: `${order.account.channel}/${order.account.sellerRef}`,
  });

  if (order.conversation) {
    const eligMeta = getEligibilityStatusMeta(order.conversation.eligibility.status);
    events.push({
      id: `${order.id}-eligibility`,
      at: order.conversation.eligibility.checkedAt,
      title: `Elegibilidad de contacto: ${eligMeta.label}`,
      detail: order.conversation.eligibility.reasonLabel,
      tone: eligMeta.tone,
      meta: order.conversation.eligibility.reasonCode ?? undefined,
    });

    for (const msg of order.conversation.messages) {
      const senderLabel =
        msg.sender === 'seller'
          ? 'Mensaje automático / vendedor'
          : msg.sender === 'buyer'
            ? 'Respuesta del comprador'
            : 'Aviso del sistema';
      const delivery = deliveryResultLabel(msg.deliveryResult);
      const attachmentText =
        msg.attachments.length > 0
          ? `${msg.attachments.length} ${msg.attachments.length === 1 ? 'adjunto' : 'adjuntos'}`
          : null;
      const preview = msg.bodyText?.trim()
        ? msg.bodyText.trim().slice(0, 140) +
          (msg.bodyText.trim().length > 140 ? '…' : '')
        : '(Mensaje sin texto)';

      events.push({
        id: `${order.id}-msg-${msg.id}`,
        at: msg.sentAt,
        title: senderLabel,
        detail: preview,
        tone:
          msg.deliveryResult === 'rejected'
            ? 'danger'
            : msg.deliveryResult === 'uncertain'
              ? 'warning'
              : msg.sender === 'buyer'
                ? 'info'
                : 'success',
        meta: [delivery, attachmentText, msg.externalMessageRef]
          .filter(Boolean)
          .join(' · ') || undefined,
      });
    }

    if (order.conversation.uncertainSend) {
      events.push({
        id: `${order.id}-uncertain`,
        at: order.conversation.uncertainSend.attemptedAt,
        title: 'Resultado incierto de envío (reintento bloqueado)',
        detail: order.conversation.uncertainSend.reasonLabel,
        tone: 'warning',
      });
    }
  }

  const contactMeta = getContactStatusMeta(order.contactStatus, order.contactNote);
  if (contactMeta) {
    events.push({
      id: `${order.id}-contact`,
      at: order.generatedAt,
      title: 'Estado actual de contacto posventa',
      detail: contactMeta.label,
      tone: contactMeta.tone,
    });
  }

  const deadlineMeta = getDeadlineBadgeMeta(
    order.shipping.deadlineStatus,
    order.shipping.deadlineAt,
  );
  events.push({
    id: `${order.id}-deadline`,
    at: order.shipping.deadlineAt,
    title: `Despacho: ${deadlineMeta.label}`,
    detail:
      order.shipping.deadlineAt !== null
        ? `Fecha límite ${formatMexicoDateTime(order.shipping.deadlineAt, '—')}`
        : 'Sin fecha límite confirmada por el canal',
    tone: deadlineMeta.tone,
    meta: order.shipping.deadlineSource ?? undefined,
  });

  return events.sort((a, b) => {
    const aTime = a.at ? Date.parse(a.at) : Number.MAX_SAFE_INTEGER;
    const bTime = b.at ? Date.parse(b.at) : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
}
