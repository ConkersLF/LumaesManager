import {apiOrigin} from '@lumaes/config';
import {enabled} from '../../../../lib/oauth';
import {sameOrigin,sessionHeaders} from '../../../../lib/admin-session';
async function handle(req:Request){
  const headers={'cache-control':'no-store'};
  if(!enabled(req)||new URL(req.url).search)return new Response(null,{status:403,headers});
  const write=req.method==='POST';
  if(write&&(!sameOrigin(req)||req.headers.get('x-lumaes-action')!=='disconnect'))
    return new Response(null,{status:403,headers});
  try{
    const r=await fetch(apiOrigin+'/auth/mercadolibre/connection',{method:req.method,cache:'no-store',
      headers:{...await sessionHeaders(),...(write?{'x-lumaes-action':'1'}:{})},
      redirect:'error',signal:AbortSignal.timeout(5000)});
    if(!r.ok)return new Response(null,{status:r.status,headers});
    const {status,provider,environment,seller,authorizedAt,renewedAt,expiresAt,reviewAt,scope,error,endedAt,reauthorize}=await r.json();
    return Response.json({status,provider,environment,seller,authorizedAt,renewedAt,expiresAt,reviewAt,
      scope,error,endedAt,reauthorize,commercial:false},{headers});
  }catch{return new Response(null,{status:503,headers})}
}
export const GET=handle;
export const POST=handle;
