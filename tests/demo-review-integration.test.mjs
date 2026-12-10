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
 const final=code.replace(/\nrender\(\);\s*$/,"\nreturn {render,route:hash=>{location.hash=hash;render();return main.innerHTML},change:(action,explicit=false)=>{const r=reviewMove(reviewBook[pendingFixture.appId],action,{explicit});if(!r)return false;reviewBook={...reviewBook,[pendingFixture.appId]:r};return true},checkAll:()=>{for(const g of GATES){reviewBook[pendingFixture.appId]=reviewCheck(reviewBook[pendingFixture.appId],g,true);}},count:()=>demoProjection(allDemoApps,reviewBook).length};");
 if(final===code)throw Error("harness boundary");
 return Function("document","location","window","localStorage","history","URLSearchParams",final)(document,location,window,localStorage,history,Params);
}
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const js=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>!m[0].slice(0,m[0].indexOf(">")).includes("application/json"))[1];
const api=harness(html);
test("sequential demo route and review integration",()=>{
  assert.equal((()=>api.route("#review?role=teacher").includes("Creators 審査室"))(),true,"review teacher entry");
  assert.equal((()=>api.route("#review?role=child").includes("作品を表示できません"))(),true,"review child denied");
  assert.equal((()=>api.route("#review?role=constructor").includes("作品を表示できません"))(),true,"review unknown role denied");
  assert.equal((()=>api.count()===10)(),true,"initial count 10");
  const author=api.route("#creator/demo-science?role=teacher");
  assert.match(author,/作者ポートフォリオ/);assert.match(author,/教科別の制作テーマ/);assert.match(author,/1作品/);assert.match(author,/利用者の声・学習成果は未取得/);
  assert.match(api.route("#home?role=parent"),/教材をつくる先生から探す/);
  assert.doesNotMatch(api.route("#home?role=parent"),/ひかり先生/);
  assert.doesNotMatch(api.route("#home?role=child"),/教材をつくる先生から探す/);
  assert.match(api.route("#creator/demo-teacher?role=child"),/作品を表示できません/);
  assert.equal((()=>!api.route("#home?role=teacher").includes("水の観察カード（架空申請）"))(),true,"draft home excluded");
  assert.equal((()=>api.route("#app/demo-review-lab?role=teacher").includes("作品を表示できません"))(),true,"draft direct detail denied");
  assert.equal((()=>!api.route("#studio?role=teacher").includes("水の観察カード（架空申請）"))(),true,"draft studio excluded");
  assert.equal((()=>api.change("submit")&&api.change("start"))(),true,"submit and start");
  assert.equal((()=>api.route("#review?role=teacher").includes("0 / 15"))(),true,"review shows 15 checks");
  assert.equal((()=>{api.checkAll();return api.change("candidate")})(),true,"all gates to candidate");
  assert.equal((()=>api.route("#app/demo-review-lab?role=teacher").includes("作品を表示できません"))(),true,"candidate direct detail denied");
  assert.equal((()=>!api.change("publish"))(),true,"publish requires approval");
  assert.equal((()=>api.change("publish",true)&&api.count()===11)(),true,"publish succeeds");
  assert.equal((()=>api.route("#home?role=teacher").includes("水の観察カード（架空申請）"))(),true,"published home appears");
  assert.equal((()=>{const x=api.route("#app/demo-review-lab?role=child");return x.includes("水の観察カード（架空申請）")&&x.includes("data-preview-step")&&x.includes("アプリで学ぶ")})(),true,"published direct detail and preview");
  assert.equal((()=>api.route("#creator/demo-science?role=teacher").includes("水の観察カード（架空申請）"))(),true,"published author appears");
  assert.match(api.route("#creator/demo-science?role=teacher"),/2作品/);
  assert.equal((()=>api.route("#studio?role=teacher").includes("水の観察カード（架空申請）"))(),true,"published studio appears");
  assert.equal((()=>api.change("suspend")&&api.count()===10)(),true,"stop succeeds");
  assert.equal((()=>api.route("#app/demo-review-lab?role=teacher").includes("作品を表示できません"))(),true,"stopped direct denied");
  assert.equal((()=>!api.route("#home?role=teacher").includes("水の観察カード（架空申請）"))(),true,"stopped home excluded");
  assert.equal((()=>!api.route("#creator/demo-science?role=teacher").includes("水の観察カード（架空申請）"))(),true,"stopped author excluded");
  assert.match(api.route("#creator/demo-science?role=teacher"),/1作品/);assert.doesNotMatch(api.route("#creator/demo-science?role=teacher"),/観察の順序を考える/);
  assert.equal((()=>!api.route("#studio?role=teacher").includes("水の観察カード（架空申請）"))(),true,"stopped studio excluded");
  assert.equal((()=>!api.route("#app/demo-water?role=teacher").includes("水の観察カード（架空申請）"))(),true,"stopped related excluded");
  assert.equal((()=>api.route("#app/demo-timer?role=child").includes("作品を表示できません"))(),true,"child detail blocks teacher tool");
  assert.equal((()=>!api.route("#review?role=teacher").includes("掲載中の作品詳細を見る"))(),true,"review no launch on stop");
  assert.equal((()=>!/\bfetch\s*\(|XMLHttpRequest|sendBeacon\s*\(/.test(js))(),true,"no real network API in demo");
});
