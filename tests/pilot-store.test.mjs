import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {GATES} from '../src/demo-review.mjs';
import {INTAKE_KEYS} from '../src/operations-demo.mjs';
import {createPilotLedger} from '../src/pilot-ledger.mjs';
import {openPilotStore,readPreviousBackup,createStoredPilotLedger} from '../src/pilot-store.mjs';
const html=fs.readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const catalog=JSON.parse(html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const id='demo-review-lab',science='mock-author-demo-science',reviewer='mock-reviewer',approver='mock-approver';
const cmd=(s,actor,app,action,extra={})=>s.move(s.tokens[actor],app,{action,expectedVersion:s.getWork(s.tokens[actor],app).version,...extra});
function fixture(fn){const root=fs.mkdtempSync(path.join(os.tmpdir(),'creators-store-test-'));try{return fn(path.join(root,'ledger'),root);}finally{fs.rmSync(root,{recursive:true,force:true});}}
function published(s){cmd(s,science,id,'submit',{declarations:INTAKE_KEYS});cmd(s,reviewer,id,'start');for(const gate of GATES)cmd(s,reviewer,id,'check',{gate,checked:true});cmd(s,reviewer,id,'candidate');cmd(s,approver,id,'publish',{explicit:true});}
const fail=(fn,code)=>assert.throws(fn,e=>e.status===code);
test('explicit local storage creates initial checkpoint, no credentials or catalog content',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog);try{const s=createStoredPilotLedger(catalog,st);assert.ok(s.publicWork('demo-water'));const raw=fs.readFileSync(path.join(dir,'current.json'),'utf8');for(const token of Object.values(s.tokens))assert.ok(!raw.includes(token));assert.ok(!raw.includes('水のとけ方ラボ'));assert.equal(st.events().length,0);}finally{st.close();}
}));
test('journal replay restores submitted and reviewing state with new credentials',()=>fixture(dir=>{
 let st=openPilotStore(dir,catalog);let s=createStoredPilotLedger(catalog,st);const token=s.tokens[science];
 cmd(s,science,id,'submit',{declarations:INTAKE_KEYS});cmd(s,reviewer,id,'start');cmd(s,reviewer,id,'check',{gate:GATES[0],checked:true});st.close();
 st=openPilotStore(dir,catalog);try{s=createStoredPilotLedger(catalog,st);assert.equal(s.authenticate(token),null);const r=s.getWork(s.tokens[reviewer],id);assert.equal(r.status,'reviewing');assert.deepEqual(r.checks,[GATES[0]]);assert.ok(!s.publicWork('demo-water'));assert.equal(s.getWork(s.tokens[approver],'demo-water').status,'suspended');}finally{st.close();}
}));
test('stopped candidate remains stopped after reopening; all other published creators held',()=>fixture(dir=>{
 let st=openPilotStore(dir,catalog),s=createStoredPilotLedger(catalog,st);published(s);cmd(s,approver,id,'suspend');st.close();
 st=openPilotStore(dir,catalog);try{s=createStoredPilotLedger(catalog,st);assert.equal(s.getWork(s.tokens[approver],id).status,'suspended');assert.equal(s.publicWork(id),null);assert.ok(s.publicList('teacher').every(a=>a.ownerType==='original'));}finally{st.close();}
}));
test('older backup that predates stop never republishes stopped creator',()=>fixture((dir,root)=>{
 let st=openPilotStore(dir,catalog),s=createStoredPilotLedger(catalog,st);published(s);cmd(s,approver,id,'suspend');st.close();
 const raw=fs.readFileSync(path.join(dir,'current.json'),'utf8'),prev=readPreviousBackup(dir,catalog);
 const recovered=openPilotStore(path.join(root,'recovered'),catalog,{initialEvents:prev});
 try{const r=createStoredPilotLedger(catalog,recovered);assert.equal(r.getWork(r.tokens[approver],id).status,'suspended');assert.equal(r.publicWork(id),null);assert.equal(fs.readFileSync(path.join(dir,'current.json'),'utf8'),raw);}finally{recovered.close();}
}));
test('resume cannot seed over existing store',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog);st.close();assert.throws(()=>openPilotStore(dir,catalog,{initialEvents:[]}),/existing store/);
}));
test('corrupt current is rejected, no automatic backup fallback',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog),s=createStoredPilotLedger(catalog,st);cmd(s,science,id,'submit',{declarations:INTAKE_KEYS});st.close();
 fs.writeFileSync(path.join(dir,'current.json'),'{');assert.throws(()=>openPilotStore(dir,catalog),/JSON/);assert.equal(fs.readFileSync(path.join(dir,'current.json'),'utf8'),'{');assert.equal(readPreviousBackup(dir,catalog).length,0);
}));
test('missing current cannot silently reseed',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog);st.close();fs.unlinkSync(path.join(dir,'current.json'));assert.throws(()=>openPilotStore(dir,catalog));assert.equal(fs.existsSync(path.join(dir,'current.json')),false);
}));
test('checksum mismatch rejects modified event history',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog),s=createStoredPilotLedger(catalog,st);cmd(s,science,id,'submit',{declarations:INTAKE_KEYS});st.close();const file=path.join(dir,'current.json'),x=JSON.parse(fs.readFileSync(file,'utf8'));x.events[0].body.expectedVersion=99;fs.writeFileSync(file,JSON.stringify(x));assert.throws(()=>openPilotStore(dir,catalog),/checksum/);
}));
test('forged checksum cannot bypass role and transition replay',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog);st.close();const file=path.join(dir,'current.json'),x=JSON.parse(fs.readFileSync(file,'utf8'));delete x.digest;x.events.push({actorId:science,appId:id,body:{action:'publish',expectedVersion:1,explicit:true}});x.digest=createHash('sha256').update(JSON.stringify(x)).digest('hex');fs.writeFileSync(file,JSON.stringify(x));assert.throws(()=>openPilotStore(dir,catalog));
}));
test('catalog fingerprint prevents mismatched fixture restore',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog);st.close();const other=structuredClone(catalog);other.items[0].summary+='changed';assert.throws(()=>openPilotStore(dir,other),/schema\/catalog/);
}));
test('concurrent store lock refuses second process and backup reader',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog);try{assert.throws(()=>openPilotStore(dir,catalog));assert.throws(()=>readPreviousBackup(dir,catalog));}finally{st.close();}const next=openPilotStore(dir,catalog);next.close();
}));
test('symlink checkpoint rejected',()=>fixture((dir,root)=>{
 const st=openPilotStore(dir,catalog);st.close();const p=path.join(dir,'current.json'),other=path.join(root,'elsewhere');fs.renameSync(p,other);fs.symlinkSync(other,p);assert.throws(()=>openPilotStore(dir,catalog),/unsafe checkpoint/);
}));
test('failed persistence fails closed, including public reads',()=>{
 const s=createPilotLedger(catalog,{persist:()=>{throw Error('disk full')}});fail(()=>cmd(s,approver,'demo-water','suspend'),503);fail(()=>s.publicList(),503);fail(()=>s.getWork(s.tokens[approver],'demo-water'),503);
});
test('uncommitted/invalid transitions do not persist or append',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog);try{const s=createStoredPilotLedger(catalog,st);fail(()=>cmd(s,science,id,'publish',{explicit:true}),403);assert.equal(st.events().length,0);assert.equal(s.journalSnapshot().length,0);}finally{st.close();}
}));
test('older checkpoint versus newer backup rejected',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog),s=createStoredPilotLedger(catalog,st);const initial=fs.readFileSync(path.join(dir,'current.json'),'utf8');cmd(s,science,id,'submit',{declarations:INTAKE_KEYS});cmd(s,reviewer,id,'start');st.close();fs.writeFileSync(path.join(dir,'current.json'),initial);assert.throws(()=>openPilotStore(dir,catalog),/generations disagree/);
}));
test('persisted journal contains fixed actions, no bearer token',()=>fixture(dir=>{
 const st=openPilotStore(dir,catalog);try{const s=createStoredPilotLedger(catalog,st);cmd(s,science,id,'submit',{declarations:INTAKE_KEYS});const raw=fs.readFileSync(path.join(dir,'current.json'),'utf8');assert.ok(raw.includes('mock-author-demo-science'));assert.ok(!raw.includes(s.tokens[science]));assert.equal(st.events().length,1);}finally{st.close();}
}));


