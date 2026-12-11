import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {paperLearningPlan,paperLearningDraft,PAPER_CRITERIA,paperSnapshot,paperSetMode,paperSetMark,paperDraft,paperSample,paperSampleMarkup} from '../src/worksheet-quality.mjs';
const catalog=JSON.parse(readFileSync(new URL('../demo/index.html',import.meta.url),'utf8').match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
test('paper support is optional and separate from approval',()=>{
 const initial=paperSnapshot({},'teacher');assert.equal(initial.applicable,false);assert.equal(initial.total,0);
 assert.equal(paperSnapshot(paperSetMode({},'none','teacher'),'teacher').total,0);
 assert.equal(paperSetMark({},'goal','read','teacher'),null);
 let state=paperSetMode({},'planned','teacher');
 for(const c of PAPER_CRITERIA)state=paperSetMark(state,c.id,'read','teacher');
 let s=paperSnapshot(state,'teacher');assert.equal(s.read,8);assert.equal(s.printQualityVerified,false);assert.equal(s.rightsVerified,false);assert.equal(s.reviewPassed,false);assert.equal(s.publicationApproved,false);assert.equal(s.actualFiles,0);
 assert.match(paperDraft(s),/未審査/);
 state=paperSetMode(state,'existing','teacher');s=paperSnapshot(state,'teacher');assert.equal(s.read,0);assert.equal(s.unknown,8);
});
test('role, fixed states and arbitrary values rejected',()=>{
 assert.equal(paperSnapshot({},'child'),null);assert.equal(paperSnapshot({},'parent'),null);assert.equal(paperSetMode({},'planned','parent'),null);
 assert.equal(paperSetMode({},'constructor','teacher'),null);
 const state=paperSetMode({},'existing','teacher');assert.equal(paperSetMark(state,'rights','secret','teacher'),null);assert.equal(paperSetMark(state,'other','read','teacher'),null);
 const snapshot=paperSnapshot({mode:'planned',marks:{goal:'review',rights:'PRIVATE'}},'teacher');assert.equal(snapshot.review,1);assert.equal(snapshot.unknown,7);assert.doesNotMatch(paperDraft(snapshot),/PRIVATE/);
});
test('independent Originals sample uses canonical grouping and separate answer page',()=>{
 const app=catalog.items.find(a=>a.appId==='demo-times'),sample=paperSample(app,true);
 assert.equal(sample.publicationApproved,false);assert.equal(sample.officialAlignmentVerified,false);
 assert.deepEqual(sample.exercises.map(x=>[x.perGroup,x.groups,x.total]),[[3,4,12],[5,3,15]]);
 const html=paperSampleMarkup(sample),student=html.split('data-paper-page="answer"')[0],answer=html.split('data-paper-page="answer"')[1];
 assert.equal((student.match(/class="paper-dot"/g)||[]).length,27);assert.equal((answer.match(/class="paper-dot"/g)||[]).length,27);
 assert.equal((student.match(/class="paper-group"/g)||[]).length,7);assert.equal((answer.match(/class="paper-group"/g)||[]).length,7);
 assert.doesNotMatch(student,/3 × 4 ＝ 12|5 × 3 ＝ 15/);assert.match(answer,/3 × 4 ＝ 12/);assert.match(answer,/5 × 3 ＝ 15/);
 assert.equal((student.match(/class="paper-writing"/g)||[]).length,2);assert.equal((student.match(/<span><\/span><span><\/span>/g)||[]).length,2);assert.match(html,/配布・販売不可/);assert.doesNotMatch(html,/https?:\/\/|<input|<script/);
 assert.equal(paperSample(app,false),null);assert.equal(paperSample({...app,ownerType:'creator'},true),null);assert.equal(paperSample({...app,url:'https://example.com/'},true),null);
});

test('adult paper activity is explicitly linked to the one fictional Originals sample',()=>{
 const a=catalog.items.find(x=>x.appId==='demo-times'),sample=paperSample(a,true);
 for(const role of ['teacher','parent']){
  const p=paperLearningPlan(a,true,role);
  assert.equal(p.appId,sample.appId);assert.equal(p.lessonId,sample.lessonId);assert.equal(p.worksheetId,sample.worksheetId);
  assert.deepEqual(p.steps.map(x=>x.id),['digital','paper','transfer','return']);assert.equal(p.printPages,2);
  assert.equal(p.qrAvailable,false);assert.equal(p.deepLinkVerified,false);assert.equal(p.externalLinkVerified,false);assert.equal(p.distributionApproved,false);assert.equal(p.publicationApproved,false);assert.equal(p.actualProduct,false);
  assert.match(paperLearningDraft(p),/配布不可/);assert.doesNotMatch(paperLearningDraft(p),/https?:\/\//);
 }
 assert.notEqual(paperLearningPlan(a,true,'teacher').steps[0].support,paperLearningPlan(a,true,'parent').steps[0].support);
 for(const role of ['child','','constructor'])assert.equal(paperLearningPlan(a,true,role),null);
 assert.equal(paperLearningPlan(a,false,'teacher'),null);
 assert.equal(paperLearningPlan(catalog.items.find(x=>x.appId==='demo-frac'),true,'teacher'),null);
 assert.equal(paperLearningPlan({...a,audiences:['child']},true,'teacher'),null);
});


test('paper markup supports isolated print scopes and rejects unsupported scope',()=>{
 const app=catalog.items.find(x=>x.appId==='demo-times'),sample=paperSample(app,true);
 const student=paperSampleMarkup(sample,'student'),answer=paperSampleMarkup(sample,'answer'),both=paperSampleMarkup(sample,'both');
 assert.match(student,/data-print-scope="student"/);assert.match(student,/data-paper-page="student"/);assert.doesNotMatch(student,/data-paper-page="answer"|3 × 4 ＝ 12|5 × 3 ＝ 15/);
 assert.match(answer,/data-print-scope="answer"/);assert.match(answer,/3 × 4 ＝ 12/);assert.doesNotMatch(answer,/data-paper-page="student"|paper-writing/);
 assert.equal((both.match(/data-paper-page=/g)||[]).length,2);assert.equal(paperSampleMarkup(sample),both);
 for(const scope of ['','constructor','__proto__','student,answer',null,1])assert.equal(paperSampleMarkup(sample,scope),'');
 assert.equal(paperSampleMarkup(null,'student'),'');assert.equal(paperSampleMarkup({...sample,publicationApproved:true},'student'),'');
});
