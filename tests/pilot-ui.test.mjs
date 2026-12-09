import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {request as rawRequest} from 'node:http';
import {createPilotLedger} from '../src/pilot-ledger.mjs';
import {createPilotHttp} from '../src/pilot-http.mjs';
import {INTAKE_KEYS} from '../src/operations-demo.mjs';
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const catalog=JSON.parse(html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
test('loopback UI assets are fixed and private session definitions are scoped',async()=>{
 const ledger=createPilotLedger(catalog),app=createPilotHttp(ledger),base=await app.listen();
 const get=(path,token,headers={})=>fetch(base+path,{headers:{...(token?{Authorization:'Bearer '+token}:{}),...headers}});
 try{
  for(const [p,type] of [['/','text/html'],['/pilot.css','text/css'],['/pilot.js','application/javascript']]){
   const r=await get(p),body=await r.text();assert.equal(r.status,200);assert.ok(r.headers.get('content-type').startsWith(type));assert.ok(r.headers.get('content-security-policy').includes("frame-ancestors 'none'"));assert.ok(r.headers.get('cache-control').includes('no-store'));for(const token of Object.values(ledger.tokens))assert.ok(!body.includes(token));
  }
  assert.equal((await get('/src/pilot-ledger.mjs')).status,404);
  assert.equal((await get('/private/session')).status,401);
  const author=ledger.tokens['mock-author-demo-science'],reviewer=ledger.tokens['mock-reviewer'],approver=ledger.tokens['mock-approver'];
  const a=await (await get('/private/session',author)).json();assert.equal(a.actor.role,'author');assert.equal(a.definitions.declarations.flatMap(s=>s.checks).length,6);assert.equal(a.definitions.gates,undefined);
  const v=await (await get('/private/session',reviewer)).json();assert.equal(v.actor.role,'reviewer');assert.equal(v.definitions.gates.length,15);
  const p=await (await get('/private/session',approver)).json();assert.equal(p.actor.role,'approver');assert.deepEqual(p.definitions,{});
  const command=await fetch(base+'/private/works/demo-review-lab',{method:'POST',headers:{Authorization:'Bearer '+author,Origin:base,'Content-Type':'application/json'},body:JSON.stringify({action:'submit',expectedVersion:1,declarations:INTAKE_KEYS})});
  assert.equal(command.status,200);assert.equal((await command.json()).work.status,'submitted');
  assert.equal((await get('/private/session',author,{Origin:'http://127.0.0.1:1'})).status,403);
  const site=await new Promise((resolve,reject)=>{const req=rawRequest(base+'/private/session',{headers:{Authorization:'Bearer '+author,'Sec-Fetch-Site':'same-site'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});req.on('error',reject);req.end();});assert.equal(site,403);
 }finally{await app.close();}
});
