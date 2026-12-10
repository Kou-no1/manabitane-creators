import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPilotLedger} from '../src/pilot-ledger.mjs';
import {createPilotHttp} from '../src/pilot-http.mjs';
import {GATES} from '../src/demo-review.mjs';
import {INTAKE_KEYS} from '../src/operations-demo.mjs';
const catalog=JSON.parse(readFileSync(new URL('../demo/index.html',import.meta.url),'utf8').match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const reviewer='mock-reviewer',approver='mock-approver',author='mock-author-demo-science',other='mock-author-demo-math',water='demo-water',pending='demo-review-lab';
const cmd=(s,actor,id,action,extra={})=>s.move(s.tokens[actor],id,{action,expectedVersion:s.getWork(s.tokens[actor],id).version,...extra});
const q=(s,actor=reviewer)=>s.operationsQueue(s.tokens[actor]);
test('queue is read-only and requires operator permission',()=>{
 const s=createPilotLedger(catalog),before=s.journalSnapshot();
 assert.equal(q(s).summary.works,0);assert.equal(q(s).automaticActions,false);
 assert.throws(()=>q(s,author),e=>e.status===403);
 assert.throws(()=>s.operationsQueue(null),e=>e.status===401);
 assert.deepEqual(s.journalSnapshot(),before);
});
test('queue deduplicates and prioritizes safety, withdrawal, ordinary case and review',()=>{
 const s=createPilotLedger(catalog);
 cmd(s,author,water,'request_change',{type:'url'});
 cmd(s,reviewer,water,'report',{type:'privacy'});
 cmd(s,other,'demo-frac','request_change',{type:'withdraw'});
 cmd(s,reviewer,'demo-maps','report',{type:'broken'});
 cmd(s,author,pending,'submit',{declarations:INTAKE_KEYS});
 const before=s.journalSnapshot(),r=q(s),a=q(s,approver);
 assert.deepEqual(r.rows.map(w=>w.category),['urgent','withdrawal','normal','submitted']);
 assert.equal(r.summary.works,4);assert.equal(r.summary.urgentCases,1);
 assert.equal(r.rows[0].openRequests,1);assert.ok(r.rows[0].signals.includes('request'));
 assert.equal(r.rows[0].next.forCurrentRole,false);assert.equal(a.rows[0].next.forCurrentRole,true);
 assert.equal(r.rows.find(w=>w.appId===pending).next.owner,'reviewer');
 assert.deepEqual(s.journalSnapshot(),before);assert.ok(s.publicWork(water));
 assert.ok(r.rows.every(w=>!w.automaticAction&&!w.approvalGranted));
 assert.doesNotMatch(JSON.stringify(r),/mock-evidence:|mock-author-|mock-case-|mock-request-/);
});
test('review and gate counts, final approval remains explicit',()=>{
 const s=createPilotLedger(catalog);
 cmd(s,author,pending,'submit',{declarations:INTAKE_KEYS});
 cmd(s,reviewer,pending,'start');
 let row=q(s).rows[0];assert.equal(row.category,'reviewing');assert.equal(row.checks.confirmed,0);assert.equal(row.checks.missing.length,15);
 cmd(s,reviewer,pending,'check',{gate:GATES[0],checked:true});
 row=q(s).rows[0];assert.equal(row.checks.confirmed,1);assert.equal(row.checks.missing.length,14);
 for(const gate of GATES.slice(1))cmd(s,reviewer,pending,'check',{gate,checked:true});
 cmd(s,reviewer,pending,'candidate');
 row=q(s,approver).rows[0];assert.equal(row.category,'candidate');assert.equal(row.checks.confirmed,15);assert.equal(row.approvalGranted,false);assert.equal(s.publicWork(pending),null);
 cmd(s,approver,pending,'publish',{explicit:true});assert.equal(q(s).summary.works,0);
});
test('after stop, urgent remains until resolved; stale request is a separate next step',()=>{
 const s=createPilotLedger(catalog);
 cmd(s,author,water,'request_change',{type:'url'});
 cmd(s,reviewer,water,'report',{type:'privacy'});
 cmd(s,approver,water,'suspend');
 let row=q(s,approver).rows[0];assert.equal(row.category,'urgent');assert.equal(row.visible,false);assert.match(row.next.text,/非掲載状態/);
 cmd(s,approver,water,'resolve_report',{caseId:'mock-case-01'});
 row=q(s,approver).rows[0];assert.equal(row.category,'request');assert.equal(row.staleRequests,1);
 cmd(s,approver,water,'close_request',{requestId:'mock-request-01'});
 assert.equal(q(s).rows[0].category,'suspended');assert.equal(s.publicWork(water),null);
});
test('HTTP queue is private, read-only and does not expose tokens or evidence',async()=>{
 const s=createPilotLedger(catalog),http=createPilotHttp(s),base=await http.listen();
 try{
  cmd(s,reviewer,water,'report',{type:'privacy'});
  const get=(actor,p='/private/queue')=>fetch(base+p,{headers:actor?{Authorization:'Bearer '+s.tokens[actor]}:{}});
  assert.equal((await get()).status,401);assert.equal((await get(author)).status,403);
  const response=await get(approver),body=await response.json();assert.equal(response.status,200);assert.equal(body.summary.urgentWorks,1);
  assert.match(response.headers.get('cache-control'),/no-store/);
  for(const token of Object.values(s.tokens))assert.ok(!JSON.stringify(body).includes(token));
  assert.equal((await fetch(base+'/private/queue',{method:'POST',headers:{Authorization:'Bearer '+s.tokens[approver],'Content-Type':'application/json'},body:'{}'})).status,404);
  assert.equal((await get(approver,'/private/queue?audience=child')).status,400);
  assert.ok(s.publicWork(water));
 }finally{await http.close();}
});
