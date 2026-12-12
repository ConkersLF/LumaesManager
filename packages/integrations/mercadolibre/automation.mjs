import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { adapter } from './simulated.mts';
const catalog = async () => JSON.parse(await readFile('/lab/listing-guides.json','utf8'));
export async function listingRules(db) {
  const initial = await catalog();
  if (!db) return initial;
  const saved = await db.labListingRule.findMany({orderBy:{id:'asc'}});
  return initial.concat(saved.map(row=>row.rule));
}
export async function guideBytes(id,db) {
  // Versioned files remain readable for previously saved order details.
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,72}-v[1-9][0-9]{0,5}$/.test(id)) return null;
  if (db && /^upload-[a-f0-9]{64}-v1$/.test(id)) {
    const saved = await db.labGuide.findUnique({where:{id}});
    return saved ? Buffer.from(saved.png) : null;
  }
  try {
    const bytes = await readFile('/lab/guides/'+id+'.png');
    return bytes.length <= 512*1024 && bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) ? bytes : null;
  } catch { return null; }
}
export async function instructions(lines,db) {
  const rules = await listingRules(db);
  const groups = new Map();
  const personalization = [];
  let review = false;
  for (const line of lines) {
    const rule = rules.find(p=>p.id===line.listingId && p.sku===line.sku);
    const enabled = rule && Object.hasOwn(rule.variants,line.variation) ? rule.variants[line.variation] : undefined;
    personalization.push(enabled === true);
    if (enabled === false) continue;
    if (!rule || enabled !== true) { review = true; continue; }
    const units = (groups.get(rule.id)?.units ?? 0) + line.units;
    groups.set(rule.id,{rule,units});
  }
  if (review) return {status:'review',personalization};
  if (!groups.size) return {status:'standard',personalization};
  const parts = [], attachments = new Map();
  for (const {rule,units} of groups.values()) {
    const bytes = rule.guide && await guideBytes(rule.guide,db);
    if (!bytes || !rule.template || !rule.fonts?.length) return {status:'guide_missing',personalization};
    const filename = rule.guide+'.png';
    attachments.set(rule.guide,{id:rule.guide,filename,mimeType:'image/png',data:bytes.toString('base64')});
    const pieces = Array.from({length:Math.min(units,10)},(_,i)=>'Pieza '+(i+1)+': texto _____ / tipografía _____').join('\n');
    const request = rule.template.replaceAll('{names}',units===1?'el nombre o texto exacto':'los '+units+' nombres o textos exactos').replaceAll('{units}',String(units)).replaceAll('{pieces}',units>10?'Numera los textos del 1 al '+units+'.':pieces);
    parts.push(rule.name+' ('+units+(units===1?' pieza). Guía: ':' piezas). Guía: ')+filename+'. Elige únicamente entre '+rule.fonts.join(' o ')+'.\n'+request);
  }
  return {text:'¡Gracias por tu compra! Te adjuntamos los ejemplos para tu grabado.\n'+parts.join('\n\n'),attachments:[...attachments.values()],personalization};
}
export async function processSale({run,resource,accountId},db) {
  const channel = adapter(run);
  const sale = await channel.sale();
  if (sale.id !== resource) return {status:'review'};
  const key = JSON.stringify([accountId,run,sale.id]);
  const attempts = db.labContactAttempt;
  const previous = await attempts.findUnique({where:{key}});
  if (previous) return {status:previous.status};
  if (sale.status !== 'paid') return {status:'unpaid'};
  const plan = await instructions(sale.lines,db);
  if (!plan.text) return plan;
  if (!(await channel.eligibility()).allowed) return {status:'restricted'};
  if ((await channel.history()).messages.length) {
    const concurrent = await attempts.findUnique({where:{key}});
    return {status:concurrent?.status ?? 'prior'};
  }
  // A crash or timeout after reservation leaves delivery uncertain and blocks retries.
  const claim = await attempts.createMany({data:{key,status:'uncertain'},skipDuplicates:true});
  if (!claim.count) return {status:(await attempts.findUniqueOrThrow({where:{key}})).status};
  let status;
  try { status = (await channel.send(plan.text,plan.attachments)).accepted ? 'accepted' : 'rejected'; }
  catch (error) { status = error.status === 413 || error.status === 415 ? 'rejected' : 'uncertain'; }
  await attempts.update({where:{key},data:{status}});
  return {status};
}
