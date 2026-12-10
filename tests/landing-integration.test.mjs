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
 const final=code.replace(/\nrender\(\);\s*$/,"\nreturn {render,editTheme:id=>{editorTheme=id;editorGrade='';editorSelection=[];render();return main.innerHTML},chooseFeature:(id,action='toggle')=>{const ok=editFeatureChoice(id,action,readRoute().f);render();return ok},stopWork:id=>{const r=reviewMove(reviewBook[id],'suspend');if(!r)return false;reviewBook={...reviewBook,[id]:r};render();return true},editorDraft:()=>editorContext(readRoute().f)?.draft,selectAuthor:id=>{selectedAuthorId=id;render();return main.innerHTML},authorIntent:(id,type)=>makeAuthorIntent(id,type,readRoute().f),processIntent:(id,close=false)=>processAuthorIntent(id,close,readRoute().f),completeIntake:()=>{intake=newIntake();for(let i=0;i<INTAKE_SECTIONS.length;i++){for(const [k] of INTAKE_SECTIONS[i].checks)intake=intakeCheck(intake,k,true);if(i<INTAKE_SECTIONS.length-1)intake=intakeStep(intake,1);}return applyIntake(readRoute().f)},sendReport:(id,type)=>{reportApp=id;reportType=type;reportConfirm=true;return applyReport(readRoute().f)},resolveReport:(id,action)=>applyIncident(id,action,readRoute().f),route:hash=>{location.hash=hash;render();return main.innerHTML},change:(action,explicit=false)=>{const r=reviewMove(reviewBook[pendingFixture.appId],action,{explicit});if(!r)return false;reviewBook={...reviewBook,[pendingFixture.appId]:r};return true},checkAll:()=>{for(const g of GATES){reviewBook[pendingFixture.appId]=reviewCheck(reviewBook[pendingFixture.appId],g,true);}},count:()=>demoProjection(allDemoApps,reviewBook).length};");
 if(final===code)throw Error("harness boundary");
 return Function("document","location","window","localStorage","history","URLSearchParams",final)(document,location,window,localStorage,history,Params);
}
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const api=harness(html);
test('landing paths and media fallback',()=>{
assert.equal(Boolean((()=>api.route("#home").includes("今日は何をしたい？"))()),true,"initial home entry paths");
assert.equal(Boolean((()=>!api.route("#home").includes('aria-label="単元と教材の件数"'))()),true,"initial no large unit grid");
assert.equal(Boolean((()=>api.route("#home?role=child&grade=e2").includes('aria-label="単元と教材の件数"'))()),true,"grade expands unit cards");
assert.equal(Boolean((()=>!api.route("#home?role=child").includes('data-learning-path="tool"'))()),true,"child no teacher tool shortcut");
assert.equal(Boolean((()=>api.route("#home?role=teacher&grade=e5").includes('data-learning-path="tool"'))()),true,"teacher tool shortcut");
assert.equal(Boolean((()=>api.route("#home?role=child&grade=e2").includes('data-clear-filter="grade"'))()),true,"active grade removable");
assert.equal(Boolean((()=>api.route("#home?role=child&subject=%E7%AE%97%E6%95%B0").includes('data-clear-filter="subject"'))()),true,"selected subject removable");
assert.equal(Boolean((()=>api.route("#home?role=child").includes("実画面・動画は未取得"))()),true,"fallback labeled on catalog");
assert.equal(Boolean((()=>api.route("#app/demo-times?role=child").includes("実画面・動画は未取得"))()),true,"fallback labeled on detail");
assert.match(api.route("#app/demo-times?role=child"),/学ぶ力の目安/);assert.match(api.route("#app/demo-times?role=child"),/次の手順/);assert.match(api.route("#app/demo-times?role=child"),/説明用・実画面ではない/);
assert.equal(Boolean((()=>api.route("#home").includes("高コントラスト")&&api.route("#home").includes("文字を大きく"))()),true,"display settings present");
assert.equal(Boolean((()=>!api.route("#home").includes('src="media/'))()),true,"no broken media request in initial demo");
});
