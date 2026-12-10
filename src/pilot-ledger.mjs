// Fictional, in-memory server-side pilot. Never use this as production identity or a real ledger.
import {createHash,randomBytes} from 'node:crypto';
import {GATES,demoFixture,initReviewBook,makePendingFixture,reviewMove,reviewCheck,mockVisible,demoProjection} from './demo-review.mjs';
import {INTAKE_KEYS} from './operations-demo.mjs';
import {CASE_ROLES,hasUrgent,hasOpenRequest,caseRows,caseCommand} from './pilot-cases.mjs';
import {buildPilotReport} from './pilot-report.mjs';
import {buildPilotReviewQueue} from './pilot-review-queue.mjs';

const clone=v=>structuredClone(v);
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const statusError=(code,message)=>Object.assign(new Error(message),{status:code});
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const fields=(body,keys)=>plain(body)&&Object.keys(body).length===keys.length&&keys.every(k=>Object.hasOwn(body,k));
const positive=n=>Number.isSafeInteger(n)&&n>0;
const allIntake=v=>Array.isArray(v)&&v.length===INTAKE_KEYS.length&&new Set(v).size===v.length&&INTAKE_KEYS.every(k=>v.includes(k));
const policy={draft:['submit'],submitted:['start'],reviewing:['check','candidate','changes','reject'],changes_requested:['submit'],approved_candidate:['publish','start'],published:['suspend','update','withdraw'],suspended:['start','withdraw'],withdrawn:[],rejected:[]};
const roles={...CASE_ROLES,submit:'author',start:'reviewer',check:'reviewer',candidate:'reviewer',changes:'reviewer',reject:'reviewer',publish:'approver',suspend:'approver',update:'approver',withdraw:'approver'};
const seedEvidence=(id,revision)=>Object.fromEntries(GATES.map(k=>[k,{ref:'mock-seed:'+id+':'+k,revision,reviewer:'mock-seed-reviewer',mode:'fictional'}]));
function currentPublic(app,record){
 const a=demoProjection([app],{[app.appId]:record})[0];
 return a?digest(a):null;
}
function evidenceDigest(record){
 return digest(GATES.map(k=>record.evidence[k]??null));
}
function evidenceComplete(record){
 return GATES.every(k=>{
  const e=record.evidence[k];
  return e&&e.revision===record.revision&&e.mode==='fictional'&&typeof e.reviewer==='string'&&typeof e.ref==='string';
 });
}
function boundVisible(app,record){
 return !!record&&mockVisible(app,{[app.appId]:record})&&evidenceComplete(record)&&record.approval?.contentDigest===currentPublic(app,record)&&record.approval?.evidenceDigest===evidenceDigest(record)&&record.approval?.revision===record.revision;
}
export function createPilotLedger(catalog,{replay=[],persist=null}={}){
 if(!Array.isArray(replay)||replay.length>2000||(persist!==null&&typeof persist!=='function'))throw statusError(400,'invalid journal options');
 if(catalog?.demo!==true||catalog.schemaVersion!==1||!Array.isArray(catalog.items)||catalog.items.length!==10||!Array.isArray(catalog.creators))throw statusError(400,'fictional catalog required');
 const pending=makePendingFixture(catalog),apps=clone([...catalog.items,pending]);
 if(apps.some(a=>!demoFixture(a)))throw statusError(400,'fictional fixtures only');
 const authors=new Map(catalog.creators.filter(c=>/^demo-[a-z0-9-]+$/.test(c.id)&&typeof c.displayName==='string'&&c.displayName.includes('架空')).map(c=>[c.id,{id:c.id,displayName:c.displayName}]));
 if(apps.some(a=>!authors.has(a.creatorId)))throw statusError(400,'fictional authors only');
 const book=initReviewBook(apps,pending.appId),records=new Map(),sessions=new Map(),audit=[];
 let sequence=0,journal=[],replaying=true,faulted=false;
 function healthy(){if(faulted)throw statusError(503,'ledger storage unavailable');}
 for(const a of apps){
  const base=book[a.appId],record={...base,version:1,incidents:[],requests:[],evidence:base.status==='published'?seedEvidence(a.appId,base.revision):{},declaration:null};
  if(base.status==='published')record.approval={...base.approval,approver:'mock-seed-approver',contentDigest:currentPublic(a,record),evidenceDigest:evidenceDigest(record)};
  records.set(a.appId,record);
 }
 const actorList=[
  ...[...authors.values()].filter(c=>apps.some(a=>a.ownerType==='creator'&&a.creatorId===c.id)).map(c=>({id:'mock-author-'+c.id,role:'author',creatorId:c.id})),
  {id:'mock-reviewer',role:'reviewer'},
  {id:'mock-approver',role:'approver'}
 ];
 const tokens={};
 for(const actor of actorList){
  const token=randomBytes(32).toString('hex');
  sessions.set(digest(token),Object.freeze(actor));tokens[actor.id]=token;
 }
 function authenticate(token){
  if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))return null;
  const hash=digest(token),actor=sessions.get(hash);
  return actor?clone(actor):null;
 }
 function actorRequired(token){healthy();const actor=authenticate(token);if(!actor)throw statusError(401,'authentication required');return actor;}
 function item(id){const a=apps.find(x=>x.appId===id);if(!a)throw statusError(404,'not found');return a;}
 function owned(actor,a){return actor.role!=='author'||(a.ownerType==='creator'&&actor.creatorId===a.creatorId);}
 function authorRow(a,r){return {appId:a.appId,title:a.title,revision:r.revision,version:r.version,status:r.status,visible:boundVisible(a,r),declared:r.declaration!==null};}
 function privateRow(actor,a,r){
  const base=authorRow(a,r);
  if(actor.role==='author')return {...base,...caseRows(r,actor.role)};
  return {...base,...caseRows(r,actor.role),evidence:clone(r.evidence),checks:[...r.checks],declaration:clone(r.declaration),approval:clone(r.approval)};
 }
 function myWorks(token){
  const actor=actorRequired(token);
  return apps.filter(a=>a.ownerType==='creator'&&owned(actor,a)).map(a=>privateRow(actor,a,records.get(a.appId)));
 }
 function getWork(token,id){
  const actor=actorRequired(token),a=item(id);
  if(a.ownerType!=='creator'||!owned(actor,a))throw statusError(404,'not found');
  return privateRow(actor,a,records.get(id));
 }
 function publicList(audience='child'){
  healthy();
  if(!['child','parent','teacher'].includes(audience))throw statusError(400,'invalid audience');
  return apps.filter(a=>a.audiences.includes(audience)&&boundVisible(a,records.get(a.appId))).flatMap(a=>demoProjection([a],{[a.appId]:records.get(a.appId)}));
 }
 function publicWork(id,audience='child'){return publicList(audience).find(a=>a.appId===id)||null;}
 function publicAuthors(audience='child'){
  const list=publicList(audience);
  return [...authors.values()].filter(c=>list.some(a=>a.creatorId===c.id)).map(c=>({...c,works:list.filter(a=>a.creatorId===c.id).map(a=>a.appId)}));
 }
 function move(token,id,body){
  const actor=actorRequired(token),a=item(id),r=records.get(id);
  if(a.ownerType!=='creator'||!owned(actor,a))throw statusError(404,'not found');
  if(!plain(body)||!Object.hasOwn(roles,body.action)||!positive(body.expectedVersion))throw statusError(400,'invalid command');
  const action=body.action;
  if(actor.role!==roles[action])throw statusError(403,'role forbidden');
  if(r.version!==body.expectedVersion)throw statusError(409,'stale version');
  if(Object.hasOwn(CASE_ROLES,action)){
   const next=caseCommand(r,actor,body);
   return commit(actor,a,r,next,body);
  }
  if(hasUrgent(r)&&['start','check','candidate','publish','update'].includes(action))throw statusError(409,'urgent case pending');
  if(hasOpenRequest(r)&&['candidate','publish','update'].includes(action))throw statusError(409,'author request pending');
  const expected=action==='submit'?['action','expectedVersion','declarations']:action==='check'?['action','expectedVersion','gate','checked']:action==='publish'?['action','expectedVersion','explicit']:['action','expectedVersion'];
  if(!fields(body,expected))throw statusError(400,'invalid command fields');
  if(!policy[r.status]?.includes(action))throw statusError(409,'invalid transition');
  let next,evidence=clone(r.evidence),declaration=clone(r.declaration);
  if(action==='submit'){
   if(!allIntake(body.declarations))throw statusError(400,'incomplete declarations');
   declaration={mode:'fictional-self-declaration',revision:r.revision,keys:[...INTAKE_KEYS]};
   next=reviewMove(r,'submit');
  }else if(action==='check'){
   if(!GATES.includes(body.gate)||typeof body.checked!=='boolean')throw statusError(400,'invalid gate');
   next=reviewCheck(r,body.gate,body.checked);
   if(body.checked)evidence[body.gate]={ref:'mock-evidence:'+a.appId+':v'+r.revision+':'+body.gate,revision:r.revision,reviewer:actor.id,mode:'fictional'};
   else delete evidence[body.gate];
  }else {
   if(['candidate','publish'].includes(action)&&!evidenceComplete(r))throw statusError(409,'evidence incomplete');
   if(action==='publish'&&body.explicit!==true)throw statusError(400,'explicit approval required');
   next=reviewMove(r,action,{explicit:body.explicit===true});
  }
  if(!next)throw statusError(409,'transition refused');
  if(['submitted','reviewing','changes_requested','suspended','withdrawn','rejected'].includes(next.status)&&action!=='check')evidence={};
  if(next.revision!==r.revision)declaration=null;
  const newRecord={...next,version:r.version+1,evidence,declaration,incidents:clone(r.incidents),requests:clone(r.requests)};
  if(action==='publish')newRecord.approval={...newRecord.approval,approver:actor.id,contentDigest:currentPublic(a,newRecord),evidenceDigest:evidenceDigest(newRecord)};
  return commit(actor,a,r,newRecord,body);
 }
 function commit(actor,a,r,newRecord,body){
  const id=a.appId,action=body.action;
  const event={actorId:actor.id,appId:id,body:clone(body)};
  if(journal.length>=2000)throw statusError(409,'fictional journal limit reached');
  const proposed=[...journal,event];
  if(!replaying&&persist){
   try{persist(clone(proposed));}
   catch{faulted=true;throw statusError(503,'ledger storage unavailable');}
  }
  journal=proposed;
  records.set(id,newRecord);
  audit.push({seq:++sequence,actorId:actor.id,role:actor.role,appId:id,action,from:r.status,to:newRecord.status,revision:newRecord.revision,version:newRecord.version,mode:'fictional'});
  return privateRow(actor,a,newRecord);
 }
 function auditLog(token){
  const actor=actorRequired(token);
  if(!['reviewer','approver'].includes(actor.role))throw statusError(403,'role forbidden');
  return clone(audit);
 }
 function operationsSummary(token){
  const actor=actorRequired(token);
  if(!['reviewer','approver'].includes(actor.role))throw statusError(403,'role forbidden');
  const rows=apps.filter(a=>a.ownerType==='creator').map(a=>({a,r:records.get(a.appId)}));
  const statusCounts=Object.fromEntries(Object.keys(policy).map(k=>[k,rows.filter(x=>x.r.status===k).length]));
  return {mode:'fictional',scope:'current-ledger',total:rows.length,visible:rows.filter(x=>boundVisible(x.a,x.r)).length,statusCounts,urgent:rows.reduce((n,x)=>n+x.r.incidents.filter(i=>i.status==='open'&&i.priority==='urgent').length,0),normal:rows.reduce((n,x)=>n+x.r.incidents.filter(i=>i.status==='open'&&i.priority==='normal').length,0),requests:rows.reduce((n,x)=>n+x.r.requests.filter(q=>q.status==='open').length,0),visits:null,outboundClicks:null};
 }
 function operationsQueue(token){
  const actor=actorRequired(token);
  if(!['reviewer','approver'].includes(actor.role))throw statusError(403,'role forbidden');
  return buildPilotReviewQueue(apps.filter(a=>a.ownerType==='creator').map(a=>privateRow(actor,a,records.get(a.appId))),actor.role,sequence);
 }
 function operationsReport(token,options){return buildPilotReport(operationsSummary(token),audit,options);}
 function revoke(token){
  const actor=actorRequired(token);sessions.delete(digest(token));return {revoked:true,role:actor.role};
 }
 for(const event of replay){
  if(!fields(event,['actorId','appId','body'])||!Object.hasOwn(tokens,event.actorId))throw statusError(400,'invalid journal actor');
  move(tokens[event.actorId],event.appId,event.body);
 }
 replaying=false;
 return {tokens:Object.freeze({...tokens}),authenticate,myWorks,getWork,publicList,publicWork,publicAuthors,move,auditLog,operationsSummary,operationsQueue,operationsReport,revoke,journalSnapshot:()=>{healthy();return clone(journal);}};
}
