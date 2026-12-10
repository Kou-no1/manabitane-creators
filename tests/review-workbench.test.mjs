import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import http from 'node:http';
import {prepareWorkbench,gitBlobHash,filterWorkbench,MAX_FILE_BYTES} from '../src/workbench-model.mjs';
import {buildLocalMarketingDraft} from '../src/local-marketing-drafts.mjs';
import {buildLocalMediaQueue,filterMediaQueue,setPlanRead,formatMediaQueue} from '../src/local-media-queue.mjs';
import {createReviewWorkbench} from '../src/review-workbench-http.mjs';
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
const build=async(f=fixture())=>prepareWorkbench(f.catalog,enc(f.evidence),enc(f.observation),webcrypto.subtle);
test('browser hash is computed from exact original bytes',async()=>{const f=fixture();assert.equal(await gitBlobHash(f.catalog,webcrypto.subtle),f.blob);assert.notEqual(await gitBlobHash(new Uint8Array([...f.catalog,10]),webcrypto.subtle),f.blob);});
test('original hold and changed source both preserved, no authorizations',async()=>{const r=await build();assert.deepEqual(r.works.map(w=>w.appId),['demo-a','demo-b']);assert.ok(r.works.every(w=>w.captureBlocked&&!w.captureAuthorized&&!w.findingsResolved&&!w.publicationApproved));assert.equal(r.summary.remainingWithoutEvidence,1);assert.equal(r.summary.reinspectionWorks,1);assert.equal(r.summary.correctionFirst,1);});
test('search and filters preserve original ordering and combine',async()=>{const r=await build();assert.deepEqual(filterWorkbench(r,{query:'算数',priority:'correction-first'}).map(w=>w.appId),['demo-a']);assert.deepEqual(filterWorkbench(r,{source:'reinspection-required',query:'ＤＥＭＯ－Ｂ'}).map(w=>w.appId),['demo-b']);assert.equal(filterWorkbench(r,{priority:'invalid'}).length,0);});
test('raw source mismatch clears entire build',async()=>{const f=fixture();f.catalog=new Uint8Array([...f.catalog,10]);await assert.rejects(()=>build(f),/catalog changed/);});
test('invalid input and excessive bytes rejected',async()=>{const f=fixture();await assert.rejects(()=>prepareWorkbench(f.catalog,new Uint8Array([255]),enc(f.observation),webcrypto.subtle));await assert.rejects(()=>gitBlobHash(new Uint8Array(MAX_FILE_BYTES+1),webcrypto.subtle));});
test('only local work handoffs and pending rows, no launch URL',async()=>{const r=await build();assert.equal(r.pending[0].appId,'demo-c');assert.ok(r.works[0].handoff.includes('未送信'));assert.ok(!JSON.stringify(r).includes('https://manabitane.jp/demo-a/'));});
test('missing observation is incomplete, not corrected',async()=>{const f=fixture();f.observation.repositories=[];const r=await build(f);assert.equal(r.summary.incompleteWorks,2);assert.ok(r.works.every(w=>w.captureBlocked));});
test('loopback shell allowlist only; no upload or private records',async()=>{
 const server=createReviewWorkbench(),base=await server.listen();
 try{const r=await fetch(base+'/');assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/connect-src 'none'/);assert.match(r.headers.get('cache-control'),/no-store/);assert.match(await r.text(),/単元照合/);assert.equal((await fetch(base+'/src/workbench-model.mjs')).status,200);
 for(const p of ['/catalog','/private/works','/.local/legacy.json','/src/pilot-ledger.mjs','/workbench.js?x=1'])assert.equal((await fetch(base+p)).status,404);
 assert.equal((await fetch(base+'/',{method:'POST',body:'private'})).status,405);
 assert.equal((await fetch(base+'/',{headers:{Origin:'https://example.com'}})).status,403);
 const code=await new Promise((resolve,reject)=>{const q=http.get(base+'/',{headers:{Host:'example.com'}},res=>{res.resume();resolve(res.statusCode);});q.on('error',reject);});assert.equal(code,403);
 }finally{await server.close();}
});


