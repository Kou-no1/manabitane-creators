// Local content review for stage/broad-grade candidates. No official grade or unit assignment.
import {adaptLegacyCatalog} from './legacy-adapter.mjs';
import {inspectLegacy} from './curriculum-audit.mjs';
export const STAGE_LABELS={early:'就学前の目安',lower:'小学校低学年ごろ',middle:'小学校中学年ごろ',upper:'小学校高学年ごろ',junior:'中学生ごろ',senior:'高校生ごろ'};
export const STAGE_KINDS={'foundation':'学びの土台','learning-practice':'学習・探究の練習','daily-support':'生活・活動の支援','reflection-support':'実活動の記録・振り返り'};
export const STAGE_FLAGS={'content-correction':'内容修正・再確認','scope-unverified':'対象範囲・難易度の確認','data-handling-review':'保存・外部通信の確認','asset-accuracy-review':'図・素材の正確性','rights-review':'利用許諾','adult-supervision':'大人と利用条件を確認','url-conflict':'公開URLの確認'};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const clean=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n&&!/[\x00-\x1f\x7f]/.test(v);
const hex=v=>typeof v==='string'&&/^[0-9a-f]{40}$/.test(v);
const notes=v=>Array.isArray(v)&&v.length>=1&&v.length<=8&&v.every(s=>clean(s,600));
const list=(v,p,min=0,max=20)=>Array.isArray(v)&&v.length>=min&&v.length<=max&&new Set(v).size===v.length&&v.every(p);
function sourceOK(s){return exact(s,['repository','path','blobSha','kind'])&&typeof s.repository==='string'&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s.repository)&&clean(s.path,240)&&!s.path.includes('\\')&&s.path.split('/').every(p=>p!==''&&p!=='.'&&p!=='..')&&hex(s.blobSha)&&['implementation','documentation'].includes(s.kind);}
const eligible=a=>['stage-recommendation','broad-grade'].includes(a.classification)&&a.stageHints.length>0;
export function reviewStageEvidence(catalog,evidence,blob){
 if(!hex(blob)||!exact(evidence,['schema','mode','catalogBlob','rows'])||evidence.schema!==1||evidence.mode!=='local-stage-review'||!hex(evidence.catalogBlob)||!Array.isArray(evidence.rows)||evidence.rows.length>100)throw Error('invalid stage review record');
 if(evidence.catalogBlob!==blob)throw Error('stage record catalog changed');
 const audit=inspectLegacy(catalog,adaptLegacyCatalog),candidates=audit.rows.filter(eligible),byId=new Map(candidates.map(a=>[a.appId,a])),used=new Set(),rows=[];
 for(const x of evidence.rows){
  if(!exact(x,['appId','subject','stages','kind','sources','observed','learningGoals','learningUse','remaining','reviewFlags'])||typeof x.appId!=='string'||!clean(x.subject,80)||!Object.hasOwn(STAGE_KINDS,x.kind)||!list(x.stages,s=>typeof s==='string'&&Object.hasOwn(STAGE_LABELS,s),1,6)||!Array.isArray(x.sources)||x.sources.length<1||x.sources.length>8||!x.sources.every(sourceOK)||!notes(x.observed)||!notes(x.learningGoals)||!notes(x.learningUse)||!notes(x.remaining)||!list(x.reviewFlags,f=>typeof f==='string'&&Object.hasOwn(STAGE_FLAGS,f),0,7))throw Error('invalid stage evidence row');
  const a=byId.get(x.appId);
  if(!a||!a.subjects.includes(x.subject)||x.stages.some(s=>!a.stageHints.includes(s)))throw Error('stage evidence cannot expand catalog scope or replace explicit grade');
  if(used.has(x.appId))throw Error('duplicate stage work');
  used.add(x.appId);
  const priority=x.reviewFlags.includes('content-correction')?'correction-first':x.reviewFlags.length?'focused-review':'standard-review';
  rows.push({...JSON.parse(JSON.stringify(x)),title:a.title,classification:a.classification,stageLabels:x.stages.map(s=>STAGE_LABELS[s]),kindLabel:STAGE_KINDS[x.kind],reviewPriority:priority,sourceFreshness:'manual-recheck-required',officiallyAligned:false,gradeAssignment:null,unitAssignment:null,runtimeVerified:false,captureAuthorized:false,publicationApproved:false,launchEnabled:false});
 }
 const pending=candidates.filter(a=>!used.has(a.appId)).map(a=>({appId:a.appId,title:a.title,classification:a.classification,stageLabels:a.stageHints.map(s=>STAGE_LABELS[s])}));
 const summary={eligibleStageWorks:candidates.length,documentedStageWorks:rows.length,remainingStageWorks:pending.length,implementationWorks:rows.filter(r=>r.sources.some(s=>s.kind==='implementation')).length,correctionFirst:rows.filter(r=>r.reviewPriority==='correction-first').length,focusedReview:rows.filter(r=>r.reviewPriority==='focused-review').length,officiallyAligned:0,publicationApproved:0};
 return {mode:'local-stage-review',catalogBlob:blob,summary,rows,pending,publicationReady:false};
}
