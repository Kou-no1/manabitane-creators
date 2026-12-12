// Optional local Chromium smoke test. It uses fictional HTML only; never deploys.
import {spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const candidates=process.env.CHROMIUM_BIN?[process.env.CHROMIUM_BIN]:['google-chrome','chromium','chromium-browser'];
const binary=candidates.find(x=>spawnSync(x,['--version'],{encoding:'utf8',timeout:15000}).status===0);
if(!binary){console.error('Chromium/Chrome not found; set CHROMIUM_BIN. Browser QA not run.');process.exit(1);}
const html=fs.readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'creators-browser-'));
const probe='<script>try{const main=document.querySelector("#main");const doc=document.documentElement;main.setAttribute("data-qa-overflow",String(doc.scrollWidth>innerWidth+2));main.setAttribute("data-qa-min-control",String([...main.querySelectorAll("button")].filter(b=>b.offsetWidth&&b.offsetHeight).every(b=>b.getBoundingClientRect().height>=47.5)));}catch(e){document.querySelector("#main").setAttribute("data-qa-error","1")}</script>';
const preview=path.join(tmp,'index.html');
fs.writeFileSync(preview,html.replace('</body>',probe+'</body>'));
const routeChecks=[
 ['#home?role=child',x=>x.includes('今日は何をしたい？')&&!x.includes('data-learning-path="tool"')&&!x.includes('aria-label="単元と教材の件数"')],
 ['#home?role=child&grade=e2',x=>x.includes('aria-label="単元と教材の件数"')&&x.includes('かけ算タイル')],
 ['#home?role=teacher&grade=e5',x=>x.includes('data-learning-path="tool"')],
 ['#app/demo-times?role=child',x=>x.includes('かけ算タイル')&&x.includes('実画面・動画は未取得')],
 ['#review?role=child',x=>x.includes('作品を表示できません')],
 ['#studio?role=teacher',x=>x.includes('Creator Studio')&&x.includes('媒体別パック')],
 ['#editor?role=teacher',x=>x.includes('特集記事をつくる')],
 ['#creator/demo-science?role=teacher',x=>x.includes('作者ポートフォリオ')&&x.includes('教科別の制作テーマ')&&x.includes('実際の授業事例・利用者の声・学習成果は未取得')],
 ['#creator/demo-teacher?role=child',x=>x.includes('作品を表示できません')],
 ['#home?role=parent',x=>x.includes('教材をつくる先生から探す')&&!x.includes('ひかり先生')],
 ['#author-analytics?role=teacher',x=>x.includes('マーケティングダッシュボード')&&x.includes('固定の架空データ')&&x.includes('280')],
 ['#author-analytics?role=parent',x=>x.includes('作品を表示できません')],
 ['#creator-workspace?role=teacher',x=>x.includes('クリエイターワークスペース')&&x.includes('data-ws-select="demo-water"')&&x.includes('data-ws-select="demo-review-lab"')],
 ['#creator-workspace?role=parent',x=>x.includes('作品を表示できません')],
 ['#creator-workspace?role=child',x=>x.includes('作品を表示できません')],
 ['#creator-prep?role=teacher',x=>x.includes('登録前のセルフチェック')&&x.includes('未申請・未承認')],
 ['#creator-prep?role=child',x=>x.includes('作品を表示できません')],
 ['#paper-quality?role=teacher',x=>x.includes('紙教材の設計・品質確認')&&x.includes('data-paper-page="student"')&&!x.includes('data-paper-page="answer"')&&x.includes('data-print-scope="student"')&&x.includes('data-paper-scope="answer"')&&x.includes('data-paper-scope="both"')],
 ['#paper-quality?role=child',x=>x.includes('作品を表示できません')],
 ['#paper-activity?role=parent',x=>x.includes('家庭での活用の流れ')&&!x.includes('紙面の設計見本・品質確認へ')],
 ['#paper-activity?role=child',x=>x.includes('作品を表示できません')]
];
try{
 let count=0;
 for(const width of [390,1024]){
  for(const [hash,check] of routeChecks){
   const profile=path.join(tmp,'chrome-'+width+'-'+count);
   const proc=spawnSync(binary,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--disable-default-apps','--disable-sync','--no-first-run','--disable-extensions','--user-data-dir='+profile,'--window-size='+width+',900','--virtual-time-budget=1200','--dump-dom',pathToFileURL(preview).href+hash],{encoding:'utf8',timeout:45000,maxBuffer:8*1024*1024});
   assert.equal(proc.status,0,'browser process '+hash+' '+width);
   const main=proc.stdout.match(/<main\b[^>]*id="main"[^>]*>[\s\S]*?<\/main>/)?.[0]||'';
   assert.ok(main&&check(main),'rendered main '+hash+' '+width);
   assert.ok(main.includes('data-qa-overflow="false"')&&!main.includes('data-qa-error='),'horizontal layout '+hash+' '+width);
   count++;console.log('PASS',width,hash);
  }
 }
 console.log('Browser route smoke passed:',count,'scenarios. No real app launched.');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
