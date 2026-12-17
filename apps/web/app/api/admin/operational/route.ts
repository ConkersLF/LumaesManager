import {apiOrigin,localResources,requireTesting} from '@lumaes/config';
import {sessionHeaders} from '../../../../lib/admin-session';

const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
function reject(status:number){return Response.json({status},{status,headers})}
export async function POST(req:Request){
  try{
    requireTesting();
    const h=req.headers;
    if(!localResources().simulation||process.env.FRONTEND_TEST!=='private'||process.env.ML_MODE!=='disabled'||
      h.get('host')!=='web:3000'||h.get('origin')!=='http://web:3000'||
      (h.has('sec-fetch-site')&&h.get('sec-fetch-site')!=='same-origin')||
      [...h.keys()].some(k=>/^x-(user|seller|business|connection|generation|owner|role|identity|lumaes)/i.test(k)))
      return reject(403);
    if(new URL(req.url).search||h.get('content-type')?.split(';')[0]!=='application/json')return reject(400);
    const auth=await sessionHeaders();
    if(!auth.cookie)return reject(401);
    const size=Number(h.get('content-length'));
    if(!Number.isInteger(size)||size<1||size>4096)return reject(413);
    const body=await req.text();
    if(Buffer.byteLength(body)!==size)return reject(400);
    const result=await fetch(apiOrigin+'/admin/operational',{method:'POST',redirect:'error',cache:'no-store',
      headers:{...auth,'content-type':'application/json','x-lumaes-action':'1'},body,signal:AbortSignal.timeout(6000)});
    if(!result.ok)return reject([400,401,403,404,409,413].includes(result.status)?result.status:503);
    const data=await result.json();
    if(data?.commercial!==false||data?.automationAllowed!==false||data?.source!=='contract')return reject(503);
    return Response.json(data,{headers});
  }catch{return reject(503)}
}
