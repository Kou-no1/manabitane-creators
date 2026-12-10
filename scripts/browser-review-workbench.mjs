import {spawn,spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createReviewWorkbench} from '../src/review-workbench-http.mjs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
if(typeof WebSocket!=='function')throw Error('Node 22+ with built-in WebSocket is required');
const choices=process.env.CHROMIUM_BIN?[process.env.CHROMIUM_BIN]:['google-chrome','chromium','chromium-browser'];
const binary=choices.find(x=>spawnSync(x,['--version'],{encoding:'utf8',timeout:10000}).status===0);
if(!binary)throw Error('Chrome or Chromium not found');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'creators-interactions-'));

const enc=x=>new TextEncoder().encode(JSON.stringify(x));
const blobOf=raw=>createHash('sha1').update(Buffer.from('blob '+raw.length+'\0')).update(raw).digest('hex');
const item=(id,name,subject,grade)=>({id,name,description:'架空の説明',subjects:[subject],grades:[grade],gradeScope:'specified',audiences:['家庭','授業'],student:{stages:['lower']},appUrl:'https://manabitane.jp/'+id+'/',status:'published',review:'eligible'});
const row=(id,unit,hash,flags=[])=>({appId:id,grade:'e2',subject:'算数',unitId:unit,unitTitle:'乗法',reference:{edition:'平成29年告示',url:'https://www.mext.go.jp/content/20211102-mxt_kyoiku02-100002607_04.pdf',pdfPage:120,printedPage:114,section:'第2学年 A(3)'},sources:[{repository:'example/'+id,path:'src/main.ts',blobSha:hash,kind:'implementation'}],observed:['架空の練習'],learningUse:['練習する'],remaining:['実機確認'],urlConflict:false,reviewFlags:flags});
function fixture(){
 const catalog=enc({schemaVersion:1,items:[item('demo-a','架空 算数 A','算数',2),item('demo-b','架空 算数 B','算数',2),item('demo-c','架空 未着手','算数',2)]}),blob=blobOf(catalog);
 const evidence={schema:1,mode:'local-curriculum-review',catalogBlob:blob,rows:[row('demo-a','multiplication','b'.repeat(40),['content-correction']),row('demo-b','multiplication','c'.repeat(40))]};
 const observation={schema:1,mode:'local-source-observation',catalogBlob:blob,observedOn:'2026-12-10',sourceRef:'HEAD',repositories:[{repository:'example/demo-a',treeSha:'d'.repeat(40),truncated:false,files:[{path:'src/main.ts',blobSha:'b'.repeat(40)}]},{repository:'example/demo-b',treeSha:'d'.repeat(40),truncated:false,files:[{path:'src/main.ts',blobSha:'e'.repeat(40)}]}]};
 return {catalog,evidence,observation,blob};
}

const data=fixture(),stageCatalog=JSON.parse(new TextDecoder().decode(data.catalog));
stageCatalog.items.push({...item('demo-stage','架空 発達段階','国語',2),grades:[],gradeScope:'unspecified'});
data.catalog=enc(stageCatalog);data.blob=blobOf(data.catalog);data.evidence.catalogBlob=data.blob;data.observation.catalogBlob=data.blob;
const stage={schema:1,mode:'local-stage-review',catalogBlob:data.blob,rows:[{appId:'demo-stage',subject:'国語',stages:['lower'],kind:'foundation',sources:[{repository:'example/stage',path:'main.js',blobSha:'b'.repeat(40),kind:'implementation'}],observed:['架空の操作'],learningGoals:['比較する'],learningUse:['親子で試す'],remaining:['実機確認'],reviewFlags:['adult-supervision']}]};
const files=[['catalog-file',data.catalog],['evidence-file',enc(data.evidence)],['observation-file',enc(data.observation)],['stage-file',enc(stage)]];
const paths=new Map();
for(const [id,bytes] of files){const file=path.join(tmp,id+'.json');fs.writeFileSync(file,bytes);paths.set(id,file);}
const bad=path.join(tmp,'modified-catalog.json');fs.writeFileSync(bad,Buffer.concat([data.catalog,Buffer.from('\n')]));
const server=createReviewWorkbench(),base=await server.listen();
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

