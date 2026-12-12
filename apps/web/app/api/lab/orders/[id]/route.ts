import { NextResponse } from 'next/server';
import { denyIfLabDisabled } from '../../../../../lib/bff-guards';
import { loadLabOrderDetail } from '../../../../../lib/lab-client';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = denyIfLabDisabled();
  if (denied) return denied;

  const { id } = await context.params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(id)) {
    return NextResponse.json(
      { message: 'Identificador de pedido inválido.' },
      { status: 400 },
    );
  }

  const result = await loadLabOrderDetail(id);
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
