// Generates fictional introduction-card captures and a separate local HTML demo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {makePendingFixture,initReviewBook} from '../src/demo-review.mjs';
import {writeMediaBundle} from '../src/media-bundle.mjs';
const qa=process.argv.slice(2).join(' ')==='--qa';
if(process.argv.length>3||(process.argv.length===3&&!qa))throw Error('usage: npm run preview:media [-- --qa]');
const root=fileURLToPath(new URL('../',import.meta.url)),html=fs.readFileSync(path.join(root,'demo/index.html'),'utf8');
const catalog=JSON.parse(html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const apps=[...catalog.items,makePendingFixture(catalog)],book=initReviewBook(apps,'demo-review-lab');
const browser=(process.env.CHROMIUM_BIN?[process.env.CHROMIUM_BIN]:['google-chrome','chromium','chromium-browser']).find(x=>spawnSync(x,['--version'],{encoding:'utf8',timeout:10000}).status===0);
if(!browser)throw Error('Chrome/Chromium required; CHROMIUM_BIN optional');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'creators-capture-'));
const source=path.join(scratch,'source');fs.mkdirSync(source);
let out=null,done=false;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function capturePage(a){
 const subject=a.alignments[0].subject,colors=subject==='算数'?['#173b39','#e0f1e6','#236d57']:['#203e58','#e3eff8','#245e84'];
 return '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow,noarchive"><style>*{box-sizing:border-box}body{margin:0;background:'+colors[1]+';font-family:"Noto Sans CJK JP","Noto Sans JP",sans-serif;color:'+colors[0]+'}main{width:1200px;height:630px;padding:48px 56px;display:grid;grid-template-rows:44px auto 1fr 38px;gap:17px}.top{display:flex;justify-content:space-between;align-items:center;font-size:21px;font-weight:700;letter-spacing:.05em}h1{font-size:50px;line-height:1.2;margin:0 0 10px;letter-spacing:-.035em}p{font-size:25px;line-height:1.45;margin:0}.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;align-self:center}.step{background:#fff;border:1px solid #a8c1bf;padding:22px;border-radius:18px;min-height:155px}.num{background:'+colors[2]+';color:white;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;font-size:22px;font-weight:800;margin-bottom:12px}.step strong{font-size:23px;line-height:1.35}.foot{border-top:1px solid #a8c1bf;padding-top:11px;font-size:18px;font-weight:700}</style><main><div class="top"><span>まなびたね CREATORS</span><span>'+esc(subject)+' / '+esc(a.ownerType==='creator'?'Creators':'Originals')+'</span></div><section><h1>'+esc(a.title)+'</h1><p>'+esc(a.summary)+'</p></section><div class="steps">'+a.steps.map((s,i)=>'<div class="step"><span class="num">'+(i+1)+'</span><strong>'+esc(s)+'</strong></div>').join('')+'</div><div class="foot">架空教材の説明カード｜実アプリの画面・操作・利用実績ではありません。</div></main></html>';
}
function chrome(args,label){
 const r=spawnSync(browser,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--disable-default-apps','--disable-sync','--no-first-run','--disable-extensions','--force-device-scale-factor=1','--user-data-dir='+path.join(scratch,'chrome-'+label),...args],{encoding:'utf8',timeout:45000,maxBuffer:8*1024*1024});
 if(r.status!==0)throw Error('Chromium failed: '+label+' '+String(r.stderr||r.error||'').slice(-600));
 return r.stdout;
}
try{
 const manifest=[];
 for(const id of ['demo-times','demo-water']){
  const a=apps.find(x=>x.appId===id);assert.ok(a);
  const page=path.join(scratch,id+'.html'),rel='media/'+id+'/v1/intro.png',dest=path.join(source,rel);
  fs.writeFileSync(page,capturePage(a));fs.mkdirSync(path.dirname(dest),{recursive:true});
  chrome(['--window-size=1200,630','--hide-scrollbars','--virtual-time-budget=1500','--screenshot='+dest,pathToFileURL(page).href],id);
  const sha256=createHash('sha256').update(fs.readFileSync(dest)).digest('hex');
  for(const slot of ['card','detail'])manifest.push({appId:id,revision:1,mode:'fictional-demo',status:'mock-approved',slot,path:rel,sha256,width:1200,height:630,alt:a.title+'の架空の説明カード。'+a.steps.join('、')+'。実アプリ画面ではない。'});
 }
 let parent=scratch;
 if(!qa){
  parent=path.join(root,'dist');
  if(!fs.existsSync(parent))fs.mkdirSync(parent);
  const stat=fs.lstatSync(parent);
  if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('dist must be a real directory');
 }
 out=fs.mkdtempSync(path.join(parent,'media-preview-'));
 const result=writeMediaBundle({sourceRoot:source,outputRoot:out,html,apps,book,manifest});
 assert.equal(result.entries,4);assert.equal(result.images,2);
 if(qa){
  const file=path.join(out,'index.html');
  const built=fs.readFileSync(file,'utf8');
  const probe='<script>(async()=>{const main=document.querySelector("#main");try{const image=main.querySelector("img");if(!image)throw Error("missing");image.loading="eager";await image.decode();main.dataset.qaDecoded=String(image.naturalWidth===1200&&image.naturalHeight===630); }catch(e){main.dataset.qaDecoded="false";}})()</script>';
  fs.writeFileSync(file,built.replace('</body>',probe+'</body>'));
  for(const id of ['demo-times','demo-water']){
   const dom=chrome(['--window-size=1024,900','--virtual-time-budget=3500','--dump-dom',pathToFileURL(file).href+'#app/'+id+'?role=child'],'check-'+id);
   const main=dom.match(/<main\b[^>]*id="main"[^>]*>[\s\S]*?<\/main>/)?.[0]||'';
   assert.ok(main.includes('data-qa-decoded="true"'),id+' actual image decode failed');
   assert.ok(main.includes('架空の紹介用画像・実アプリ画面ではありません'),id+' disclosure missing');
  }
 }
 done=true;console.log('PASS media preview:',result.images,'captured fictional explanation cards,',result.entries,'verified slots.');
 if(!qa)console.log('Open locally:',result.html);
}finally{
 if(out&&!qa&&!done)fs.rmSync(out,{recursive:true,force:true});
 fs.rmSync(scratch,{recursive:true,force:true});
}
