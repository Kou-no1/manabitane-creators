import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createPilotLedger} from '../src/pilot-ledger.mjs';
import {createPilotHttp} from '../src/pilot-http.mjs';
import {openPilotStore,createStoredPilotLedger} from '../src/pilot-store.mjs';
import {GATES} from '../src/demo-review.mjs';
const html=fs.readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const catalog=JSON.parse(html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const app='demo-water',author='mock-author-demo-science',other='mock-author-demo-math',reviewer='mock-reviewer',approver='mock-approver';
const fresh=()=>createPilotLedger(catalog);
const cmd=(s,actor,action,extra={},id=app)=>s.move(s.tokens[actor],id,{action,expectedVersion:s.getWork(s.tokens[actor],id).version,...extra});
const fail=(fn,status)=>assert.throws(fn,e=>e.status===status);
const report=(s,type='privacy')=>cmd(s,reviewer,'report',{type});
const request=(s,type='content')=>cmd(s,author,'request_change',{type});
const row=(s,role=approver)=>s.getWork(s.tokens[role],app);
test('operator records only fixed categories with no publication change',()=>{
 const s=fresh();const r=report(s);assert.equal(r.incidents[0].priority,'urgent');assert.equal(r.incidents[0].status,'open');assert.ok(s.publicWork(app));assert.equal(r.version,2);
 fail(()=>report(s),409);fail(()=>report(s,'unknown'),400);fail(()=>cmd(s,author,'report',{type:'broken'}),403);
});
test('report only on published creator and no free text',()=>{
 const s=fresh();fail(()=>cmd(s,reviewer,'report',{type:'privacy'},'demo-review-lab'),409);fail(()=>cmd(s,reviewer,'report',{type:'broken',text:'private'}),400);
});
test('urgent case cannot be dismissed or bypassed before stop',()=>{
 const s=fresh();report(s);fail(()=>cmd(s,approver,'resolve_report',{caseId:'mock-case-01'}),409);fail(()=>cmd(s,approver,'update'),409);
 cmd(s,approver,'suspend');assert.equal(s.publicWork(app),null);fail(()=>cmd(s,reviewer,'start'),409);
 cmd(s,approver,'resolve_report',{caseId:'mock-case-01'});assert.equal(row(s).incidents[0].status,'resolved');
 assert.equal(cmd(s,reviewer,'start').status,'reviewing');
 for(const gate of GATES)cmd(s,reviewer,'check',{gate,checked:true});
 cmd(s,reviewer,'candidate');cmd(s,approver,'publish',{explicit:true});assert.ok(s.publicWork(app));
});
test('normal report resolved without automatic stop',()=>{
 const s=fresh();report(s,'broken');cmd(s,approver,'resolve_report',{caseId:'mock-case-01'});assert.ok(s.publicWork(app));assert.equal(row(s).incidents[0].status,'resolved');
});
test('case details are operator-only and public projection unchanged',()=>{
 const s=fresh();report(s);request(s,'withdraw');const a=row(s,author);assert.equal(a.incidents,undefined);assert.equal(a.urgent,undefined);assert.equal(a.requests.length,1);
 const data=JSON.stringify(s.publicList('teacher'));for(const key of ['mock-case','mock-request','incidents','requests','urgent'])assert.ok(!data.includes(key),key);
 fail(()=>s.getWork(s.tokens[other],app),404);
});
test('author change request does not autoapply and duplicate denied',()=>{
 const s=fresh();const a=request(s);assert.equal(a.requests[0].status,'open');assert.ok(s.publicWork(app));fail(()=>request(s,'withdraw'),409);fail(()=>cmd(s,reviewer,'request_change',{type:'content'}),403);
});
test('accept update atomically clears approval and increments revision',()=>{
 const s=fresh();request(s,'url');const old=row(s);const r=cmd(s,approver,'accept_request',{requestId:'mock-request-01'});
 assert.equal(r.revision,old.revision+1);assert.equal(r.version,old.version+1);assert.equal(r.status,'reviewing');assert.equal(r.approval,null);assert.deepEqual(r.evidence,{});assert.equal(r.requests[0].status,'processed');assert.equal(s.publicWork(app),null);
 fail(()=>cmd(s,approver,'accept_request',{requestId:'mock-request-01'}),409);
});
test('urgent case blocks change acceptance; stale request can be closed',()=>{
 const s=fresh();request(s);report(s);fail(()=>cmd(s,approver,'accept_request',{requestId:'mock-request-01'}),409);fail(()=>cmd(s,approver,'close_request',{requestId:'mock-request-01'}),409);
 cmd(s,approver,'suspend');cmd(s,approver,'resolve_report',{caseId:'mock-case-01'});
 cmd(s,approver,'close_request',{requestId:'mock-request-01'});assert.equal(row(s).requests[0].status,'superseded');assert.equal(cmd(s,reviewer,'start').status,'reviewing');
});
test('withdraw request accepted even during urgent incident',()=>{
 const s=fresh();report(s);request(s,'withdraw');assert.equal(cmd(s,approver,'accept_request',{requestId:'mock-request-01'}).status,'withdrawn');assert.equal(s.publicWork(app),null);cmd(s,approver,'resolve_report',{caseId:'mock-case-01'});
});
test('draft withdrawal request blocks candidate until processed',()=>{
 const s=fresh();cmd(s,author,'request_change',{type:'withdraw'},'demo-review-lab');
 const r=cmd(s,approver,'accept_request',{requestId:'mock-request-01'},'demo-review-lab');assert.equal(r.status,'withdrawn');
});
test('case commands obey expectedVersion and reject forged fields',()=>{
 const s=fresh();report(s);fail(()=>s.move(s.tokens[author],app,{action:'request_change',expectedVersion:1,type:'content'}),409);fail(()=>cmd(s,approver,'resolve_report',{caseId:'mock-case-01',priority:'normal'}),400);
});
test('summary reports counts without private fields or fabricated analytics',()=>{
 const s=fresh();report(s);request(s,'withdraw');const sum=s.operationsSummary(s.tokens[reviewer]);assert.equal(sum.urgent,1);assert.equal(sum.requests,1);assert.equal(sum.visits,null);assert.equal(sum.outboundClicks,null);fail(()=>s.operationsSummary(s.tokens[author]),403);assert.ok(!JSON.stringify(sum).includes('mock-case'));
});
test('journal replay preserves cases, requests, version and audit',()=>{
 const s=fresh();report(s);request(s);const copy=createPilotLedger(catalog,{replay:s.journalSnapshot()});assert.deepEqual(row(copy).incidents,row(s).incidents);assert.deepEqual(row(copy).requests,row(s).requests);assert.equal(row(copy).version,row(s).version);assert.equal(copy.auditLog(copy.tokens[approver]).length,2);
});
test('stored recovery holds published work and preserves urgent incident',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pilot-cases-')),dir=path.join(root,'ledger');let store;
 try{store=openPilotStore(dir,catalog);let s=createStoredPilotLedger(catalog,store);report(s);request(s,'withdraw');store.close();store=openPilotStore(dir,catalog);s=createStoredPilotLedger(catalog,store);assert.equal(row(s).status,'suspended');assert.equal(row(s).incidents[0].status,'open');assert.equal(row(s).requests[0].status,'open');fail(()=>cmd(s,reviewer,'start'),409);assert.equal(s.publicWork(app),null);}
 finally{store?.close();fs.rmSync(root,{recursive:true,force:true});}
});
test('HTTP case workflow keeps private lists role scoped',async()=>{
 const s=fresh(),server=createPilotHttp(s),base=await server.listen();
 const req=async(p,actor,body)=>{const r=await fetch(base+p,{method:body?'POST':'GET',headers:{...(actor?{Authorization:'Bearer '+s.tokens[actor]}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,json:await r.json()}};
 try{
  const url='/private/works/'+app;
  assert.equal((await req(url,reviewer,{action:'report',expectedVersion:1,type:'privacy'})).status,200);
  assert.equal((await req(url,author,{action:'request_change',expectedVersion:2,type:'withdraw'})).status,200);
  assert.equal((await req('/private/summary',author)).status,403);
  assert.equal((await req('/private/summary',approver)).json.urgent,1);
  assert.equal((await req(url,author)).json.work.incidents,undefined);
  assert.equal((await req(url,approver,{action:'accept_request',expectedVersion:3,requestId:'mock-request-01'})).status,200);
  assert.equal((await req('/catalog/'+app)).status,404);
 }finally{await server.close();}
});
