import { NextResponse } from 'next/server';
import { guardLab } from '../../../../lib/bff-guards';
import { loadLabSummary } from '../../../../lib/lab-client';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const denied = await guardLab();
  if (denied) return denied;

  const url = new URL(request.url);
  const simulateState = url.searchParams.get('simulate') ?? undefined;
  const result = await loadLabSummary({ simulateState });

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
