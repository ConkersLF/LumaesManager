import { NextResponse } from 'next/server';
import { denyIfLabDisabled, validateSameOrigin } from '../../../../lib/bff-guards';
import { uploadLabGuidePng } from '../../../../lib/lab-client';
import { MAX_GUIDE_BYTES, validatePngBuffer } from '../../../../lib/rule-validation';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const denied = denyIfLabDisabled();
  if (denied) return denied;

  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('image/png')) {
    return NextResponse.json(
      { message: 'Se requiere una imagen con Content-Type image/png.' },
      { status: 400 },
    );
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader && Number(contentLengthHeader) > MAX_GUIDE_BYTES) {
    return NextResponse.json(
      { message: 'La imagen PNG supera el límite máximo de 512 KiB.' },
      { status: 400 },
    );
  }

  const buffer = await request.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const validationError = validatePngBuffer(bytes);
  if (validationError) {
    return NextResponse.json({ message: validationError }, { status: 400 });
  }

  const result = await uploadLabGuidePng(bytes);
  const headers: HeadersInit = result.requestId
    ? { 'x-request-id': result.requestId }
    : {};

  if (!result.data) {
    return NextResponse.json(
      {
        message: result.errorMessage ?? 'No se pudo guardar la guía PNG.',
        requestId: result.requestId,
      },
      { status: result.status, headers },
    );
  }

  return NextResponse.json(result.data, { status: result.status, headers });
}
