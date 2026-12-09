import * as fs from 'node:fs';
import path from 'node:path';
const OWNER='.preview-owner.json';
const TYPE='manabitane-creators-static-preview';
function stat(p){try{return fs.lstatSync(p)}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function owned(dir){
 const d=stat(dir),m=stat(path.join(dir,OWNER));
 if(!d?.isDirectory()||d.isSymbolicLink()||!m?.isFile()||m.isSymbolicLink())return false;
 try{const x=JSON.parse(fs.readFileSync(path.join(dir,OWNER),'utf8'));return x.type===TYPE&&x.version===1}catch{return false;}
}
export function replacePreview(root,files){
 if(!(files instanceof Map)||!files.has(OWNER))throw Error('preview marker missing');
 const marker=JSON.parse(files.get(OWNER));if(marker.type!==TYPE||marker.version!==1)throw Error('invalid preview marker');
 for(const [key,value] of files){if((key!==OWNER&&!/^([a-z0-9-]+\/)*[a-z0-9-]+\.[a-z0-9]+$/.test(key))||typeof value!=='string')throw Error('invalid preview path');}
 const base=path.resolve(root),dist=path.join(base,'dist'),target=path.join(dist,'static-preview'),lock=path.join(dist,'.static-preview-lock');
 if(!stat(base)?.isDirectory()||stat(base).isSymbolicLink())throw Error('invalid root');
 if(!stat(dist))fs.mkdirSync(dist);
 if(!stat(dist)?.isDirectory()||stat(dist).isSymbolicLink())throw Error('dist must be an actual directory');
 fs.mkdirSync(lock); // fail if an existing build holds the lock
 let staging=null,previousMoved=false,installed=false,keepStaging=false;
 try{
  if(stat(target)&&!owned(target))throw Error('refusing to replace unowned output');
  staging=fs.mkdtempSync(path.join(dist,'.preview-stage-'));
  const next=path.join(staging,'next'),prev=path.join(staging,'previous');fs.mkdirSync(next);
  for(const [key,value] of files){const p=path.join(next,key);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,value,{encoding:'utf8',flag:'wx'});}
  if(!owned(next))throw Error('new preview ownership check failed');
  if(stat(target)){if(!owned(target))throw Error('output changed during build');fs.renameSync(target,prev);previousMoved=true;}
  try{fs.renameSync(next,target);installed=true;}
  catch(e){if(previousMoved){try{fs.renameSync(prev,target);previousMoved=false;}catch{keepStaging=true;throw Error('rollback failed; preserve staging and restore manually');}}throw e;}
  return {directory:target,count:files.size};
 }finally{
  try{if(staging&&!keepStaging&&(installed||!previousMoved))fs.rmSync(staging,{recursive:true,force:true});}
  finally{fs.rmdirSync(lock);}
 }
}
