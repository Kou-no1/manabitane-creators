import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {initReviewBook,reviewMove} from '../src/demo-review.mjs';
import {buildMediaPlan,injectMediaPlan,writeMediaBundle} from '../src/media-bundle.mjs';
const a={appId:'demo-fixture',slug:'demo-fixture',ownerType:'creator',creatorId:'demo-author',contentSource:'fictional-demo',url:'https://demo-fixture.example.invalid/'};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jY1sAAAAASUVORK5CYII=','base64');
const rel='media/demo-fixture/v1/card.png';
const item={appId:a.appId,revision:1,mode:'fictional-demo',status:'mock-approved',slot:'card',path:rel,sha256:createHash('sha256').update(png).digest('hex'),width:1,height:1,alt:'架空の紹介用画像'};
const html='<html><meta name="robots" content="noindex,nofollow,noarchive"><script>const DEMO_MEDIA_ENTRIES=[],DEMO_MEDIA_VERIFIED=new Set();</script></html>';
function fixture(run){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'creators-bundle-test-'));
 try{
  const source=path.join(root,'source'),output=path.join(root,'output');
  fs.mkdirSync(path.join(source,path.dirname(rel)),{recursive:true});fs.mkdirSync(output);
  fs.writeFileSync(path.join(source,rel),png);
  const book=initReviewBook([a],'demo-not-pending');
  const args={sourceRoot:source,outputRoot:output,html,apps:[a],book,manifest:[item]};
  return run(args);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
}
test('verified file and manifest reach independent bundle',()=>fixture(args=>{
 const r=writeMediaBundle(args);assert.equal(r.entries,1);assert.equal(r.images,1);assert.ok(fs.readFileSync(r.html,'utf8').includes(rel));assert.deepEqual(fs.readFileSync(path.join(args.outputRoot,rel)),png);
}));
test('same image shared by two slots',()=>fixture(args=>{
 const r=writeMediaBundle({...args,manifest:[item,{...item,slot:'detail'}]});assert.equal(r.entries,2);assert.equal(r.images,1);
}));
test('stopped work rejected before any output',()=>fixture(args=>{
 args.book[a.appId]=reviewMove(args.book[a.appId],'suspend');assert.throws(()=>writeMediaBundle(args),/not-visible-or-revision/);assert.deepEqual(fs.readdirSync(args.outputRoot),[]);
}));
test('revision mismatch rejects',()=>fixture(args=>{
 assert.equal(buildMediaPlan(args.sourceRoot,[a],args.book,[{...item,revision:2}]).rejected[0].reason,'not-visible-or-revision');
}));
test('wrong hash blocks build',()=>fixture(args=>{
 assert.throws(()=>writeMediaBundle({...args,manifest:[{...item,sha256:'0'.repeat(64)}]}),/hash-mismatch/);assert.deepEqual(fs.readdirSync(args.outputRoot),[]);
}));
test('unknown app blocks build',()=>fixture(args=>assert.throws(()=>writeMediaBundle({...args,manifest:[{...item,appId:'demo-other'}]}),/not-visible-or-revision/)));
test('rejected entry blocks mixed manifest',()=>fixture(args=>assert.throws(()=>writeMediaBundle({...args,manifest:[item,{...item,slot:'clip'}]}),/video-not-verified/)));
test('occupied output preserved',()=>fixture(args=>{
 const marker=path.join(args.outputRoot,'keep.txt');fs.writeFileSync(marker,'keep');assert.throws(()=>writeMediaBundle(args),/empty directory/);assert.equal(fs.readFileSync(marker,'utf8'),'keep');
}));
test('source output overlap rejected',()=>fixture(args=>assert.throws(()=>writeMediaBundle({...args,outputRoot:args.sourceRoot}),/empty directory/)));
test('script close safely escaped in manifest',()=>fixture(args=>{
 const r=writeMediaBundle({...args,manifest:[{...item,alt:'架空 </script><script>bad</script>'}]});
 const out=fs.readFileSync(r.html,'utf8');assert.ok(!out.includes('</script><script>bad'));assert.ok(out.includes('\\u003c/script>'));
}));
test('noindex mandatory',()=>assert.throws(()=>injectMediaPlan(html.replace('noindex,nofollow,noarchive','index'),{entries:[],paths:[],rejected:[]})));
test('single exact marker mandatory',()=>assert.throws(()=>injectMediaPlan(html+html,{entries:[],paths:[],rejected:[]})));
