import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {replacePreview} from '../src/preview-writer.mjs';
const owner=JSON.stringify({type:'manabitane-creators-static-preview',version:1});
const payload=(extras={})=>new Map(Object.entries({'.preview-owner.json':owner,'index.html':'demo',...extras}));
function tmp(fn){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'creators-qa-'));try{return fn(dir)}finally{fs.rmSync(dir,{recursive:true,force:true})}}
test('first build writes all files',()=>tmp(dir=>{const r=replacePreview(dir,payload({'apps/demo-a/index.html':'A'}));assert.equal(r.count,3);assert.equal(fs.readFileSync(path.join(r.directory,'apps/demo-a/index.html'),'utf8'),'A');}));
test('rebuild removes stopped page and keeps siblings',()=>tmp(dir=>{const r=replacePreview(dir,payload({'apps/demo-a/index.html':'A'}));fs.writeFileSync(path.join(dir,'dist','keep.txt'),'keep');replacePreview(dir,payload());assert.equal(fs.existsSync(path.join(r.directory,'apps/demo-a/index.html')),false);assert.equal(fs.readFileSync(path.join(dir,'dist','keep.txt'),'utf8'),'keep');}));
test('unowned directory preserved',()=>tmp(dir=>{const p=path.join(dir,'dist/static-preview');fs.mkdirSync(p,{recursive:true});fs.writeFileSync(path.join(p,'keep.txt'),'keep');assert.throws(()=>replacePreview(dir,payload()),/unowned/);assert.equal(fs.readFileSync(path.join(p,'keep.txt'),'utf8'),'keep');}));
test('unowned file preserved',()=>tmp(dir=>{fs.mkdirSync(path.join(dir,'dist'));const p=path.join(dir,'dist/static-preview');fs.writeFileSync(p,'keep');assert.throws(()=>replacePreview(dir,payload()));assert.equal(fs.readFileSync(p,'utf8'),'keep');}));
test('reject dist symlink',()=>tmp(dir=>{const outside=path.join(dir,'elsewhere');fs.mkdirSync(outside);fs.symlinkSync(outside,path.join(dir,'dist'),'dir');assert.throws(()=>replacePreview(dir,payload()));assert.deepEqual(fs.readdirSync(outside),[]);}));
test('reject output symlink',()=>tmp(dir=>{const outside=path.join(dir,'elsewhere');fs.mkdirSync(outside);fs.writeFileSync(path.join(outside,'.preview-owner.json'),owner);fs.mkdirSync(path.join(dir,'dist'));fs.symlinkSync(outside,path.join(dir,'dist/static-preview'),'dir');assert.throws(()=>replacePreview(dir,payload()));assert.equal(fs.readFileSync(path.join(outside,'.preview-owner.json'),'utf8'),owner);}));
test('reject marker symlink',()=>tmp(dir=>{const p=path.join(dir,'dist/static-preview');fs.mkdirSync(p,{recursive:true});fs.writeFileSync(path.join(dir,'marker.json'),owner);fs.symlinkSync(path.join(dir,'marker.json'),path.join(p,'.preview-owner.json'));assert.throws(()=>replacePreview(dir,payload()));}));
test('reject traversal before write',()=>tmp(dir=>{assert.throws(()=>replacePreview(dir,payload({'../escape.txt':'bad'})),/invalid preview path/);assert.equal(fs.existsSync(path.join(dir,'dist')),false);}));
test('reject unknown owner marker',()=>tmp(dir=>{assert.throws(()=>replacePreview(dir,payload({'.preview-owner.json':'{}'})),/invalid preview marker/);}));
test('lock prevents concurrent write',()=>tmp(dir=>{const p=path.join(dir,'dist/.static-preview-lock');fs.mkdirSync(p,{recursive:true});assert.throws(()=>replacePreview(dir,payload()));assert.equal(fs.existsSync(p),true);}));
