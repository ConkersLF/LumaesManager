export const queueName = 'lumaes-diagnostics';
export type ProbeMode = 'ok' | 'retry' | 'fail';
export interface Probe {
  mode: ProbeMode;
}
export interface Readiness {
  status: 'ready' | 'unavailable';
  environment: string;
  version: string;
}

export type LabJob = { scope: string } & (Probe | {run: string; resource: string; accountId: string});
export * from './admin-sales';
export * from './api-usage';

/** Private F11 BFF. Identifiers and decimal quantities stay strings on the wire. */
export type CatalogClass='standard'|'engraving'|'ambiguous'|'unknown';
export type RuleStatus='active'|'inactive'|'inherited'|'conflict'|'unconfigured';
export type SendStatus='PREPARED'|'QUEUED'|'RESERVED'|'VALIDATING'|'SENDING'|'ACCEPTED'|'CONFIRMED'|
  'REJECTED'|'UNCERTAIN'|'BLOCKED'|'CANCELLED'|'STALE'|'MANUAL_REVIEW';
export type DecisionStatus='CANCELLED'|'WAITING_PAYMENT'|'NOT_REQUIRED'|'WAITING_DATA'|'WAITING_CONVERSATION'|
  'MANUAL_REVIEW'|'ALREADY_REQUESTED'|'ALREADY_PROVIDED'|'DRAFT_READY'|'BLOCKED'|'STALE';
type Slice={page?:number;size?:number};
type Edit={expected:number;reason:string};
type MessageFields={name:string;body:string;ceiling:number};
export type LocalCatalogCommand=
 | BoardQuery | ReleaseQuery | WorkCommand | AssessmentCommand | PieceCommand | ReplyPageQuery
 | {op:'install'|'list'|'sendSummary'}
 | ({op:'catalogPage';search?:string;classification?:CatalogClass;configuration?:RuleStatus;
    sort?:'name'|'sku'|'item';direction?:'asc'|'desc'}&Slice)
 | {op:'preview';item:string;variation?:string|null;sku?:string|null;quantity:string|null}
 | ({op:'revise';request:string;product:string;slot?:1|2;active:boolean;unknownVariants?:boolean;
    kind:'engraving'|'standard';design?:'text'|'design'|'name'|'logo'|null;additional?:boolean;
    instructions?:string|null;template?:string|null}&Edit)
 | {op:'evaluate';request:string;orders:string[]}
 | {op:'history'|'decide'|'decisionPreview'|'decisionCurrent'|'decisionHistory';request:string}
 | ({op:'decisionReview';reason?:string}&Slice)
 | ({op:'templateList'}&Slice)
 | {op:'templateDetail'|'sendHistory';id:string}
 | ({op:'templateCreate'}&MessageFields&Edit)
 | ({op:'templateRevise';id:string}&MessageFields&Edit)
 | ({op:'templateActivate'|'templateDeactivate';id:string}&Edit)
 | {op:'templatePreview';id:string;lines:{product:string;quantity:string}[]}
 | ({op:'orderPersonalization';sale:string}&Slice)
 | ({op:'sendPage';sale?:string;state?:SendStatus;request?:string;id?:string;from?:string;to?:string;reason?:string}&Slice);
export type LocalContract={commercial:false;automationAllowed:false;source:'contract'};
export type LocalPage=LocalContract&{page:number;size:number;total:number};
export type LocalTemplate=MessageFields&{id:string;series:string;version:number;active:boolean;created:string;
 actor:string;reason:string|null;action:string|null;purpose:'engraving';variables:string[];required:string[]};
export type LocalTemplates=LocalPage&{head:number;current:string|null;rows:LocalTemplate[]};
export type LocalPreview=LocalContract&{text:string|null;length:number|null;limit:number;variables:string[];
 instructions:string[];errors:string[];warnings:string[]};
export type LocalResolution={classification:CatalogClass;reason:string;quantity:string|null;rule:string|null;
 version:number|null;review:boolean;candidates:{id:string;version:number}[]};
export type LocalRule={id:string;product:string;version:number;slot:number;active:boolean;current:boolean;
 kind:'standard'|'engraving';design:string|null;instructions:string|null;additional:boolean;template:string|null;
 fallback:boolean;unknownVariants:boolean;actor:string;reason:string;created:string;effective:string};
export type LocalProducts=LocalPage&{products:{id:string;item:string;variation:string;sku:string|null;name:string;
 version:number;state:RuleStatus;resolved:LocalResolution}[];history:LocalRule[];conflicts:string[];pending:string[]};
export type LocalDecision={id:string;version:number;state:DecisionStatus;original:DecisionStatus;reason:string;
 draft:string|null;template:string|null;orders:string[];created:string;expires:string;invalidated:string|null};
