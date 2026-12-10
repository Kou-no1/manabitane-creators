import {reviewCurriculumCrosswalk} from './curriculum-crosswalk.mjs';
import {buildLocalReviewHandoffs,formatLocalReviewHandoff} from './local-review-handoff.mjs';
import {buildLocalSourceReview} from './local-source-review.mjs';
import {buildLocalIntroductionDrafts} from './local-introduction-drafts.mjs';
import {reviewStageEvidence} from './local-stage-review.mjs';
import {buildStageIntroductionDrafts,formatStageIntroductionDraft} from './stage-introduction-drafts.mjs';
export const PRIORITIES={'correction-first':'内容修正を優先','focused-review':'重点確認','standard-review':'標準確認'};
export const SOURCE_LABELS={'matching-references':'記録したファイル一致','reinspection-required':'根拠の再確認が必要','observation-incomplete':'根拠観測が不足'};
export const FILE_LABELS={matching:'一致',changed:'変更あり','not-in-observed-tree':'観測ツリーに存在しない',unobserved:'未観測','conflicting-evidence':'過去の根拠版が矛盾'};
export const MAX_FILE_BYTES=8*1024*1024;
export async function gitBlobHash(raw,subtle=globalThis.crypto?.subtle){
 if(!(raw instanceof Uint8Array)||raw.length>MAX_FILE_BYTES||!subtle)throw Error('invalid bytes or digest unavailable');
 const head=new TextEncoder().encode('blob '+raw.length+'\0'),bytes=new Uint8Array(head.length+raw.length);
 bytes.set(head);bytes.set(raw,head.length);
 return [...new Uint8Array(await subtle.digest('SHA-1',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export async function prepareWorkbench(rawCatalog,rawEvidence,rawObservation,subtle=globalThis.crypto?.subtle,rawStage=null){
 const parse=raw=>{if(!(raw instanceof Uint8Array)||raw.length===0||raw.length>MAX_FILE_BYTES)throw Error('invalid input size');return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));};
 const catalog=parse(rawCatalog),evidence=parse(rawEvidence),observation=parse(rawObservation),blob=await gitBlobHash(rawCatalog,subtle);
 const crosswalk=reviewCurriculumCrosswalk(catalog,evidence,blob),handoff=buildLocalReviewHandoffs(catalog,evidence,blob),review=buildLocalSourceReview(catalog,evidence,blob,observation);
 const stageInput=rawStage===null?{schema:1,mode:'local-stage-review',catalogBlob:blob,rows:[]}:parse(rawStage);
 const stage=reviewStageEvidence(catalog,stageInput,blob),stageDraft=buildStageIntroductionDrafts(catalog,stageInput,blob);
 stage.rows=stage.rows.map(w=>({...w,introduction:stageDraft.works.find(x=>x.appId===w.appId),handoff:formatStageIntroductionDraft(stageDraft,w.appId)}));
 const stageIds=new Set(stage.rows.map(x=>x.appId));
 const unreviewed=crosswalk.pending.filter(x=>!stageIds.has(x.appId));
 const drafts=new Map(buildLocalIntroductionDrafts(catalog,evidence,blob).works.map(w=>[w.appId,w]));
 const work=review.works.map(w=>{
  const h=handoff.works.find(x=>x.appId===w.appId),draft=drafts.get(w.appId);
  // The authoritative source-review hold may be stricter than the editorial draft.
  // Always keep authorizations false, including when all recorded sources match.
  const introduction={...draft,media:{...draft.media,captureBlocked:w.captureBlocked||draft.media.captureBlocked,next:w.captureBlocked?'根拠・修正事項を再確認するまで撮影保留。':draft.media.next},sourceStatus:w.sourceStatus,captureAuthorized:false,publicationApproved:false,launchEnabled:false};
  return {...w,reasons:h.reasons,unreviewedPairs:h.unreviewedPairs,introduction,handoff:formatLocalReviewHandoff(handoff,w.appId)};
 });
 const rank=w=>w.priority==='correction-first'?0:w.sourceStatus!=='matching-references'?1:w.captureBlocked?2:w.priority==='focused-review'?3:4;
 work.sort((a,b)=>rank(a)-rank(b)||a.appId.localeCompare(b.appId,'en'));
 return {mode:'local-review-workbench',catalogBlob:blob,observedOn:review.observedOn,summary:{...review.summary,eligible:crosswalk.summary.eligible,held:crosswalk.summary.held,unitReviewTotal:crosswalk.summary.unitReviewTotal,remainingWithoutEvidence:crosswalk.summary.remainingWithoutEvidence,purposeFirst:crosswalk.summary.purposeFirst,stageCaptureBlocked:stageDraft.summary.captureBlocked,documentedStageWorks:stage.summary.documentedStageWorks,eligibleStageWorks:stage.summary.eligibleStageWorks,documentedAnyWorks:work.length+stage.rows.length,unreviewedWorks:unreviewed.length},works:work,pending:crosswalk.pending,unreviewed,purposeFirst:crosswalk.purposeFirst,stage,files:review.files,publicationReady:false};
}
export function filterWorkbench(data,{priority='all',source='all',query=''}={}){
 if(!data||data.mode!=='local-review-workbench')return [];
 if(!['all',...Object.keys(PRIORITIES)].includes(priority)||!['all',...Object.keys(SOURCE_LABELS)].includes(source)||typeof query!=='string')return [];
 const q=query.normalize('NFKC').trim().toLowerCase().slice(0,120);
 return data.works.filter(w=>(priority==='all'||w.priority===priority)&&(source==='all'||w.sourceStatus===source)&&(!q||[w.title,w.appId,...w.units.flatMap(u=>[u.subject,u.grade,u.unitTitle])].join(' ').normalize('NFKC').toLowerCase().includes(q)));
}
