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
 | WorkCommand | AssessmentCommand | PieceCommand | ReplyPageQuery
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
