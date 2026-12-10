import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildIntroCard} from '../src/intro-card-design.mjs';
const catalog=JSON.parse(readFileSync(new URL('../demo/index.html',import.meta.url),'utf8').match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
test('all ten fictional works get editorial cards with distinct titles and declared goals',()=>{
 const cards=catalog.items.map(buildIntroCard);
 assert.equal(cards.length,10);assert.equal(new Set(cards.map(x=>x.html)).size,10);
 for(const [i,c] of cards.entries()){
  assert.equal(c.width,1200);assert.equal(c.height,630);assert.ok(c.alt.includes('架空の説明カード'));
  assert.match(c.html,/実アプリの画面・操作・実績ではありません/);assert.match(c.html,/noindex,nofollow,noarchive/);
  assert.ok(c.html.includes(catalog.items[i].title));assert.ok(c.html.includes(catalog.items[i].learningGoals[0]));
  assert.equal((c.html.match(/class="step"/g)||[]).length,3);assert.doesNotMatch(c.html,/<script|https?:\/\//);
 }
});
test('real and unsupported inputs rejected; text escaped',()=>{
 const a=catalog.items[0];assert.throws(()=>buildIntroCard({...a,contentSource:'real'}));assert.throws(()=>buildIntroCard({...a,previewKind:'constructor'}));
 const b=buildIntroCard({...a,title:'<script>架空</script>'});assert.doesNotMatch(b.html,/<script>/);assert.match(b.html,/&lt;script&gt;/);
 assert.throws(()=>buildIntroCard({...a,steps:['one']}));
});