test('restored approval candidate must redo review before publication',()=>fixture(dir=>{
 let st=openPilotStore(dir,catalog),s=createStoredPilotLedger(catalog,st);
 cmd(s,science,id,'submit',{declarations:INTAKE_KEYS});cmd(s,reviewer,id,'start');
 for(const gate of GATES)cmd(s,reviewer,id,'check',{gate,checked:true});cmd(s,reviewer,id,'candidate');st.close();
 st=openPilotStore(dir,catalog);try{
  s=createStoredPilotLedger(catalog,st);const r=s.getWork(s.tokens[reviewer],id);
  assert.equal(r.status,'reviewing');assert.equal(r.checks.length,0);assert.equal(r.approval,null);
  fail(()=>cmd(s,approver,id,'publish',{explicit:true}),409);
 }finally{st.close();}
}));
test('nonempty recovery seed remains reopenable even without new operations',()=>fixture((dir,root)=>{
 const st=openPilotStore(dir,catalog),s=createStoredPilotLedger(catalog,st);
 cmd(s,science,id,'submit',{declarations:INTAKE_KEYS});st.close();
 const journal=JSON.parse(fs.readFileSync(path.join(dir,'current.json'),'utf8')).events;
 const recoveredPath=path.join(root,'recovered');const restored=openPilotStore(recoveredPath,catalog,{initialEvents:journal});restored.close();
 const reopened=openPilotStore(recoveredPath,catalog);try{assert.deepEqual(reopened.events(),journal);}finally{reopened.close();}
}));
