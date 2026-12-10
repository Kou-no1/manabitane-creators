// Wait for actual image decoding via the local Chromium DevTools connection.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
export async function verifyPreviewImages(browser,scratch,file,targets){
 if(typeof WebSocket!=='function')throw Error('Node 22+ with WebSocket required for media browser QA');
 const profile=path.join(scratch,'chrome-media-decode');
 const proc=spawn(browser,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--disable-default-apps','--disable-sync','--no-first-run','--disable-extensions','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let ws,seq=0,spawnError;const pending=new Map();
 proc.on('error',e=>{spawnError=e;});
 async function wait(fn,label,ms=15000){
  const end=Date.now()+ms;
  for(;;){
   if(spawnError)throw spawnError;
   if(proc.exitCode!==null)throw Error('Chrome exited during '+label);
   if(await fn())return;
   if(Date.now()>=end)throw Error('timeout: '+label);
   await delay(40);
  }
 }
 function send(method,params={}){
  return new Promise((resolve,reject)=>{
   const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},20000);
   pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
  });
 }
 async function evalJS(expression){
  const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
  return r.result.value;
 }
 try{
  const portFile=path.join(profile,'DevToolsActivePort');
  await wait(()=>fs.existsSync(portFile),'debugging port');
  const port=Number(fs.readFileSync(portFile,'utf8').split('\n')[0]);assert.ok(port>0);
  const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(10000)})).json();
  const page=pages.find(x=>x.type==='page');assert.ok(page);
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('websocket open timeout')),10000);
   ws.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});
   ws.addEventListener('error',()=>{clearTimeout(timer);reject(Error('websocket open failed'));},{once:true});
  });
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(!p)return;clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);});
  await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
  await send('Network.setBlockedURLs',{urls:['http://*','https://*']});
  await send('Emulation.setDeviceMetricsOverride',{width:1024,height:900,deviceScaleFactor:1,mobile:false});
  for(const t of targets){
   const target=pathToFileURL(file).href+'#app/'+t.id+'?role='+t.role,selector='#main .work-media img[src="'+t.path+'"]';
   const navigation=await send('Page.navigate',{url:target});if(navigation.errorText)throw Error(navigation.errorText);
   await wait(async()=>{
    try{return await evalJS('location.href==='+JSON.stringify(target)+' && document.readyState==="complete" && !!document.querySelector('+JSON.stringify(selector)+')');}
    catch(e){if(/context|navigation/i.test(e.message))return false;throw e;}
   },t.id+' rendered image');
   // Await actual decoding rather than dumping DOM after a virtual-time budget. Do not alter the bundle.
   const result=await evalJS('(async()=>{const img=document.querySelector('+JSON.stringify(selector)+');img.loading="eager";await img.decode();return {width:img.naturalWidth,height:img.naturalHeight,complete:img.complete,disclosure:img.parentElement.querySelector(".media-disclosure")?.textContent,alt:img.alt}})()');
   assert.equal(result.width,1200,t.id+' decoded width');assert.equal(result.height,630,t.id+' decoded height');
   assert.equal(result.complete,true,t.id+' loading complete');
   assert.equal(result.disclosure,'架空の紹介用画像・実アプリ画面ではありません',t.id+' disclosure missing');
   assert.ok(result.alt.includes('架空の説明カード'),t.id+' missing alternative text');
   console.log('PASS decoded introduction image',t.id,result.width,result.height);
  }
 }finally{
  if(ws)ws.close();
  for(const p of pending.values())clearTimeout(p.timer);
  if(proc.exitCode===null){proc.kill('SIGTERM');await Promise.race([new Promise(resolve=>proc.once('exit',resolve)),delay(2000)]);}
  if(proc.exitCode===null)proc.kill('SIGKILL');
  await delay(200);
 }
}
