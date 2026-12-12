import type { CommercialStatus, LabOrderDetail, LabOrderLineDetail } from '@lumaes/contracts/dist/contracts';
import { DEMO_REFERENCE_CLOCK } from '@lumaes/contracts/dist/demo-data';

type Sale = {id: string; status: CommercialStatus; group: string | null; lines: {listingId?:string; sku: string; units: number; variation: string}[]};
type Message = {id?: string; from: 'buyer'|'seller'; date: string; text?: string; attachments?: {id:string;filename:string;mimeType:string}[]; file?: {id: string; mime: string}};
export const contactLabels = {
  accepted:'Solicitud automática enviada', standard:'Producto estándar, sin solicitud de personalización',
  unpaid:'Sin envío por estado de la venta', restricted:'Contacto restringido',
  uncertain:'Entrega incierta, requiere revisión', rejected:'Solicitud rechazada, requiere revisión', guide_missing:'Guía no disponible, requiere revisión',
  prior:'Conversación previa, requiere revisión', review:'Revisión de catálogo o pedido requerida',
};
export type Frame = {
  automation?: keyof typeof contactLabels;
  order?: Sale; changed?: Sale; orders?: Sale[];
  products?: {id: string; name: string; priceMXN: string}[]; personalization?: boolean[];
  messages?: Message[]; conversation?: string;
  arrivals?: {receipt: string; simulatedAt: string}[];
  policy?: {allowed: boolean; reason: string}; uncertain?: boolean;
  shipment?: {status: string; deadline?: string | null};
};

export function projectLabOrder(run: string, scenario: string, frames: Frame[], generatedAt: string): LabOrderDetail | undefined {
  const source = frames.find(f => f.products && f.order);
  const sale = frames.find(f => f.changed)?.changed ?? source?.order;
  if (!source || !sale) return;
  const history = frames.find(f => f.messages);
  const uncertain = frames.some(f => f.uncertain);
  const policy = frames.find(f => f.policy)?.policy;
  const shipment = frames.find(f => f.shipment)?.shipment;
  const deadline = shipment?.status === 'unavailable' ? null : shipment?.deadline ?? null;
  const minutes = deadline ? (Date.parse(deadline) - Date.parse(DEMO_REFERENCE_CLOCK)) / 60000 : null;
  const messages = (history?.messages ?? []).map((m,i) => ({
    id: run+'-msg-'+i, externalMessageRef:m.id ?? null, sender:m.from, bodyText:m.text ?? null, sentAt:m.date,
    deliveryResult: m.from === 'seller' ? 'accepted' as const : null,
    attachments:m.attachments?.map(a=>({...a,guidePath:'/api/v1/lab/guides/'+encodeURIComponent(a.id)})) ?? (m.file ? [{id:m.file.id, filename:null, mimeType:m.file.mime}] : []),
  }));
  const lines: LabOrderLineDetail[] = sale.lines.map((line,i) => {
    const product = source.products![i];
    const personalized = !!source.personalization?.[i];
    return {id:run+'-line-'+i,lineRef:String(i+1), listingExternalRef:line.listingId ?? product.id, sku:line.sku, productName:product.name,
      variation:line.variation, quantity:line.units, unitPrice:product.priceMXN, currency:'MXN', personalized,
      pendingAssignmentUnits:personalized ? line.units : 0};
  });
  const personalized = lines.reduce((n,l)=>n+l.pendingAssignmentUnits,0);
  const total = lines.reduce((n,l)=>n+l.quantity,0);
  const replied = messages.some(m=>m.sender==='buyer');
  const incomplete = scenario === 'G' && replied;
  const contact = frames.some(f => f.automation === 'accepted') ? 'accepted' : frames.find(f => f.automation)?.automation;
  const reason = policy?.reason ?? null;
  return {
    id:run, externalRef:sale.id+' · '+run, packRef:sale.group, account:{channel:'fixture',sellerRef:'DEMO'},
    soldAt:null, total:(lines.reduce((n,l)=>n+Math.round(Number(l.unitPrice)*100)*l.quantity,0)/100).toFixed(2), currency:'MXN',
    commercialStatus:sale.status, paymentStatus:sale.status==='paid'?'confirmed':sale.status==='pending'?'pending':'unknown',
    instructionStatus:contact && ['guide_missing','rejected','review'].includes(contact)?'needs_review':!personalized?'not_required':incomplete?'incomplete':replied||uncertain?'needs_review':messages.some(m=>m.sender==='seller')?'awaiting_reply':'awaiting_request',
    ...(contact ? {contactStatus:contact,contactNote:contactLabels[contact]} : {}),
    ...(incomplete ? {instructionNote:'Se recibió Alba para el primer lapicero. Falta el nombre para el segundo lapicero.'}:{}),
    productionStatus:personalized?'pending_release':'not_applicable',hasUncertainSend:uncertain,
    shipping:{status:shipment?.status ?? null,deadlineAt:deadline,deadlineStatus:minutes===null?'unknown':minutes<0?'overdue':minutes<=120?'near_deadline':'on_time',deadlineSource:deadline?'simulator-fixture':null},
    units:{total,personalized,standard:total-personalized,pendingAssignment:personalized},
    linePreviews:lines.map(l=>({sku:l.sku,productName:l.productName,variation:l.variation,quantity:l.quantity,personalized:l.personalized})),
    linePreviewsTruncated:false,totalLineCount:lines.length,generatedAt,isSimulated:true,buyer:null,relatedPackOrders:[],lines,linesTruncated:false,
    conversation:history ? {id:run+'-thread',externalThreadRef:history.conversation ?? 'sim-thread',
      eligibility:{status:policy ? policy.allowed?'allowed':'restricted':'unknown',reasonLabel:reason ?? 'Sin información',reasonCode:reason,checkedAt:DEMO_REFERENCE_CLOCK},
      uncertainSend:uncertain?{id:run+'-send',attemptedAt:DEMO_REFERENCE_CLOCK,reasonLabel:'Sin confirmación de entrega',blocksAutomaticRetry:true}:null,
      messages,messagesTruncated:false,totalMessageCount:messages.length}:null,
  };
}
