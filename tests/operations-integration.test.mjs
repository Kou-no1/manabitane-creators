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
 const final=code.replace(/\nrender\(\);\s*$/,"\nreturn {render,completeIntake:()=>{intake=newIntake();for(let i=0;i<INTAKE_SECTIONS.length;i++){for(const [k] of INTAKE_SECTIONS[i].checks)intake=intakeCheck(intake,k,true);if(i<INTAKE_SECTIONS.length-1)intake=intakeStep(intake,1);}return applyIntake(readRoute().f)},sendReport:(id,type)=>{reportApp=id;reportType=type;reportConfirm=true;return applyReport(readRoute().f)},resolveReport:(id,action)=>applyIncident(id,action,readRoute().f),route:hash=>{location.hash=hash;render();return main.innerHTML},change:(action,explicit=false)=>{const r=reviewMove(reviewBook[pendingFixture.appId],action,{explicit});if(!r)return false;reviewBook={...reviewBook,[pendingFixture.appId]:r};return true},checkAll:()=>{for(const g of GATES){reviewBook[pendingFixture.appId]=reviewCheck(reviewBook[pendingFixture.appId],g,true);}},count:()=>demoProjection(allDemoApps,reviewBook).length};");
 if(final===code)throw Error("harness boundary");
 return Function("document","location","window","localStorage","history","URLSearchParams",final)(document,location,window,localStorage,history,Params);
}
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const api=harness(html);
test('intake and incident flow',()=>{
assert.equal(Boolean((()=>api.route("#join?role=child").includes("作品を表示できません"))()),true,"child join denied");
assert.equal(Boolean((()=>api.route("#report?role=child").includes("作品を表示できません"))()),true,"child report denied");
assert.equal(Boolean((()=>api.route("#join").includes("成人向けの操作見本"))()),true,"unselected role requires choice");
assert.equal(Boolean((()=>api.route("#join?role=teacher").includes("架空の掲載申請"))()),true,"teacher intake rendered");
assert.equal(Boolean((()=>api.count()===10)()),true,"intake initially not published");
assert.match(api.route("#creator-prep?role=teacher"),/登録前のセルフチェック/);
assert.match(api.route("#creator-prep?role=teacher"),/未申請・未承認/);
assert.match(api.route("#creator-prep?role=parent"),/作品を表示できません/);
assert.match(api.route("#creator-prep?role=child"),/作品を表示できません/);
assert.match(api.route("#home?role=teacher"),/Creators 参加準備・セルフチェック/);
assert.doesNotMatch(api.route("#home?role=parent"),/Creators 参加準備・セルフチェック/);
assert.match(api.route("#paper-quality?role=teacher"),/紙教材の設計・品質確認/);
assert.match(api.route("#paper-quality?role=teacher"),/data-paper-page="student"/);
const paperInitial=api.route("#paper-quality?role=teacher");
assert.doesNotMatch(paperInitial,/data-paper-page="answer"|3 × 4 ＝ 12/);
assert.match(paperInitial,/data-print-scope="student"/);
assert.match(paperInitial,/data-paper-scope="student" aria-pressed="true"/);
assert.match(paperInitial,/data-paper-scope="answer" aria-pressed="false"/);
assert.match(paperInitial,/data-paper-scope="both" aria-pressed="false"/);
assert.match(api.route("#paper-quality?role=child"),/作品を表示できません/);
assert.match(api.route("#paper-quality?role=parent"),/作品を表示できません/);
assert.match(api.route("#app/demo-times?role=teacher"),/紙とアプリを組み合わせる流れを見る/);
assert.match(api.route("#app/demo-times?role=parent"),/紙とアプリを組み合わせる流れを見る/);
assert.doesNotMatch(api.route("#app/demo-times?role=child"),/紙とアプリを組み合わせる流れを見る/);
assert.doesNotMatch(api.route("#app/demo-frac?role=teacher"),/紙とアプリを組み合わせる流れを見る/);
assert.match(api.route("#paper-activity?role=teacher"),/授業での活用の流れ/);
const family=api.route("#paper-activity?role=parent");assert.match(family,/家庭での活用の流れ/);assert.doesNotMatch(family,/紙面の設計見本・品質確認へ/);
assert.match(api.route("#paper-activity?role=child"),/作品を表示できません/);
api.route("#join?role=teacher");
assert.equal(api.count(),10);
assert.equal(Boolean((()=>api.completeIntake())()),true,"intake succeeds");
assert.equal(Boolean((()=>api.route("#join?role=teacher").includes("mock-intake-001"))()),true,"intake receipt shown");
assert.equal(Boolean((()=>api.route("#review?role=teacher").includes("申請済み"))()),true,"submitted review priority");
assert.equal(Boolean((()=>api.count()===10)()),true,"submitted is still not published");
assert.equal(Boolean((()=>{api.route("#join?role=teacher");return !api.completeIntake()})()),true,"duplicate intake fails");
assert.equal(Boolean((()=>api.route("#report?role=parent").includes("個人情報・外部送信のおそれ"))()),true,"report categories rendered");
assert.equal(Boolean((()=>api.sendReport("demo-water","privacy"))()),true,"parent report succeeds");
assert.equal(Boolean((()=>api.count()===10)()),true,"incident alone doesn't stop");
assert.equal(Boolean((()=>api.route("#review?role=teacher").includes("優先相談あり"))()),true,"review shows urgent report");
assert.equal(Boolean((()=>!api.resolveReport("mock-case-01","resolved"))()),true,"review cannot dismiss urgent published case");
assert.equal(Boolean((()=>api.resolveReport("mock-case-01","suspend"))()),true,"review can suspend explicitly");
assert.equal(Boolean((()=>api.count()===9)()),true,"stopped app removed");
assert.equal(Boolean((()=>api.route("#app/demo-water?role=teacher").includes("作品を表示できません"))()),true,"direct detail blocked");
assert.equal(Boolean((()=>!api.route("#studio?role=teacher").includes("水のとけ方ラボ"))()),true,"stopped work absent from Studio");
assert.equal(Boolean((()=>!api.route("#report?role=teacher").includes("水のとけ方ラボ"))()),true,"stopped work absent from report selection");
});
