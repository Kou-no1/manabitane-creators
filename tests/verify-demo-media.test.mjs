import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {verifyDemoImageManifest} from '../src/verify-demo-media.mjs';
import {selectDemoMedia} from '../src/landing-and-media.mjs';
const app={appId:'demo-fixture',contentSource:'fictional-demo'};
// A small valid PNG fixture solely for testing file-level verification, not a display asset.
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jY1sAAAAASUVORK5CYII=','base64');
const sha=data=>createHash('sha256').update(data).digest('hex');
const relative='media/demo-fixture/v1/card.png';
const record={appId:app.appId,revision:1,mode:'fictional-demo',status:'mock-approved',slot:'card',path:relative,sha256:sha(png),width:1,height:1,alt:'架空の画像'};
function fixture(run){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'creators-media-qa-'));
 try{const file=path.join(root,relative);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,png);return run(root,file);}
 finally{fs.rmSync(root,{recursive:true,force:true});}
}
const check=(root,entries,rev=1)=>verifyDemoImageManifest(root,app,rev,entries);
test('verified PNG hash, format and declared dimensions',()=>fixture(root=>{
 const r=check(root,[record]);assert.equal(r.accepted.length,1);assert.equal(r.rejected.length,0);assert.ok(r.verifiedPaths.has(relative));assert.equal(selectDemoMedia(app,1,r.accepted,r.verifiedPaths).length,1);
}));
test('changed image is rejected',()=>fixture((root,file)=>{fs.appendFileSync(file,'x');assert.equal(check(root,[record]).rejected[0].reason,'hash-mismatch');}));
test('wrong digest rejected',()=>fixture(root=>assert.equal(check(root,[{...record,sha256:'f'.repeat(64)}]).rejected[0].reason,'hash-mismatch')));
test('wrong dimensions rejected',()=>fixture(root=>assert.equal(check(root,[{...record,width:2}]).rejected[0].reason,'image-format-or-dimensions')));
test('truncated image rejected even with matching digest',()=>fixture((root,file)=>{const b=png.subarray(0,33);fs.writeFileSync(file,b);assert.equal(check(root,[{...record,sha256:sha(b)}]).rejected[0].reason,'image-format-or-dimensions');}));
test('non-image rejected even with matching digest',()=>fixture((root,file)=>{const b=Buffer.from('not an image');fs.writeFileSync(file,b);assert.equal(check(root,[{...record,sha256:sha(b)}]).rejected[0].reason,'image-format-or-dimensions');}));
test('missing file rejected',()=>fixture((root,file)=>{fs.unlinkSync(file);assert.equal(check(root,[record]).rejected[0].reason,'missing-or-unsafe-file');}));
test('symbolic link rejected',()=>fixture((root,file)=>{const target=path.join(root,'target.png');fs.renameSync(file,target);fs.symlinkSync(target,file);assert.equal(check(root,[record]).rejected[0].reason,'missing-or-unsafe-file');}));
test('path traversal rejected',()=>fixture(root=>assert.equal(check(root,[{...record,path:'../card.png'}]).rejected[0].reason,'invalid-metadata')));
test('revision mismatch rejected',()=>fixture(root=>assert.equal(check(root,[record],2).rejected[0].reason,'invalid-metadata')));
test('duplicate slot rejected',()=>fixture(root=>{const r=check(root,[record,record]);assert.equal(r.accepted.length,1);assert.equal(r.rejected[0].reason,'duplicate-slot');}));
test('video is never marked verified by image verifier',()=>fixture(root=>assert.equal(check(root,[{...record,slot:'clip'}]).rejected[0].reason,'video-not-verified')));
test('missing alt text rejected',()=>fixture(root=>assert.equal(check(root,[{...record,alt:''}]).rejected[0].reason,'invalid-metadata')));
test('unknown manifest rejected',()=>fixture(root=>assert.equal(check(root,null).rejected[0].reason,'invalid-manifest')));
test('oversize file rejected before read',()=>fixture((root,file)=>{fs.truncateSync(file,8*1024*1024+1);assert.equal(check(root,[record]).rejected[0].reason,'size-limit');}));
