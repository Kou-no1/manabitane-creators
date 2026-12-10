import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewStageEvidence} from '../src/local-stage-review.mjs';
import {buildStageIntroductionDrafts,formatStageIntroductionDraft} from '../src/stage-introduction-drafts.mjs';
const blob='a'.repeat(40);
const item=(id,extra={})=>({id,name:'架空 '+id,description:'架空の説明',subjects:['国語'],grades:[],gradeScope:'unspecified',audiences:['家庭','授業'],student:{stages:['early','lower']},appUrl:'https://manabitane.jp/'+id+'/',status:'published',review:'eligible',...extra});
const catalog={schemaVersion:1,items:[item('demo-stage'),item('demo-broad',{gradeScope:'all',grades:[1,2,3,4,5,6]}),item('demo-explicit',{gradeScope:'specified',grades:[1]}),item('demo-held',{status:'draft'}),item('demo-teacher',{subjects:['授業支援'],audiences:['先生'],student:{stages:[]}})]};
const row={appId:'demo-stage',subject:'国語',stages:['early'],kind:'foundation',sources:[{repository:'example/demo',path:'src/main.js',blobSha:'b'.repeat(40),kind:'implementation'}],observed:['架空の比較'],learningGoals:['同じものを探す'],learningUse:['大人と試す'],remaining:['実機確認'],reviewFlags:[]};
const ev=(rows=[row])=>({schema:1,mode:'local-stage-review',catalogBlob:blob,rows});
const build=(e=ev(),c=catalog,b=blob)=>reviewStageEvidence(c,e,b);


const draft=(e=ev(),c=catalog,b=blob)=>buildStageIntroductionDrafts(c,e,b);
test('separate stage drafts do not assign official grades or launch',()=>{const r=draft(),w=r.works[0];assert.equal(r.summary.draftWorks,1);assert.equal(w.gradeAssignment,null);assert.equal(w.unitAssignment,null);assert.equal(w.metadataDraft.indexable,false);assert.equal(w.metadataDraft.canonical,null);assert.equal(w.publicationApproved,false);assert.equal(w.launchEnabled,false);});
test('learning content, observed evidence, and next activity remain distinct',()=>{const w=draft().works[0];assert.deepEqual(w.learningGoals,row.learningGoals);assert.deepEqual(w.observed,row.observed);assert.ok(w.followUp.text.includes('実物'));assert.equal(w.sourceFreshness,'manual-recheck-required');});
test('media plans not assets, even without flags',()=>{const w=draft().works[0];assert.equal(w.media.slots.length,4);assert.equal(w.media.actualFiles,0);assert.equal(w.media.assetsReady,false);assert.equal(w.captureAuthorized,false);});
test('priority and capture hold preserved for correction and privacy risks',()=>{for(const flag of ['content-correction','data-handling-review','asset-accuracy-review','rights-review','adult-supervision','url-conflict']){const r=draft(ev([{...row,reviewFlags:[flag]}]));assert.equal(r.works[0].media.captureBlocked,true);assert.equal(r.summary.captureBlocked,1);assert.equal(r.works[0].captureAuthorized,false);}});
test('scope-only flag still requires permission and review',()=>{const w=draft(ev([{...row,reviewFlags:['scope-unverified']}])).works[0];assert.equal(w.media.captureBlocked,false);assert.equal(w.reviewPriority,'focused-review');assert.equal(w.captureAuthorized,false);});
test('daily and reflection use distinct privacy-safe capture requirements',()=>{for(const kind of ['daily-support','reflection-support']){const w=draft(ev([{...row,kind}])).works[0];assert.ok(w.media.slots[1].requirement.includes(kind==='daily-support'?'支援記録':'自動評価'));assert.equal(w.officiallyAligned,false);}});
test('Markdown contains sources and holds and no real launch URL',()=>{const s=formatStageIntroductionDraft(draft(),'demo-stage');assert.ok(s.includes('未送信')&&s.includes(row.sources[0].blobSha)&&s.includes('素材準備'));assert.ok(!s.includes('https://manabitane.jp/demo-stage/'));assert.throws(()=>formatStageIntroductionDraft(draft(),'demo-held'));});
test('invalid scope and altered catalog cannot make draft',()=>{assert.throws(()=>draft(ev([{...row,stages:['senior']}])));assert.throws(()=>draft(ev(),catalog,'c'.repeat(40)),/catalog changed/);});
test('empty evidence remains empty and not approved',()=>{const r=draft(ev([]));assert.equal(r.summary.draftWorks,0);assert.equal(r.summary.remainingStageWorks,2);assert.equal(r.publicationReady,false);});
