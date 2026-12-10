// Actual browser QA against fictional loopback-only server.
import {spawn,spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createPilotLedger} from '../src/pilot-ledger.mjs';
import {createPilotHttp} from '../src/pilot-http.mjs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
if(typeof WebSocket!=='function')throw Error('Node 22+ with built-in WebSocket is required');
const choices=process.env.CHROMIUM_BIN?[process.env.CHROMIUM_BIN]:['google-chrome','chromium','chromium-browser'];
const binary=choices.find(x=>spawnSync(x,['--version'],{encoding:'utf8',timeout:10000}).status===0);
if(!binary)throw Error('Chrome or Chromium not found');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'creators-interactions-'));
const source=fs.readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const catalog=JSON.parse(source.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const ledger=createPilotLedger(catalog),server=createPilotHttp(ledger),base=await server.listen();
const proc=spawn(binary,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--disable-default-apps','--disable-sync','--no-first-run','--disable-extensions','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+tmp,'about:blank'],{stdio:'ignore'});
let ws,seq=0;const pending=new Map();
const waitUntil=async(fn,label,ms=10000)=>{const deadline=Date.now()+ms;for(;;){if(await fn())return;if(Date.now()>=deadline)throw Error('timeout: '+label);await delay(40);}};
function send(method,params={}){
 return new Promise((resolve,reject)=>{
  const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},12000);
  pending.set(id,{resolve,reject,timer});
  ws.send(JSON.stringify({id,method,params}));
 });
}
async function evalJS(expression){
 const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}

