import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GATES,makePendingFixture,initReviewBook,reviewMove,reviewCheck,mockVisible} from '../src/demo-review.mjs';
import {authorAnalytics,analyticsDraft} from '../src/author-analytics.mjs';
const catalog=JSON.parse(readFileSync(new URL('../demo/index.html',import.meta.url),'utf8').match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const pending=makePendingFixture(catalog),apps=[...catalog.items,pending],book=initReviewBook(apps,pending.appId);
const science=catalog.creators.find(c=>c.id==='demo-science'),math=catalog.creators.find(c=>c.id==='demo-math'),teacher=catalog.creators.find(c=>c.id==='demo-teacher');
const report=(c=science,period='7',b=book,role='teacher')=>authorAnalytics(c,apps,b,role,period,mockVisible);
test('aggregate counts and period nesting, no actual metrics or tracking',()=>{
 const a=report(),b=report(science,'30');
 assert.equal(a.rows.length,1);assert.equal(a.metrics.views,280);assert.equal(a.metrics.outboundClicks,84);assert.equal(a.metrics.rate,30);
 assert.equal(b.metrics.views,1020);assert.equal(b.metrics.outboundClicks,318);
 assert.equal(Object.values(a.metrics.channels).reduce((n,x)=>n+x,0),a.metrics.views);
 for(const k of Object.keys(a.metrics.channels))assert.ok(a.metrics.channels[k]<=b.metrics.channels[k]);
 assert.ok(Object.values(a.realMetrics).every(x=>x===null));assert.equal(a.collectionEnabled,false);assert.equal(a.authenticated,false);assert.equal(a.publicationApproved,false);
 assert.deepEqual(a,report());
});
test('only selected fictional owner and teacher role, not actual authorization',()=>{
 assert.deepEqual(report(math).rows.map(x=>x.appId),['demo-frac','demo-reading']);
 assert.equal(report(science,'7',book,'parent'),null);assert.equal(report(science,'7',book,'child'),null);
 assert.equal(report(science,'constructor'),null);
 assert.equal(report(catalog.creators.find(x=>x.id==='demo-original')),null);
 assert.equal(report({...science,displayName:'実在する先生'}),null);
});
test('unmeasured distinct from zero; suspended, revised and newly approved',()=>{
 assert.equal(report(teacher).metrics.outboundClicks,0);assert.equal(report(teacher).metrics.rate,0);
 const stopped={...book,'demo-water':reviewMove(book['demo-water'],'suspend')};const empty=report(science,'7',stopped);
 assert.equal(empty.visibleCount,0);assert.equal(empty.metrics.views,null);assert.equal(empty.metrics.rate,null);assert.deepEqual(empty.rows,[]);
 let r=reviewMove(book[pending.appId],'submit');r=reviewMove(r,'start');for(const g of GATES)r=reviewCheck(r,g,true);r=reviewMove(r,'candidate');r=reviewMove(r,'publish',{explicit:true});
 const next=report(science,'7',{...book,[pending.appId]:r});assert.equal(next.visibleCount,2);assert.equal(next.sampledCount,1);assert.equal(next.unsampledCount,1);assert.equal(next.rows.find(x=>x.appId===pending.appId).views,null);assert.equal(next.metrics.views,280);
 const revised={...book,'demo-water':{...book['demo-water'],revision:2,approval:{...book['demo-water'].approval,revision:2}}};
 assert.equal(report(science,'7',revised).metrics.views,null);
});
test('draft labeled fictional, absent raw identity and real data',()=>{
 const s=report();const draft=analyticsDraft(s);assert.match(draft,/架空の分析練習・実績ではない・未送信/);assert.match(draft,/実際の訪問・送客・学習成果はすべて未計測/);assert.equal(analyticsDraft({...s,publicationApproved:true}),null);
 assert.ok(!JSON.stringify(s).includes('example.invalid'));
});
