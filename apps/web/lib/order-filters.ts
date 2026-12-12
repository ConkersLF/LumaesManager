import type {
  DispatchFilter,
  InstructionStatus,
  OrdersViewQueue,
} from './contracts';

export interface OrdersFilterState {
  queue: OrdersViewQueue;
  dispatch: DispatchFilter;
  instructionStatus: InstructionStatus | '';
  q: string;
  paymentStatus: string;
  personalized: 'all' | 'true' | 'false';
}

export type ActiveChipKey =
  | 'queue'
  | 'personalization'
  | 'dispatch'
  | 'paymentStatus'
  | 'q';

export interface ActiveFilterChip {
  key: ActiveChipKey;
  label: string;
}

const QUEUE_CHIP_LABELS: Record<Exclude<OrdersViewQueue, 'all'>, string> = {
  awaiting_reply: 'Sin respuesta',
  needs_review: 'Por revisar',
  incomplete: 'Incompletos',
  urgent: 'Urgentes',
  today: 'Ventas del día',
  exceptions: 'Excepciones',
  overdue: 'Vencidos',
  near_deadline: 'Próximos a vencer',
};

const DISPATCH_CHIP_LABELS: Record<Exclude<DispatchFilter, 'all'>, string> = {
  overdue: 'Despacho: Vencidos',
  near_deadline: 'Despacho: Próximos a vencer',
  on_time: 'Despacho: En plazo',
  unknown: 'Despacho: Sin fecha',
  urgent: 'Despacho: Urgentes',
};

const INSTRUCTION_CHIP_LABELS: Partial<Record<InstructionStatus, string>> = {
  awaiting_request: 'Por solicitar',
  confirmed: 'Instrucciones listas',
  not_required: 'Sin personalización',
  awaiting_reply: 'Esperando respuesta',
  needs_review: 'Por revisar',
  incomplete: 'Incompletas',
};

const PAYMENT_CHIP_LABELS: Record<string, string> = {
  confirmed: 'Pago: Confirmado',
  pending: 'Pago: Pendiente',
  unknown: 'Pago: Sin confirmar',
  unpaid: 'Pago: Sin acreditar',
};

export function isSecondaryQueue(queue: OrdersViewQueue): boolean {
  return queue === 'today' || queue === 'exceptions';
}

export function countSecondaryActiveFilters(
  filters: Pick<OrdersFilterState, 'queue' | 'paymentStatus'>,
): number {
  let count = 0;
  if (isSecondaryQueue(filters.queue)) count += 1;
  if (filters.paymentStatus.trim()) count += 1;
  return count;
}

export function buildActiveFilterChips(
  filters: OrdersFilterState,
): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (filters.queue !== 'all') {
    chips.push({
      key: 'queue',
      label: QUEUE_CHIP_LABELS[filters.queue],
    });
  }

  if (filters.instructionStatus) {
    chips.push({
      key: 'personalization',
      label:
        INSTRUCTION_CHIP_LABELS[filters.instructionStatus] ??
        filters.instructionStatus,
    });
  } else if (filters.personalized === 'true') {
    chips.push({
      key: 'personalization',
      label: 'Con grabado',
    });
  } else if (filters.personalized === 'false') {
    chips.push({
      key: 'personalization',
      label: 'Solo estándar',
    });
  }

  if (filters.dispatch !== 'all') {
    chips.push({
      key: 'dispatch',
      label: DISPATCH_CHIP_LABELS[filters.dispatch],
    });
  }

  if (filters.paymentStatus) {
    chips.push({
      key: 'paymentStatus',
      label:
        PAYMENT_CHIP_LABELS[filters.paymentStatus] ??
        `Pago: ${filters.paymentStatus}`,
    });
  }

  const trimmedQuery = filters.q.trim();
  if (trimmedQuery) {
    chips.push({
      key: 'q',
      label: `Búsqueda: ${trimmedQuery}`,
    });
  }

  return chips;
}

export function patchForRemovedChip(
  key: ActiveChipKey,
): Partial<OrdersFilterState> {
  switch (key) {
    case 'queue':
      return { queue: 'all' };
    case 'personalization':
      return { personalized: 'all', instructionStatus: '' };
    case 'dispatch':
      return { dispatch: 'all' };
    case 'paymentStatus':
      return { paymentStatus: '' };
    case 'q':
      return { q: '' };
  }
}
