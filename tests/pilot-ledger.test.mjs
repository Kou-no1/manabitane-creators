import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {request as rawRequest} from 'node:http';
import {GATES} from '../src/demo-review.mjs';
import {INTAKE_KEYS} from '../src/operations-demo.mjs';
import {createPilotLedger} from '../src/pilot-ledger.mjs';
import {createPilotHttp} from '../src/pilot-http.mjs';
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const catalog=JSON.parse(html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const id='demo-review-lab',science='mock-author-demo-science',math='mock-author-demo-math',reviewer='mock-reviewer',approver='mock-approver';
const scenario=()=>createPilotLedger(catalog);
const command=(s,actor,id,action,extra={})=>s.move(s.tokens[actor],id,{action,expectedVersion:s.getWork(s.tokens[actor],id).version,...extra});
const fail=(fn,status)=>assert.throws(fn,e=>e.status===status);
function candidate(s){
 command(s,science,id,'submit',{declarations:INTAKE_KEYS});
 command(s,reviewer,id,'start');
 for(const gate of GATES)command(s,reviewer,id,'check',{gate,checked:true});
 return command(s,reviewer,id,'candidate');
}
test('seed catalog is fictional, draft excluded and teacher-only hidden by default',()=>{
 const s=scenario();assert.ok(s.publicList().length>0);assert.equal(s.publicWork(id),null);assert.equal(s.publicWork('demo-timer'),null);assert.ok(s.publicWork('demo-timer','teacher'));
});
test('author scope and no private evidence in author view',()=>{
 const s=scenario();const rows=s.myWorks(s.tokens[science]);assert.equal(rows.length,2);assert.ok(rows.every(r=>['demo-water',id].includes(r.appId)&&!('evidence' in r)&&!('approval' in r)));fail(()=>s.getWork(s.tokens[math],id),404);
});
test('anonymous and fabricated token rejected',()=>{
 const s=scenario();fail(()=>s.myWorks(null),401);fail(()=>s.myWorks('0'.repeat(64)),401);
});
test('actor role enforced on command',()=>{
 const s=scenario();fail(()=>command(s,reviewer,id,'submit',{declarations:INTAKE_KEYS}),403);fail(()=>command(s,science,id,'start'),403);
});
test('declarations required and cannot set evidence or approval',()=>{
 const s=scenario();fail(()=>command(s,science,id,'submit',{declarations:[]}),400);fail(()=>command(s,science,id,'submit',{declarations:INTAKE_KEYS,approval:true}),400);const r=command(s,science,id,'submit',{declarations:INTAKE_KEYS});assert.equal(r.status,'submitted');assert.equal(s.getWork(s.tokens[reviewer],id).checks.length,0);
});
test('candidate requires all gate evidence; check can be undone',()=>{
 const s=scenario();command(s,science,id,'submit',{declarations:INTAKE_KEYS});command(s,reviewer,id,'start');for(const gate of GATES.slice(0,-1))command(s,reviewer,id,'check',{gate,checked:true});fail(()=>command(s,reviewer,id,'candidate'),409);
 command(s,reviewer,id,'check',{gate:GATES.at(-1),checked:true});command(s,reviewer,id,'check',{gate:GATES[0],checked:false});fail(()=>command(s,reviewer,id,'candidate'),409);
});
test('reviewer cannot publish; approver needs explicit true',()=>{
 const s=scenario();candidate(s);fail(()=>command(s,reviewer,id,'publish',{explicit:true}),403);fail(()=>command(s,approver,id,'publish',{explicit:false}),400);assert.equal(s.publicWork(id),null);const r=command(s,approver,id,'publish',{explicit:true});assert.equal(r.status,'published');assert.ok(r.approval.contentDigest);assert.ok(r.approval.evidenceDigest);assert.ok(s.publicWork(id));
});
test('stale version cannot overwrite a new review',()=>{
 const s=scenario();command(s,science,id,'submit',{declarations:INTAKE_KEYS});fail(()=>s.move(s.tokens[reviewer],id,{action:'start',expectedVersion:1}),409);assert.equal(s.getWork(s.tokens[reviewer],id).status,'submitted');
});
test('no private data or tokens in public projection',()=>{
 const s=scenario();candidate(s);command(s,approver,id,'publish',{explicit:true});const str=JSON.stringify({items:s.publicList('teacher'),authors:s.publicAuthors('teacher')});for(const key of ['evidence','declaration','approval','mock-reviewer',s.tokens[approver],'contentDigest','expectedVersion'])assert.ok(!str.includes(key),key);
});
test('audit monotonic, private, does not contain tokens',()=>{
 const s=scenario();candidate(s);command(s,approver,id,'publish',{explicit:true});const log=s.auditLog(s.tokens[approver]);assert.equal(log.length,19);assert.deepEqual(log.map(x=>x.seq),Array.from({length:19},(_,i)=>i+1));assert.ok(!JSON.stringify(log).includes(s.tokens[approver]));fail(()=>s.auditLog(s.tokens[science]),403);
});
test('stop removes public work, catalog, and author work list',()=>{
 const s=scenario();candidate(s);command(s,approver,id,'publish',{explicit:true});command(s,approver,id,'suspend');assert.equal(s.publicWork(id),null);assert.ok(!s.publicList('teacher').some(x=>x.appId===id));assert.ok(s.publicAuthors('teacher').every(x=>!x.works.includes(id)));fail(()=>command(s,approver,id,'publish',{explicit:true}),409);
});
test('major update invalidates approval and increments revision',()=>{
 const s=scenario();candidate(s);command(s,approver,id,'publish',{explicit:true});const r=command(s,approver,id,'update');assert.equal(r.revision,2);assert.equal(r.status,'reviewing');assert.equal(r.approval,null);assert.deepEqual(r.evidence,{});assert.equal(s.publicWork(id),null);
});
test('withdrawal terminal and removes public work',()=>{
 const s=scenario();candidate(s);command(s,approver,id,'publish',{explicit:true});command(s,approver,id,'withdraw');assert.equal(s.publicWork(id),null);fail(()=>command(s,reviewer,id,'start'),409);
});
test('real catalog refused and mutation of returned data cannot change state',()=>{
 fail(()=>createPilotLedger({...catalog,demo:false}),400);
 const s=scenario();const r=s.getWork(s.tokens[reviewer],'demo-water');r.approval.contentDigest='bad';assert.ok(s.publicWork('demo-water'));
});
test('token revocation is immediate and sessions are independent',()=>{
 const s=scenario();s.revoke(s.tokens[science]);fail(()=>s.myWorks(s.tokens[science]),401);assert.ok(s.myWorks(s.tokens[math]).length>0);assert.equal(scenario().authenticate(s.tokens[math]),null);
});
test('HTTP loopback: auth, visibility, no-store, refusal, publish and stop',async()=>{
 const s=scenario(),api=createPilotHttp(s),base=await api.listen();
 const req=async(route,{actor,body,headers={},method}={})=>{
  const response=await fetch(base+route,{method:method||(body===undefined?'GET':'POST'),headers:{...(actor?{Authorization:'Bearer '+s.tokens[actor]}:{}),...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:response.status,headers:response.headers,body:await response.json()};
 };
 try{
  const initial=await req('/catalog');assert.equal(initial.status,200);assert.equal(initial.headers.get('cache-control'),'no-store, max-age=0');assert.equal(initial.headers.get('access-control-allow-origin'),null);
  assert.equal((await req('/private/works')).status,401);
  assert.equal((await req('/private/works/'+id,{actor:math})).status,404);
  assert.equal((await req('/catalog/'+id)).status,404);
  assert.equal((await req('/catalog',{headers:{Origin:'https://example.invalid'}})).status,403);
  // Fetch may normalize forbidden request headers. Send an explicit Host with node:http.
  const invalidHost=await new Promise((resolve,reject)=>{
   const request=rawRequest(base+'/catalog',{headers:{Host:'example.invalid'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});request.on('error',reject);request.end();
  });
  assert.equal(invalidHost,403);
  const oversized=await req('/private/works/'+id,{actor:science,body:{action:'submit',expectedVersion:1,padding:'x'.repeat(5000)}});assert.equal(oversized.status,413);
  assert.equal((await req('/private/works/'+id,{actor:science,body:{},headers:{'Content-Type':'text/plain'}})).status,415);
  assert.equal((await req('/catalog?token=bad')).status,400);
  let version=1;
  async function post(actor,action,extra={}){
   const r=await req('/private/works/'+id,{actor,body:{action,expectedVersion:version,...extra}});assert.equal(r.status,200,JSON.stringify(r.body));version=r.body.work.version;return r;
  }
  assert.equal((await req('/private/works/'+id,{actor:science,body:{action:'submit',expectedVersion:1,declarations:INTAKE_KEYS,privateContact:'forbidden'}})).status,400);
  await post(science,'submit',{declarations:INTAKE_KEYS});
  await post(reviewer,'start');
  for(const gate of GATES)await post(reviewer,'check',{gate,checked:true});
  await post(reviewer,'candidate');
  assert.equal((await req('/private/works/'+id,{actor:reviewer,body:{action:'publish',expectedVersion:version,explicit:true}})).status,403);
  await post(approver,'publish',{explicit:true});
  assert.equal((await req('/catalog/'+id)).status,200);
  await post(approver,'suspend');
  assert.equal((await req('/catalog/'+id)).status,404);
  assert.ok(!(await req('/authors')).body.authors.some(x=>x.works.includes(id)));
  assert.equal((await req('/private/revoke',{actor:science,body:{}})).status,200);
  assert.equal((await req('/private/works',{actor:science})).status,401);
 }finally{await api.close();}
});
