import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewCurriculumCrosswalk} from '../src/curriculum-crosswalk.mjs';
import {buildLocalIntroductionDrafts} from '../src/local-introduction-drafts.mjs';
import {buildLocalReviewHandoffs,formatLocalReviewHandoff} from '../src/local-review-handoff.mjs';
const blob='a'.repeat(40),url='https://www.mext.go.jp/content/20211102-mxt_kyoiku02-100002607_04.pdf';
const item=(id,subjects,grades,extra={})=>({id,name:'架空 '+id,description:'架空の説明',subjects,grades,gradeScope:'specified',audiences:['家庭','授業'],student:{stages:['lower']},appUrl:'https://manabitane.jp/'+id+'/',status:'published',review:'eligible',...extra});
const catalog={schemaVersion:1,items:[item('demo-a',['算数'],[2]),item('demo-b',['理科'],[3]),item('demo-teacher',['授業支援'],[],{gradeScope:'unspecified',audiences:['先生'],student:{stages:[]}}),item('demo-held',['算数'],[2],{status:'draft'})]};
const row={appId:'demo-a',grade:'e2',subject:'算数',unitId:'multiplication',unitTitle:'乗法',reference:{edition:'平成29年告示',url,pdfPage:120,printedPage:114,section:'第2学年 A(3)'},sources:[{repository:'example/demo',path:'src/main.ts',blobSha:'b'.repeat(40),kind:'implementation'}],observed:['架空の練習'],learningUse:['練習する'],remaining:['実機確認'],urlConflict:false};
const evidence=(rows=[row])=>({schema:1,mode:'local-curriculum-review',catalogBlob:blob,rows});
const build=(e=evidence(),c=catalog,b=blob)=>reviewCurriculumCrosswalk(c,e,b);


const prepare=(e=evidence(),c=catalog,b=blob)=>buildLocalIntroductionDrafts(c,e,b);


const hand=(e=evidence(),c=catalog,b=blob)=>buildLocalReviewHandoffs(c,e,b);
test('documented works only and no action or approval',()=>{const r=hand();assert.equal(r.works.length,1);assert.equal(r.summary.remainingWithoutEvidence,1);assert.equal(r.summary.sent,0);assert.equal(r.publicationReady,false);assert.equal(r.works[0].captureAuthorized,false);assert.equal(r.works[0].publicationApproved,false);});
test('correction flags hold capture and sort units first',()=>{const r=hand(evidence([row,{...row,unitId:'fix',reviewFlags:['content-correction']}]));const w=r.works[0];assert.equal(w.priority,'correction-first');assert.equal(w.units[0].unitId,'fix');assert.equal(w.captureBlocked,true);assert.equal(r.summary.correctionFirst,1);assert.equal(r.summary.documentedMappings,2);});
test('URL difference upgrades priority and holds capture even without flags',()=>{const w=hand(evidence([{...row,urlConflict:true}])).works[0];assert.equal(w.priority,'focused-review');assert.equal(w.captureBlocked,true);assert.equal(w.urlConflict,true);});
test('focused flags retained without inventing content defect',()=>{const w=hand(evidence([{...row,reviewFlags:['rights-review']}])).works[0];assert.equal(w.priority,'focused-review');assert.equal(w.captureBlocked,false);assert.equal(w.captureAuthorized,false);assert.equal(w.reasons[0],'利用許諾の確認');});
test('source references deduplicated, original unit evidence preserved',()=>{const w=hand(evidence([row,{...row,unitId:'next'}])).works[0];assert.equal(w.sources.length,1);assert.equal(w.units.length,2);assert.equal(w.units[0].sources[0].blobSha,row.sources[0].blobSha);assert.equal(w.repositories[0],'example/demo');});
test('conflicting source versions require focused review and capture hold',()=>{const w=hand(evidence([row,{...row,unitId:'next',sources:[{...row.sources[0],blobSha:'c'.repeat(40)}]}])).works[0];assert.equal(w.sources.length,2);assert.equal(w.sourceConflictPaths.length,1);assert.equal(w.priority,'focused-review');assert.equal(w.captureBlocked,true);});
test('unreviewed tuples and remaining notes survive',()=>{const c={schemaVersion:1,items:[item('demo-a',['算数'],[1,2,3])]};const w=hand(evidence(),c).works[0];assert.equal(w.unreviewedPairs.length,2);assert.deepEqual(w.units[0].remaining,row.remaining);assert.equal(w.officiallyAligned,false);});
test('Markdown has source version, verification steps, no launch link and no other work',()=>{const s=formatLocalReviewHandoff(hand(),'demo-a');assert.ok(s.includes(row.sources[0].blobSha)&&s.includes('未送信')&&s.includes('完了条件'));assert.ok(!s.includes('https://manabitane.jp/demo-a/'));assert.ok(!s.includes('demo-b'));});
test('unknown or unreviewed work cannot generate a handoff',()=>assert.throws(()=>formatLocalReviewHandoff(hand(),'demo-b')));
test('wrong input fingerprint or extra fields reject handoff',()=>{assert.throws(()=>hand(evidence(),catalog,'c'.repeat(40)),/catalog changed/);assert.throws(()=>hand(evidence([{...row,publicationApproved:true}])));});
test('empty records create empty queue, not approval',()=>{const r=hand(evidence([]));assert.equal(r.works.length,0);assert.equal(r.summary.remainingWithoutEvidence,2);assert.equal(r.sent,false);});
