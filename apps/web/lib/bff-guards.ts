import { NextResponse } from 'next/server';
import type {
  DispatchFilter,
  InstructionStatus,
  OrdersViewQueue,
} from './contracts';
import { isLabAuthorizedEnv } from './lab-client';

const ALLOWED_QUEUES = new Set<OrdersViewQueue>([
  'all',
  'today',
  'awaiting_reply',
  'needs_review',
  'incomplete',
  'near_deadline',
  'overdue',
  'exceptions',
  'urgent',
]);

const ALLOWED_DISPATCH = new Set<DispatchFilter>([
  'all',
  'urgent',
  'overdue',
  'near_deadline',
  'on_time',
  'unknown',
]);

const ALLOWED_INSTRUCTIONS = new Set<InstructionStatus>([
  'not_required',
  'awaiting_request',
  'awaiting_reply',
  'needs_review',
  'incomplete',
  'confirmed',
]);

export function denyIfLabDisabled(): NextResponse | null {
  if (!isLabAuthorizedEnv()) {
    return NextResponse.json(
      { error: 'Ruta de laboratorio no disponible en este ambiente.' },
      { status: 404 },
    );
  }
  return null;
}

export function validateSameOrigin(request: Request): NextResponse | null {
  const originHeader = request.headers.get('origin');
  const hostHeader = request.headers.get('host');

  if (!originHeader) {
    // Solicitudes de servidor o herramientas locales sin Origin requieren fetch same-origin explícito si viene sec-fetch-site.
    const fetchSite = request.headers.get('sec-fetch-site');
    if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
      return NextResponse.json(
        { error: 'Origen no permitido para operaciones del laboratorio.' },
        { status: 403 },
      );
    }
    return null;
  }

  try {
    const originUrl = new URL(originHeader);
    if (!hostHeader || originUrl.host !== hostHeader) {
      return NextResponse.json(
        { error: 'Origen no autorizado.' },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json({ error: 'Origen inválido.' }, { status: 400 });
  }
  return null;
}

export function parseQueueParam(raw: string | null): OrdersViewQueue {
  if (raw && ALLOWED_QUEUES.has(raw as OrdersViewQueue)) {
    return raw as OrdersViewQueue;
  }
  return 'all';
}

export function parseDispatchParam(raw: string | null): DispatchFilter {
  if (raw && ALLOWED_DISPATCH.has(raw as DispatchFilter)) {
    return raw as DispatchFilter;
  }
  return 'all';
}

export function parseInstructionStatusParam(
  raw: string | null,
): InstructionStatus | '' {
  if (raw && ALLOWED_INSTRUCTIONS.has(raw as InstructionStatus)) {
    return raw as InstructionStatus;
  }
  return '';
}

export function parsePersonalizedParam(raw: string | null): boolean | undefined {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return undefined;
}