async function click(selector){
 const r=await evalJS('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e||e.disabled||!e.offsetWidth)return false;e.click();return true})()');
 assert.equal(r,true,'enabled visible click '+selector);
}
const shown=selector=>evalJS('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');return !!e&&!!e.offsetWidth})()');
const contains=(selector,text)=>evalJS('document.querySelector('+JSON.stringify(selector)+')?.innerText.includes('+JSON.stringify(text)+')===true');
const has=selector=>evalJS('!!document.querySelector('+JSON.stringify(selector)+')');
const waitText=(selector,text)=>waitUntil(()=>contains(selector,text),selector+' expected state');
async function login(actor){
 await evalJS('document.getElementById("credential").value='+JSON.stringify(ledger.tokens[actor]));
 await click('#login');await waitUntil(()=>shown('#workspace'),'workspace visible');
 await waitText('#message','架空台帳に接続しました');
 await waitUntil(()=>evalJS('!document.querySelector("#refresh").disabled'),'login complete');
 assert.equal(await evalJS('document.getElementById("credential").value'),"");
}
async function logout(){
 await click('#logout');await waitUntil(()=>shown('#login-form'),'logout');
 assert.equal(await evalJS('document.getElementById("works").children.length'),0);
}
async function choose(id){await click('#works [data-app-id="'+id+'"]');await waitUntil(()=>evalJS('document.querySelector("#works [aria-pressed=true]")?.dataset.appId==='+JSON.stringify(id)),'selected work');}
async function runAction(selector){
 await click(selector);
 await waitUntil(()=>evalJS('!document.querySelector("#refresh").disabled && document.querySelector("#message").innerText.includes("架空操作を反映")'),'action completion');
}
async function layout(width){
 await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
 const m=await evalJS('({width:innerWidth,scroll:document.documentElement.scrollWidth,small:[...document.querySelectorAll("main button")].filter(b=>b.offsetWidth&&b.offsetHeight&&!b.disabled&&b.getBoundingClientRect().height<47.5).length})');
 assert.equal(m.width,width);assert.ok(m.scroll<=width+2,'horizontal overflow '+JSON.stringify(m));assert.equal(m.small,0,'touch controls');
}
try{
 const portFile=path.join(tmp,'DevToolsActivePort');
 await waitUntil(()=>fs.existsSync(portFile),'Chrome debugging port',15000);
 const port=Number(fs.readFileSync(portFile,'utf8').split('\n')[0]);
 assert.ok(port>0);
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 const target=pages.find(x=>x.type==='page');assert.ok(target);
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('websocket open timeout')),10000);ws.addEventListener('open',()=>{clearTimeout(t);resolve()},{once:true});ws.addEventListener('error',()=>{clearTimeout(t);reject(Error('websocket failed'))},{once:true});});
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);const p=pending.get(m.id);if(!p)return;clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);});

 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
 let external=0;
 ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method==='Network.requestWillBeSent'){const url=m.params.request.url;if(/^https?:/.test(url)&&!url.startsWith(base+'/'))external++;}});
 await send('Network.setBlockedURLs',{urls:['https://*']});
 await send('Page.navigate',{url:base+'/'});
 await waitUntil(()=>contains('#public-count','件の架空作品'),'catalog loaded',15000);
 assert.equal(await has('#catalog [data-app-id="demo-review-lab"]'),false);
 assert.equal(await has('#catalog [data-app-id="demo-timer"]'),false);
 await layout(320);await layout(1024);
 await evalJS('document.getElementById("credential").value="0".repeat(64)');
 await click('#login');await waitText('#message','試験資格が無効');
 await login('mock-author-demo-science');
 assert.equal(await contains('#identity','架空作者'),true);assert.equal(await evalJS('document.querySelectorAll("#works button").length'),2);
 assert.equal(await has('#works [data-app-id="demo-frac"]'),false);
 assert.equal(await shown('#audit-panel'),false);
 assert.equal(await shown('#report-panel'),false);
 assert.equal(await shown('#queue-panel'),false);
 await choose('demo-review-lab');await layout(320);
 const declarations=await evalJS('[...document.querySelectorAll("[id^=declaration-]")].map(e=>e.id)');
 assert.equal(declarations.length,6);assert.equal(await evalJS('document.querySelector("#action-submit").disabled'),true);
 for(const id of declarations)await click('#'+id);
 await runAction('#action-submit');await waitText('#detail','申請済み');await logout();
 await login('mock-reviewer');
 await waitText('#queue-list','新規・再提出');assert.equal(await shown('#queue-panel'),true);
 await click('#queue-list [data-queue-app="demo-review-lab"] button');await waitText('#detail','申請済み');
 await runAction('#action-start');await waitText('#detail','審査中');
 await waitText('#queue-list','確認済みの架空証跡 0 / 15');await layout(320);
 const gates=await evalJS('[...document.querySelectorAll("[id^=gate-]")].map(e=>e.id)');assert.equal(gates.length,15);
 assert.equal(await evalJS('document.querySelector("#action-candidate").disabled'),true);
 for(let i=0;i<gates.length;i++){
  await runAction('#'+gates[i]);
  await waitText('#detail',(i+1)+' / 15 項目');
 }
 await runAction('#action-candidate');await waitText('#detail','承認待ち');
 await waitText('#queue-list','最終確認待ち');
 assert.equal(await has('#action-publish'),false);await logout();
 await login('mock-approver');await choose('demo-review-lab');
 assert.equal(await evalJS('document.querySelector("#action-publish").disabled'),true);
 await click('#explicit-confirm');await runAction('#action-publish');
 await waitUntil(()=>has('#catalog [data-app-id="demo-review-lab"]'),'published catalog');
 await runAction('#action-suspend');await waitText('#detail','停止');
 await waitUntil(async()=>!await has('#catalog [data-app-id="demo-review-lab"]'),'stopped catalog');
 assert.equal(ledger.publicWork('demo-review-lab'),null);
 assert.equal(await contains('#audit','suspend'),true);
 await logout();await login('mock-author-demo-science');await choose('demo-water');
 await runAction('#request-url');await waitText('#detail','未対応');assert.equal(await has('#report-privacy'),false);
 await logout();await login('mock-reviewer');await choose('demo-water');
 await runAction('#report-privacy');await waitText('#detail','優先相談が未対応');
 await waitText('#queue-list','優先相談');assert.equal(await contains('#queue-list','最終承認担当へ優先相談'),true);
 await click('#queue-filters [data-queue-filter="urgent"]');assert.equal(await contains('#queue-count','1作品'),true);
 await evalJS('(()=>{const n=document.getElementById("queue-search");n.value="no-such-work";n.dispatchEvent(new Event("input",{bubbles:true}));})()');
 assert.equal(await contains('#queue-count','0作品'),true);
 await evalJS('(()=>{const n=document.getElementById("queue-search");n.value="";n.dispatchEvent(new Event("input",{bubbles:true}));})()');
 await click('#queue-filters [data-queue-filter="all"]');
 assert.equal(await has('#accept-mock-request-01'),false);
 assert.equal(await evalJS('document.querySelector("#works button").dataset.appId'),'demo-water');
 await click('#report-generate');await waitUntil(()=>shown('#report-result'),'report generated');
 await waitText('#report-plan','割当を保留');
 const heldReport=await evalJS('document.getElementById("report-text").value');
 assert.ok(heldReport.includes('未計測')&&!heldReport.includes('demo-water'));
 await evalJS('(()=>{const n=document.getElementById("report-budget");n.value="60";n.dispatchEvent(new Event("input",{bubbles:true}));})()');
 assert.equal(await shown('#report-result'),false);
 await click('#report-generate');await waitUntil(()=>shown('#report-result'),'revised report');
 assert.ok((await evalJS('document.getElementById("report-text").value')).includes('作業枠 60 分'));
 await logout();await login('mock-approver');await choose('demo-water');await layout(320);
 assert.equal(await evalJS('document.querySelector("#accept-mock-request-01").disabled'),true);
 assert.equal(await evalJS('document.querySelector("#resolve-mock-case-01").disabled'),true);
 await runAction('#action-suspend');await waitText('#detail','停止');
 await runAction('#resolve-mock-case-01');await waitText('#detail','対応済み');
 await waitText('#queue-list','古い依頼の終了処理');
 await runAction('#close-mock-request-01');await waitText('#detail','版・状態変更のため終了');
 assert.equal(ledger.publicWork('demo-water'),null);
 assert.equal(ledger.operationsSummary(ledger.tokens['mock-approver']).urgent,0);
 assert.equal(ledger.operationsSummary(ledger.tokens['mock-approver']).requests,0);
 await logout();await login('mock-author-demo-math');await choose('demo-frac');await runAction('#request-content');
 await logout();await login('mock-approver');await choose('demo-frac');
 await runAction('#accept-mock-request-01');await waitText('#detail','審査中');
 assert.equal(ledger.publicWork('demo-frac'),null);
 assert.equal(ledger.getWork(ledger.tokens['mock-approver'],'demo-frac').revision,2);
 console.log('PASS pilot cases: author request, priority consultation, stop, resolve, stale close and accepted revision update');
 await click('#report-generate');await waitUntil(()=>shown('#report-result'),'operator report after cases');
 const downloadDir=path.join(tmp,'downloads');fs.mkdirSync(downloadDir);
 await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloadDir});
 await click('#report-download');
 await waitUntil(()=>fs.readdirSync(downloadDir).some(f=>f.endsWith('.csv')),'CSV downloaded');
 const csvFile=fs.readdirSync(downloadDir).find(f=>f.endsWith('.csv')),csv=fs.readFileSync(path.join(downloadDir,csvFile),'utf8');
 assert.ok(csv.startsWith('\uFEFF')&&csv.includes('未計測')&&!csv.includes('mock-author'));
 await logout();assert.equal(await evalJS('document.getElementById("report-text").value'),"");
 assert.equal(await shown('#queue-panel'),false);assert.equal(await evalJS('document.getElementById("queue-list").childElementCount'),0);
 await login('mock-approver');
 console.log('PASS pilot report: role isolation, urgent hold, budget changes, aggregate CSV download and session cleanup');
 await click('#revoke');await waitText('#message','試験資格を失効しました');
 assert.equal(ledger.authenticate(ledger.tokens['mock-approver']),null);
 assert.equal(await evalJS('location.search==="" && location.hash===""'),true);
 assert.equal(await evalJS('localStorage.length===0 && sessionStorage.length===0'),true);
 assert.equal(external,0,'no external application requests');
 console.log('PASS pilot browser: role-bound login, six declarations, 15 gates, explicit approval, public projection, suspension, revocation, 320/1024 widths');
}finally{
 if(ws)ws.close();for(const p of pending.values())clearTimeout(p.timer);
 proc.kill('SIGTERM');await Promise.race([new Promise(resolve=>proc.once('exit',resolve)),delay(2000)]);
 if(proc.exitCode===null)proc.kill('SIGKILL');await delay(200);
 await server.close();fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