async function pick(id,file){
 const expression='document.getElementById('+JSON.stringify(id)+')';
 const found=await send('Runtime.evaluate',{expression,returnByValue:false});
 assert.ok(found.result?.objectId,'file input '+id);
 try{await send('DOM.setFileInputFiles',{objectId:found.result.objectId,files:file?[file]:[]});}
 finally{await send('Runtime.releaseObject',{objectId:found.result.objectId});}
 const expect=file?path.basename(file):null;
 await waitUntil(()=>evalJS(expression+'?.files.length==='+String(file?1:0)+(file?' && '+expression+'.files[0].name==='+JSON.stringify(expect):'')),'selected file '+id);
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

 const requests=[];
 ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method==='Network.requestWillBeSent')requests.push({url:m.params.request.url,method:m.params.request.method,postData:m.params.request.postData});});
 await send('DOM.enable');
 await send('Page.navigate',{url:base+'/'});
 await waitUntil(()=>evalJS('document.readyState==="complete" && !!document.querySelector("#load") && !!document.querySelector("#stage-file")'),'workbench loaded',15000);
 assert.equal(await shown('#workspace'),false);
 await layout(320);
 for(const [id,file] of paths)await pick(id,file);
 await waitUntil(()=>evalJS('!document.getElementById("load").disabled'),'files selected');
 await click('#load');await waitText('#message','ローカル照合を完了');
 assert.equal(await shown('#workspace'),true);assert.equal(await contains('#result-count','2作品'),true);
 assert.equal(await contains('#media-count','4作品 ｜ 12素材予定枠'),true);
 assert.equal(await contains('#media-list','内容修正を優先'),true);
 await click('#media-filters [data-media-state="held"]');assert.equal(await contains('#media-count','2作品'),true);
 await click('#media-list [data-media-app-id="demo-b"] [data-plan-read]');
 assert.equal(await evalJS('document.querySelector("#media-list [data-media-app-id=demo-b] [data-plan-read]").getAttribute("aria-pressed")'), 'true');
 assert.equal(await evalJS('document.querySelector("#media-copy textarea").value.includes("計画を確認した（今回のみ）")'),true);
 await evalJS('(()=>{const e=document.getElementById("media-search");e.value="ＤＥＭＯ－Ｂ";e.dispatchEvent(new Event("input",{bubbles:true}));})()');
 assert.equal(await contains('#media-count','1作品'),true);
 await evalJS('(()=>{const e=document.getElementById("media-search");e.value="";e.dispatchEvent(new Event("input",{bubbles:true}));})()');
 await click('#media-filters [data-media-state="all"]');await layout(320);
 assert.equal(await contains('#detail','内容修正を優先'),true);assert.equal(await contains('#detail','素材撮影は保留'),true);
 assert.ok((await evalJS('document.getElementById("handoff").value')).includes('未送信'));
 await click('#unit-introduction summary');
 assert.equal(await contains('#unit-introduction','未公開の紹介ページ構成案'),true);
 assert.equal(await contains('#unit-introduction','撮影保留：確認事項の解消'),true);
 assert.equal(await contains('#unit-introduction','素材の準備計画（実画像・動画なし）'),true);
 assert.equal(await evalJS('document.querySelectorAll("#unit-introduction a,#unit-introduction img,#unit-introduction video").length'),0);
 await click('#unit-introduction .marketing-preview summary');
 await waitText('#unit-introduction .marketing-content','内部編集用・未承認・投稿不可');
 assert.equal(await evalJS('document.querySelector("#unit-introduction textarea[aria-label=\'Threads投稿案\']").value.includes("授業や教材研究")'),true);
 await evalJS('Array.from(document.querySelectorAll("#unit-introduction .marketing-preview button")).find(b=>b.textContent==="保護者向け").click()');
 assert.equal(await evalJS('document.querySelector("#unit-introduction textarea[aria-label=\'Threads投稿案\']").value.includes("家庭での学び")'),true);
 assert.equal(await evalJS('document.querySelector("#unit-introduction textarea[aria-label=\'全媒体の内部編集用原稿\']").value.includes("保留")'),true);
 await layout(320);
 assert.equal(await contains('#pending','架空 未着手'),true);
 assert.equal(await contains('#stage-works','架空 発達段階'),true);
 assert.equal(await contains('#stage-works','撮影未承認'),true);
 assert.equal(await contains('#pending','架空 発達段階'),false);
 await click('#stage-works details summary');
 assert.equal(await contains('#stage-works','撮影保留：確認事項の解消'),true);
 assert.ok((await evalJS('document.getElementById("stage-handoff-demo-stage").value')).includes('未送信'));
 await click('#stage-works .marketing-preview summary');
 await waitText('#stage-works .marketing-content','内部編集用・未承認・投稿不可');
 assert.equal(await evalJS('document.querySelector("#stage-works textarea[aria-label=\'note紹介記事案\']").value.includes("比較する")'),true);
 await layout(320);await layout(1024);
 await evalJS('(()=>{const e=document.getElementById("search");e.value="ＤＥＭＯ－Ｂ";e.dispatchEvent(new Event("input",{bubbles:true}));})()');
 assert.equal(await contains('#result-count','1作品'),true);
 assert.equal(await contains('#detail','根拠の再確認が必要'),true);
 await click('#unit-introduction summary');assert.equal(await contains('#unit-introduction','撮影保留：確認事項の解消'),true);await layout(320);
 await evalJS('(()=>{const e=document.getElementById("search");e.value="";e.dispatchEvent(new Event("input",{bubbles:true}));})()');
 await evalJS('Array.from(document.querySelectorAll("#priority-filters button")).find(b=>b.textContent==="内容修正を優先").click()');
 assert.equal(await contains('#result-count','1作品'),true);
 assert.equal(await contains('#detail','架空 算数 A'),true);
 await pick('catalog-file',bad);assert.equal(await shown('#workspace'),false);
 assert.equal(await has('#media-list [data-media-app-id]'),false);
 assert.equal(await has('#handoff'),false);
 await click('#load');await waitText('#message','照合できません');assert.equal(await shown('#workspace'),false);
 await pick('catalog-file',paths.get('catalog-file'));await click('#load');await waitText('#message','ローカル照合を完了');
 assert.equal(await evalJS('document.querySelector("#media-list [data-media-app-id=demo-b] [data-plan-read]").getAttribute("aria-pressed")'),'false');
 await click('#remove-stage');assert.equal(await shown('#workspace'),false);
 assert.equal(await evalJS('document.getElementById("stage-file").files.length===0 && document.getElementById("remove-stage").disabled'),true);
 await click('#load');await waitText('#message','ローカル照合を完了');
 assert.equal(await contains('#stage-summary','0 / 1'),true);
 assert.equal(await has('#stage-works [data-stage-app-id]'),false);
 assert.equal(await contains('#pending','架空 発達段階'),true);
 await click('#clear');assert.equal(await shown('#workspace'),false);assert.equal(await has('#handoff'),false);
 assert.equal(await evalJS('Array.from(document.querySelectorAll("input[type=file]")).every(n=>n.files.length===0)'),true);
 assert.equal(await evalJS('localStorage.length===0 && sessionStorage.length===0 && location.search===""'),true);
 assert.equal(external,0,'no external requests');
 assert.ok(requests.every(r=>!r.postData&&r.method==='GET'&&(!/^https?:/.test(r.url)||r.url.startsWith(base+'/'))),'no upload');
 console.log('PASS local review workbench: actual required/optional JSON file selection, byte hash, filters, source holds, invalid input clear, 320/1024 widths, no upload or storage');
}finally{
 if(ws)ws.close();for(const p of pending.values())clearTimeout(p.timer);
 proc.kill('SIGTERM');await Promise.race([new Promise(resolve=>proc.once('exit',resolve)),delay(2000)]);
 if(proc.exitCode===null)proc.kill('SIGKILL');await delay(200);
 await server.close();fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
