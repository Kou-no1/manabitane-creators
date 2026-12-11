// Development-only Chromium CDP regression. No packages, no application network requests.
import {spawn,spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
if(typeof WebSocket!=='function')throw Error('Node 22+ with built-in WebSocket is required');
const choices=process.env.CHROMIUM_BIN?[process.env.CHROMIUM_BIN]:['google-chrome','chromium','chromium-browser'];
const binary=choices.find(x=>spawnSync(x,['--version'],{encoding:'utf8',timeout:10000}).status===0);
if(!binary)throw Error('Chrome or Chromium not found');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'creators-interactions-'));
const html=pathToFileURL(new URL('../demo/index.html',import.meta.url).pathname).href;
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
const go=async(hash)=>{await evalJS('location.hash='+JSON.stringify(hash));await waitUntil(()=>evalJS('location.hash==='+JSON.stringify(hash)+' && !!document.querySelector("#main h1")'),'route '+hash);await delay(100);};
const click=async(selector)=>{
 const r=await evalJS('(()=>{const el=document.querySelector('+JSON.stringify(selector)+');if(!el||el.disabled)return false;el.click();return true})()');
 assert.equal(r,true,'enabled click '+selector);await delay(80);
};
const has=async(selector)=>evalJS('!!document.querySelector('+JSON.stringify(selector)+')');
const contains=async(value)=>evalJS('document.querySelector("#main").innerText.includes('+JSON.stringify(value)+')');
async function layout(width,label){
 const m=await evalJS('(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,small:[...document.querySelectorAll("#main button")].filter(b=>b.offsetWidth&&b.offsetHeight&&!b.disabled&&b.getBoundingClientRect().height<47.5).map(b=>b.innerText.slice(0,60)),headings:document.querySelectorAll("#main h1").length}))()');
 assert.equal(m.width,width,'actual viewport width');
 assert.ok(m.scroll<=width+2,label+' overflow '+JSON.stringify(m));
 assert.equal(m.headings,1,label+' H1');
 assert.equal(m.small.length,0,label+' touch targets '+JSON.stringify(m.small));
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
 await send('Page.enable');await send('Runtime.enable');
 await send('Network.enable');
 await send('Network.setBlockedURLs',{urls:['http://*','https://*']});
 await send('Page.navigate',{url:html+'#home'});
 await waitUntil(()=>evalJS('!!document.querySelector("#main h1")'),'first render',15000);
 const widths=[320,375,390,768,1024,1440];
 for(const width of widths){
  await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  await go('#home');await layout(width,'home');
  assert.equal(await has('[data-app="demo-timer"]'),false,'default does not show teacher-only work');
  await go('#home?role=child&grade=e2');await layout(width,'grade');
  await click('[data-display-option="large"]');await layout(width,'large grade');
  await click('[data-display-option="contrast"]');await layout(width,'large high contrast');
  await click('[data-display-option="large"]');await click('[data-display-option="contrast"]');
  await go('#app/demo-times?role=child');await layout(width,'detail');
  await go('#studio?role=teacher');await layout(width,'studio');
  console.log('PASS viewport',width,'home/grade/large/high contrast/detail/studio');
 }
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await go('#author-analytics?role=teacher');await layout(390,'analytics');
 assert.equal(await contains('固定の架空データ'),true);
 await click('[data-analytics-period="30"]');assert.equal(await contains('1,020'),true);
 await click('[data-analytics-author="demo-math"]');assert.equal(await has('[data-analytics-work="demo-frac"]'),true);assert.equal(await has('[data-analytics-work="demo-water"]'),false);
 await click('[data-analytics-period="7"]');assert.equal(await contains('272'),true);
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:900,deviceScaleFactor:1,mobile:false});await layout(320,'analytics narrow');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await go('#author-analytics?role=child');assert.equal(await contains('作品を表示できません'),true);
 await go('#home?role=teacher');assert.equal(await contains('Creators 参加準備・セルフチェック'),true);
 await go('#creator-prep?role=teacher');await layout(390,'creator preparation');
 assert.equal(await contains('登録前のセルフチェック'),true);
 assert.equal(await evalJS('document.querySelectorAll("[data-prep-item]").length'),8);
 await click('[data-prep-id="privacy"][data-prep-value="review"]');
 await click('[data-prep-id="rights"][data-prep-value="read"]');
 assert.equal(await evalJS('document.querySelector("#prep-draft").value.includes("児童情報・外部通信・広告等（要確認）")'),true);
 assert.equal(await evalJS('document.querySelector("#prep-draft").value.includes("確認できた（練習）：1 / 8")'),true);
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:900,deviceScaleFactor:1,mobile:false});await layout(320,'creator preparation narrow');
 await click('[data-prep-reset]');assert.equal(await evalJS('document.querySelector("#prep-draft").value.includes("確認できた（練習）：0 / 8")'),true);
 await click('[data-prep-id="rights"][data-prep-value="read"]');
 await go('#join?role=teacher');assert.equal(await contains('架空の掲載申請'),true);
 assert.equal(await evalJS('document.querySelectorAll("[data-intake-check]:checked").length'),0);
 await go('#creator-prep?role=teacher');assert.equal(await evalJS('document.querySelector("#prep-draft").value.includes("確認できた（練習）：0 / 8")'),true);
 await go('#creator-prep?role=parent');assert.equal(await contains('作品を表示できません'),true);
 await go('#paper-quality?role=teacher');await layout(320,'paper quality narrow');
 assert.equal(await evalJS('document.querySelectorAll("[data-paper-criterion]").length'),0);
 await click('[data-paper-mode="none"]');assert.equal(await evalJS('document.querySelectorAll("[data-paper-criterion]").length'),0);
 await click('[data-paper-mode="planned"]');assert.equal(await evalJS('document.querySelectorAll("[data-paper-criterion]").length'),8);
 await click('[data-paper-id="diagram"][data-paper-status="read"]');assert.equal(await contains('確認の印 1 / 8'),true);
 await click('[data-paper-mode="existing"]');assert.equal(await contains('確認の印 0 / 8'),true);
 const checkPrint=async(scope,pages)=>{
  assert.equal(await evalJS('document.querySelector("#paper-preview").dataset.printScope'),scope);
  const printed=await send('Page.printToPDF',{preferCSSPageSize:true,printBackground:false,displayHeaderFooter:false});
  const pdf=Buffer.from(printed.data,'base64');assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  const pdfText=pdf.toString('latin1');
  assert.equal((pdfText.match(/\/Type\s*\/Page\b/g)||[]).length,pages,scope+' page count');
  const boxes=[...pdfText.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
  assert.ok(boxes.length>=1,'PDF media boxes present');
  for(const box of boxes){assert.ok(Math.abs(Number(box[1])-595.28)<3,'A4 width');assert.ok(Math.abs(Number(box[2])-841.89)<3,'A4 height');}
 };
 assert.equal(await evalJS('document.querySelectorAll("[data-paper-page=student] .paper-dot").length'),27);
 assert.equal(await has('[data-paper-page=answer]'),false);
 assert.equal(await contains('3 × 4 ＝ 12'),false);
 assert.equal(await evalJS('document.querySelectorAll("[data-paper-page=student] .paper-writing span").length'),4);
 await send('Emulation.setDeviceMetricsOverride',{width:1024,height:900,deviceScaleFactor:1,mobile:false});await layout(1024,'paper quality wide');
 const checkGroups=async()=>{
  assert.equal(await evalJS('(()=>{const groups=[...document.querySelectorAll(".paper-group")];return groups.length>0&&groups.every(g=>{const b=g.getBoundingClientRect();return b.width>0&&[...g.querySelectorAll(".paper-dot")].every(d=>{const r=d.getBoundingClientRect();return r.left>=b.left&&r.right<=b.right&&r.top>=b.top&&r.bottom<=b.bottom})})})()'),true,'all dots contained in their grouping frames');
 };
 await checkGroups();
 await send('Emulation.setEmulatedMedia',{media:'print'});await checkGroups();await send('Emulation.setEmulatedMedia',{media:''});
 await checkPrint('student',1);
 await click('[data-paper-scope="answer"]');assert.equal(await has('[data-paper-page=student]'),false);
 assert.equal(await contains('3 × 4 ＝ 12'),true);
 assert.equal(await evalJS('document.querySelectorAll("[data-paper-page=answer] .paper-dot").length'),27);
 await checkPrint('answer',1);
 await click('[data-paper-scope="both"]');assert.equal(await has('[data-paper-page=student]'),true);assert.equal(await has('[data-paper-page=answer]'),true);
 await checkPrint('both',2);
 await click('[data-paper-mode="planned"]');assert.equal(await has('[data-paper-page=answer]'),false);
 assert.equal(await evalJS('document.querySelector("[data-paper-scope=student]").getAttribute("aria-pressed")'),'true');
 console.log('PASS A4 PDF scope: student/answer/both 1/1/2 pages; correct separation and safe reset; visual review not performed');
 await go('#paper-quality?role=parent');assert.equal(await contains('作品を表示できません'),true);
 await go('#paper-quality?role=teacher');assert.equal(await evalJS('document.querySelectorAll("[data-paper-criterion]").length'),0);
 await go('#app/demo-times?role=teacher');assert.equal(await contains('紙とアプリを組み合わせる流れを見る'),true);
 await click('.paper-activity-entry a');assert.equal(await contains('授業での活用の流れ'),true);
 await layout(1024,'paper learning bridge');
 await go('#paper-activity?role=parent');assert.equal(await contains('家庭での活用の流れ'),true);assert.equal(await contains('紙面の設計見本・品質確認へ'),false);
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:900,deviceScaleFactor:1,mobile:false});await layout(320,'paper learning bridge narrow');
 await go('#paper-activity?role=child');assert.equal(await contains('作品を表示できません'),true);
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await go('#home?role=child');
 await click('[data-filter="grade"][data-value="e2"]');
 assert.equal(await has('[data-app="demo-times"]'),true);
 await click('[data-filter="subject"][data-value="算数"]');
 assert.equal(await has('[data-unit-choice="mul"]'),true);
 await click('[data-unit-choice="mul"]');
 assert.equal(await has('[data-app="demo-times"]'),true);
 const token='QA_PRIVATE_SEARCH_SENTINEL';
 await evalJS('(()=>{const q=document.querySelector("#query");q.value='+JSON.stringify(token)+';q.dispatchEvent(new InputEvent("input",{bubbles:true}));return true})()');
 assert.equal(await evalJS('location.href.includes('+JSON.stringify(token)+')'),false);
 assert.equal(await contains('0件の架空作品'),true);
 await click('[data-clear-filter="q"]');
 assert.equal(await has('[data-app="demo-times"]'),true);
 await click('[data-app="demo-times"]');
 assert.equal(await contains('かけ算タイル'),true);
 assert.equal(await contains('学ぶ力の目安'),true);
 await click('.visual-step-nav [data-preview-step="1"]');
 assert.equal(await evalJS('document.querySelector(\'[data-preview-step="1"]\').getAttribute("aria-pressed")'),"true");
 assert.equal(await contains('STEP 2 / 3'),true);
 await click('.visual-step-nav [data-preview-step="2"]');assert.equal(await contains('手順の見本はここまで'),true);
 await click('[data-launch="demo-times"]');
 assert.equal(await evalJS('document.querySelector("#dialog").open'),true);
 await click('#dlg-close');
 assert.equal(await evalJS('document.querySelector("#dialog").open'),false);
 await go('#review?role=teacher');
 await click('[data-review-move="submit"]');
 assert.equal(await contains('架空の掲載申請'),true);
 for(let n=0;n<3;n++){
  const keys=await evalJS('[...document.querySelectorAll("[data-intake-check]")].map(x=>x.dataset.intakeCheck)');
  for(const k of keys)await click('[data-intake-check="'+k+'"]');
  await click(n===2?'[data-intake-submit]':'[data-intake-step="1"]');
 }
 assert.equal(await contains('mock-intake-001'),true);
 await go('#review?role=teacher');
 await click('[data-review-move="start"]');
 assert.equal(await evalJS('document.querySelectorAll("[data-review-gate]").length'),15);
 const gates=await evalJS('[...document.querySelectorAll("[data-review-gate]")].map(x=>x.dataset.reviewGate)');
 for(const key of gates)await click('[data-review-gate="'+key+'"]');
 await click('[data-review-move="candidate"]');
 assert.equal(await evalJS('document.querySelector(\'[data-review-move="publish"]\').disabled'),true);
 await click('#review-confirm');
 await click('[data-review-move="publish"]');
 await go('#app/demo-review-lab?role=child');
 assert.equal(await contains('水の観察カード（架空申請）'),true);
 await go('#review?role=teacher');
 await click('[data-review-move="suspend"]');
 await go('#app/demo-review-lab?role=child');
 assert.equal(await contains('作品を表示できません'),true);
 await go('#studio?role=teacher');
 assert.equal(await contains('水の観察カード（架空申請）'),false);
 console.log('PASS interaction flow: grade, unit, local search, preview, launch dialog, intake, 15 gates, explicit approval, suspension');
 console.log('Chromium interaction QA completed. No real application launched.');
}finally{
 if(ws)ws.close();
 for(const p of pending.values())clearTimeout(p.timer);
 proc.kill('SIGTERM');await Promise.race([new Promise(resolve=>proc.once('exit',resolve)),delay(2500)]);
 if(proc.exitCode===null)proc.kill('SIGKILL');
 await delay(200);fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
