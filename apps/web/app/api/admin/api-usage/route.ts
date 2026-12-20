import { apiOrigin, localResources, requireTesting } from '@lumaes/config';
import { parseApiUsageQuery, readApiUsageReport } from '@lumaes/contracts';
import { sessionHeaders } from '../../../../lib/admin-session';

export const dynamic = 'force-dynamic';

const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
};

function error(status: number, code: string) {
  return Response.json({ error: code }, { status, headers });
}

export function HEAD() {
  return error(405, 'method');
}

export function POST() {
  return error(405, 'method');
}

export function PUT() {
  return error(405, 'method');
}

export function PATCH() {
  return error(405, 'method');
}

export function DELETE() {
  return error(405, 'method');
}

export async function GET(request: Request) {
  try {
    requireTesting();
    if (
      !localResources().simulation ||
      process.env.FRONTEND_TEST !== 'private' ||
      process.env.ML_MODE !== 'disabled'
    ) {
      throw Error();
    }
  } catch {
    return error(403, 'environment');
  }

  const h = request.headers;
  const origin = h.get('origin');
  const site = h.get('sec-fetch-site');
  if (
    h.get('host') !== 'web:3000' ||
    (origin && origin !== 'http://web:3000') ||
    (site && site !== 'same-origin' && site !== 'none') ||
    [...h.keys()].some((k) =>
      /^x-(user|seller|business|connection|generation|owner|role|identity|lumaes)/i.test(k),
    )
  ) {
    return error(403, 'denied');
  }

  const url = new URL(request.url);
  try {
    parseApiUsageQuery(url.searchParams);
  } catch {
    return error(400, 'parameters');
  }

  const auth = await sessionHeaders();
  if (!auth.cookie) {
    return error(401, 'session_required');
  }

  try {
    const upstream = await fetch(`${apiOrigin}/admin/api-usage${url.search}`, {
      headers: auth,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    });
    if (!upstream.ok) {
      const codes: Record<number, string> = {
        400: 'parameters',
        401: 'session_invalid',
        403: 'denied',
        404: 'missing',
      };
      return codes[upstream.status]
        ? error(upstream.status, codes[upstream.status]!)
        : error(503, 'unavailable');
    }

    const decoded = readApiUsageReport(await upstream.json());
    if (
      decoded.commercial !== false ||
      decoded.automationAllowed !== false ||
      decoded.readOnly !== true ||
      decoded.synthetic !== true ||
      decoded.environment !== 'testing' ||
      decoded.source !== 'api_usage_monitor'
    ) {
      return error(503, 'unavailable');
    }

    const serialized = JSON.stringify(decoded);
    if (
      /"(?:access_token|refresh_token|client_secret|password|cookie|authorization|authorization_code|oauth_code|code_verifier|code_challenge|raw_body|buyer|address|headers|tokens)":/i.test(
        serialized,
      ) ||
      /(?:APP_USR-\d{4,}|TG-\d{4,}|Bearer\s+[A-Za-z0-9._-]{8,}|lumaes_session=|[?&]code=)/i.test(
        serialized,
      )
    ) {
      return error(503, 'unavailable');
    }

    return Response.json(decoded, { headers });
  } catch (e) {
    return e instanceof Error && e.name === 'TimeoutError'
      ? error(504, 'timeout')
      : error(503, 'unavailable');
  }
}
