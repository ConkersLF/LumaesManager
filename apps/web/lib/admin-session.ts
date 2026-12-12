import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { apiOrigin, localResources } from '@lumaes/config';

export async function sessionHeaders(): Promise<Record<string,string>> {
  const values = (await cookies()).getAll('lumaes_session');
  if (values.length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(values[0].value)) return {};
  return { cookie: 'lumaes_session=' + values[0].value };
}

export async function authRequest(action: 'session'|'login'|'logout', body?: string) {
  try {
    localResources();
    const write = action !== 'session';
    return await fetch(apiOrigin + '/auth/' + action, {
      method: write ? 'POST' : 'GET', redirect:'error', cache:'no-store',
      headers:{...await sessionHeaders(), ...(write ? {'x-lumaes-action':'1','content-type':'application/json'} : {})},
      signal:AbortSignal.timeout(5000), body:write ? body ?? '{}' : undefined,
    });
  } catch { return new Response(null,{status:503}); }
}

export async function requireAdmin() {
  const response = await authRequest('session');
  if (!response.ok) redirect('/login');
}

export function sameOrigin(request: Request) {
  const host = request.headers.get('host');
  const allowed = ['localhost:3000','127.0.0.1:3000'];
  if (process.env.APP_ENV === 'testing') allowed.push('web:3000');
  const site = request.headers.get('sec-fetch-site');
  return !!host && allowed.includes(host) && request.headers.get('origin') === 'http://' + host &&
    (!site || site === 'same-origin');
}
