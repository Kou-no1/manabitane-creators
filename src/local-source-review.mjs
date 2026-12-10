// Compare recorded source blobs with a locally collected HEAD tree observation.
// The observation is evidence supplied by an operator, not an authenticated GitHub response.
import {buildLocalReviewHandoffs} from './local-review-handoff.mjs';
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const hex=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const key=(r,p)=>JSON.stringify([r,p]);
const STATUSES=['matching','changed','not-in-observed-tree','unobserved','conflicting-evidence'];
function validateObservation(observation,blob,expected){
 if(!exact(observation,['schema','mode','catalogBlob','observedOn','sourceRef','repositories'])||observation.schema!==1||observation.mode!=='local-source-observation'||!hex(observation.catalogBlob)||!validDate(observation.observedOn)||observation.sourceRef!=='HEAD'||!Array.isArray(observation.repositories))throw Error('invalid source observation');
 if(observation.catalogBlob!==blob)throw Error('observation catalog changed');
 const allowed=new Set([...expected.values()].map(s=>s.repository)), repos=new Set(), seen=new Map();
 for(const r of observation.repositories){
  if(!exact(r,['repository','treeSha','truncated','files'])||!allowed.has(r.repository)||repos.has(r.repository)||!hex(r.treeSha)||typeof r.truncated!=='boolean'||!Array.isArray(r.files))throw Error('invalid or duplicate repository observation');
  repos.add(r.repository);
  for(const f of r.files){
   if(!exact(f,['path','blobSha'])||typeof f.path!=='string'||!(f.blobSha===null||hex(f.blobSha)))throw Error('invalid file observation');
   const k=key(r.repository,f.path);
   if(!expected.has(k)||seen.has(k))throw Error('unknown or duplicate file observation');
   seen.set(k,{blobSha:f.blobSha,treeSha:r.treeSha,truncated:r.truncated});
  }
 }
 return seen;
}
function compare(expected,seen){
 const rows=[];
 for(const [k,e] of expected){
  const o=seen.get(k),expectedBlobs=[...e.blobs].sort();
  const status=expectedBlobs.length>1?'conflicting-evidence':!o?'unobserved':o.blobSha===null?(o.truncated?'unobserved':'not-in-observed-tree'):o.blobSha===expectedBlobs[0]?'matching':'changed';
  rows.push({repository:e.repository,path:e.path,expectedBlobs,observedBlob:o?.blobSha??null,observedTree:o?.treeSha??null,status});
 }
 return rows;
}
export function buildLocalSourceReview(catalog,evidence,blob,observation){
 const handoff=buildLocalReviewHandoffs(catalog,evidence,blob),expected=new Map();
 for(const w of handoff.works)for(const s of w.sources){
  const k=key(s.repository,s.path);
  if(!expected.has(k))expected.set(k,{repository:s.repository,path:s.path,blobs:new Set()});
  expected.get(k).blobs.add(s.blobSha);
 }
 const seen=validateObservation(observation,blob,expected),files=compare(expected,seen),byPath=new Map(files.map(f=>[key(f.repository,f.path),f]));
 const works=handoff.works.map(w=>{
  const unitRows=w.units.map(u=>{
   const refs=u.sources.map(s=>({repository:s.repository,path:s.path,expectedBlob:s.blobSha,status:byPath.get(key(s.repository,s.path)).status}));
   return {grade:u.grade,subject:u.subject,unitId:u.unitId,unitTitle:u.unitTitle,reviewFlags:u.flags,remaining:u.remaining,refs,reinspectionRequired:refs.some(r=>r.status!=='matching'),findingsResolved:false};
  });
  const refs=[...new Set(w.sources.map(s=>key(s.repository,s.path)))].map(k=>byPath.get(k));
  const changed=refs.some(f=>['changed','not-in-observed-tree','conflicting-evidence'].includes(f.status));
  const incomplete=refs.some(f=>f.status==='unobserved');
  const status=changed?'reinspection-required':incomplete?'observation-incomplete':'matching-references';
  return {appId:w.appId,title:w.title,priority:w.priority,sourceStatus:status,reviewFlags:w.reviewFlags,originalHold:w.captureBlocked,
   captureBlocked:w.captureBlocked||status!=='matching-references',captureAuthorized:false,findingsResolved:false,publicationApproved:false,officiallyAligned:false,launchEnabled:false,units:unitRows};
 });
 const tally=Object.fromEntries(STATUSES.map(s=>[s,files.filter(f=>f.status===s).length]));
 return {mode:'local-source-review',catalogBlob:blob,observedOn:observation.observedOn,sourceRef:'HEAD',observationTrust:'operator-supplied',scope:'recorded-source-paths-only',summary:{
  documentedWorks:works.length,documentedMappings:handoff.summary.documentedMappings,sourceFiles:files.length,fileStatuses:tally,
  matchingWorks:works.filter(w=>w.sourceStatus==='matching-references').length,reinspectionWorks:works.filter(w=>w.sourceStatus==='reinspection-required').length,incompleteWorks:works.filter(w=>w.sourceStatus==='observation-incomplete').length,
  correctionFirst:works.filter(w=>w.priority==='correction-first').length,captureBlocked:works.filter(w=>w.captureBlocked).length,findingsResolved:0,publicationApproved:0
 },files,works,sourceContentVerified:false,publicationReady:false};
}
