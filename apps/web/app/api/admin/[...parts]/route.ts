import {apiOrigin,requireTesting,localResources} from '@lumaes/config';
import {salesRoute} from '@lumaes/contracts';
import {sessionHeaders} from '../../../../lib/admin-session';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"frame-ancestors 'none'",'X-Frame-Options':'DENY'};
function error(status:number,error:string){return Response.json({error},{status,headers})}
export function HEAD(){return error(405,'method')}
export async function GET(request:Request){
  try{
    requireTesting();
    if(!localResources().simulation||process.env.FRONTEND_TEST!=='private'||process.env.ML_MODE!=='disabled')throw Error();
  }catch{return error(403,'environment')}
  const h=request.headers,origin=h.get('origin'),site=h.get('sec-fetch-site');
  if(h.get('host')!=='web:3000'||(origin&&origin!=='http://web:3000')||
    (site&&site!=='same-origin'&&site!=='none')||
    [...h.keys()].some(k=>/^x-(user|seller|business|connection|generation|owner|role|identity|lumaes)/i.test(k)))return error(403,'denied');
  const url=new URL(request.url);
  let route;
  try{route=salesRoute(url.pathname.slice('/api/admin/'.length),url.searchParams)}catch{return error(400,'parameters')}
  if(!route)return error(404,'route');
  const auth=await sessionHeaders();
  if(!auth.cookie)return error(401,'session_required');
  try{
    const result=await fetch(apiOrigin+'/admin/'+route.path+url.search,{headers:auth,cache:'no-store',
      redirect:'error',signal:AbortSignal.timeout(6000)});
    if(!result.ok){
      const errors:Record<number,string>={400:'parameters',401:'session_invalid',403:'denied',404:'missing'};
      return errors[result.status]?error(result.status,errors[result.status]!):error(503,'unavailable');
    }
    return Response.json(route.decode(await result.json()),{headers});
  }catch(e){return e instanceof Error&&e.name==='TimeoutError'?error(504,'timeout'):error(503,'unavailable')}
}