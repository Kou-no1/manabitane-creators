import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makePendingFixture,initReviewBook,reviewMove,reviewCheck,GATES,demoProjection} from '../src/demo-review.mjs';
import {buildStaticPreview} from '../src/static-preview.mjs';
import {editorialGuide,unitGroups} from '../src/static-editorial.mjs';
const catalog=JSON.parse(readFileSync(new URL('../demo/index.html',import.meta.url),'utf8').match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const p=makePendingFixture(catalog),apps=[...catalog.items,p],book=initReviewBook(apps,p.appId);
const build=b=>buildStaticPreview(catalog,b),base=build(book),groups=unitGroups(demoProjection(apps,book));
const unit=(grade,subject,id)=>'units/'+grade+'/'+subject+'/'+id+'/index.html';
test('all ten initial works have original editorial learning suggestions',()=>{
 for(const a of catalog.items){const g=editorialGuide(a);assert.ok(g?.question&&g.prompts.length===3&&g.follow);assert.equal(g.officiallyAligned,false);}
});
test('unknown or nonfictional app cannot acquire an editorial guide',()=>{
 assert.equal(editorialGuide({appId:'demo-times',contentSource:'real'}),null);
 assert.equal(editorialGuide({appId:'demo-other',contentSource:'fictional-demo'}),null);
});
test('unit page count follows exact triples',()=>{
 assert.equal(groups.length,11);assert.equal(base.counts.unit,11);assert.ok(base.files.has(unit('e2','math','mul')));assert.ok(base.files.has(unit('e5','science','dissolve')));
});
test('same unit for two grades creates distinct pages',()=>{
 const e3=base.files.get(unit('e3','math','fraction')),e4=base.files.get(unit('e4','math','fraction'));assert.ok(e3.includes('小学3年・算数'));assert.ok(e4.includes('小学4年・算数'));assert.notEqual(e3,e4);
});
test('grade-free rows do not become grade-specific',()=>{
 assert.ok(!groups.some(g=>g.grade==='any'||g.subject==='総合'||g.subject==='授業支援'));assert.ok(!base.files.has(unit('e5','social','prefecture')));
});
test('grade and detail link to the exact unit',()=>{
 assert.ok(base.files.get('grades/e2/index.html').includes('../../'+unit('e2','math','mul')));
 assert.ok(base.files.get('apps/demo-times/index.html').includes('../../'+unit('e2','math','mul')));
});
test('unit page links to relevant works and not unrelated ones',()=>{
 const h=base.files.get(unit('e5','science','dissolve'));assert.ok(h.includes('../../../../apps/demo-water/index.html'));assert.ok(!h.includes('demo-maps'));assert.ok(!h.includes(p.slug));
});
test('approval adds second work to same unit and stop removes it',()=>{
 let r=reviewMove(book[p.appId],'submit');r=reviewMove(r,'start');for(const g of GATES)r=reviewCheck(r,g,true);r=reviewMove(r,'candidate');r=reviewMove(r,'publish',{explicit:true});
 const pub=build({...book,[p.appId]:r});assert.equal(pub.counts.unit,11);assert.ok(pub.files.get(unit('e5','science','dissolve')).includes(p.slug));
 const stopped=build({...book,[p.appId]:reviewMove(r,'suspend')});assert.ok(![...stopped.files.values()].join('\n').includes(p.slug));
});
test('empty unit removed, no stale backlink',()=>{
 const stopped=build({...book,'demo-times':reviewMove(book['demo-times'],'suspend')});assert.ok(!stopped.files.has(unit('e2','math','mul')));assert.ok(!stopped.files.get('grades/e2/index.html').includes(unit('e2','math','mul')));
});
test('unit pages have unique metadata, no indexing or external links',()=>{
 const pages=base.pages.filter(x=>x.kind==='unit');assert.equal(new Set(pages.map(x=>x.title)).size,pages.length);assert.equal(new Set(pages.map(x=>x.description)).size,pages.length);
 for(const p of pages){const html=base.files.get(p.path);assert.equal(p.indexable,false);assert.ok(html.includes('noindex,nofollow,noarchive'));assert.ok(!html.includes('rel="canonical"'));assert.ok(!/href="(?:https?:|\/\/)/.test(html));}
});
test('no raw or conflicting path injection',()=>{
 const item=catalog.items[0],bad={...item,alignments:[{...item.alignments[0],unitId:'../../evil'}]};assert.equal(unitGroups([bad]).length,0);
 assert.throws(()=>unitGroups([item,{...item,appId:'demo-other',alignments:[{...item.alignments[0],unitTitle:'conflict'}]}]),/conflicting/);
});
test('all generated internal links still resolve including nested unit pages',()=>{
 for(const [filename,h] of base.files){if(!filename.endsWith('.html'))continue;for(const m of h.matchAll(/href="([^"]+)"/g)){if(m[1].startsWith('#'))continue;const target=new URL(m[1],'https://preview.invalid/'+filename).pathname.slice(1);assert.ok(base.files.has(target),filename+' -> '+target);}}
});
