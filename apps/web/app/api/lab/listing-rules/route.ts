import { NextResponse } from 'next/server';
import { denyIfLabDisabled, validateSameOrigin } from '../../../../lib/bff-guards';
import { createLabListingRule, loadLabListingRules } from '../../../../lib/lab-client';
import {
  MAX_RULE_JSON_BYTES,
  parseIncomingListingRulePayload,
} from '../../../../lib/rule-validation';

export const dynamic = 'force-dynamic';

export async function GET() {
  const denied = denyIfLabDisabled();
  if (denied) return denied;

  const result = await loadLabListingRules();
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

export async function POST(request: Request) {
  const denied = denyIfLabDisabled();
  if (denied) return denied;

  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const rawText = await request.text();
  if (new TextEncoder().encode(rawText).byteLength > MAX_RULE_JSON_BYTES) {
    return NextResponse.json(
      { message: `El cuerpo JSON supera el límite de ${MAX_RULE_JSON_BYTES} bytes.` },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ message: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const validated = parseIncomingListingRulePayload(body);
  if (!validated.ok) {
    return NextResponse.json({ message: validated.message }, { status: 400 });
  }

  const result = await createLabListingRule(validated.payload);
  const headers: HeadersInit = result.requestId
    ? { 'x-request-id': result.requestId }
    : {};

  if (!result.data) {
    return NextResponse.json(
      {
        message: result.errorMessage ?? 'No se pudo guardar la regla.',
        requestId: result.requestId,
      },
      { status: result.status, headers },
    );
  }

  return NextResponse.json(result.data, { status: result.status, headers });
}