export type LocalIntent={id:string;request:string;state:SendStatus;created:string;updated:string;error:string|null;
 attempts:number;duplicates:number};
export type LocalSendHistory=LocalContract&{row:LocalIntent&{receipt:string|null;draftVersion:number;templateVersion:number};
 history:{state:SendStatus;at:string;reason:string|null}[]};
export type LocalMonitoring=LocalPage&{rows:(LocalIntent&{orders:string[]})[];groups:{state:SendStatus;count:number}[];
 last:{id:string;state:SendStatus;updated:string}|null;latest:{error:string;updated:string}|null;
 pending:number;oldestMs:number|null;duplicates:number;consumer:'unknown';interlock:'unknown'};
export type LocalOrderHistory=LocalPage&{sale:string;pack:string|null;requests:{request:string;
 evaluation:{evaluated:string;review:boolean;incomplete:boolean;lines:(LocalResolution&{item:string;order:string;
 variation:string|null;sku:string|null})[];summary:Record<CatalogClass,string>&{units:string|null;lineCount:number}};
 records:LocalDecision[];sends:(LocalSendHistory&{decision:string})[]}[]};
export type LocalCatalogError={status:400|401|403|404|409|413|503};

export type ReplyState='PENDING'|'CORRELATED'|'UNMATCHED'|'AMBIGUOUS'|'MANUAL_REVIEW'|'BLOCKED'|'STALE';
export type ReplyPageQuery=Slice&{op:'replyPage';sale?:string;request?:string;notice?:string;
  conversation?:string;state?:ReplyState;provenance?:boolean};
export type ReplyPage=LocalPage&{requiresReview:true;complete:false;rows:{
  notice:string;pack:string;origin:'created'|'sync'|'reconcile';observed:string;duplicate:boolean;
  state:ReplyState;recorded:ReplyState;orders:string[];requests:string[];decisions:string[];intents:string[];
  history?:{at:string;event:string}[];
  message:null|{id:string;external:string;conversation:string;reported:string;direction:'incoming';
    attachments:{id:string;size:string|null;name:string|null;type:string|null;availability:'unverified'}[]}
}[]};

export type PieceFields=Partial<Record<'name'|'text'|'phrase'|'date'|'logo'|'design'|'notes'|'file',string>>;
export type PiecePlan={common?:PieceFields;groups?:{from:number;to:number;fields:PieceFields}[];
 units?:{piece:number;fields:PieceFields}[]};
type PieceEdit={sale:string;line:string;expected:number;evaluation:string;reason:string;plan:PiecePlan;
 notices?:string[];list?:string;column?:'name'|'text'};
export type PieceCommand=
 | {op:'replyContent'|'replyFiles';sale:string;notice:string}
 | {op:'pieceList';sale:string}
 | {op:'pieceHistory';sale:string;line:string;before?:number}
 | {op:'pieceRead';sale:string;line:string;version?:number;piece?:number}
 | (PieceEdit&{op:'piecePreview';list:string;column:'name'|'text'})
 | (PieceEdit&{op:'pieceSave';confirm?:string});

type AssessmentPage={sale:string;page?:number;size?:number};
export type AssessmentCommand=
 | {op:'pieceRequirements';sale:string;rule:string;expected:number;alternatives:(keyof PieceFields)[][];exclusions?:(keyof PieceFields)[][]}
 | (AssessmentPage&{op:'assessmentPreview'|'assessmentCurrent'|'assessmentHistory'})
 | (AssessmentPage&{op:'assessmentSave';expected:string})
 | (AssessmentPage&{op:'assessmentUnits';line:string;filter?:'all'|'complete'|'incomplete'|'files'});

export type WorkReason='CHECKED'|'UNCHANGED'|'INCORPORATED'|'PARTIAL'|'CORRECTION'|'AMBIGUOUS'|'INTERVENTION'|
 'WRONG_TEXT'|'DAMAGED'|'INCOMPLETE'|'LAYOUT'|'DESIGN'|'DEFECT'|'PREPARATION'|'LOST'|'DATE'|'QUANTITY';
type WorkSelection={line:string;ranges:[number,number][];count:number};
type WorkWrite={op:'workApply';sale:string;expected:number;fingerprint:string;request:string;reason:WorkReason};
export type WorkCommand=
 | {op:'workStatus'|'workHistory'|'workMessages'|'workUnits';sale:string;page?:number;size?:number;line?:string;action?:string}
 | (WorkWrite&(
  {action:'REVIEW';notice:string}|
  {action:'APPROVE';human:true;restart?:true}|
  {action:'RELEASE'|'SUSPEND'|'FINISH'}|
  ({action:'REJECT'|'CORRECT';fields:(keyof PieceFields)[]}&Partial<WorkSelection>)|
  ({action:'PREPARE'|'START'|'ENGRAVE'|'INCIDENT'|'REPLACE'|'VERIFY'|'FAIL'}&WorkSelection)));

