import { apiOrigin, localResources } from '@lumaes/config';
import { sameOrigin, sessionHeaders } from './admin-session';

export function enabled(req:Request) {
  try {
    const c=localResources();
    return c.environment==='testing' && c.simulation && process.env.F05_ENABLED==='fixture' &&
      req.headers.get('host')==='web:3000';
  } catch { return false; }
}
export async function forward(req:Request, action:'start'|'callback') {
  const headers={'cache-control':'no-store','referrer-policy':'no-referrer'};
  if (!enabled(req) || !sameOrigin(req)) return new Response(null,{status:403,headers});
  if (new URL(req.url).search || req.headers.get('content-type')?.split(';')[0]!=='text/plain' ||
      Number(req.headers.get('content-length') ?? Infinity)>200) return new Response(null,{status:400,headers});
  try {
    const res=await fetch(apiOrigin+'/auth/mercadolibre/'+action,{
      method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000),
      headers:{...await sessionHeaders(),'x-lumaes-action':'1','content-type':'text/plain'},body:await req.text(),
    });
    if (res.status!==200 && res.status!==400) return new Response(null,{status:res.status,headers});
    if(action==='start' && !res.ok) return new Response(null,{status:400,headers});
    const result=await res.json();
    if (action==='start' && res.ok && typeof result.url==='string' &&
        result.url.startsWith('http://oauthfake:8080/authorization?'))
      return Response.json({url:result.url},{headers});
    const status=['invalid','cancelled','rejected','uncertain','simulated'].includes(result.status) ? result.status : 'invalid';
    return Response.json({status},{status:res.status,headers});
  } catch { return new Response(null,{status:503,headers}); }
}