test('optional stage evidence separates researched work from unresolved formal units',async()=>{
 const f=fixture(),c=JSON.parse(new TextDecoder().decode(f.catalog));c.items.push({...item('demo-stage','架空 準備','国語',2),grades:[],gradeScope:'unspecified'});
 f.catalog=enc(c);const blob=blobOf(f.catalog);f.evidence.catalogBlob=blob;f.observation.catalogBlob=blob;
 const stage={schema:1,mode:'local-stage-review',catalogBlob:blob,rows:[{appId:'demo-stage',subject:'国語',stages:['lower'],kind:'foundation',sources:[{repository:'example/stage',path:'main.js',blobSha:'b'.repeat(40),kind:'implementation'}],observed:['架空'],learningGoals:['比較'],learningUse:['親子'],remaining:['実機'],reviewFlags:['data-handling-review']}]};
 const r=await prepareWorkbench(f.catalog,enc(f.evidence),enc(f.observation),webcrypto.subtle,enc(stage));
 assert.equal(r.summary.documentedWorks,2);assert.equal(r.summary.documentedStageWorks,1);assert.equal(r.summary.documentedAnyWorks,3);assert.equal(r.summary.unreviewedWorks,1);assert.equal(r.summary.remainingWithoutEvidence,2);
 assert.ok(r.pending.some(x=>x.appId==='demo-stage'));assert.ok(!r.unreviewed.some(x=>x.appId==='demo-stage'));assert.equal(r.stage.rows[0].captureAuthorized,false);
 stage.catalogBlob='f'.repeat(40);await assert.rejects(()=>prepareWorkbench(f.catalog,enc(f.evidence),enc(f.observation),webcrypto.subtle,enc(stage)),/catalog changed/);
});


test('stage introduction is attached to optional record without altering unit candidates',async()=>{
 const f=fixture(),c=JSON.parse(new TextDecoder().decode(f.catalog));c.items.push({...item('demo-stage','架空 準備','国語',2),grades:[],gradeScope:'unspecified'});
 f.catalog=enc(c);const blob=blobOf(f.catalog);f.evidence.catalogBlob=blob;f.observation.catalogBlob=blob;
 const stage={schema:1,mode:'local-stage-review',catalogBlob:blob,rows:[{appId:'demo-stage',subject:'国語',stages:['lower'],kind:'foundation',sources:[{repository:'example/stage',path:'main.js',blobSha:'b'.repeat(40),kind:'implementation'}],observed:['架空'],learningGoals:['比較'],learningUse:['親子'],remaining:['実機'],reviewFlags:['data-handling-review']}]};
 const r=await prepareWorkbench(f.catalog,enc(f.evidence),enc(f.observation),webcrypto.subtle,enc(stage));
 assert.equal(r.summary.stageCaptureBlocked,1);assert.equal(r.summary.documentedMappings,2);assert.equal(r.stage.rows[0].introduction.captureAuthorized,false);assert.ok(r.stage.rows[0].handoff.includes('撮影'));
});

test('unit editorial layout preserves source-review holds and no authorization',async()=>{
 const r=await build();
 assert.equal(r.works[0].introduction.media.captureBlocked,true);
 const b=r.works[1].introduction;
 assert.equal(b.sourceStatus,'reinspection-required');
 assert.equal(b.media.captureBlocked,true);
 assert.equal(b.captureAuthorized,false);
 assert.equal(b.publicationApproved,false);
 assert.equal(b.launchEnabled,false);
 assert.equal(b.metadataDraft.indexable,false);
 assert.equal(b.media.actualFiles,0);
 assert.equal(b.media.assetsReady,false);
 assert.equal(b.units[0].unitTitle,'乗法');
 const f=fixture();f.observation.repositories[1].files[0].blobSha='c'.repeat(40);
 const matching=(await build(f)).works.find(w=>w.appId==='demo-b').introduction;
 assert.equal(matching.media.captureBlocked,false);
 assert.equal(matching.captureAuthorized,false);
 assert.equal(matching.publicationApproved,false);
});