export type BoardState='UNKNOWN'|'WAITING'|'PARTIAL'|'INCOMPLETE'|'REVIEW'|'READY'|'APPROVED'|'RELEASED'|
 'PREPARING'|'ENGRAVING'|'QUALITY'|'INCIDENT'|'SUSPENDED'|'COMPLETED'|'CANCELLED'|'STANDARD';
export type ApprovalState='PENDING_APPROVAL'|'APPROVED'|'REJECTED'|'CORRECTION_REQUIRED'|'STALE'|'CANCELLED';
export type WorkStage='UNRELEASED'|'RELEASED'|'SUSPENDED'|'CANCELLED'|'COMPLETED';
export type UnitState='PENDING'|'PREPARED'|'IN_PROGRESS'|'ENGRAVED'|'QUALITY_APPROVED'|'INCIDENT'|'CANCELLED'|'SUSPENDED';
export type AssessmentState='NOT_REQUIRED'|'UNASSESSED'|'UNASSIGNED'|'PARTIAL_COVERAGE'|'INCOMPLETE'|
 'FILE_PENDING'|'CONFLICT'|'MANUAL_REVIEW'|'SUFFICIENT'|'STALE'|'CANCELLED';
export type BoardFilters={sale?:string;item?:string;sku?:string;status?:string;category?:BoardState;
 approval?:ApprovalState;production?:UnitState;incident?:boolean;pendingMessage?:boolean;from?:string;to?:string};
export type BoardQuery=Slice&{op:'personalizationBoard';filters?:BoardFilters;sort?:'asc'|'desc'};
export type ReleaseQuery=Slice&({op:'workReleases';sale:string}|{op:'releaseUnits';sale:string;release:string;
 line:string;from?:number;to?:number});
export type BoardLine={line:string;item:string;variation:string|null;sku:string|null;quantity:string|null;
 classification:CatalogClass;product:string|null;version:number|null;rule:string|null};
export type BoardAmounts={eligible:number|null;assigned:number|null;complete:number|null;released:number;
 verified:number;pending:number|null;incidents:number};
export type BoardRow=BoardAmounts&{sale:string;observed:string;status:string;paid:boolean;lines:BoardLine[];
 category:BoardState;approval:ApprovalState;stage:WorkStage;messages:number;pendingMessage:boolean;
 assessment:AssessmentState;reasons:string[];coverage:number|null;sufficiency:number|null;
 physical:Partial<Record<UnitState,number>>;effective:Record<UnitState,number>;inProduction:boolean};
export type BoardTotals=BoardAmounts&{categories:Record<BoardState,number>;inProduction:number;
 withIncident:number;withPendingMessage:number;approvedOrders:number;releasedOrders:number;reviewOrders:number;incompleteOrders:number};
export type BoardResponse=LocalPage&{filters:BoardFilters;sort:'asc'|'desc';rows:BoardRow[];indicators:BoardTotals};
export type AdminError=LocalCatalogError;
export type WorkAction=Extract<WorkCommand,{op:'workApply'}>['action'];
export type ReleaseLine={line:string;eligible:number;instructions:string|null;requirementVersion:number|null;notices:string[]};
export type WorkMeta=LocalContract&{version:number;fingerprint:string;assessment:string|null;approval:ApprovalState;
 decision:string|null;release:string|null;stage:WorkStage;synthetic:true};
export type UnitDetail={piece:number;state:UnitState;effective:UnitState;attempt:number;incidents:number};
export type ReleaseInfo={id:string;version:number;created:string;approval:string;assessment:string;
 revision:string;current:boolean;latest:boolean;lines:ReleaseLine[];stops:WorkReason[];reasons:string[]};
export type ReleaseUnitsResponse=WorkMeta&LocalPage&{selected:ReleaseInfo;readOnly:true;from:number;to:number;
 physical:Partial<Record<UnitState,number>>;rows:(UnitDetail&{last:WorkAction;lastAt:string;verified:boolean})[]};
export type AssessmentCounts={eligible:number;assigned:number;unassigned:number;complete:number;incomplete:number;
 conflicts:number;review:number;files:number;coverage:number|null;sufficiency:number|null;state:AssessmentState;reasons:string[]};
