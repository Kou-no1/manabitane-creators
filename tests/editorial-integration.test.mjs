import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
function harness(html){
 const data=html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1];
 const code=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>!m[0].slice(0,m[0].indexOf(">")).includes("application/json"))[1];
 const node=()=>({innerHTML:"",textContent:"",addEventListener(){},focus(){},querySelector(){return null},querySelectorAll(){return []},scrollIntoView(){}});
 const nodes=new Map([["#catalog",{textContent:data}]]);
 const get=k=>{if(!nodes.has(k))nodes.set(k,node());return nodes.get(k);};
 const document={querySelector:get,getElementById:id=>get("#"+id),title:""},location={hash:"#home"},window={addEventListener(){},scrollTo(){}},localStorage={getItem(){return null;}},history={};
 class Params{
  constructor(q=""){this.map=new Map(String(q).split("&").filter(Boolean).map(v=>{const [a,b=""]=v.split("=");return [decodeURIComponent(a),decodeURIComponent(b)]}));}
  get(k){return this.map.get(k)??null}set(k,v){this.map.set(k,String(v))}get size(){return this.map.size}toString(){return [...this.map].map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&");}
 }
 const final=code.replace(/\nrender\(\);\s*$/,"\nreturn {render,editTheme:id=>{editorTheme=id;editorGrade='';editorUnit='';editorSelection=[];render();return main.innerHTML},setUnit:u=>{editorUnit=u;editorSelection=[];render();return main.innerHTML},chooseFeature:(id,action='toggle')=>{const ok=editFeatureChoice(id,action,readRoute().f);render();return ok},stopWork:id=>{const r=reviewMove(reviewBook[id],'suspend');if(!r)return false;reviewBook={...reviewBook,[id]:r};render();return true},editorDraft:()=>editorContext(readRoute().f)?.draft,selectAuthor:id=>{selectedAuthorId=id;render();return main.innerHTML},authorIntent:(id,type)=>makeAuthorIntent(id,type,readRoute().f),processIntent:(id,close=false)=>processAuthorIntent(id,close,readRoute().f),completeIntake:()=>{intake=newIntake();for(let i=0;i<INTAKE_SECTIONS.length;i++){for(const [k] of INTAKE_SECTIONS[i].checks)intake=intakeCheck(intake,k,true);if(i<INTAKE_SECTIONS.length-1)intake=intakeStep(intake,1);}return applyIntake(readRoute().f)},sendReport:(id,type)=>{reportApp=id;reportType=type;reportConfirm=true;return applyReport(readRoute().f)},resolveReport:(id,action)=>applyIncident(id,action,readRoute().f),route:hash=>{location.hash=hash;render();return main.innerHTML},change:(action,explicit=false)=>{const r=reviewMove(reviewBook[pendingFixture.appId],action,{explicit});if(!r)return false;reviewBook={...reviewBook,[pendingFixture.appId]:r};return true},checkAll:()=>{for(const g of GATES){reviewBook[pendingFixture.appId]=reviewCheck(reviewBook[pendingFixture.appId],g,true);}},count:()=>demoProjection(allDemoApps,reviewBook).length};");
 if(final===code)throw Error("harness boundary");
 return Function("document","location","window","localStorage","history","URLSearchParams",final)(document,location,window,localStorage,history,Params);
}
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const api=harness(html);
test('editorial feature selection and stale state',()=>{
assert.equal(Boolean((()=>api.route("#editor?role=child").includes("作品を表示できません"))()),true,"child editor blocked");
assert.equal(Boolean((()=>api.route("#editor?role=teacher").includes("特集記事をつくる"))()),true,"teacher editor rendered");
assert.equal(Boolean((()=>api.editTheme("math-practice").includes("かけ算タイル"))()),true,"theme chosen");
assert.match(api.setUnit('fraction'),/単元を選ぶ/);
assert.doesNotMatch(api.route('#editor?role=teacher'),/かけ算タイル/);
assert.equal(api.chooseFeature('demo-frac'),true);
assert.match(api.route('#editor?role=teacher'),/data-feature-kind="single"/);
assert.match(api.editorDraft().text,/小学3年・分数/);
api.setUnit('');

assert.equal(Boolean((()=>api.chooseFeature("demo-times"))()),true,"select original");
assert.equal(Boolean((()=>api.chooseFeature("demo-frac"))()),true,"select creator");
assert.equal(Boolean((()=>api.editorDraft().rows.length===2)()),true,"two selected");
assert.match(api.route("#editor?role=teacher"),/data-feature-kind="cross-unit"/);
assert.equal(Boolean((()=>api.chooseFeature("demo-frac","up")&&api.editorDraft().rows[0].appId==="demo-frac")()),true,"reorder");
assert.equal(Boolean((()=>api.stopWork("demo-frac"))()),true,"stop");
assert.equal(Boolean((()=>api.editorDraft().rows.every(a=>a.appId!=="demo-frac")&&api.editorDraft().removed===1)()),true,"stopped absent from draft");
assert.equal(Boolean((()=>api.route("#editor?role=teacher").includes("原稿から除外しました"))()),true,"stale warning rendered");
assert.doesNotMatch(api.route("#editor?role=teacher"),/data-feature-work="demo-frac"/);
assert.match(api.route("#editor?role=teacher"),/data-feature-kind="single"/);
assert.equal(Boolean((()=>api.editTheme("lesson-tools").includes("授業の時間ボード")&&api.editorDraft().rows.length===0)()),true,"switch resets selection");
assert.equal(Boolean((()=>api.route("#editor?role=parent").includes("作品を表示できません"))()),true,"parent editor blocked");
});
