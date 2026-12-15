import type {PieceFields,PiecePlan} from '@lumaes/contracts';

export type Input=Record<string,unknown>;
export const object=(v:unknown):v is Input=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const within=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=max;
export function parsePlan(raw:unknown,total:number,design:string|null,additional:boolean,files:Set<string>,
 list:unknown,column:unknown,fail:(code:number)=>never){
 function check(ok:unknown):asserts ok{if(!ok)fail(400)}
 function exact(v:unknown,keys:string[]):asserts v is Input{
  check(object(v)&&Object.keys(v).every(k=>keys.includes(k)));
 }
 const allowed=additional?['name','text','phrase','date','logo','design','notes','file']:
   ['notes',design??'',...(design==='logo'||design==='design'?['file']:[])];
 function fields(v:unknown):PieceFields{
  exact(v,allowed);
  check(Object.keys(v).length);
  for(const [k,x] of Object.entries(v)){
   check(typeof x==='string'&&x.trim()&&x.length<=256&&[...x].every(c=>c.charCodeAt(0)>=32&&c.charCodeAt(0)!==127));
   if(k==='file')check(files.has(x));
  }
  return v;
 }
 exact(raw,['common','groups','units']);
 const common=raw.common===undefined?undefined:fields(raw.common);
 const groups=raw.groups??[],units=raw.units??[];
 check(Array.isArray(groups)&&Array.isArray(units)&&raw.groups!==null&&raw.units!==null);
 const assigned=new Set<number>(),individual=new Set<number>();
 if(common)for(let n=1;n<=total;n++)assigned.add(n);
 let end=0;
 const ranges=groups.map(g=>{
  exact(g,['from','to','fields']);
  const {from,to}=g;
  check(within(from,total)&&within(to,total)&&from<=to);
  if(from<=end)return fail(409);
  end=to;
  for(let n=from;n<=to;n++)assigned.add(n);
  return {from,to,fields:fields(g.fields)};
 });
 const rows=units.map(u=>{
  exact(u,['piece','fields']);
  const {piece}=u;
  check(within(piece,total));
  if(individual.has(piece))return fail(409);
  individual.add(piece);assigned.add(piece);
  return {piece,fields:fields(u.fields)};
 });
 const duplicates:number[]=[];
 if(list!==undefined){
  check(typeof list==='string'&&(column==='name'||column==='text'));
  const lines=list.replace(/\r\n?/g,'\n').split('\n'),seen=new Set<string>();
  check(lines.length<=total&&lines.length<=500);
  const numbered=/^\d+\.\s+/u.test(lines[0]);
  lines.forEach((line,i)=>{
   const piece=i+1;
   const match=/^(\d+)\.\s(.+)$/u.exec(line);
   check(numbered?match&&match[1]===String(piece):!/^\s*\d+[.)]/.test(line));
   const value=match?match[2]:line;
   if(seen.has(value))duplicates.push(piece);
   seen.add(value);
   if(individual.has(piece))fail(409);
   rows.push({piece,fields:fields({[column]:value})});
   assigned.add(piece);
  });
 }else check(column===undefined);
 return {plan:{common,groups:ranges,units:rows},assigned:assigned.size,duplicates};
}
export function composePiece(plan:PiecePlan,piece:number){
 const group=plan.groups?.find(x=>x.from<=piece&&piece<=x.to);
 const unit=plan.units?.find(x=>x.piece===piece);
 const fields:PieceFields={},origin:Record<string,string>={},replaced:string[]=[];
 for(const [source,values] of Object.entries({common:plan.common,group:group?.fields,unit:unit?.fields})){
  for(const [k,value] of Object.entries(values??{})){
   if(Object.hasOwn(fields,k))replaced.push(k);
   fields[k as keyof PieceFields]=value;
   origin[k]=source;
  }
 }
 return {piece,fields,origin,replaced};
}
