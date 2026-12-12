import { NextResponse } from 'next/server';
import { denyIfLabDisabled, validateSameOrigin } from '../../../../lib/bff-guards';
import { triggerWiremockGlobalReset } from '../../../../lib/lab-client';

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
    !('scope' in body) ||
    !('confirm' in body) ||
    body.confirm !== true ||
    (body.scope !== 'wiremock' && body.scope !== 'run')
  ) {
    return NextResponse.json(
      { message: 'Se requiere confirmación explícita y alcance válido.' },
      { status: 400 },
    );
  }

  if (body.scope === 'run') {
    const runId = 'runId' in body && typeof body.runId === 'string' ? body.runId : '';
    if (!runId) {
      return NextResponse.json({ message: 'Falta runId para reiniciar corrida.' }, { status: 400 });
    }
    return NextResponse.json({
      ok: true,
      mode: 'local-preview',
      message: `Corrida ${runId} removida del inspector local sin alterar el resto de WireMock.`,
      requestId: null,
    });
  }

  const resetResult = await triggerWiremockGlobalReset();
  const headers: HeadersInit = resetResult.requestId
    ? { 'x-request-id': resetResult.requestId }
    : {};
  return NextResponse.json(resetResult, {
    status: resetResult.ok ? 200 : 502,
    headers,
  });
}
