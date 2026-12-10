import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewCurriculumCrosswalk} from '../src/curriculum-crosswalk.mjs';
import {buildLocalIntroductionDrafts} from '../src/local-introduction-drafts.mjs';
const blob='a'.repeat(40),url='https://www.mext.go.jp/content/20211102-mxt_kyoiku02-100002607_04.pdf';
const item=(id,subjects,grades,extra={})=>({id,name:'架空 '+id,description:'架空の説明',subjects,grades,gradeScope:'specified',audiences:['家庭','授業'],student:{stages:['lower']},appUrl:'https://manabitane.jp/'+id+'/',status:'published',review:'eligible',...extra});
const catalog={schemaVersion:1,items:[item('demo-a',['算数'],[2]),item('demo-b',['理科'],[3]),item('demo-teacher',['授業支援'],[],{gradeScope:'unspecified',audiences:['先生'],student:{stages:[]}}),item('demo-held',['算数'],[2],{status:'draft'})]};
const row={appId:'demo-a',grade:'e2',subject:'算数',unitId:'multiplication',unitTitle:'乗法',reference:{edition:'平成29年告示',url,pdfPage:120,printedPage:114,section:'第2学年 A(3)'},sources:[{repository:'example/demo',path:'src/main.ts',blobSha:'b'.repeat(40),kind:'implementation'}],observed:['架空の練習'],learningUse:['練習する'],remaining:['実機確認'],urlConflict:false};
const evidence=(rows=[row])=>({schema:1,mode:'local-curriculum-review',catalogBlob:blob,rows});
const build=(e=evidence(),c=catalog,b=blob)=>reviewCurriculumCrosswalk(c,e,b);


const prepare=(e=evidence(),c=catalog,b=blob)=>buildLocalIntroductionDrafts(c,e,b);
test('one reviewed work draft only',()=>{const r=prepare();assert.equal(r.works.length,1);assert.equal(r.works[0].appId,'demo-a');assert.equal(r.summary.documentedWorks,1);assert.equal(r.summary.remainingWithoutEvidence,1);});
test('metadata remains non-indexable and no launch URL',()=>{const r=prepare();assert.equal(r.publicationReady,false);assert.equal(r.works[0].metadataDraft.indexable,false);assert.equal(r.works[0].metadataDraft.canonical,null);assert.equal(r.works[0].launchEnabled,false);assert.ok(!JSON.stringify(r).includes('https://manabitane.jp/demo-a/'));});
test('capture slots are plans not existing media',()=>{const w=prepare().works[0];assert.equal(w.media.actualFiles,0);assert.equal(w.media.assetsReady,false);assert.equal(w.media.rightsVerified,false);assert.equal(w.media.slots.length,4);});
test('multiple reviewed tuples grouped per work',()=>{const r=prepare(evidence([row,{...row,unitId:'another',unitTitle:'別単元'}]));assert.equal(r.works.length,1);assert.equal(r.works[0].mappingCount,2);assert.equal(r.works[0].documentedPairs.length,1);assert.equal(r.works[0].media.slots.length,5);});
test('unreviewed explicit grade pairs remain visible',()=>{const c={...catalog,items:[item('demo-a',['算数'],[1,2,3])]};const r=prepare(evidence(),c);assert.equal(r.summary.explicitPairsWithCandidate,1);assert.equal(r.summary.explicitPairsStillUnreviewed,2);assert.deepEqual(r.works[0].unreviewedPairs.map(x=>x.grade),['e1','e3']);assert.equal(r.summary.allUnitCoverageVerified,0);});
test('source references retained without claiming runtime',()=>{const w=prepare().works[0];assert.equal(w.units[0].sources[0].blobSha,row.sources[0].blobSha);assert.equal(w.units[0].reference.url,row.reference.url);assert.equal(w.runtimeVerified,false);assert.equal(w.officiallyAligned,false);});
test('URL conflict remains unresolved',()=>{const w=prepare(evidence([{...row,urlConflict:true}])).works[0];assert.equal(w.urlConflict,true);assert.equal(w.publicationApproved,false);});
test('metadata only names documented grade',()=>{const c={...catalog,items:[item('demo-a',['算数'],[1,2,3])]};const w=prepare(evidence(),c).works[0];assert.ok(w.metadataDraft.title.includes('小学2年'));assert.ok(!w.metadataDraft.title.includes('小学1年'));});
test('empty evidence creates no draft',()=>{const r=prepare(evidence([]));assert.equal(r.works.length,0);assert.equal(r.summary.mediaReady,0);});
test('invalid catalog fingerprint cannot create draft',()=>assert.throws(()=>prepare(evidence(),catalog,'c'.repeat(40)),/catalog changed/));
test('extra input fields or held row cannot create draft',()=>{assert.throws(()=>prepare(evidence([{...row,publicationApproved:true}])));assert.throws(()=>prepare(evidence([{...row,appId:'demo-held'}])));});
test('not a public SEO manifest or full coverage claim',()=>{const r=prepare();assert.equal(r.mode,'local-introduction-drafts');assert.equal(r.summary.allUnitCoverageVerified,0);assert.equal(r.summary.publicationApproved,0);assert.equal(r.works[0].status,'documented-candidate');});

