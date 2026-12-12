export interface Sale { id:string; status:string; lines: {sku:string; units:number; variation:string}[] }
export interface Channel {
  sale():Promise<Sale>;
  eligibility():Promise<{allowed:boolean;reason:string}>;
  send(text:string, attachments?: {id:string; filename:string; mimeType:string; data:string}[]):Promise<{accepted:boolean}>;
  history():Promise<{messages:unknown[]}>;
}
export class ChannelError extends Error {
  constructor(publicStatus:number, message:string){super(message);this.status=publicStatus;}
  status:number;
  get recoverable(){return [0,429,500,502,503,504].includes(this.status)}
}
export function endpoint(env:NodeJS.ProcessEnv) {
  if(!['development','testing'].includes(env.APP_ENV??'') || env.ML_MODE!=='disabled' || env.SIM_BASE_URL!=='http://wiremock:8080') throw Error('Destino de simulación inválido');
  return env.SIM_BASE_URL;
}
export function adapter(run:string,env=process.env,http=fetch):Channel {
  if(!/^[a-zA-Z0-9-]{1,80}$/.test(run)) throw Error('Identificador inválido');
  const base=endpoint(env)+'/sim/'+run;
  const timeout=Number(env.SIM_TIMEOUT_MS??500);
  if(!Number.isInteger(timeout)||timeout<20||timeout>10000)throw Error('Timeout inválido');
  async function call(path:string,body?:unknown){
    let response;
    try{response=await http(base+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(timeout),headers:{'content-type':'application/json','x-correlation-id':run},body:body?JSON.stringify(body):undefined})}catch{throw new ChannelError(0,'Transporte incierto')}
    if(!response.ok)throw new ChannelError(response.status,'Respuesta HTTP del simulador');
    try{return await response.json()}catch{throw new ChannelError(422,'JSON inválido')}
  }
  function invalid():never {throw new ChannelError(422,'Contrato incompleto')}
  return {
    async sale(){const s=await call('/sale');return typeof s?.id==='string' && ['paid','pending','cancelled'].includes(s.status)&&Array.isArray(s.lines)&&s.lines.every((l:Sale['lines'][number])=>typeof l?.sku==='string' && Number.isInteger(l.units)&&l.units>0 && typeof l.variation==='string')?s:invalid()},
    async eligibility(){const e=await call('/eligibility');return typeof e?.allowed==='boolean' && typeof e.reason==='string'?e:invalid()},
    async send(text,attachments){const e=await call('/messages',attachments ? {text,attachments} : {text});return typeof e?.accepted==='boolean'?e:invalid()},
    async history(){const h=await call('/history');return Array.isArray(h?.messages)?h:invalid()}
  };
}
