import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewCurriculumCrosswalk} from '../src/curriculum-crosswalk.mjs';
const blob='a'.repeat(40),url='https://www.mext.go.jp/content/20211102-mxt_kyoiku02-100002607_04.pdf';
const item=(id,subjects,grades,extra={})=>({id,name:'架空 '+id,description:'架空の説明',subjects,grades,gradeScope:'specified',audiences:['家庭','授業'],student:{stages:['lower']},appUrl:'https://manabitane.jp/'+id+'/',status:'published',review:'eligible',...extra});
const catalog={schemaVersion:1,items:[item('demo-a',['算数'],[2]),item('demo-b',['理科'],[3]),item('demo-teacher',['授業支援'],[],{gradeScope:'unspecified',audiences:['先生'],student:{stages:[]}}),item('demo-held',['算数'],[2],{status:'draft'})]};
const row={appId:'demo-a',grade:'e2',subject:'算数',unitId:'multiplication',unitTitle:'乗法',reference:{edition:'平成29年告示',url,pdfPage:120,printedPage:114,section:'第2学年 A(3)'},sources:[{repository:'example/demo',path:'src/main.ts',blobSha:'b'.repeat(40),kind:'implementation'}],observed:['架空の練習'],learningUse:['練習する'],remaining:['実機確認'],urlConflict:false};
const evidence=(rows=[row])=>({schema:1,mode:'local-curriculum-review',catalogBlob:blob,rows});
const build=(e=evidence(),c=catalog,b=blob)=>reviewCurriculumCrosswalk(c,e,b);
test('documented candidate and queue',()=>{const r=build();assert.equal(r.summary.legacyCount,4);assert.equal(r.summary.eligible,3);assert.equal(r.summary.held,1);assert.equal(r.summary.documentedWorks,1);assert.equal(r.summary.remainingWithoutEvidence,1);assert.equal(r.summary.purposeFirst,1);assert.equal(r.summary.sourceImplementationWorks,1);});
test('cannot approve or launch',()=>{const r=build();for(const k of ['officiallyAligned','publicationApproved','launchEnabled']){assert.equal(r.summary[k],0);assert.equal(r.rows[0][k],false);}assert.equal(r.rows[0].runtimeVerified,false);});
test('catalog revision mismatch fails',()=>assert.throws(()=>build(evidence(),catalog,'c'.repeat(40)),/catalog changed/));
test('cannot widen by stage hint',()=>assert.throws(()=>build(evidence([{...row,grade:'e1'}])),/explicit catalog grade/));
test('subject-grade mismatch',()=>{const c={schemaVersion:1,items:[item('demo-a',['算数','理科'],[2,3],{subjectGrades:{'算数':[3],'理科':[2]}})]};assert.throws(()=>build(evidence(),c),/explicit catalog grade/);});
test('held row rejected',()=>assert.throws(()=>build(evidence([{...row,appId:'demo-held'}]))));
test('duplicate rejected',()=>assert.throws(()=>build(evidence([row,row])),/duplicate/));
test('two mappings count one work',()=>{const r=build(evidence([row,{...row,unitId:'second'}]));assert.equal(r.summary.documentedWorks,1);assert.equal(r.summary.documentedMappings,2);assert.equal(r.summary.remainingWithoutEvidence,1);});
test('wrong official URL rejected',()=>assert.throws(()=>build(evidence([{...row,reference:{...row.reference,url:'https://example.com/guide.pdf'}}]))));
test('empty or unsafe source pointer rejected',()=>{assert.throws(()=>build(evidence([{...row,sources:[]}])));assert.throws(()=>build(evidence([{...row,sources:[{...row.sources[0],path:'../secret'}]}])));});
test('documentary sources distinguished',()=>assert.equal(build(evidence([{...row,sources:[{...row.sources[0],kind:'documentation'}]}])).summary.sourceImplementationWorks,0));
test('extra fields rejected',()=>{assert.throws(()=>build(evidence([{...row,contact:'x'}])));assert.throws(()=>build(evidence([{...row,publicationApproved:true}])));});
test('URL conflict remains visible',()=>{const r=build(evidence([{...row,urlConflict:true}]));assert.equal(r.summary.urlConflicts,1);assert.equal(r.rows[0].launchEnabled,false);});
test('no launch URL in output',()=>assert.ok(!JSON.stringify(build()).includes('https://manabitane.jp/demo-a/')));
test('empty evidence retains queue',()=>{const r=build(evidence([]));assert.equal(r.summary.remainingWithoutEvidence,2);assert.equal(r.summary.unitReviewTotal,2);});