test('local unit marketing drafts preserve hold and remain unapproved for both audiences',async()=>{
 const r=await build(),draft=r.works.find(x=>x.appId==='demo-b').introduction;
 const teacher=buildLocalMarketingDraft(draft,'unit','teacher'),parent=buildLocalMarketingDraft(draft,'unit','parent');
 assert.notEqual(teacher.channels.threads,parent.channels.threads);
 for(const pack of [teacher,parent]){
  assert.equal(pack.captureBlocked,true);assert.equal(pack.publicationApproved,false);assert.equal(pack.sendEnabled,false);assert.equal(pack.actualAssets,0);
  assert.deepEqual(Object.keys(pack.channels),['threads','note','youtube','ogp']);
  for(const text of Object.values(pack.channels)){assert.match(text,/内部編集用・未承認・投稿不可/);assert.match(text,/保留/);assert.doesNotMatch(text,/https?:\/\//);}
  assert.ok(pack.bundle.includes('25秒構成案'));
 }
 assert.throws(()=>buildLocalMarketingDraft({...draft,publicationApproved:true},'unit','teacher'));
 assert.throws(()=>buildLocalMarketingDraft(draft,'unit','student'));
});
test('stage marketing does not turn developmental stage into formal grade assignment',()=>{
 const draft={title:'架空の準備',stageLabels:['幼児期'],learningGoals:['比べる'],learningUse:['親子で試す'],publicationApproved:false,captureAuthorized:false,launchEnabled:false,metadataDraft:{indexable:false},media:{mode:'capture-plan-only',assetsReady:false,captureBlocked:false}};
 const p=buildLocalMarketingDraft(draft,'stage','parent');
 assert.match(p.channels.note,/幼児期/);assert.match(p.channels.note,/親子で試す/);assert.match(p.notice,/正式配当/);assert.match(p.notice,/別途確認と許可/);assert.equal(p.publicationApproved,false);
});

test('media queue combines unit plans and undocumented work without implying approval',async()=>{
 const q=buildLocalMediaQueue(await build());
 assert.deepEqual(q.rows.map(w=>[w.appId,w.state]),[['demo-a','correction'],['demo-b','held'],['demo-c','evidence']]);
 assert.equal(q.summary.works,3);assert.equal(q.summary.plannedSlots,8);assert.deepEqual(q.summary.byKind,{screenshots:4,videos:2,graphics:2});
 assert.equal(q.summary.actualFiles,0);assert.equal(q.summary.publicationApproved,0);
 assert.ok(q.rows.every(w=>!w.captureAuthorized&&!w.publicationApproved));
 assert.deepEqual(filterMediaQueue(q,{state:'held',query:'ＤＥＭＯ－Ｂ'}).map(w=>w.appId),['demo-b']);
 assert.deepEqual(filterMediaQueue(q,{state:'invalid'}),[]);
 let read=setPlanRead(q,[],'demo-b',true);assert.deepEqual(read,['demo-b']);
 read=setPlanRead(q,read,'demo-b',true);assert.deepEqual(read,['demo-b']);
 assert.throws(()=>setPlanRead(q,read,'demo-c',true));
 const report=formatMediaQueue(q,filterMediaQueue(q,{state:'held'}),read);
 assert.match(report,/計画を確認した（今回のみ）/);assert.match(report,/未承認・投稿不可/);assert.match(report,/未取得/);assert.doesNotMatch(report,/架空 算数 A/);
 assert.deepEqual(setPlanRead(q,read,'demo-b',false),[]);
 assert.equal(q.rows[1].state,'held');assert.equal(q.summary.actualFiles,0);
});
test('matching unit with review flags remains held for media planning',async()=>{
 const f=fixture();f.observation.repositories[1].files[0].blobSha='c'.repeat(40);
 let q=buildLocalMediaQueue(await build(f));assert.equal(q.rows.find(w=>w.appId==='demo-b').state,'planning');
 f.evidence.rows[1].reviewFlags=['rights-review'];
 q=buildLocalMediaQueue(await build(f));assert.equal(q.rows.find(w=>w.appId==='demo-b').state,'held');assert.ok(q.rows.find(w=>w.appId==='demo-b').reasons.includes('利用許諾'));
});
test('stage plans remain separate and require current version recheck',async()=>{
 const f=fixture(),c=JSON.parse(new TextDecoder().decode(f.catalog));c.items.push({...item('demo-stage','架空 準備','国語',2),grades:[],gradeScope:'unspecified'});
 f.catalog=enc(c);const blob=blobOf(f.catalog);f.evidence.catalogBlob=blob;f.observation.catalogBlob=blob;
 const stage={schema:1,mode:'local-stage-review',catalogBlob:blob,rows:[{appId:'demo-stage',subject:'国語',stages:['lower'],kind:'foundation',sources:[{repository:'example/stage',path:'main.js',blobSha:'b'.repeat(40),kind:'implementation'}],observed:['架空'],learningGoals:['比較'],learningUse:['親子'],remaining:['実機'],reviewFlags:[]}]};
 const r=await prepareWorkbench(f.catalog,enc(f.evidence),enc(f.observation),webcrypto.subtle,enc(stage));
 const q=buildLocalMediaQueue(r);assert.equal(q.summary.works,4);assert.equal(q.rows.filter(w=>w.appId==='demo-stage').length,1);
 assert.equal(q.rows.find(w=>w.appId==='demo-stage').state,'held');assert.equal(q.summary.plannedSlots,12);
 assert.ok(q.rows.find(w=>w.appId==='demo-stage').reasons.includes('発達段階別の根拠版を手動再確認'));
});
