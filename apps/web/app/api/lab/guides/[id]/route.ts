import { NextResponse } from 'next/server';
import { denyIfLabDisabled } from '../../../../../lib/bff-guards';
import { fetchLabGuideBytes } from '../../../../../lib/lab-client';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const denied = denyIfLabDisabled();
  if (denied) return denied;

  const { id } = await context.params;
  const result = await fetchLabGuideBytes(id);
  const headers = new Headers({
    'content-type': result.contentType,
    'cache-control': 'no-store',
  });
  if (result.requestId) {
    headers.set('x-request-id', result.requestId);
  }

  return new NextResponse(result.body, {
    status: result.status,
    headers,
  });
}