test('introduction names instructional support instead of achievement',()=>{
 const w=prepare(evidence([{...row,useKind:'teacher-prepared-practice'}])).works[0];assert.equal(w.units[0].useKind,'teacher-prepared-practice');assert.ok(w.metadataDraft.description.includes('教材作成・練習支援'));assert.ok(w.media.slots[1].requirement.includes('印刷プレビュー'));
});
test('reflection support capture must not claim motor-skill assessment',()=>{
 const w=prepare(evidence([{...row,useKind:'practice-reflection-support'}])).works[0];assert.ok(w.metadataDraft.description.includes('記録・振り返り支援'));assert.ok(w.media.slots[1].requirement.includes('保証しない'));assert.equal(w.officiallyAligned,false);
});

test('official curriculum label appears in the foreign-language draft without changing catalog pairs',()=>{
 const c={schemaVersion:1,items:[item('demo-a',['外国語'],[3,4,5,6])]};
 const url='https://www.mext.go.jp/component/a_menu/education/micro_detail/__icsFiles/afieldfile/2019/03/18/1387017_011.pdf';
 const x={...row,grade:'e3',subject:'外国語',unitId:'listening',useKind:'guided-practice-support',reference:{...row.reference,url}};
 const w=prepare(evidence([x]),c).works[0];
 assert.equal(w.units[0].curriculumSubject,'外国語活動');
 assert.deepEqual(w.documentedPairs,[{subject:'外国語',grade:'e3'}]);
 assert.ok(w.metadataDraft.description.includes('外国語活動'));
 assert.ok(w.media.slots[1].requirement.includes('自動評価'));
 assert.equal(w.runtimeVerified,false);
});
test('guided instrumental practice describes support, not certified skill',()=>{
 const w=prepare(evidence([{...row,useKind:'guided-practice-support'}])).works[0];
 assert.ok(w.metadataDraft.description.includes('練習支援'));
 assert.ok(w.media.slots[1].requirement.includes('実際の演奏'));
 assert.equal(w.publicationApproved,false);
});

test('one correction flag holds whole work capture plan, without deleting other units',()=>{
 const w=prepare(evidence([row,{...row,unitId:'other',reviewFlags:['content-correction']}])).works[0];
 assert.equal(w.reviewPriority,'correction-first');assert.equal(w.media.captureBlocked,true);assert.equal(w.units.length,2);assert.equal(w.units[0].reviewPriority,'standard-review');assert.ok(w.metadataDraft.description.includes('掲載は保留'));assert.equal(w.publicationApproved,false);
});
test('scope flag remains in introduction as focused review',()=>{const w=prepare(evidence([{...row,reviewFlags:['scope-unverified']}])).works[0];assert.equal(w.reviewPriority,'focused-review');assert.equal(w.media.captureBlocked,false);assert.ok(w.metadataDraft.description.includes('個別の確認事項'));assert.equal(w.media.assetsReady,false);});
