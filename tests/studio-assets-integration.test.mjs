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
 const final=code.replace(/\nrender\(\);\s*$/,"\nreturn {render,setTab:t=>{studioTab=t;render();return main.innerHTML},selectApp:id=>{studioId=id;render();return main.innerHTML},rehearse:slot=>{const ctx=studioContext(readRoute().f);if(!ctx)return false;const next=updateRehearsal(ctx.plan,studioRehearsals.get(ctx.key),slot,true);if(!next)return false;studioRehearsals.set(ctx.key,next);render();return main.innerHTML},rehearsalCount:()=>{const ctx=studioContext(readRoute().f);return ctx?rehearsalSummary(ctx.plan,studioRehearsals.get(ctx.key)||[]).practiced:0},stopSelected:()=>{const next=reviewMove(reviewBook[studioId],'suspend');if(!next)return false;clearStudioRehearsal(studioId);reviewBook={...reviewBook,[studioId]:next};render();return true},route:hash=>{location.hash=hash;render();return main.innerHTML},change:(action,explicit=false)=>{const r=reviewMove(reviewBook[pendingFixture.appId],action,{explicit});if(!r)return false;reviewBook={...reviewBook,[pendingFixture.appId]:r};return true},checkAll:()=>{for(const g of GATES){reviewBook[pendingFixture.appId]=reviewCheck(reviewBook[pendingFixture.appId],g,true);}},count:()=>demoProjection(allDemoApps,reviewBook).length};");
 if(final===code)throw Error("harness boundary");
 return Function("document","location","window","localStorage","history","URLSearchParams",final)(document,location,window,localStorage,history,Params);
}
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const api=harness(html);
test("studio integration and work-specific mock state",()=>{
assert.equal(Boolean((()=>api.route("#studio?role=teacher").includes("媒体別パック"))()),true,"studio teacher entry");
assert.equal(Boolean((()=>api.setTab("drafts").includes("作品紹介原稿"))()),true,"draft view");
assert.equal(Boolean((()=>{const x=api.setTab("channels");return ["Threads投稿案","note記事構成案","YouTube紹介案","紹介パック一括コピー"].every(y=>x.includes(y))})()),true,"three channel formats and bundle");
const visual=api.setTab("visual");
assert.match(visual,/紹介素材のビジュアル構成/);assert.equal((visual.match(/data-visual-format=/g)||[]).length,2);assert.equal((visual.match(/data-visual-shot=/g)||[]).length,5);assert.match(visual,/撮影・構図指示をコピー/);assert.doesNotMatch(visual,/<(?:img|iframe|video)\b/);
assert.match(api.selectApp("demo-water"),/data-visual-app="demo-water"/);assert.match(api.selectApp("demo-frac"),/data-visual-app="demo-frac"/);
const usage=api.setTab("usage");
assert.match(usage,/活用プラン/);assert.equal((usage.match(/data-usage-phase=/g)||[]).length,3);assert.match(usage,/活用提案原稿をコピー/);
assert.match(api.selectApp("demo-water"),/そろえる条件/);
assert.match(api.route("#app/demo-water?role=teacher"),/授業での具体的な活用プラン/);
assert.match(api.route("#app/demo-water?role=parent"),/家庭での具体的な活用プラン/);
assert.doesNotMatch(api.route("#app/demo-water?role=child"),/data-usage-app=/);
assert.match(api.route("#app/demo-timer?role=teacher"),/運用の振り返り/);
assert.match(api.route("#app/demo-timer?role=parent"),/作品を表示できません/);
api.route("#studio?role=teacher");api.selectApp("demo-frac");
assert.equal(Boolean((()=>api.setTab("assets").includes("紹介素材の準備台帳"))()),true,"assets view");
assert.equal(Boolean((()=>api.rehearsalCount()===0)()),true,"initial no checks");
assert.equal(Boolean((()=>Boolean(api.selectApp("demo-water"))&&api.rehearse("icon").includes("確認練習済")&&api.rehearsalCount()===1)()),true,"first work practice");
assert.equal(Boolean((()=>Boolean(api.selectApp("demo-frac"))&&api.rehearsalCount()===0)()),true,"different work isolated");
assert.equal(Boolean((()=>Boolean(api.selectApp("demo-water"))&&api.rehearsalCount()===1)()),true,"work state retained");
assert.equal(Boolean((()=>api.stopSelected()&&!api.route("#studio?role=teacher").includes("水のとけ方ラボ"))()),true,"stop excludes work");
assert.equal(Boolean((()=>api.route("#app/demo-water?role=teacher").includes("作品を表示できません"))()),true,"stopped detail denied");
assert.equal(Boolean((()=>api.route("#studio?role=child").includes("作品を表示できません"))()),true,"child studio denied");
assert.equal(Boolean((()=>api.route("#studio?role=parent").includes("作品を表示できません"))()),true,"parent studio denied");
assert.equal(Boolean((()=>api.route("#studio?role=constructor").includes("作品を表示できません"))()),true,"invalid role denied");
assert.equal(Boolean((()=>api.route("#studio?role=teacher").includes("紹介素材の準備台帳"))()),true,"teacher can return");
assert.doesNotMatch(api.setTab("visual"),/data-visual-app="demo-water"/);
assert.doesNotMatch(api.selectApp("demo-water"),/data-visual-app="demo-water"/);
assert.doesNotMatch(api.route("#studio?role=parent"),/class="studio-visual"/);
api.route("#studio?role=teacher");
assert.doesNotMatch(api.setTab("usage"),/data-usage-app="demo-water"/);
assert.doesNotMatch(api.selectApp("demo-water"),/data-usage-app="demo-water"/);
assert.doesNotMatch(api.route("#app/demo-water?role=parent"),/data-usage-app=/);
assert.doesNotMatch(api.route("#studio?role=parent"),/class="usage-plan"/);
});
