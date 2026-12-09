import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPilotLedger} from '../src/pilot-ledger.mjs';
import {createPilotHttp} from '../src/pilot-http.mjs';
import {buildPilotReport} from '../src/pilot-report.mjs';
import {INTAKE_KEYS} from '../src/operations-demo.mjs';
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const catalog=JSON.parse(html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const reviewer='mock-reviewer',approver='mock-approver',science='mock-author-demo-science';
const cmd=(s,actor,id,action,extra={})=>s.move(s.tokens[actor],id,{action,expectedVersion:s.getWork(s.tokens[actor],id).version,...extra});
const report=(s,afterSequence=0,budgetMinutes=120,actor=reviewer)=>s.operationsReport(s.tokens[actor],{afterSequence,budgetMinutes});
const fresh=()=>createPilotLedger(catalog);
const fail=(fn,status)=>assert.throws(fn,e=>e.status===status);
test('initial report separates current snapshot and no operations',()=>{
 const r=report(fresh());assert.equal(r.range.operationCount,0);assert.equal(r.snapshot.total,7);assert.equal(r.snapshot.visible,6);assert.equal(r.range.calendarPeriod,null);assert.equal(r.plan.actualMinutes,null);assert.equal(r.plan.budgetMinutes,120);assert.ok(r.text.includes('未計測'));
});
test('range counts successful actions after boundary, not repeated state counts',()=>{
 const s=fresh();cmd(s,science,'demo-review-lab','submit',{declarations:INTAKE_KEYS});cmd(s,reviewer,'demo-review-lab','start');
 const r=report(s,1);assert.equal(r.range.throughSequence,2);assert.equal(r.range.operationCount,1);assert.equal(r.range.distinctWorks,1);assert.equal(r.actions.submit,0);assert.equal(r.actions.start,1);assert.equal(r.snapshot.statusCounts.reviewing,1);assert.equal(r.transitions.reviewing,1);
});
test('range at latest reports zero operations but current pending work',()=>{
 const s=fresh();cmd(s,science,'demo-review-lab','submit',{declarations:INTAKE_KEYS});const r=report(s,1);assert.equal(r.range.operationCount,0);assert.equal(r.snapshot.statusCounts.submitted,1);
});
test('invalid sequence or budget and unknown input rejected',()=>{
 const s=fresh();for(const n of [-1,1,1.5,'0',null])fail(()=>report(s,n),400);for(const n of [0,14,481,120.5,'120'])fail(()=>report(s,0,n),400);
 fail(()=>s.operationsReport(s.tokens[reviewer],{afterSequence:0,budgetMinutes:120,contact:'forbidden'}),400);
});
test('author, anonymous and revoked credentials refused',()=>{
 const s=fresh();fail(()=>report(s,0,120,science),403);fail(()=>s.operationsReport(null,{afterSequence:0,budgetMinutes:120}),401);s.revoke(s.tokens[reviewer]);fail(()=>report(s),401);
});
test('report is aggregate only, no work IDs, secrets or evidence',()=>{
 const s=fresh();cmd(s,reviewer,'demo-water','report',{type:'privacy'});const r=report(s);const serialized=JSON.stringify(r);for(const field of ['demo-water','mock-reviewer','mock-case-','evidence','creatorId',s.tokens[reviewer]])assert.ok(!serialized.includes(field),field);assert.ok(r.csv.startsWith('\uFEFF'));assert.ok(r.csv.includes('\r\n'));assert.ok(r.text.includes('架空'));
});
test('priority consultation pauses routine allocation without changing publication',()=>{
 const s=fresh();cmd(s,reviewer,'demo-water','report',{type:'privacy'});cmd(s,science,'demo-review-lab','submit',{declarations:INTAKE_KEYS});const r=report(s);assert.equal(r.plan.routinePaused,true);assert.equal(r.plan.allocatedMinutes,0);assert.equal(r.plan.estimatedTotalMinutes,20);assert.ok(s.publicWork('demo-water'));
});
test('normal queue allocated in priority order within budget',()=>{
 const s=fresh();cmd(s,reviewer,'demo-water','report',{type:'broken'});cmd(s,science,'demo-water','request_change',{type:'url'});cmd(s,science,'demo-review-lab','submit',{declarations:INTAKE_KEYS});
 const r=report(s,0,25);assert.equal(r.plan.estimatedTotalMinutes,40);assert.equal(r.plan.allocatedMinutes,20);assert.equal(r.plan.tasks[0].planned,1);assert.equal(r.plan.tasks[1].planned,1);assert.equal(r.plan.tasks[2].deferred,1);assert.ok(r.plan.allocatedMinutes<=25);
});
test('cannot skip an earlier unallocated task to fill small later task',()=>{
 const s=fresh();cmd(s,science,'demo-review-lab','submit',{declarations:INTAKE_KEYS});const snapshot=s.operationsSummary(s.tokens[reviewer]);snapshot.statusCounts.approved_candidate=1;snapshot.statusCounts.published--;const r=buildPilotReport(snapshot,[],{afterSequence:0,budgetMinutes:15});assert.equal(r.plan.tasks.find(t=>t.key==='submitted').deferred,1);assert.equal(r.plan.tasks.find(t=>t.key==='approved_candidate').planned,0);
});
test('withdrawal through accepted request counted as state transition',()=>{
 const s=fresh();cmd(s,science,'demo-water','request_change',{type:'withdraw'});cmd(s,approver,'demo-water','accept_request',{requestId:'mock-request-01'});const r=report(s);assert.equal(r.actions.accept_request,1);assert.equal(r.actions.withdraw,0);assert.equal(r.transitions.withdrawn,1);assert.equal(r.snapshot.visible,5);
});
test('report is read-only and replay yields same report',()=>{
 const s=fresh();cmd(s,reviewer,'demo-water','report',{type:'broken'});const journal=s.journalSnapshot();const r=report(s);assert.deepEqual(s.journalSnapshot(),journal);const copy=createPilotLedger(catalog,{replay:journal});assert.deepEqual(report(copy),r);assert.equal(r.range.includesRecoveryActions,true);
});
test('faulted ledger blocks report too',()=>{
 const s=createPilotLedger(catalog,{persist:()=>{throw Error('write failed')}});fail(()=>cmd(s,reviewer,'demo-water','report',{type:'broken'}),503);fail(()=>report(s),503);
});
test('HTTP report only authenticated operators and no-store response',async()=>{
 const s=fresh(),http=createPilotHttp(s),base=await http.listen();const call=(token,body={afterSequence:0,budgetMinutes:120})=>fetch(base+'/private/report',{method:'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:JSON.stringify(body)});
 try{
  assert.equal((await call(null)).status,401);assert.equal((await call(s.tokens[science])).status,403);assert.equal((await call(s.tokens[reviewer],{afterSequence:99,budgetMinutes:120})).status,400);
  const r=await call(s.tokens[approver]);assert.equal(r.status,200);assert.ok(r.headers.get('cache-control').includes('no-store'));const result=await r.json();assert.equal(result.mode,'fictional');assert.equal(result.plan.budgetMinutes,120);assert.equal(s.journalSnapshot().length,0);
  assert.equal((await fetch(base+'/private/report')).status,404);
 }finally{await http.close();}
});