test('existing evidence without useKind stays compatible',()=>{const r=build();assert.equal(r.rows[0].useKind,'learning-content-candidate');assert.equal(r.summary.useKindCounts['learning-content-candidate'],1);});
test('Japanese teacher preparation is distinguished from direct learning',()=>{
 const c={schemaVersion:1,items:[item('demo-a',['国語','授業支援'],[2])]};
 const x={...row,subject:'国語',unitId:'kanji',useKind:'teacher-prepared-practice',reference:{...row.reference,url:'https://www.mext.go.jp/component/a_menu/education/micro_detail/__icsFiles/afieldfile/2019/03/18/1387017_002.pdf'}};
 const r=build(evidence([x]),c);assert.equal(r.rows[0].useKind,'teacher-prepared-practice');assert.equal(r.summary.useKindCounts['teacher-prepared-practice'],1);assert.equal(r.rows[0].officiallyAligned,false);
});
test('PE recording is a support candidate only',()=>{
 const c={schemaVersion:1,items:[item('demo-a',['体育'],[2])]};
 const x={...row,subject:'体育',unitId:'rope-reflection',useKind:'practice-reflection-support',reference:{...row.reference,url:'https://www.mext.go.jp/content/20240918-mxt_kyoiku01-100002607.pdf'}};
 const r=build(evidence([x]),c);assert.equal(r.rows[0].useKind,'practice-reflection-support');assert.equal(r.rows[0].publicationApproved,false);
});
test('unknown useKind rejected',()=>assert.throws(()=>build(evidence([{...row,useKind:'fully-certified'}]))));
test('subject-specific official URL still enforced',()=>assert.throws(()=>build(evidence([{...row,reference:{...row.reference,url:'https://www.mext.go.jp/content/20240918-mxt_kyoiku01-100002607.pdf'}}]))));

const foreignURL='https://www.mext.go.jp/component/a_menu/education/micro_detail/__icsFiles/afieldfile/2019/03/18/1387017_011.pdf';
const musicURL='https://www.mext.go.jp/component/a_menu/education/micro_detail/__icsFiles/afieldfile/2019/03/18/1387017_007.pdf';
test('foreign language subject key preserved and curriculum stage distinguished',()=>{
 const c={schemaVersion:1,items:[item('demo-a',['外国語'],[3,4,5,6])]};
 const xs=[3,4,5,6].map(n=>({...row,grade:'e'+n,subject:'外国語',unitId:'listen',useKind:'guided-practice-support',reference:{...row.reference,url:foreignURL}}));
 const r=build(evidence(xs),c);
 assert.deepEqual(r.rows.map(x=>x.curriculumSubject),['外国語活動','外国語活動','外国語科','外国語科']);
 assert.ok(r.rows.every(x=>x.subject==='外国語'&&x.officiallyAligned===false));
 assert.equal(r.summary.useKindCounts['guided-practice-support'],4);
});
test('first or second grade foreign-language classification is not auto-assigned',()=>{
 const c={schemaVersion:1,items:[item('demo-a',['外国語'],[2])]};
 assert.throws(()=>build(evidence([{...row,subject:'外国語',reference:{...row.reference,url:foreignURL}}]),c));
});
test('music guided practice uses music source, not foreign-language source',()=>{
 const c={schemaVersion:1,items:[item('demo-a',['音楽'],[3])]};
 const x={...row,grade:'e3',subject:'音楽',unitId:'recorder',useKind:'guided-practice-support',reference:{...row.reference,url:musicURL}};
 const r=build(evidence([x]),c);
 assert.equal(r.rows[0].curriculumSubject,'音楽');
 assert.equal(r.rows[0].useKind,'guided-practice-support');
 assert.equal(r.rows[0].launchEnabled,false);
 assert.throws(()=>build(evidence([{...x,reference:{...x.reference,url:foreignURL}}]),c));
});

test('older evidence remains standard review but unapproved',()=>{const r=build();assert.deepEqual(r.rows[0].reviewFlags,[]);assert.equal(r.rows[0].reviewPriority,'standard-review');assert.equal(r.summary.flaggedWorks,0);assert.equal(r.rows[0].publicationApproved,false);});
test('review flags are allowlisted and cannot assert approval',()=>{for(const flags of [null,'content-correction',['approved'],['scope-unverified','scope-unverified']])assert.throws(()=>build(evidence([{...row,reviewFlags:flags}])));});
test('content correction takes priority over other flags and counts by distinct work',()=>{
 const r=build(evidence([{...row,reviewFlags:['content-correction','scope-unverified']},{...row,unitId:'another',reviewFlags:['content-correction']}]));
 assert.equal(r.summary.correctionFirstWorks,1);assert.equal(r.summary.flaggedWorks,1);assert.equal(r.summary.flaggedMappings,2);
 assert.equal(r.summary.reviewFlagCounts['content-correction'],2);assert.equal(r.rows[0].reviewPriority,'correction-first');assert.equal(r.rows[0].officiallyAligned,false);
});
test('focused flag does not claim content error',()=>{const r=build(evidence([{...row,reviewFlags:['scope-unverified']} ]));assert.equal(r.rows[0].reviewPriority,'focused-review');assert.equal(r.summary.correctionFirstWorks,0);});
test('reviewFlags and useKind coexist without changing old grade keys',()=>{const r=build(evidence([{...row,useKind:'guided-practice-support',reviewFlags:['rights-review']} ]));assert.equal(r.rows[0].useKind,'guided-practice-support');assert.equal(r.rows[0].grade,'e2');assert.equal(r.rows[0].reviewPriority,'focused-review');});
