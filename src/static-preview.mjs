import {demoFixture,makePendingFixture,initReviewBook,demoProjection} from './demo-review.mjs';
import {editorialGuide,unitGroups} from './static-editorial.mjs';
import {creatorPortfolio} from './creator-portfolio.mjs';

const GRADES={early:"幼児",e1:"小学1年",e2:"小学2年",e3:"小学3年",e4:"小学4年",e5:"小学5年",e6:"小学6年",j1:"中学1年",j2:"中学2年",j3:"中学3年",high:"高校",any:"学年非限定"};
const PURPOSES={basic:"基礎",practice:"復習",preview:"予想・先取り",explore:"探究",lesson:"授業",presentation:"提示・実演",tool:"授業準備"};
const FEATURES=[
 {id:"math-practice",title:"算数の苦手を復習する",description:"算数で、操作しながら基礎や復習に取り組める作品例。",role:"parent",match:a=>a.alignments.some(t=>t.subject==="算数")&&a.purposes.includes("practice")},
 {id:"science-lesson",title:"理科の授業で予想・観察する",description:"理科の学習で、条件を考えたり観察したりする作品例。",role:"teacher",match:a=>a.alignments.some(t=>t.subject==="理科")&&a.purposes.some(p=>["lesson","preview","explore"].includes(p))},
 {id:"social-inquiry",title:"社会の調べ学習に使う",description:"地図・産業などを操作して調べる社会の作品例。",role:"child",match:a=>a.alignments.some(t=>t.subject==="社会")&&a.purposes.includes("explore")},
 {id:"language-practice",title:"ことばと文章を学ぶ",description:"国語の基礎や復習に使える作品例。",role:"child",match:a=>a.alignments.some(t=>t.subject==="国語")&&a.purposes.some(p=>["basic","practice"].includes(p))},
 {id:"lesson-tools",title:"授業準備・提示を助ける",description:"学年指定を必要としない先生向けの授業支援作品例。",role:"teacher",match:a=>a.purposes.some(p=>["presentation","tool"].includes(p))}
];
const CSS=":root{font-family:system-ui,'BIZ UDPGothic','Yu Gothic',sans-serif;color:#17332e;background:#f8f7f1;line-height:1.65}*{box-sizing:border-box}body{margin:0}a{color:#185a4b;text-underline-offset:3px}a:focus-visible{outline:3px solid #9b5410;outline-offset:4px}header,footer{background:#173c35;color:white;padding:14px 20px}header a,footer a{color:white}.wrap{max-width:1000px;margin:auto;padding:0 16px}main{padding-top:24px!important;padding-bottom:32px!important}h1{font-size:clamp(26px,4vw,40px);line-height:1.3}h2{font-size:23px;line-height:1.4}h3{font-size:18px}.notice{border-left:4px solid #a57128;background:#fbefd7;padding:12px;color:#543a14}.nav a,.action{display:inline-flex;align-items:center;min-height:48px;padding:10px 13px;margin:3px 4px 3px 0;border:1px solid #7a9a88;border-radius:10px;font-weight:700;text-decoration:none;background:#fff;color:#185a4b}.skip{position:absolute;top:-100px;left:12px;background:white;color:#17332e;padding:12px}.skip:focus{top:4px;z-index:3}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px}.card{background:white;border:1px solid #cbd7cd;border-radius:14px;padding:16px;overflow-wrap:anywhere}.card h3{margin:8px 0}.tag{display:inline-block;border:1px solid #b6c9bc;border-radius:6px;font-size:12px;padding:3px 6px;margin:2px;background:#edf5ee}.external{background:#e6eef9;border-color:#adc4df;color:#274c76}.small{color:#4d5f54;font-size:14px}.facts{display:grid;grid-template-columns:minmax(94px,1fr) minmax(0,2fr);gap:8px 12px}.facts dt{font-weight:700}.facts dd{margin:0;overflow-wrap:anywhere}.section{margin:24px 0}.steps li{padding:8px 0}.feature-list a{display:block;min-height:48px;padding:10px 0}.disabled{padding:12px;border:1px solid #cbd7cd;border-radius:10px;background:#edf1ee;color:#46534c}.nav{display:flex;flex-wrap:wrap;gap:4px}@media(max-width:480px){.facts{grid-template-columns:1fr}.facts dd{margin-bottom:10px}header,footer{padding:12px 4px}}@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation:none!important;transition:none!important}}";
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function unique(a){return [...new Set(a)];}
function gradeLabel(a){return unique(a.alignments.map(t=>GRADES[t.grade]||"未確認")).join("・");}
function validateFixture(a){
 if(!demoFixture(a)||typeof a.title!=="string"||typeof a.summary!=="string"||!a.title.trim()||!a.summary.trim())throw Error("invalid fixture");
 if(!Array.isArray(a.alignments)||!a.alignments.length||a.alignments.some(t=>!t||!Object.hasOwn(GRADES,t.grade)||typeof t.subject!=="string"||!t.subject.trim()||typeof t.unitId!=="string"||!t.unitId.trim()||typeof t.unitTitle!=="string"||!t.unitTitle.trim()||!["recommended","unverified"].includes(t.alignmentStatus)))throw Error("invalid fictional alignment");
 if(!Array.isArray(a.audiences)||!a.audiences.length||a.audiences.some(r=>!["child","parent","teacher"].includes(r))||!Array.isArray(a.purposes)||!a.purposes.length||a.purposes.some(p=>!Object.hasOwn(PURPOSES,p)))throw Error("invalid audience or purpose");
 for(const key of ["learningGoals","steps","freeFeatures","deviceSupport"]){if(!Array.isArray(a[key])||!a[key].length||a[key].some(v=>typeof v!=="string"||!v.trim()))throw Error("invalid content");}
 if(typeof a.pricingLabel!=="string"||typeof a.loginRequired!=="boolean"||typeof a.networkRequired!=="boolean"||typeof a.dataHandlingSummary!=="string"||typeof a.verificationScope!=="string")throw Error("invalid conditions");
}
function authorIndex(creators){
 if(!Array.isArray(creators))throw Error("invalid authors");
 const map=new Map();
 for(const c of creators){
  if(!c||typeof c.id!=="string"||!/^demo-[a-z0-9-]+$/.test(c.id)||map.has(c.id)||typeof c.displayName!=="string"||!c.displayName.includes("架空")||typeof c.profile!=="string")throw Error("invalid fictional author");
  map.set(c.id,{id:c.id,displayName:c.displayName,profile:c.profile});
 }
 return map;
}
function rel(path,root){return root+path;}
function link(path,label,root,cls=""){return '<a'+(cls?' class="'+esc(cls)+'"':'')+' href="'+esc(rel(path,root))+'">'+esc(label)+'</a>';}
function appPath(a){return "apps/"+a.slug+"/index.html";}
function authorPath(c){return "authors/"+c.id+"/index.html";}
function featurePath(f){return "features/"+f.id+"/index.html";}
function gradePath(g){return "grades/"+g+"/index.html";}
function shell({title,description,path,body,root,kind}){
 const t=title+"｜まなびたね Creators（架空見本）";
 const d="架空データによる静的紹介見本。"+description;
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>'+esc(t)+'</title><meta name="description" content="'+esc(d)+'"><meta property="og:type" content="website"><meta property="og:title" content="'+esc(t)+'"><meta property="og:description" content="'+esc(d)+'"><meta name="twitter:card" content="summary"><link rel="stylesheet" href="'+esc(rel("assets/preview.css",root))+'"></head><body><a class="skip" href="#main">本文へ進む</a><header><div class="wrap">'+link("index.html","まなびたね Creators・静的見本",root)+'<div>Originals / Creators｜架空データ</div></div></header><main id="main" class="wrap"><p class="notice">ローカル確認専用。実在作品・作者の紹介、公開審査、外部アプリの起動は行いません。模擬審査の状態を元に生成した静的スナップショットです。</p>'+body+'</main><footer><div class="wrap">検索登録・外部送信なし。'+link("index.html","教材一覧に戻る",root)+'</div></footer></body></html>';
}
function card(a,authors,root){
 const owner=a.ownerType==="creator"?"Creators｜外部作品":"Originals｜自社作品";
 return '<article class="card"><span class="tag '+(a.ownerType==="creator"?"external":"")+'">'+esc(owner)+'</span><span class="tag">架空例</span><h3>'+link(appPath(a),a.title,root)+'</h3><p>'+esc(a.summary)+'</p><p class="small">'+esc(gradeLabel(a))+'｜'+esc(unique(a.alignments.map(t=>t.subject)).join("・"))+'</p><p class="small">作者：'+link(authorPath(authors.get(a.creatorId)),authors.get(a.creatorId).displayName,root)+'</p>'+link(appPath(a),"学習内容・使い方を見る",root,"action")+'</article>';
}
function cards(items,authors,root){
 return items.length?'<div class="grid">'+items.map(a=>card(a,authors,root)).join("")+'</div>':'<p>該当する架空作品はありません。</p>';
}
function guideMarkup(a){
 const g=editorialGuide(a);if(!g)return "";
 return '<section class="section"><div class="guide-highlight"><p class="small">学び方の提案（架空の編集例）</p><h2>'+esc(g.question)+'</h2><p>'+esc(g.watch)+'</p></div><h2>考えるための問い</h2><ul class="prompts">'+g.prompts.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul><h2>教材のあとに試してみること</h2><p>'+esc(g.follow)+'</p><p class="small">教材の実機確認・公式単元照合は未実施。学習効果や実装済み機能を示すものではありません。</p></section>';
}
function relatedApps(a,items){
 return items.filter(b=>b.appId!==a.appId&&a.audiences.some(r=>b.audiences.includes(r))&&a.alignments.some(t=>t.grade!=="any"&&b.alignments.some(u=>t.grade===u.grade&&t.subject===u.subject))).slice(0,3);
}
function buildStaticPreview(catalog,book,{includePending=true}={}){
 if(catalog?.demo!==true||!Array.isArray(catalog.items)||catalog.schemaVersion!==1)throw Error("fictional catalog required");
 const apps=includePending?[...catalog.items,makePendingFixture(catalog)]:[...catalog.items];
 initReviewBook(apps,"demo-review-lab"); // unique IDs and fictional URLs, no state mutation
 const authors=authorIndex(catalog.creators);
 for(const a of apps){validateFixture(a);if(!authors.has(a.creatorId))throw Error("unknown author");}
 const visible=demoProjection(apps,book);
 const files=new Map(),pages=[],intents=[];
 const put=(path,content)=>{if(files.has(path)||!(path==='.preview-owner.json'||/^([a-z0-9-]+\/)*[a-z0-9-]+\.[a-z0-9]+$/.test(path)))throw Error("invalid or duplicate path");files.set(path,content);};
 const page=(path,title,description,body,kind,queries)=>{
  const root="../".repeat(path.split("/").length-1);
  put(path,shell({title,description,path,body,root,kind}));
  pages.push({path,kind,title,description,canonicalCandidatePath:"/creators/"+path.replace(/index\.html$/,""),indexable:false});
  intents.push({path,kind,queries:unique(queries),basis:"fictional-visible-content",searchDemandVerified:false});
 };
 const features=FEATURES.map(f=>({...f,items:visible.filter(a=>a.audiences.includes(f.role)&&f.match(a))})).filter(f=>f.items.length);
 const grades=Object.keys(GRADES).filter(g=>g!=="any").map(g=>({g,items:visible.filter(a=>a.audiences.some(r=>r==="child"||r==="parent")&&a.alignments.some(t=>t.grade===g))})).filter(x=>x.items.length);
 const unitPages=unitGroups(visible);
 const activeAuthors=[...authors.values()].filter(c=>visible.some(a=>a.creatorId===c.id));
 for(const a of visible){
  const c=authors.get(a.creatorId),root="../../",related=relatedApps(a,visible),groups=unitPages.filter(g=>g.items.some(x=>x.appId===a.appId));
  const facts=[["対象学年（目安）",gradeLabel(a)],["教科",unique(a.alignments.map(t=>t.subject)).join("・")],["利用目的",a.purposes.map(p=>PURPOSES[p]).join("・")],["料金（架空）",a.pricingLabel],["無料範囲",a.freeFeatures.join("・")],["登録",a.loginRequired?"必要（架空）":"不要（架空）"],["通信",a.networkRequired?"必要（架空）":"不要（架空）"],["端末（未実機確認）",a.deviceSupport.join("・")],["データ取扱い",a.dataHandlingSummary],["確認範囲",a.verificationScope],["規約・問い合わせ","実在しないためなし"]];
  const body='<nav class="nav" aria-label="パンくず">'+link("index.html","教材一覧",root,"action")+'</nav><span class="tag">'+esc(a.ownerType==="creator"?"Creators｜外部作品":"Originals｜自社作品")+'</span><h1>'+esc(a.title)+'</h1><p>'+esc(a.summary)+'</p><p>作者：'+link(authorPath(c),c.displayName,root)+'</p><section class="section"><h2>できること</h2><ul>'+a.learningGoals.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul><h2>使い方</h2><ol class="steps">'+a.steps.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ol><h2>学年・単元の目安</h2><ul>'+a.alignments.map(t=>'<li>'+esc(GRADES[t.grade]+"・"+t.subject+"・"+t.unitTitle+"（おすすめ／未照合）")+'</li>').join("")+'</ul>'+ (groups.length?'<nav class="nav" aria-label="単元の教材一覧">'+groups.map(g=>link(g.path,GRADES[g.grade]+'・'+g.subject+'・'+g.unitTitle,root,"action")).join("")+'</nav>':'')+'</section>'+guideMarkup(a)+'<section class="card"><h2>利用する前に</h2><dl class="facts">'+facts.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join("")+'</dl><p class="disabled">外部アプリは開けません（架空見本）。</p></section>'+(related.length?'<section class="section"><h2>関連する教材</h2><p class="small">同じ学年・教科を根拠に選定。</p>'+cards(related,authors,root)+'</section>':"");
  const context=gradeLabel(a)+"・"+unique(a.alignments.map(t=>t.subject)).join("・");
  const units=unique(a.alignments.map(t=>t.unitTitle)).join("・");
  page(appPath(a),a.title+"｜"+context,a.summary+" "+context+"、"+units+"の学習候補。使い方・作者・利用条件（未照合）。",body,"app",[a.title+" 使い方",a.title+" 教材"]);
 }
 for(const c of activeAuthors){
  const root="../../",list=visible.filter(a=>a.creatorId===c.id);
  const p=creatorPortfolio(c,list),owner=p.ownerTypes.map(t=>t==='creator'?'Creators｜外部作品':'Originals｜自社作品').join('・');
  const pills=xs=>xs.map(x=>'<span class="tag">'+esc(x)+'</span>').join('');
  const ul=xs=>'<ul>'+xs.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
  const body='<section class="portfolio-hero"><div class="portfolio-monogram" aria-hidden="true">'+esc(p.displayName.slice(0,1))+'</div><div><p class="small">作者ポートフォリオ｜架空</p><h1>'+esc(p.displayName)+'</h1><p>'+esc(owner)+'</p><p>'+esc(p.profile)+'</p><p class="small">本人確認・資格・在籍校・実績の表示ではありません。</p></div></section><div class="grid section"><article class="card"><h3>閲覧対象の作品（架空）</h3><p>'+p.count+'作品</p></article><article class="card"><h3>作品の教科・領域</h3><p>'+esc(p.subjects.join('・'))+'</p></article><article class="card"><h3>対象・利用目的</h3><p>'+esc(p.audiences.map(r=>({child:'子ども',parent:'保護者',teacher:'先生'})[r]).join('・'))+'</p></article></div><section class="card"><h2>大切にしたい学び（架空の制作テーマ）</h2><p class="small">閲覧できる作品のねらいとプロフィール文から表示。実際の教育観や専門資格の認定ではありません。</p>'+ul(p.goals)+'<h3>教材の利用目的</h3>'+pills(p.purposes.map(k=>PURPOSES[k]))+'<h3>学年の目安（未照合）</h3>'+pills(p.grades.map(k=>GRADES[k]))+'</section><section class="section"><h2>教科別の制作テーマ</h2><div class="grid">'+p.themes.map(t=>'<article class="card"><h3>'+esc(t.subject)+'</h3><p class="small">'+t.count+'作品の候補（教科の重複あり）</p>'+ul(t.goals)+'</article>').join('')+'</div></section><section class="card"><h2>こんな活用を考えられます</h2><p>利用条件と学習のねらいを確かめ、家庭や授業の活動と組み合わせる。</p><p class="small">編集上の活用提案。実際の授業事例・利用者の声・学習成果は未取得です。</p></section><section class="section"><h2>この作者の作品</h2>'+cards(list,authors,root)+'</section>';
  page(authorPath(c),c.displayName+"｜作品・制作テーマ",c.displayName+"の架空プロフィール。"+p.subjects.join("・")+"の制作テーマと作品一覧。本人確認・資格・実績は未確認。",body,"author",[c.displayName+" 教材"]);
 }
 for(const f of features){
  const root="../../";
  page(featurePath(f),f.title,f.description,'<h1>'+esc(f.title)+'</h1><p>'+esc(f.description)+'</p><p class="small">対象：'+esc({child:"子ども",parent:"保護者",teacher:"先生"}[f.role])+'。学年・教科・利用目的を根拠に選定。順位・成果の保証ではありません。</p><h2>特集の作品</h2>'+cards(f.items,authors,root),"feature",[f.title+" 教材"]);
 }
 for(const u of unitPages){
  const root="../../../../";
  const title=GRADES[u.grade]+"・"+u.subject+"「"+u.unitTitle+"」の教材";
  const body='<nav class="nav" aria-label="パンくず">'+link("index.html","教材一覧",root,"action")+link(gradePath(u.grade),GRADES[u.grade]+"の教材",root,"action")+'</nav><p class="small">学年・教科・単元の組み合わせ（架空の目安）</p><h1>'+esc(title)+'</h1><p>同じ学年・教科・単元の組に登録された架空教材から、学習のねらいと使い方を比較できます。正式な単元配当・教材の内容は未照合です。</p><section class="section"><h2>この単元の教材</h2>'+cards(u.items,authors,root)+'</section><section class="section"><h2>学び方のヒント</h2>'+u.items.map(a=>{const g=editorialGuide(a);return g?'<article class="card"><h3>'+esc(a.title)+'</h3><p>'+esc(g.question)+'</p><p class="small">'+esc(g.watch)+'</p></article>':'';}).join("")+'<p class="small">架空の編集提案です。実教材の動作や指導要領対応を確認済みとする表示ではありません。</p></section>';
  page(u.path,title,GRADES[u.grade]+"の"+u.subject+"「"+u.unitTitle+"」を学ぶ架空の教材と学び方の提案。",body,"unit",[GRADES[u.grade]+" "+u.subject+" "+u.unitTitle+" 教材",GRADES[u.grade]+" "+u.unitTitle+" 学習"]);
 }
 for(const {g,items} of grades){
  const root="../../",subjects=unique(items.flatMap(a=>a.alignments.filter(t=>t.grade===g).map(t=>t.subject)));
  const body='<h1>'+esc(GRADES[g])+'の学びを探す</h1><p>架空の教材を、教科と単元の組み合わせから探せます。正式な学年配当は未照合です。</p>'+subjects.map(subject=>'<section class="section"><h2>'+esc(subject)+'</h2><p class="small">'+esc(unique(items.flatMap(a=>a.alignments.filter(t=>t.grade===g&&t.subject===subject).map(t=>t.childTitle||t.unitTitle))).join("・"))+'</p><div class="nav" aria-label="単元別">'+unitPages.filter(u=>u.grade===g&&u.subject===subject).map(u=>link(u.path,u.unitTitle,root,"action")).join("")+'</div>'+cards(items.filter(a=>a.alignments.some(t=>t.grade===g&&t.subject===subject)),authors,root)+'</section>').join("");
  page(gradePath(g),GRADES[g]+"の学習教材",GRADES[g]+"の"+subjects.join("・")+"など、教科と単元の目安から探す架空の学習教材。正式な配当は未確認。",body,"grade",[GRADES[g]+" 学習アプリ",GRADES[g]+" 教材"]);
 }
 const root="";
 const directory=activeAuthors.map(c=>creatorPortfolio(c,visible)).filter(p=>p?.ownerTypes.includes("creator"));
 const authorDirectory=directory.length?'<section class="section"><h2>教材をつくる先生から探す</h2><p class="small">架空の作者・制作テーマ。本人確認や資格・実績ではありません。</p><div class="grid">'+directory.map(p=>'<article class="card"><h3>'+link(authorPath(p),p.displayName,"") + '</h3><p>'+esc(p.subjects.join("・"))+' ｜ '+p.count+'作品（架空）</p>'+link(authorPath(p),"プロフィール・作品を見る","","action")+'</article>').join("")+'</div></section>':"";
 const home='<h1>自分にぴったりの教材を見つけよう</h1><p>先生がつくる教材を学年・教科・目的から探す、静的な紹介ページの見本です。</p><section class="section"><h2>学年から探す</h2><div class="nav">'+grades.map(x=>link(gradePath(x.g),GRADES[x.g],root,"action")).join("")+'</div></section><section class="section"><h2>目的から探す・編集特集</h2><div class="grid">'+features.map(f=>'<article class="card"><h3>'+link(featurePath(f),f.title,root)+'</h3><p>'+esc(f.description)+'</p><p class="small">'+f.items.length+'件・架空例</p></article>').join("")+'</div></section><section><h2>Originals と Creators の作品</h2>'+cards(visible,authors,root)+'</section>'+authorDirectory;
 page("index.html","学習アプリを探す","学年・教科・目的別の架空カタログ。",home,"home",["教育アプリ 学年 教科","先生が作る 学習教材"]);
 put("assets/preview.css",CSS+"\n.portfolio-hero{display:grid;grid-template-columns:auto minmax(0,1fr);gap:20px;align-items:start;padding:24px;border:1px solid #cbd7cd;border-radius:18px;background:#edf5ee;color:#17332e;overflow-wrap:anywhere}.portfolio-hero h1{margin:4px 0}.portfolio-hero .eyebrow{margin:0}.portfolio-monogram{display:grid;place-items:center;background:#173c35;color:#fff;border-radius:18px;width:70px;height:70px;font-size:32px;font-weight:850;flex:none}.portfolio-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px}.portfolio-theme{min-width:0;overflow-wrap:anywhere}.portfolio-person{display:flex;align-items:center;gap:12px;text-decoration:none;border:1px solid #b6c9bc;border-radius:14px;padding:14px;background:#fff;color:#17332e;overflow-wrap:anywhere;min-width:0;min-height:86px}.portfolio-person .portfolio-monogram{width:46px;height:46px;font-size:22px;border-radius:12px}.portfolio-person small{display:block;color:#4d5f54}.portfolio-person span:last-child{min-width:0}.creator-directory{padding:20px 0}.portfolio-theme ul{padding-left:20px}@media(max-width:480px){.portfolio-hero{grid-template-columns:1fr;padding:16px;gap:8px}.portfolio-hero .portfolio-monogram{width:52px;height:52px;font-size:24px}}\n"+"\n.guide-highlight{padding:18px;border-radius:14px;background:#e6f0e9;border:1px solid #b4cbbc}.guide-highlight h2{margin:6px 0}.prompts li{padding:7px 0}.nav{overflow-wrap:anywhere}\n");
 put("robots.txt","User-agent: *\nDisallow: /\n");
 put("seo-preview.json",JSON.stringify({demo:true,indexable:false,canonicalOrigin:null,productionSitemap:false,items:pages},null,2)+"\n");
 put("search-intents.json",JSON.stringify({mode:"fictional-search-intent-plan",demo:true,indexable:false,publicationApproved:false,searchDemandVerified:false,items:intents},null,2)+"\n");
 put(".preview-owner.json",JSON.stringify({type:"manabitane-creators-static-preview",version:1})+"\n");
 return {files,pages,visibleCount:visible.length,counts:Object.fromEntries(["home","app","author","feature","grade","unit"].map(k=>[k,pages.filter(p=>p.kind===k).length]))};
}

export {buildStaticPreview};
