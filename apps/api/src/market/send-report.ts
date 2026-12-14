import type {Database} from '../inbox';
type Tx=Pick<Database,'sendIntent'|'sendAudit'>;
export async function sendReport(tx:Tx,scope:string,id?:string){
  const base={source:'contract',commercial:false,automationAllowed:false};
  if(id){
    const row=await tx.sendIntent.findFirst({where:{id,scope},select:{id:true,request:true,state:true,
      draftVersion:true,templateVersion:true,attempts:true,created:true,updated:true,receipt:true,error:true,duplicates:true}});
    if(!row)return null;
    return {...base,row,history:await tx.sendAudit.findMany({where:{intent:id},select:{state:true,at:true,reason:true},orderBy:{at:'asc'}})};
  }
  const pending={scope,state:{in:['PREPARED','QUEUED','RESERVED','VALIDATING','SENDING']}};
  const oldest=await tx.sendIntent.findFirst({where:pending,orderBy:{created:'asc'},select:{created:true}});
  const latest=await tx.sendIntent.findFirst({where:{scope,error:{not:null}},orderBy:{updated:'desc'},select:{error:true,updated:true}});
  const summary=await tx.sendIntent.aggregate({where:{scope},_max:{updated:true},_sum:{duplicates:true}});
  const groups=await tx.sendIntent.groupBy({by:['state'],where:{scope},_count:true});
  const rows=await tx.sendIntent.findMany({where:{scope},orderBy:{updated:'desc'},take:50,
    select:{id:true,state:true,created:true,updated:true,error:true,request:true,attempts:true}});
  return {...base,groups,rows,latest,consumer:'unknown',interlock:'unknown',oldestMs:oldest?Date.now()-+oldest.created:null,
    lastActivity:summary._max.updated,duplicates:summary._sum.duplicates??0};
}
