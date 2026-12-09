// Fixed-category fictional consultation and author-request commands.
// All changes share the parent work's optimistic version and journal transaction.
import {REPORT_TYPES} from './operations-demo.mjs';
import {AUTHOR_REQUESTS} from './operations-dashboard.mjs';
import {reviewMove} from './demo-review.mjs';
const clone=x=>structuredClone(x);
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const exact=(body,keys)=>Object.keys(body).length===keys.length&&keys.every(k=>Object.hasOwn(body,k));
const nonterminal=s=>!['withdrawn','rejected'].includes(s);
export const CASE_ROLES={report:'reviewer',resolve_report:'approver',request_change:'author',accept_request:'approver',close_request:'approver'};
export function hasUrgent(r){return (r.incidents||[]).some(i=>i.status==='open'&&i.priority==='urgent');}
export function hasOpenRequest(r){return (r.requests||[]).some(q=>q.status==='open');}
export function caseRows(r,role){
 const requests=(r.requests||[]).map(q=>({id:q.id,type:q.type,label:AUTHOR_REQUESTS[q.type].label,revision:q.revision,status:q.status}));
 if(role==='author')return {requests};
 return {requests,incidents:(r.incidents||[]).map(i=>({id:i.id,type:i.type,label:REPORT_TYPES[i.type].label,priority:i.priority,status:i.status,revision:i.revision})),urgent:hasUrgent(r)};
}
export function caseCommand(r,actor,body){
 const action=body.action,base=['action','expectedVersion'];
 if(!Object.hasOwn(CASE_ROLES,action))return null;
 if(actor.role!==CASE_ROLES[action])fail(403,'role forbidden');
 const incidents=clone(r.incidents||[]),requests=clone(r.requests||[]);
 let next={...r},changed=false;
 if(action==='report'){
  if(!exact(body,[...base,'type'])||!Object.hasOwn(REPORT_TYPES,body.type))fail(400,'invalid report');
  if(r.status!=='published'||incidents.length>=20||incidents.some(i=>i.type===body.type&&i.status==='open'))fail(409,'report unavailable or duplicate');
  incidents.push({id:'mock-case-'+String(incidents.length+1).padStart(2,'0'),type:body.type,priority:REPORT_TYPES[body.type].priority,revision:r.revision,status:'open'});
 }else if(action==='resolve_report'){
  if(!exact(body,[...base,'caseId'])||typeof body.caseId!=='string')fail(400,'invalid case command');
  const i=incidents.find(i=>i.id===body.caseId&&i.status==='open');
  if(!i)fail(409,'case unavailable');
  if(i.priority==='urgent'&&!['suspended','withdrawn','rejected'].includes(r.status))fail(409,'urgent case requires confirmed nonpublication');
  i.status='resolved';
 }else if(action==='request_change'){
  if(!exact(body,[...base,'type'])||!Object.hasOwn(AUTHOR_REQUESTS,body.type))fail(400,'invalid request');
  if(requests.length>=30||hasOpenRequest(r)||!nonterminal(r.status)||(body.type!=='withdraw'&&r.status!=='published'))fail(409,'request unavailable or duplicate');
  requests.push({id:'mock-request-'+String(requests.length+1).padStart(2,'0'),type:body.type,revision:r.revision,status:'open'});
 }else{
  if(!exact(body,[...base,'requestId'])||typeof body.requestId!=='string')fail(400,'invalid request command');
  const q=requests.find(q=>q.id===body.requestId&&q.status==='open');
  if(!q)fail(409,'request unavailable');
  const target=AUTHOR_REQUESTS[q.type].action;
  const stale=q.revision!==r.revision||!nonterminal(r.status)||(target==='update'&&r.status!=='published');
  if(action==='close_request'){
   if(!stale)fail(409,'active request cannot be closed as stale');
   q.status='superseded';
  }else{
   if(stale)fail(409,'stale request');
   if(target==='update'&&hasUrgent(r))fail(409,'urgent case must be handled first');
   const moved=reviewMove(r,target);
   if(!moved)fail(409,'invalid request transition');
   next={...r,...moved,evidence:{},declaration:target==='update'?null:r.declaration};
   q.status='processed';changed=true;
  }
 }
 return {...next,incidents,requests,version:r.version+1};
}
