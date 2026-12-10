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
 const final=code.replace(/\nrender\(\);\s*$/,"\nreturn {render,selectAuthor:id=>{selectedAuthorId=id;render();return main.innerHTML},authorIntent:(id,type)=>makeAuthorIntent(id,type,readRoute().f),processIntent:(id,close=false)=>processAuthorIntent(id,close,readRoute().f),completeIntake:()=>{intake=newIntake();for(let i=0;i<INTAKE_SECTIONS.length;i++){for(const [k] of INTAKE_SECTIONS[i].checks)intake=intakeCheck(intake,k,true);if(i<INTAKE_SECTIONS.length-1)intake=intakeStep(intake,1);}return applyIntake(readRoute().f)},sendReport:(id,type)=>{reportApp=id;reportType=type;reportConfirm=true;return applyReport(readRoute().f)},resolveReport:(id,action)=>applyIncident(id,action,readRoute().f),route:hash=>{location.hash=hash;render();return main.innerHTML},change:(action,explicit=false)=>{const r=reviewMove(reviewBook[pendingFixture.appId],action,{explicit});if(!r)return false;reviewBook={...reviewBook,[pendingFixture.appId]:r};return true},checkAll:()=>{for(const g of GATES){reviewBook[pendingFixture.appId]=reviewCheck(reviewBook[pendingFixture.appId],g,true);}},count:()=>demoProjection(allDemoApps,reviewBook).length};");
 if(final===code)throw Error("harness boundary");
 return Function("document","location","window","localStorage","history","URLSearchParams",final)(document,location,window,localStorage,history,Params);
}
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const api=harness(html);
test('author dashboard and weekly snapshot',()=>{
assert.equal(Boolean((()=>api.route("#author-dashboard?role=child").includes("作品を表示できません"))()),true,"child dashboard blocked");
assert.equal(Boolean((()=>api.route("#author-dashboard?role=parent").includes("作品を表示できません"))()),true,"parent dashboard blocked");
assert.equal(Boolean((()=>api.route("#author-dashboard?role=teacher").includes("作品の掲載状況"))()),true,"teacher dashboard visible");
assert.match(api.route("#author-analytics?role=child"),/作品を表示できません/);
assert.match(api.route("#author-analytics?role=parent"),/作品を表示できません/);
assert.match(api.route("#author-analytics?role=teacher"),/マーケティングダッシュボード/);
assert.match(api.selectAuthor("demo-science"),/280/);
assert.doesNotMatch(api.route("#author-analytics?role=teacher"),/分数のピース工房/);
assert.match(api.selectAuthor("demo-math"),/分数のピース工房/);
assert.doesNotMatch(api.route("#author-analytics?role=teacher"),/水のとけ方ラボ/);
api.route("#author-dashboard?role=teacher");
assert.equal(Boolean((()=>{const x=api.selectAuthor("demo-science");return x.includes("水のとけ方ラボ")&&x.includes("水の観察カード")&&!x.includes("分数のピース工房")})()),true,"science owns water and draft");
assert.equal(Boolean((()=>{const x=api.selectAuthor("demo-math");return x.includes("分数のピース工房")&&!x.includes("水のとけ方ラボ")})()),true,"math owns own works");
assert.equal(Boolean((()=>!api.authorIntent("demo-water","url"))()),true,"other author request denied");
assert.equal(Boolean((()=>{api.selectAuthor("demo-science");return api.authorIntent("demo-water","url")})()),true,"author request recorded");
assert.equal(Boolean((()=>api.count()===10)()),true,"request does not change publication");
assert.equal(Boolean((()=>!api.authorIntent("demo-water","withdraw"))()),true,"duplicate blocked");
assert.equal(Boolean((()=>api.route("#author-dashboard?role=teacher").includes("mock-author-01"))()),true,"dashboard reflects receipt");
assert.equal(Boolean((()=>api.route("#weekly?role=teacher").includes("作者の変更・撤回依頼：1件"))()),true,"weekly shows pending request");
assert.equal(Boolean((()=>api.route("#weekly?role=teacher").includes("未計測／未取得"))()),true,"weekly unknown metric");
assert.equal(Boolean((()=>api.route("#review?role=teacher").includes("作者の更新・撤回依頼（架空）")&&api.route("#review?role=teacher").includes("mock-author-01"))()),true,"review shows author request");
assert.equal(Boolean((()=>api.processIntent("mock-author-01"))()),true,"operator accepts update");
assert.equal(Boolean((()=>api.count()===9)()),true,"removes public app");
assert.equal(Boolean((()=>api.route("#app/demo-water?role=teacher").includes("作品を表示できません"))()),true,"direct detail blocked");
assert.equal(Boolean((()=>!api.route("#studio?role=teacher").includes("水のとけ方ラボ"))()),true,"studio excludes updated app");
assert.equal(Boolean((()=>api.route("#author-dashboard?role=teacher").includes("版 2"))()),true,"author shows revision two");
const noSample=api.route("#author-analytics?role=teacher");
assert.match(noSample,/現在の模擬掲載作品はありません/);assert.match(noSample,/未計測/);assert.doesNotMatch(noSample,/data-analytics-work="demo-water"/);
assert.equal(Boolean((()=>api.route("#weekly?role=teacher").includes("作者の変更・撤回依頼：0件"))()),true,"weekly open request now zero");
assert.equal(Boolean((()=>api.route("#weekly?role=child").includes("作品を表示できません"))()),true,"weekly denied child");
});
