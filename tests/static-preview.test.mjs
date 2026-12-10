import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GATES,makePendingFixture,initReviewBook,reviewMove,reviewCheck} from '../src/demo-review.mjs';
import {creatorPortfolio} from '../src/creator-portfolio.mjs';
import {demoProjection} from '../src/demo-review.mjs';
import {auditSeoPreview} from '../src/seo-preview-audit.mjs';
import {buildStaticPreview} from '../src/static-preview.mjs';
const catalog=JSON.parse(readFileSync(new URL('../demo/index.html',import.meta.url),'utf8').match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const appPath=a=>'apps/'+a.slug+'/index.html';

const p=makePendingFixture(catalog),apps=[...catalog.items,p],book=initReviewBook(apps,p.appId);
const base=buildStaticPreview(catalog,book);
let rec=reviewMove(book[p.appId],"submit");rec=reviewMove(rec,"start");for(const g of GATES)rec=reviewCheck(rec,g,true);rec=reviewMove(rec,"candidate");
const approved=reviewMove(rec,"publish",{explicit:true}),stop=reviewMove(approved,"suspend");
const candidate=buildStaticPreview(catalog,{...book,[p.appId]:rec}),published=buildStaticPreview(catalog,{...book,[p.appId]:approved}),stopped=buildStaticPreview(catalog,{...book,[p.appId]:stop});
const filesText=x=>[...x.files.values()].join("\n");
const actualHtml=x=>[...x.files].filter(([k])=>k.endsWith(".html"));
function allLinksResolve(b){for(const [path,html] of actualHtml(b)){for(const m of html.matchAll(/href="([^"]+)"/g)){let url=m[1];if(url.startsWith("#"))continue;let parts=path.split("/").slice(0,-1);for(const bit of url.split("/")){if(bit==="..")parts.pop();else if(bit!==".")parts.push(bit);}if(!b.files.has(parts.join("/")))return false;}}return true;}

test("initial 10 detail pages",()=>assert.equal(Boolean(base.visibleCount===10&&base.counts.app===10),true));
test("five authors",()=>assert.equal(Boolean(base.counts.author===5),true));
test("five nonempty features",()=>assert.equal(Boolean(base.counts.feature===5),true));
test("five grade pages",()=>assert.equal(Boolean(base.counts.grade===5),true));
test("all HTML noindex",()=>assert.equal(Boolean(actualHtml(base).every(([k,h])=>h.includes('noindex,nofollow,noarchive'))),true));
test("no production canonical",()=>assert.equal(Boolean(actualHtml(base).every(([k,h])=>!h.includes('rel="canonical"')&&!h.includes('property="og:url"'))),true));
test("all links resolve",()=>assert.equal(Boolean(allLinksResolve(base)),true));
test("no external anchor",()=>assert.equal(Boolean(actualHtml(base).every(([k,h])=>!(/href="(?:https?:|\/\/)/.test(h)))),true));
test("all meta title unique",()=>assert.equal(Boolean(new Set(actualHtml(base).map(([k,h])=>h.match(/<title>(.*?)<\/title>/)[1])).size===actualHtml(base).length),true));
test("one H1",()=>assert.equal(Boolean(actualHtml(base).every(([k,h])=>(h.match(/<h1>/g)||[]).length===1)),true));
test("all meta descriptions",()=>assert.equal(Boolean(actualHtml(base).every(([k,h])=>h.includes('name="description"')&&h.includes('property="og:description"'))),true));
test("no pending draft",()=>assert.equal(Boolean(!filesText(base).includes(p.slug)&&!base.files.has(appPath(p))),true));
test("candidate not generated",()=>assert.equal(Boolean(!filesText(candidate).includes(p.slug)),true));
test("explicitly approved adds page",()=>assert.equal(Boolean(published.files.has(appPath(p))&&published.visibleCount===11),true));
test("approved appears on author",()=>assert.equal(Boolean(published.files.get('authors/demo-science/index.html').includes(p.slug)),true));
test("approved appears in science feature",()=>assert.equal(Boolean(published.files.get('features/science-lesson/index.html').includes(p.slug)),true));
test("stopped no stale content",()=>assert.equal(Boolean(!filesText(stopped).includes(p.slug)&&stopped.files.size===base.files.size),true));
test("published links resolve",()=>assert.equal(Boolean(allLinksResolve(published)),true));
test("stopped links resolve",()=>assert.equal(Boolean(allLinksResolve(stopped)),true));
test("teacher tool not on grade page",()=>assert.equal(Boolean(!base.files.get('grades/e5/index.html').includes('demo-timer')),true));
test("grade subject consistency",()=>assert.equal(Boolean(!base.files.get('grades/e5/index.html').includes('demo-maps')),true));
test("teacher feature contains tool",()=>assert.equal(Boolean(base.files.get('features/lesson-tools/index.html').includes('demo-timer')),true));
test("empty feature removed",()=>assert.equal(Boolean(!buildStaticPreview(catalog,{...book,'demo-timer':reviewMove(book['demo-timer'],'suspend')}).files.has('features/lesson-tools/index.html')),true));
test("author without visible works removed",()=>assert.equal(Boolean(!buildStaticPreview(catalog,{...book,'demo-timer':reviewMove(book['demo-timer'],'suspend')}).files.has('authors/demo-teacher/index.html')),true));
test("no private top level and nested field",()=>assert.equal(Boolean(!filesText(buildStaticPreview({...catalog,items:catalog.items.map(a=>({...a,contact:'NEVER_EXPORT',alignments:a.alignments.map(t=>({...t,privateEvidence:'NEVER_EXPORT'}))})),creators:catalog.creators.map(c=>({...c,privateContact:'NEVER_EXPORT'}))},book)).includes('NEVER_EXPORT')),true));
test("HTML escaping",()=>assert.equal(Boolean((()=>{const c={...catalog,items:catalog.items.map(a=>a.appId==='demo-times'?{...a,title:'<script>alert(1)</script>'}:a)};const h=buildStaticPreview(c,book).files.get('apps/demo-times/index.html');return !h.includes('<script>')&&h.includes('&lt;script&gt;');})()),true));
test("real catalog rejected",()=>assert.equal(Boolean((()=>{try{buildStaticPreview({...catalog,demo:false},book);return false}catch{return true}})()),true));
test("real URL rejected",()=>assert.equal(Boolean((()=>{try{buildStaticPreview({...catalog,items:catalog.items.map(a=>({...a,url:'https://manabitane.jp/'}))},book);return false}catch{return true}})()),true));
test("no real sitemap",()=>assert.equal(Boolean(!base.files.has('sitemap.xml')&&base.files.get('robots.txt').includes('Disallow: /')),true));
test("manifest no production indexing",()=>assert.equal(Boolean(JSON.parse(base.files.get('seo-preview.json')).items.every(x=>x.indexable===false)),true));
test("unknown author rejected",()=>assert.equal(Boolean((()=>{try{buildStaticPreview({...catalog,creators:[]},book);return false}catch{return true}})()),true));
test("all stopped empty safe",()=>assert.equal(Boolean((()=>{const b=Object.fromEntries(Object.entries(book).map(([k,v])=>[k,{...v,status:'suspended',approval:null}]));const x=buildStaticPreview(catalog,b);return x.visibleCount===0&&x.counts.app===0&&x.counts.feature===0&&x.counts.author===0&&x.counts.grade===0&&allLinksResolve(x)})()),true));

test('author portfolio projects only mock-visible work and has no credentials or private fields',()=>{
 const c={...catalog.creators.find(x=>x.id==='demo-science'),privateContact:'PRIVATE_AUTHOR',qualification:'PRIVATE_AUTHOR'};
 const p=creatorPortfolio(c,demoProjection(apps,book));assert.equal(p.count,1);assert.equal(p.verifiedIdentity,false);assert.equal(p.publicationApproved,false);assert.deepEqual(p.externalLinks,[]);
 const q=creatorPortfolio(c,demoProjection(apps,{...book,'demo-review-lab':approved}));assert.equal(q.count,2);
 const r=creatorPortfolio(c,demoProjection(apps,{...book,'demo-review-lab':stop}));assert.equal(r.count,1);
 assert.ok(!r.goals.includes('観察の順序を考える'));assert.ok(!JSON.stringify(r).includes('PRIVATE_AUTHOR'));
 assert.equal(creatorPortfolio({...c,displayName:'実在作者'},demoProjection(apps,book)),null);
});
test('static author and discovery pages contain portfolio and reflect suspension',()=>{
 const path='authors/demo-science/index.html';
 for(const x of [base,published,stopped]){const h=x.files.get(path);assert.match(h,/教科別の制作テーマ/);assert.match(h,/学習成果は未取得/);assert.match(h,/本人確認・資格/);assert.match(x.files.get('index.html'),/教材をつくる先生から探す/);}
 assert.match(published.files.get(path),/2作品/);assert.match(stopped.files.get(path),/1作品/);
 assert.doesNotMatch(stopped.files.get(path),/観察の順序を考える/);
 const noTeacher=buildStaticPreview(catalog,{...book,'demo-timer':reviewMove(book['demo-timer'],'suspend')});
 assert.doesNotMatch(noTeacher.files.get('index.html'),/ひかり先生/);
});

test('static SEO audit passes all fictional scenarios and includes a reachable intent for every page',()=>{
 for(const b of [base,candidate,published,stopped]){
  const a=auditSeoPreview(b.files);assert.equal(a.passed,true,JSON.stringify(a.issues));assert.equal(a.summary.pages,b.pages.length);assert.equal(a.summary.reachablePages,a.summary.pages);assert.equal(a.summary.intentPages,a.summary.pages);
  assert.equal(a.indexingEnabled,false);assert.equal(a.rankingMeasured,false);assert.equal(a.publicationApproved,false);
 }
 const plan=JSON.parse(base.files.get('search-intents.json'));
 assert.equal(plan.searchDemandVerified,false);assert.equal(plan.items.find(x=>x.path==='units/e5/science/dissolve/index.html').queries[0],'小学5年 理科 物の溶け方 教材');
 assert.ok(!plan.items.some(x=>x.kind==='unit'&&x.path.includes('timer')));
 assert.doesNotMatch(stopped.files.get('search-intents.json'),/demo-review-lab|水の観察カード/);
 assert.match(published.files.get('search-intents.json'),/demo-review-lab/);
});
test('SEO audit detects metadata, broken links and indexing mistakes',()=>{
 const broken=new Map(base.files),path='apps/demo-times/index.html';
 const h=broken.get(path);
 broken.set(path,h.replace('noindex,nofollow,noarchive','index,follow').replace('href="../../index.html"','href="../../missing/index.html"').replace('<title>','<title>改変'));
 const a=auditSeoPreview(broken);assert.equal(a.passed,false);
 for(const code of ['page-index-safety','unresolved-link','title-mismatch'])assert.ok(a.issues.some(x=>x.code===code),code);
});
test('SEO audit catches duplicate descriptions and absent intent plans',()=>{
 const broken=new Map(base.files),one='authors/demo-science/index.html',two='authors/demo-math/index.html';
 const d=broken.get(one).match(/<meta name="description" content="([^"]+)">/)[1];
 broken.set(two,broken.get(two).replace(/(<meta name="description" content=")[^"]+(">)/,(_,l,r)=>l+d+r));
 broken.delete('search-intents.json');const a=auditSeoPreview(broken);
 assert.ok(a.issues.some(x=>x.code==='duplicate-description'));assert.ok(a.issues.some(x=>x.code==='intent-safety'));assert.ok(a.issues.some(x=>x.code==='intent-missing'));
});
test('SEO audit detects an unreachable generated page and a competing intent',()=>{
 const broken=new Map(base.files),p='authors/demo-math/index.html';
 for(const [key,html] of broken)if(key.endsWith('.html')&&key!==p)broken.set(key,html.replace(/<a\b[^>]*href="(?:\.\.\/)*authors\/demo-math\/index\.html"[^>]*>[\s\S]*?<\/a>/g,'<span>架空の作者</span>'));
 const plan=JSON.parse(broken.get('search-intents.json'));plan.items[1].queries=[plan.items[0].queries[0]];broken.set('search-intents.json',JSON.stringify(plan));
 const a=auditSeoPreview(broken);assert.ok(a.issues.some(x=>x.code==='unreachable-from-home'&&x.path===p));assert.ok(a.issues.some(x=>x.code==='intent-overlap'));
});
