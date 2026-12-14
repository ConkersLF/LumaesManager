export type Product={id:string;scope:string;item:string;variation:string;sku:string|null};
export type Revision={id:string;scope:string;product:string;slot:number;version:number;active:boolean;
  effective:Date;fallback:boolean;unknownVariants:boolean;kind:string};
export type Input={item:string;variation:string|null;sku:string|null;quantity:string|null};
type Kind='engraving'|'standard'|'unknown'|'ambiguous';
export function current<T extends Revision>(rules:T[],instant:Date){
  const latest=new Map<string,T>();
  for(const r of rules){
    if(r.effective>instant)continue;
    const key=r.product+'/'+r.slot;
    if((latest.get(key)?.version??0)<r.version)latest.set(key,r);
  }
  return [...latest.values()].sort((a,b)=>a.id.localeCompare(b.id));
}

export function classifyCatalog(scope:string,line:Input,products:Product[],rules:Revision[],at:Date){
  const quantity=line.quantity&&/^[1-9]\d{0,29}$/.test(line.quantity)?line.quantity:null;
  const result=(classification:Kind,reason:string,chosen?:Revision,candidates:Revision[]=[])=>({
    classification,reason,quantity,rule:chosen?.id??null,version:chosen?.version??null,
    candidates:candidates.map(r=>({id:r.id,version:r.version})),
    evaluated:at.toISOString(),review:classification==='unknown'||classification==='ambiguous',
    automationAllowed:false as const
  });
  if(!quantity||!/^MLM[1-9]\d{0,29}$/.test(line.item)||line.variation!==null&&!/^\d{1,30}$/.test(line.variation))
    return result('unknown','insufficient');
  const listing=products.filter(p=>p.scope===scope&&p.item===line.item);
  const base=listing.find(p=>!p.variation);
  if(!base)return result('unknown','unconfigured');
  const variants=listing.filter(p=>p.variation);
  if(!line.variation&&variants.length)return result('unknown','missing_variant');
  const exact=variants.find(p=>p.variation===line.variation);
  const product=exact??(!line.variation?base:undefined);
  if(product?.sku&&line.sku&&product.sku!==line.sku)return result('ambiguous','sku_mismatch');
  const active=current(rules.filter(r=>r.scope===scope),at);
  const specific=active.filter(r=>r.product===exact?.id);
  const general=active.filter(r=>r.product===base.id&&r.fallback);
  const pool=specific.length?specific:general;
  const matches=pool.filter(r=>r.active);
  if(!matches.length)return result('unknown',pool.length?'inactive':'no_rule',undefined,pool);
  if(!specific.length&&line.variation&&!exact&&matches.some(r=>!r.unknownVariants))
    return result('unknown','unknown_variant');
  if(matches.length!==1)return result('ambiguous','conflict',undefined,matches);
  const r=matches[0];
  if(r.kind!=='engraving'&&r.kind!=='standard')return result('unknown','invalid_rule');
  return result(r.kind,specific.length?'variant':'publication',r);
}

export function summarize(lines:ReturnType<typeof classifyCatalog>[]){
  const counts={engraving:0n,standard:0n,unknown:0n,ambiguous:0n};
  let missing=0;
  for(const l of lines){
    if(l.quantity)counts[l.classification]+=BigInt(l.quantity);
    else missing++;
  }
  return {lineCount:lines.length,missingQuantity:missing,
    units:missing?null:Object.values(counts).reduce((a,b)=>a+b,0n).toString(),
    ...Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,v.toString()]))};
}
