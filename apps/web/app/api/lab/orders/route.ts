import { NextResponse } from 'next/server';
import {
  denyIfLabDisabled,
  parseDispatchParam,
  parseInstructionStatusParam,
  parsePersonalizedParam,
  parseQueueParam,
} from '../../../../lib/bff-guards';
import { loadLabOrders } from '../../../../lib/lab-client';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const denied = denyIfLabDisabled();
  if (denied) return denied;

  const url = new URL(request.url);
  const queue = parseQueueParam(url.searchParams.get('queue'));
  const dispatch = parseDispatchParam(url.searchParams.get('dispatch'));
  const instructionStatus = parseInstructionStatusParam(
    url.searchParams.get('instructionStatus'),
  );
  const q = url.searchParams.get('q') ?? undefined;
  const paymentStatus = url.searchParams.get('paymentStatus') ?? undefined;
  const personalized = parsePersonalizedParam(url.searchParams.get('personalized'));
  const cursor = url.searchParams.get('cursor') ?? undefined;
  const limitRaw = url.searchParams.get('limit');
  const limit = limitRaw ? Math.min(Math.max(Number(limitRaw) || 20, 1), 50) : 20;
  const simulateState = url.searchParams.get('simulate') ?? undefined;

  const result = await loadLabOrders({
    queue,
    dispatch,
    instructionStatus,
    q,
    paymentStatus,
    personalized,
    cursor,
    limit,
    simulateState,
  });

  if (!result.ok) {
    const headers: HeadersInit = result.error.requestId
      ? { 'x-request-id': result.error.requestId }
      : {};
    return NextResponse.json(result.error, {
      status: result.error.statusCode,
      headers,
    });
  }

  const headers: HeadersInit = result.result.requestId
    ? { 'x-request-id': result.result.requestId }
    : {};
  return NextResponse.json(result.result, { status: 200, headers });
}
