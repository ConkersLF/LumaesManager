import {it,expect,vi,afterEach} from 'vitest';
import {POST} from '../app/api/admin/catalog/route';
vi.mock('@lumaes/config',()=>({requireTesting:()=>{},apiOrigin:'http://api',localResources:()=>({simulation:true})}));
vi.mock('./admin-session',()=>({sessionHeaders:async()=>({cookie:'fixture'})}));
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals()});
it.each(['offline','commercial','environment','revoked'])('F115 BFF %s',async mode=>{
  vi.stubEnv('ML_MODE','disabled');
  vi.stubEnv('FRONTEND_TEST',mode==='environment'?'off':'private');
  const upstream=vi.fn(async()=>{
    if(mode==='offline')throw Error('private');
    return Response.json({commercial:true,automationAllowed:false,source:'contract'},{status:mode==='revoked'?401:200});
  });
  vi.stubGlobal('fetch',upstream);
  const body=JSON.stringify({op:'sendPage'});
  const res=await POST(new Request('http://web:3000/api/admin/catalog',{method:'POST',body,
    headers:{origin:'http://web:3000',host:'web:3000','content-length':String(body.length),'content-type':'application/json'}}));
  const status=mode==='environment'?403:mode==='revoked'?401:503;
  expect(res.status).toBe(status);
  expect(await res.json()).toEqual({status});
  if(mode==='environment')expect(upstream).not.toHaveBeenCalled();
});
