import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {mockVisible} from './demo-review.mjs';
import {verifyDemoImageManifest} from './verify-demo-media.mjs';

const REPLACEMENT='const DEMO_MEDIA_ENTRIES=[],DEMO_MEDIA_VERIFIED=new Set();';
export function buildMediaPlan(root,apps,book,manifest){
 if(!Array.isArray(manifest)||manifest.length>40)throw Error('invalid manifest');
 const groups=new Map(),rejected=[],accepted=[];
 for(const [index,x] of manifest.entries()){
  const a=apps.find(a=>a.appId===x?.appId);
  if(!a||!mockVisible(a,book)||x.revision!==book[a.appId].revision){rejected.push({index,reason:'not-visible-or-revision'});continue;}
  if(!groups.has(a.appId))groups.set(a.appId,[]);
  groups.get(a.appId).push({index,x});
 }
 for(const [id,group] of groups){
  const a=apps.find(a=>a.appId===id),revision=book[id].revision;
  const result=verifyDemoImageManifest(root,a,revision,group.map(v=>v.x));
  accepted.push(...result.accepted);
  rejected.push(...result.rejected.map(r=>({...r,index:group[r.index]?.index??-1})));
 }
 return {entries:accepted,paths:[...new Set(accepted.map(x=>x.path))],rejected};
}
function literal(v){return JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');}
export function injectMediaPlan(html,plan){
 if(typeof html!=='string'||html.split(REPLACEMENT).length!==2||!html.includes('noindex,nofollow,noarchive')||plan.rejected.length)throw Error('unsafe or invalid demo bundle');
 return html.replace(REPLACEMENT,()=> 'const DEMO_MEDIA_ENTRIES='+literal(plan.entries)+',DEMO_MEDIA_VERIFIED=new Set('+literal(plan.paths)+');');
}
export function writeMediaBundle({sourceRoot,outputRoot,html,apps,book,manifest}){
 const source=fs.realpathSync(sourceRoot),out=fs.realpathSync(outputRoot);
 if(source===out||out.startsWith(source+path.sep)||source.startsWith(out+path.sep)||fs.lstatSync(outputRoot).isSymbolicLink()||!fs.statSync(out).isDirectory()||fs.readdirSync(out).length!==0)throw Error('output must be a separate empty directory');
 const plan=buildMediaPlan(source,apps,book,manifest);
 if(plan.rejected.length)throw Error('manifest rejected: '+JSON.stringify(plan.rejected));
 const body=injectMediaPlan(html,plan),payload=new Map();
 for(const entry of plan.entries){
  const file=path.join(source,entry.path),bytes=fs.readFileSync(file);
  if(bytes.length>8*1024*1024||createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('image changed after verification');
  payload.set(entry.path,bytes);
 }
 for(const [relative,bytes] of payload){
  const dest=path.join(out,relative);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes,{flag:'wx'});
 }
 fs.writeFileSync(path.join(out,'index.html'),body,{encoding:'utf8',flag:'wx'});
 fs.writeFileSync(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /\n',{flag:'wx'});
 return {entries:plan.entries.length,images:payload.size,html:path.join(out,'index.html')};
}
