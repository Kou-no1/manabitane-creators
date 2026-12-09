// Development-only file verification for fictional introduction image assets.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {selectDemoMedia} from './landing-and-media.mjs';
const MAX_BYTES=8*1024*1024;
const SOF=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
function dimensions(buf,ext){
 if(ext==='png'){
  if(buf.length<45||!buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||buf.readUInt32BE(8)!==13||buf.toString('ascii',12,16)!=='IHDR')return null;
  // Require complete bounded chunks and image-data/end markers; this is not pixel decoding.
  let off=8,idat=false,end=false;
  while(off+12<=buf.length){
   const n=buf.readUInt32BE(off),tag=buf.toString('ascii',off+4,off+8);
   if(n>buf.length-off-12)return null;
   if(tag==='IDAT'&&n>0)idat=true;
   off+=12+n;
   if(tag==='IEND'){end=n===0&&off===buf.length;break;}
  }
  if(!idat||!end)return null;
  return [buf.readUInt32BE(16),buf.readUInt32BE(20)];
 }
 if(ext==='jpg'){
  if(buf.length<16||buf[0]!==0xff||buf[1]!==0xd8||buf[buf.length-2]!==0xff||buf[buf.length-1]!==0xd9)return null;
  let off=2,result=null;
  while(off+3<buf.length){
   if(buf[off++]!==0xff)return null;
   while(off<buf.length&&buf[off]===0xff)off++;
   const marker=buf[off++];
   if(marker===0xda)return result;
   if(marker===0xd9)return null;
   if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
   if(off+2>buf.length)return null;
   const len=buf.readUInt16BE(off);
   if(len<2||off+len>buf.length)return null;
   if(SOF.has(marker)){
    if(len<8)return null;
    result=[buf.readUInt16BE(off+5),buf.readUInt16BE(off+3)];
   }
   off+=len;
  }
  return null;
 }
 if(ext==='webp'){
  if(buf.length<26||buf.toString('ascii',0,4)!=='RIFF'||buf.toString('ascii',8,12)!=='WEBP'||buf.readUInt32LE(4)+8!==buf.length)return null;
  let off=12,canvas=null,picture=null;
  while(off+8<=buf.length){
   const tag=buf.toString('ascii',off,off+4),n=buf.readUInt32LE(off+4),p=off+8;
   if(n>buf.length-p||p+n+(n%2)>buf.length)return null;
   if(tag==='ANIM'||tag==='ANMF')return null; // still-image slots only
   if(tag==='VP8X'&&n===10){
    if(buf[p]&2)return null;
    canvas=[1+buf.readUIntLE(p+4,3),1+buf.readUIntLE(p+7,3)];
   }
   if(tag==='VP8L'&&n>=5&&buf[p]===0x2f){
    const v=buf.readUInt32LE(p+1);
    picture=[1+(v&0x3fff),1+((v>>>14)&0x3fff)];
   }
   if(tag==='VP8 '&&n>=10&&buf[p+3]===0x9d&&buf[p+4]===0x01&&buf[p+5]===0x2a)
    picture=[buf.readUInt16LE(p+6)&0x3fff,buf.readUInt16LE(p+8)&0x3fff];
   off=p+n+(n%2);
  }
  if(off!==buf.length||!picture)return null;
  if(canvas&&(canvas[0]!==picture[0]||canvas[1]!==picture[1]))return null;
  return canvas||picture;
 }
 return null;
}
function checkedRead(root,relative){
 // selectDemoMedia already checks the precise path; enforce a second containment check.
 if(!/^media\/demo-[a-z0-9-]{1,64}\/v[1-9][0-9]*\/[a-z0-9-]+\.(png|jpg|webp)$/.test(relative))throw Error('path');
 const base=fs.realpathSync(root),parts=relative.split('/');
 let candidate=base;
 for(let i=0;i<parts.length;i++){
  candidate=path.join(candidate,parts[i]);
  const stat=fs.lstatSync(candidate);
  if(stat.isSymbolicLink()||(i<parts.length-1?!stat.isDirectory():!stat.isFile()))throw Error('path');
 }
 const real=fs.realpathSync(candidate);
 if(!real.startsWith(base+path.sep))throw Error('path');
 const stat=fs.statSync(real);
 if(stat.size<1||stat.size>MAX_BYTES)throw Error('size');
 const data=fs.readFileSync(real);
 if(data.length!==stat.size||data.length>MAX_BYTES)throw Error('size');
 return data;
}
export function verifyDemoImageManifest(root,app,revision,entries){
 const accepted=[],rejected=[];
 if(!Array.isArray(entries))return {accepted,rejected:[{reason:'invalid-manifest'}],verifiedPaths:new Set()};
 for(const [index,x] of entries.entries()){
  if(x?.slot==='clip'){rejected.push({index,reason:'video-not-verified'});continue;}
  const possible=selectDemoMedia(app,revision,[x],new Set([x?.path]));
  if(possible.length!==1){rejected.push({index,reason:'invalid-metadata'});continue;}
  const m=possible[0];
  if(accepted.some(a=>a.slot===m.slot)){rejected.push({index,reason:'duplicate-slot'});continue;}
  let data;
  try{data=checkedRead(root,m.path);}catch(e){rejected.push({index,reason:e?.message==='size'?'size-limit':'missing-or-unsafe-file'});continue;}
  if(createHash('sha256').update(data).digest('hex')!==m.sha256){rejected.push({index,reason:'hash-mismatch'});continue;}
  const ext=m.path.split('.').at(-1),size=dimensions(data,ext);
  if(!size||size[0]!==m.width||size[1]!==m.height){rejected.push({index,reason:'image-format-or-dimensions'});continue;}
  accepted.push(Object.freeze({...m,appId:app.appId,revision,mode:'fictional-demo',status:'mock-approved'}));
 }
 return {accepted:Object.freeze(accepted),rejected,verifiedPaths:new Set(accepted.map(x=>x.path))};
}