export type AssessmentSummary=AssessmentCounts&{sale:string;revision:string;status:string;acquired:string|null;unresolvedLines:number};
export type AssessmentLine=AssessmentCounts&{line:string;item:string;variation:string|null;active:boolean;quantity:string|null;
 classification:CatalogClass;rule:string|null;ruleVersion:number|null;requirements:{alternatives:string[][];exclusions:string[][]}|null;
 requirementVersion:number|null;evaluation:string|null;instructions:string|null;version:number|null;notices:string[]};
export type PieceInfo={id:string;scope:string;sale:string;line:string;revision:string;item:string;variation:string|null;quantity:number;
 evaluation:string;rule:string;ruleVersion:number;version:number;previous:number|null;assigned:number;pending:number;
 actor:string;created:string;stale:boolean;state:'DRAFT'|'PARTIAL'|'RECORDED'|'STALE'|'SUPERSEDED'};
type Access<T>=LocalContract&{requiresReview:true}&({outcome:'OK'}&T|{outcome:'DAMAGED'|'UNAVAILABLE'});
type MessageMeta={reply:string;observed:string;origin:string};
type PageOf<T>=LocalPage&{rows:T[]};
type CheckResult=PageOf<AssessmentLine>&{approved:false;production:false;summary:AssessmentSummary;status:AssessmentState;fingerprint:string;saved:{id:string;created:string}|null};
export type WorkDetails={revision:string;binding?:string;line?:string;ranges?:[number,number][];count?:number;lines?:ReleaseLine[];release?:string;
 approval?:string;priorRelease?:string|null;notice?:string;reply?:string;instructions?:string|null;human?:boolean;restart?:boolean;
 fields?:string[];before?:{from:number;to:number;state:UnitState;attempt:number}[]};
export type PersonalizationResponses={
 personalizationBoard:BoardResponse;
 replyPage:ReplyPage;replyContent:Access<MessageMeta&{text:string}>;
 replyFiles:Access<MessageMeta&{files:{id:string;name:string|null;size:string|null;declared:string|null;verified:null;digest:null;state:'UNVERIFIED'|'BLOCKED'}[]}>;
 pieceList:Access<{rows:PieceInfo[]}>;pieceHistory:Access<{rows:PieceInfo[]}>;
 pieceRead:Access<PieceInfo&{plan:PiecePlan;reason:string;notices:string[];effective?:{piece:number;fields:PieceFields;origin:Record<string,string>;replaced:string[]}}>;
 piecePreview:Access<{plan:PiecePlan;duplicates:number[];assigned:number;pending:number;confirm:string}>;
 pieceSave:Access<PieceInfo>;pieceRequirements:LocalContract&{id:string;rule:string;version:number};
 assessmentPreview:CheckResult;assessmentCurrent:CheckResult;assessmentSave:CheckResult;
 assessmentHistory:PageOf<{id:string;actor:string;created:string;current:boolean;state:AssessmentState;summary:AssessmentSummary}>;
 assessmentUnits:PageOf<{piece:number;complete:boolean;reasons:string[];origin:Record<string,string>;replaced:string[];reference?:string}>&{fingerprint:string};
 workStatus:WorkMeta&PageOf<ReleaseLine>&{summary:AssessmentSummary;approved:number;released:number;states:Record<UnitState,number>;
  attempts:number;additionalAttempts:number;incidents:number;completed:boolean;canWork:boolean};
 workUnits:WorkMeta&PageOf<UnitDetail>;workReleases:WorkMeta&PageOf<ReleaseInfo>;releaseUnits:ReleaseUnitsResponse;
 workHistory:WorkMeta&PageOf<{id:string;actor:string;action:WorkAction;reason:WorkReason;version:number;created:string;details:WorkDetails;assessment:string|null;fingerprint:string}>;
 workMessages:WorkMeta&PageOf<{notice:string;state:ReplyState;accessible:boolean;resolution:WorkReason|null;version:number|null}>;
 workApply:LocalContract&{synthetic:true;id:string;version:number;action:WorkAction;replay:boolean};
};

// Resolve the operator's civil date with the installed IANA rules, including historical DST.
export function mexicoMidnight(day:string):string{
 const target=Date.parse(day+'T00:00:00.000Z');
 if(!Number.isFinite(target)||new Date(target).toISOString().slice(0,10)!==day)throw new RangeError('date');
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',
  day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 let t=target;
 for(let i=0;i<3;i++){
  const p=Object.fromEntries(fmt.formatToParts(t).map(x=>[x.type,x.value]));
  const local=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);
  if(local===target)return new Date(t).toISOString();
  t+=target-local;
 }
 throw new RangeError('midnight');
}
export type PersonalizationRequest=ReplyPageQuery|PieceCommand|AssessmentCommand|WorkCommand|BoardQuery|ReleaseQuery;
export type PersonalizationResult<T extends PersonalizationRequest>=PersonalizationResponses[T['op']];
