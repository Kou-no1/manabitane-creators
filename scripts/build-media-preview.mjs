// Generates fictional introduction-card captures and a separate local HTML demo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {makePendingFixture,initReviewBook,mockVisible} from '../src/demo-review.mjs';
import {writeMediaBundle} from '../src/media-bundle.mjs';
import {verifyPreviewImages} from './verify-preview-images.mjs';
import {buildIntroCard} from '../src/intro-card-design.mjs';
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
function chrome(args,label){
 const r=spawnSync(browser,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--disable-default-apps','--disable-sync','--no-first-run','--disable-extensions','--force-device-scale-factor=1','--user-data-dir='+path.join(scratch,'chrome-'+label),...args],{encoding:'utf8',timeout:45000,maxBuffer:8*1024*1024});
 if(r.status!==0)throw Error('Chromium failed: '+label+' '+String(r.stderr||r.error||'').slice(-600));
 return r.stdout;
}
try{
 const manifest=[],targets=[];
 const visible=apps.filter(a=>mockVisible(a,book));
 assert.equal(visible.length,10);
 for(const a of visible){
  const id=a.appId,design=buildIntroCard(a);
  const page=path.join(scratch,id+'.html'),rel='media/'+id+'/v1/intro.png',dest=path.join(source,rel);
  fs.writeFileSync(page,design.html);fs.mkdirSync(path.dirname(dest),{recursive:true});
  chrome(['--window-size=1200,630','--hide-scrollbars','--virtual-time-budget=1500','--screenshot='+dest,pathToFileURL(page).href],id);
  const sha256=createHash('sha256').update(fs.readFileSync(dest)).digest('hex');
  for(const slot of ['card','detail'])manifest.push({appId:id,revision:1,mode:'fictional-demo',status:'mock-approved',slot,path:rel,sha256,width:design.width,height:design.height,alt:design.alt});
  targets.push({id,path:rel,role:a.audiences.includes('child')?'child':'teacher'});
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
 assert.equal(result.entries,visible.length*2);assert.equal(result.images,visible.length);
 if(qa){
  const file=path.join(out,'index.html');
  await verifyPreviewImages(browser,scratch,file,targets);
 }
 done=true;console.log('PASS media preview:',result.images,'captured fictional explanation cards,',result.entries,'verified slots.');
 if(!qa)console.log('Open locally:',result.html);
}finally{
 if(out&&!qa&&!done)fs.rmSync(out,{recursive:true,force:true});
 fs.rmSync(scratch,{recursive:true,force:true});
}
