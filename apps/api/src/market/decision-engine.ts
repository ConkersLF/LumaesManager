import type {Market} from './connection';

// Metadata only. F08 fixes mark_as_read=false, validates pack/seller and cannot authorize sending.
export async function readPages(market:Pick<Market,'conversation'>,pack:string){
  const messages:{id:string;outbound:boolean;created:string|null}[]=[];
  let total:string|undefined,lane:string|null|undefined;
  try{
    for(let i=0;i<10;i++){
      const page=await market.conversation(pack,{offset:messages.length,limit:10});
      const p=page.paging;
      if(page.pack!==pack||p.offset!==String(messages.length)||page.status!=='active'||
        (i>0&&(lane!==page.lane||total!==p.total))||!page.messages.length)break;
      lane=page.lane;total=p.total;
      for(const {id,outbound,created} of page.messages){
        if(!created||!id||messages.some(m=>m.id===id))return {messages,paged:false};
        messages.push({id,outbound,created});
      }
      if(String(messages.length)===total)return {messages,paged:true};
    }
  }catch{return {messages,paged:false}}
  return {messages,paged:false};
}

export const templateBody='Hola, gracias por tu compra. Para personalizar {productos}, ¿nos compartes los datos del grabado de cada pieza? Si varias llevan el mismo diseño, indícanos cuáles.';
export type Piece={item:string;variation:string|null;quantity:string;name:string;design:string|null};
export function validBody(body:string){
  const plain=body.replace('{productos}','');
  return Array.from(body).length<=350&&plain!==body&&!!plain.trim()&&
    /^[\p{L}\p{M}\d .,¡!¿?:;()-]+$/u.test(plain);
}
export function render(body:string,lines:Piece[],max:number){
  if(!validBody(body)||!Number.isInteger(max)||max<1||max>350||!lines.length)return null;
  const parts:string[]=[];
  for(const l of lines){
    if(!/^[1-9]\d{0,29}$/.test(l.quantity)||!/^([\p{L} ]{1,70})$/u.test(l.name)||
       !['name','text','logo','design'].includes(l.design??''))return null;
    const detail=l.design==='name'?'nombre':l.design==='logo'?'logotipo':l.design==='text'?'texto':'diseño';
    parts.push(l.quantity+' × '+l.name.toLowerCase()+' ('+detail+')');
  }
  const text=body.replace('{productos}',parts.join(', '));
  return Array.from(text).length<=max?text:null;
}

export type Proof={
  source:'controlled';coverage?:{line:string;quantity:string;revision:string}[];completePack:boolean;verified:boolean;historyComplete:boolean;allowed:boolean;
  purchased:string;limit:number;uncertain:boolean;
  messages:{id:string;outbound:boolean;created:string;meaning:'requested'|'provided'|'unclear'|'unrelated';verified:boolean}[];
};
export type OrderState={external:string;status:string;total:string|null;paid:string|null;currency:string|null;
  payments:unknown;cancellation:unknown;quality:string;reconcile:boolean;reasons:string[]};
function cents(s:unknown){
  if(typeof s!=='string'||!/^\d{1,40}(?:\.\d{1,2}0*)?$/.test(s))return null;
  const [units,fraction='']=s.split('.');
  return BigInt(units)*100n+BigInt((fraction+'00').slice(0,2));
}
export function payment(o:OrderState){
  if(o.status==='cancelled')return 'CANCELLED';
  if(!o.cancellation||typeof o.cancellation!=='object'||Array.isArray(o.cancellation)||
    Object.keys(o.cancellation).length||o.status==='pending_cancel')return 'MANUAL_REVIEW';
  if(['confirmed','payment_required','payment_in_process','partially_paid'].includes(o.status))return 'WAITING_PAYMENT';
  if(o.status!=='paid'||o.currency!=='MXN'||o.quality!=='valid'||
    (o.reconcile&&(!o.reasons.length||o.reasons.some(r=>r!=='rule'))))return 'MANUAL_REVIEW';
  const total=cents(o.total);
  if(!total||!Array.isArray(o.payments)||!o.payments.length||cents(o.paid)!==total)return 'WAITING_DATA';
  let sum=0n;
  const seen=new Set<string>();
  for(const p of o.payments){
    const amount=cents(p?.amount);
    if(!amount||typeof p.id!=='string'||!p.id||seen.has(p.id)||p.order!==o.external||
      p.status?.raw!=='approved'||p.currency!==o.currency||!p.approved||!Number.isFinite(Date.parse(p.approved))||
      (p.paid!=null&&cents(p.paid)!==amount))return 'WAITING_DATA';
    seen.add(p.id);sum+=amount;
  }
  return sum===total?'settled':'WAITING_DATA';
}

export function contact(proof:Proof,now:number,expected:{line:string;quantity:string;revision:string}[]=[]){
  if(proof.source!=='controlled'||proof.uncertain!==false||proof.allowed!==true)return 'BLOCKED';
  if(!proof.verified)return 'WAITING_CONVERSATION';
  const purchase=Date.parse(proof.purchased);
  if(!Number.isFinite(purchase)||purchase>now||now-purchase>86400000)return 'MANUAL_REVIEW';
  if(proof.historyComplete!==true||!Array.isArray(proof.messages))return 'WAITING_DATA';
  const ids=new Set<string>();
  let requested=false,provided=false;
  for(const m of proof.messages){
    const stamp=Date.parse(m.created);
    if(!m.id||ids.has(m.id)||!Number.isFinite(stamp)||stamp<purchase||stamp>now||
      m.verified!==true||typeof m.outbound!=='boolean')return 'MANUAL_REVIEW';
    ids.add(m.id);
    if(m.meaning==='provided'&&!m.outbound)provided=true;
    else if(m.meaning==='requested'&&m.outbound)requested=true;
    else if(m.meaning!=='unrelated')return 'MANUAL_REVIEW';
  }
  if(requested||provided){
    const coverage=proof.coverage;
    if(!expected.length||!Array.isArray(coverage)||coverage.length!==expected.length||
      !expected.every(x=>coverage.some(y=>x.line===y.line&&x.quantity===y.quantity&&x.revision===y.revision)))
      return 'MANUAL_REVIEW';
  }
  return provided?'ALREADY_PROVIDED':requested?'ALREADY_REQUESTED':'clear';
}
