import { NextResponse } from 'next/server';
import { denyIfLabDisabled, validateSameOrigin } from '../../../../lib/bff-guards';
import { triggerLabScenarioRun } from '../../../../lib/lab-client';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const denied = denyIfLabDisabled();
  if (denied) return denied;

  const originError = validateSameOrigin(request);
  if (originError) return originError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== 'object' ||
    !('scenarioId' in body) ||
    typeof body.scenarioId !== 'string'
  ) {
    return NextResponse.json({ message: 'Indica scenarioId.' }, { status: 400 });
  }

  const sequenceNumber =
    'sequence' in body &&
    typeof body.sequence === 'number' &&
    Number.isInteger(body.sequence) &&
    body.sequence > 0
      ? body.sequence
      : 1;

  const result = await triggerLabScenarioRun(body.scenarioId, sequenceNumber);
  if (!result.ok) {
    const headers: HeadersInit = result.error.requestId
      ? { 'x-request-id': result.error.requestId }
      : {};
    return NextResponse.json(result.error, {
      status: result.error.statusCode,
      headers,
    });
  }

  const headers: HeadersInit = result.requestId
    ? { 'x-request-id': result.requestId }
    : {};
  return NextResponse.json(result.run, { status: 201, headers });
}
