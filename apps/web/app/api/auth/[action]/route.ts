import { authRequest, sameOrigin } from '../../../../lib/admin-session';

type Context = {params:Promise<{action:string}>};
const headers = {'Cache-Control':'private, no-store'};
const reject = (status:number) => Response.json({authenticated:false},{status,headers});

export async function GET(_request: Request, context:Context) {
  if ((await context.params).action !== 'session') return reject(404);
  const result = await authRequest('session');
  if (!result.ok) return reject(result.status);
  return Response.json(await result.json(),{headers});
}

export async function POST(request:Request, context:Context) {
  const {action} = await context.params;
  if (action !== 'login' && action !== 'logout') return reject(404);
  if (!sameOrigin(request)) return reject(403);
  let body: string | undefined;
  if (action === 'login') {
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reject(400);
    const reader = request.body?.getReader();
    if (!reader) return reject(400);
    const bytes = new Uint8Array(4096);
    let size = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      if (size + part.value.length > bytes.length) { await reader.cancel(); return reject(413); }
      bytes.set(part.value,size);
      size += part.value.length;
    }
    body = new TextDecoder().decode(bytes.subarray(0,size));
  }
  const result = await authRequest(action,body);
  if (!result.ok) return reject(result.status);
  const cookie = result.headers.get('set-cookie');
  if (!cookie) return reject(503);
  const response = Response.json({authenticated:action === 'login'},{headers});
  response.headers.set('set-cookie',cookie);
  return response;
}
