import {expect,it} from 'vitest';
import {readDashboard,readDetail,readIntegration,readSales,salesRoute} from '@lumaes/contracts';
import {authorized,frontendOnly} from '../src/admin-sales';

const base={commercial:false,automationAllowed:false,environment:'testing',source:'contract'};
const request=(s:string,path='sales')=>salesRoute(path,new URLSearchParams(s));
const c={id:'a',generation:'b',permissions:['orders','shipments'],status:'CONNECTED',expiresAt:new Date(Date.now()+60000),scopes:['read']};
it.each(['limit=51','offset=-1','limit=0','limit=1&limit=2','offset=10001','seller=1','business=2','generation=a','connection=3','external=1.1','review=1','from=2026-01-01','to=2026-02-30T00:00:00.000Z','payment=foo%20bar'])('reject %s',s=>expect(()=>request(s)).toThrow());
it('dashboard dates only',()=>expect(()=>request('status=paid','dashboard')).toThrow());
it('no parameters on integration',()=>expect(()=>request('limit=1','integration')).toThrow());
it('no arbitrary routes',()=>expect(request('','sales/foo/bar')).toBeNull());
it('thirty digits',()=>expect(request('','sales/'+'9'.repeat(30))?.detail).toBe('9'.repeat(30)));
it('no oversized ID',()=>expect(request('','sales/'+'9'.repeat(31))).toBeNull());
it('boundaries',()=>expect(request('limit=50&offset=10000')).toMatchObject({limit:50,offset:10000}));
it('pin and capabilities',()=>expect(authorized(c,'a/b')).toBe(true));
it.each(['x/b','a/x'])('invalid pin %s',pin=>expect(authorized(c,pin)).toBe(false));
it('missing scope',()=>expect(authorized({...c,scopes:[]},'a/b')).toBe(false));
it('no expired access',()=>expect(authorized({...c,expiresAt:new Date(0)},'a/b')).toBe(false));
it('disabled environment',()=>{
 const old=process.env.APP_ENV;
 try{process.env.APP_ENV='development';expect(frontendOnly).toThrow()}finally{process.env.APP_ENV=old}
});
const empty={...base,total:0,rows:[],limit:20,offset:0};
it('empty success',()=>expect(readSales(empty)).toEqual(empty));
it('no private fields',()=>expect(()=>readSales({...empty,access:'test'})).toThrow());
it('no commercial mode',()=>expect(()=>readSales({...empty,commercial:true})).toThrow());
it('incomplete response',()=>expect(()=>readDetail({...base,order:{}})).toThrow());
it('invalid dashboard',()=>expect(()=>readDashboard({...base,orders:null})).toThrow());
it('reduced snapshot',()=>expect(readIntegration({...base,mode:'snapshot',receiver:'disabled',services:[],connection:null,capabilities:[],alerts:['stop'],stopped:true,summary:null}).summary).toBeNull());
