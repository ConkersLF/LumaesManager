import {createHash} from 'node:crypto';
import {mac,type Ring} from './custody';

// A change in custody must invalidate display hints. Never return this witness to the client.
export function witness(r:Ring|undefined,fingerprint:string,reviews:string[]){
 if(!r)return null;
 const keyId=(k:Buffer)=>createHash('sha256').update(k).digest('hex');
 const material=[...r.keys].sort(([a],[b])=>a.localeCompare(b)).map(([id,k])=>[id,keyId(k)]);
 return mac(r.integrity,JSON.stringify(['board-v1',fingerprint,reviews,material,r.legacy?keyId(r.legacy):null,keyId(r.alias)]));
}
