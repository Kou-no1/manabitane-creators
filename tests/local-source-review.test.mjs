import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewCurriculumCrosswalk} from '../src/curriculum-crosswalk.mjs';
import {buildLocalIntroductionDrafts} from '../src/local-introduction-drafts.mjs';
import {buildLocalReviewHandoffs} from '../src/local-review-handoff.mjs';
import {buildLocalSourceReview} from '../src/local-source-review.mjs';
const blob='a'.repeat(40),url='https://www.mext.go.jp/content/20211102-mxt_kyoiku02-100002607_04.pdf';
const item=(id,subjects,grades,extra={})=>({id,name:'架空 '+id,description:'架空の説明',subjects,grades,gradeScope:'specified',audiences:['家庭','授業'],student:{stages:['lower']},appUrl:'https://manabitane.jp/'+id+'/',status:'published',review:'eligible',...extra});
const catalog={schemaVersion:1,items:[item('demo-a',['算数'],[2]),item('demo-b',['理科'],[3]),item('demo-teacher',['授業支援'],[],{gradeScope:'unspecified',audiences:['先生'],student:{stages:[]}}),item('demo-held',['算数'],[2],{status:'draft'})]};
const row={appId:'demo-a',grade:'e2',subject:'算数',unitId:'multiplication',unitTitle:'乗法',reference:{edition:'平成29年告示',url,pdfPage:120,printedPage:114,section:'第2学年 A(3)'},sources:[{repository:'example/demo',path:'src/main.ts',blobSha:'b'.repeat(40),kind:'implementation'}],observed:['架空の練習'],learningUse:['練習する'],remaining:['実機確認'],urlConflict:false};
const evidence=(rows=[row])=>({schema:1,mode:'local-curriculum-review',catalogBlob:blob,rows});
const build=(e=evidence(),c=catalog,b=blob)=>reviewCurriculumCrosswalk(c,e,b);


const prepare=(e=evidence(),c=catalog,b=blob)=>buildLocalIntroductionDrafts(c,e,b);


const hand=(e=evidence(),c=catalog,b=blob)=>buildLocalReviewHandoffs(c,e,b);


const current=(hash='b'.repeat(40),truncated=false)=>({schema:1,mode:'local-source-observation',catalogBlob:blob,observedOn:'2026-12-10',sourceRef:'HEAD',repositories:[{repository:'example/demo',treeSha:'d'.repeat(40),truncated,files:[{path:'src/main.ts',blobSha:hash}]}]});
const review=(o=current(),e=evidence())=>buildLocalSourceReview(catalog,e,blob,o);
test('matching blobs verify pointers only, not approval',()=>{const r=review();assert.equal(r.summary.sourceFiles,1);assert.equal(r.summary.fileStatuses.matching,1);assert.equal(r.summary.matchingWorks,1);assert.equal(r.sourceContentVerified,false);assert.equal(r.publicationReady,false);assert.equal(r.works[0].findingsResolved,false);});
test('matching source does not clear original correction hold',()=>{const r=review(current(),evidence([{...row,reviewFlags:['content-correction']} ]));assert.equal(r.works[0].sourceStatus,'matching-references');assert.equal(r.works[0].captureBlocked,true);assert.equal(r.summary.correctionFirst,1);assert.equal(r.summary.findingsResolved,0);});
test('changed blob requires reinspection and holds captures',()=>{const r=review(current('c'.repeat(40)));assert.equal(r.summary.fileStatuses.changed,1);assert.equal(r.works[0].sourceStatus,'reinspection-required');assert.equal(r.works[0].captureBlocked,true);assert.equal(r.works[0].units[0].reinspectionRequired,true);assert.deepEqual(r.works[0].units[0].remaining,row.remaining);});
test('absent path in complete tree is not interpreted as a fix',()=>{const r=review(current(null));assert.equal(r.summary.fileStatuses['not-in-observed-tree'],1);assert.equal(r.summary.reinspectionWorks,1);assert.equal(r.summary.findingsResolved,0);});
test('absent path in truncated tree is unknown',()=>{const r=review(current(null,true));assert.equal(r.summary.fileStatuses.unobserved,1);assert.equal(r.works[0].sourceStatus,'observation-incomplete');assert.equal(r.works[0].captureBlocked,true);});
test('observed blob can match even in truncated tree',()=>assert.equal(review(current('b'.repeat(40),true)).summary.fileStatuses.matching,1));
test('missing repository observations are not matches',()=>{const r=review({...current(),repositories:[]});assert.equal(r.summary.incompleteWorks,1);assert.equal(r.summary.fileStatuses.unobserved,1);});
test('missing entry in full tree is still unobserved, not absent',()=>{const o=current();o.repositories[0].files=[];assert.equal(review(o).summary.fileStatuses.unobserved,1);});
test('conflicting historical hashes need review even if one matches',()=>{const r=review(current(),evidence([row,{...row,unitId:'other',sources:[{...row.sources[0],blobSha:'c'.repeat(40)}]}]));assert.equal(r.summary.sourceFiles,1);assert.equal(r.summary.fileStatuses['conflicting-evidence'],1);assert.equal(r.summary.reinspectionWorks,1);assert.ok(r.works[0].units.every(u=>u.reinspectionRequired));});
test('shared pointers count once across units',()=>{const r=review(current(),evidence([row,{...row,unitId:'other'}]));assert.equal(r.summary.sourceFiles,1);assert.equal(r.summary.documentedMappings,2);});
test('URL hold remains on matched files',()=>assert.equal(review(current(),evidence([{...row,urlConflict:true}])).works[0].captureBlocked,true));
test('wrong catalog revision or impossible date rejected',()=>{assert.throws(()=>review({...current(),catalogBlob:'e'.repeat(40)}),/catalog changed/);assert.throws(()=>review({...current(),observedOn:'2026-02-30'}));});
test('unknown extra paths, duplicate observations, non-HEAD and fake approvals rejected',()=>{let o=current();o.repositories[0].files.push({path:'secret',blobSha:'b'.repeat(40)});assert.throws(()=>review(o));o=current();o.repositories.push(o.repositories[0]);assert.throws(()=>review(o));o=current();o.repositories[0].files.push(o.repositories[0].files[0]);assert.throws(()=>review(o));assert.throws(()=>review({...current(),sourceRef:'production'}));assert.throws(()=>review({...current(),approved:true}));});
test('no source freshness inferred for empty evidence',()=>{const r=review({...current(),repositories:[]},evidence([]));assert.equal(r.summary.sourceFiles,0);assert.equal(r.summary.matchingWorks,0);assert.equal(r.publicationReady,false);});
