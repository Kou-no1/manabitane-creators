// Local-only fictional journal storage. No production identities, files or deployment.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import {createPilotLedger} from './pilot-ledger.mjs';
const MODE='manabitane-creators-fictional-ledger',LIMIT=2*1024*1024;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function assert(condition,message){if(!condition)throw Error(message);}
function exact(x,keys){return x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));}
function encode(catalog,events){
 const payload={mode:MODE,schema:1,catalogDigest:hash(catalog),events};
 return JSON.stringify({...payload,digest:hash(payload)})+'\n';
}
function validate(catalog,raw){
 let x;try{x=JSON.parse(raw);}catch{throw Error('invalid checkpoint JSON');}
 assert(exact(x,['mode','schema','catalogDigest','events','digest'])&&x.mode===MODE&&x.schema===1&&x.catalogDigest===hash(catalog)&&Array.isArray(x.events)&&x.events.length<=2000,'invalid checkpoint schema/catalog');
 const {digest,...payload}=x;
 assert(typeof digest==='string'&&hash(payload)===digest,'checkpoint checksum mismatch');
 // Reconstruct through the same role/version/action validators; no arbitrary stored record is trusted.
 createPilotLedger(catalog,{replay:x.events});
 return structuredClone(x.events);
}
function actualDirectory(dir){
 const stat=fs.lstatSync(dir);assert(stat.isDirectory()&&!stat.isSymbolicLink(),'unsafe directory');
 return fs.realpathSync(dir);
}
function readCheckpoint(dir,name,catalog){
 const file=path.join(dir,name),s=fs.lstatSync(file);
 assert(s.isFile()&&!s.isSymbolicLink()&&s.size>0&&s.size<=LIMIT,'unsafe checkpoint file');
 return validate(catalog,fs.readFileSync(file,'utf8'));
}
function dirsync(dir){
 // On Windows a directory fsync is not supported by Node; the file fsync still occurs.
 if(process.platform==='win32')return;
 const fd=fs.openSync(dir,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
}
function atomicFile(dir,name,content){
 assert(Buffer.byteLength(content,'utf8')<=LIMIT,'checkpoint exceeds limit');
 const dest=path.join(dir,name);
 if(fs.existsSync(dest)){const s=fs.lstatSync(dest);assert(s.isFile()&&!s.isSymbolicLink(),'unsafe checkpoint destination');}
 const tmp=path.join(dir,'.write-'+randomBytes(12).toString('hex')+'.tmp');
 let fd=null;
 try{
  fd=fs.openSync(tmp,'wx',0o600);fs.writeFileSync(fd,content,'utf8');fs.fsyncSync(fd);fs.closeSync(fd);fd=null;
  fs.renameSync(tmp,dest);dirsync(dir);
 }finally{if(fd!==null)fs.closeSync(fd);if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
}
function lockDirectory(dir){
 const lock=path.join(dir,'.lock');
 fs.mkdirSync(lock,{mode:0o700});
 let closed=false;
 return ()=>{if(!closed){closed=true;fs.rmdirSync(lock);}};
}
function samePrefix(old,next){return old.length<=next.length&&old.every((x,i)=>JSON.stringify(x)===JSON.stringify(next[i]));}
export function openPilotStore(directory,catalog,{initialEvents=null}={}){
 // Only newly-created directories may be seeded, so a deleted/corrupt latest file never silently resets.
 let created=false;
 try{fs.mkdirSync(directory,{mode:0o700});created=true;}catch(e){if(e.code!=='EEXIST')throw e;}
 const dir=actualDirectory(directory),unlock=lockDirectory(dir);
 let closed=false,failed=false,events;
 try{
  if(created){
   events=initialEvents===null?[]:structuredClone(initialEvents);
   createPilotLedger(catalog,{replay:events});
   if(events.length)atomicFile(dir,'backup.json',encode(catalog,events));
   atomicFile(dir,'current.json',encode(catalog,events));
  }else{
   assert(initialEvents===null,'cannot seed an existing store');
   events=readCheckpoint(dir,'current.json',catalog);
   // The previous generation may be equal if an interrupted commit stopped before replacing current.
   if(fs.existsSync(path.join(dir,'backup.json'))){
    const prev=readCheckpoint(dir,'backup.json',catalog);
    assert(samePrefix(prev,events)&&events.length-prev.length<=1,'checkpoint generations disagree');
   }else assert(events.length===0,'previous checkpoint missing');
  }
 }catch(e){unlock();throw e;}
 return {
  directory:dir,restored:!created||initialEvents!==null,events:()=>structuredClone(events),
  persist(next){
   assert(!closed&&!failed,'store closed or failed');
   try{
    assert(Array.isArray(next)&&next.length===events.length+1&&samePrefix(events,next),'non-append journal');
    createPilotLedger(catalog,{replay:next});
    const current=readCheckpoint(dir,'current.json',catalog);
    assert(current.length===events.length&&samePrefix(events,current),'on-disk checkpoint changed');
    atomicFile(dir,'backup.json',encode(catalog,events));
    atomicFile(dir,'current.json',encode(catalog,next));
    events=structuredClone(next);
   }catch(e){failed=true;throw e;}
  },
  close(){if(!closed){closed=true;unlock();}}
 };
}
export function readPreviousBackup(directory,catalog){
 const dir=actualDirectory(directory),unlock=lockDirectory(dir);
 try{return readCheckpoint(dir,'backup.json',catalog);}finally{unlock();}
}
export function createStoredPilotLedger(catalog,store){
 const ledger=createPilotLedger(catalog,{replay:store.events(),persist:events=>store.persist(events)});
 if(store.restored){
  // Even a valid old backup may predate a suspension. Never resume Creator publication automatically.
  const approver=ledger.tokens['mock-approver'],reviewer=ledger.tokens['mock-reviewer'];
  for(const row of ledger.myWorks(approver)){
   if(row.status==='published')ledger.move(approver,row.appId,{action:'suspend',expectedVersion:row.version});
   else if(row.status==='approved_candidate')ledger.move(reviewer,row.appId,{action:'start',expectedVersion:row.version});
  }
 }
 return ledger;
}
