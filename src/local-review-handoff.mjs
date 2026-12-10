// Local-only review handoff. No issue creation, messages, application edits or approvals.
import {buildLocalIntroductionDrafts} from './local-introduction-drafts.mjs';
const RANK={'correction-first':0,'focused-review':1,'standard-review':2};
const FLAG_LABELS={'content-correction':'教材内容の修正・再確認','scope-unverified':'学年・教材範囲の確認','label-mismatch':'名称の確認','data-handling-review':'保存・外部通信の確認','asset-accuracy-review':'図・記号・素材の正確性','rights-review':'利用許諾の確認'};
const distinct=a=>[...new Set(a)];
const order=(a,b)=>a.localeCompare(b,'en');
function unitTask(u){
 return {grade:u.grade,subject:u.subject,curriculumSubject:u.curriculumSubject,unitId:u.unitId,unitTitle:u.unitTitle,useKind:u.useKind,priority:u.reviewPriority,flags:[...u.reviewFlags],reference:u.reference,sources:u.sources,observed:u.observed,remaining:u.remaining};
}
export function buildLocalReviewHandoffs(catalog,evidence,blob){
 const draft=buildLocalIntroductionDrafts(catalog,evidence,blob);
 const works=draft.works.map(w=>{
  const units=w.units.map(unitTask).sort((a,b)=>RANK[a.priority]-RANK[b.priority]||order(a.grade,b.grade)||order(a.unitId,b.unitId));
  const repositories=distinct(units.flatMap(u=>u.sources.map(s=>s.repository))).sort(order);
  const sources=[];
  for(const u of units)for(const s of u.sources)if(!sources.some(x=>x.repository===s.repository&&x.path===s.path&&x.blobSha===s.blobSha&&x.kind===s.kind))sources.push({...s});
  const sourceConflictPaths=distinct(sources.map(s=>s.repository+'/'+s.path)).filter(k=>new Set(sources.filter(s=>s.repository+'/'+s.path===k).map(s=>s.blobSha)).size>1);
  const reasons=distinct([...w.reviewFlags.map(f=>FLAG_LABELS[f]),...(w.urlConflict?['URL記載の差分']:[]),...(sourceConflictPaths.length?['根拠ソースの版差分']:[])]);
  const priority=w.reviewPriority==='correction-first'?'correction-first':reasons.length?'focused-review':'standard-review';
  return {appId:w.appId,title:w.title,priority,reviewFlags:w.reviewFlags,reasons,sourceConflictPaths,repositories,sources,units,unreviewedPairs:w.unreviewedPairs,urlConflict:w.urlConflict,
   captureBlocked:w.media.captureBlocked||w.urlConflict||sourceConflictPaths.length>0,captureAuthorized:false,
   status:'handoff-draft',sent:false,publicationApproved:false,officiallyAligned:false,launchEnabled:false,
   acceptance:['対象リポジトリ・最新ブランチ・対象版を読み直す。根拠blobが変わっていれば該当箇所を再確認し、古い指摘を無条件に適用しない。',
    '指摘と修正方針を対応付け、問題文・選択肢・正答・解説・図の整合を確認。該当箇所の回帰テストを追加する。',
    '学年教科・正式単元対応、実機動作、権利、データの扱いを別途確認する。既存ID・URL・保存キー・公開状態を維持する。',
    '変更ファイル、コミット、実行したテスト結果、未確認事項を報告する。新しい根拠blobで再照合し、掲載や素材制作の許可は別途判断する。']};
 }).sort((a,b)=>RANK[a.priority]-RANK[b.priority]||order(a.appId,b.appId));
 return {mode:'local-review-handoff',catalogBlob:blob,summary:{documentedWorks:works.length,documentedMappings:draft.summary.documentedMappings,correctionFirst:works.filter(w=>w.priority==='correction-first').length,focusedReview:works.filter(w=>w.priority==='focused-review').length,standardReview:works.filter(w=>w.priority==='standard-review').length,captureBlocked:works.filter(w=>w.captureBlocked).length,remainingWithoutEvidence:draft.summary.remainingWithoutEvidence,purposeFirst:draft.summary.purposeFirst,sent:0,publicationApproved:0},works,sent:false,publicationReady:false};
}
export function formatLocalReviewHandoff(result,appId){
 if(result?.mode!=='local-review-handoff'||!Array.isArray(result.works))throw Error('local handoff required');
 const w=result.works.find(x=>x.appId===appId);
 if(!w)throw Error('unknown work or no reviewed evidence');
 const labels={'correction-first':'修正優先','focused-review':'重点確認','standard-review':'標準確認'};
 const q=v=>'    '+String(v).replace(/\r?\n/g,'\n    ');
 return [
 '# '+w.appId+'｜開発引き継ぎ原稿（ローカル・未送信）','',
 '作品名：'+w.title,'優先度：'+labels[w.priority],'照合したカタログblob：'+result.catalogBlob,
 '掲載・起動・撮影許可：未承認。'+(w.captureBlocked?'素材撮影は問題解消・再確認まで保留。':'実素材の撮影は別途許可・確認が必要。'),
 '対象リポジトリ候補：'+w.repositories.join(' / '),
 '重点：'+(w.reasons.join('、')||'通常の品質・実機・権利確認'),
 '',
 '## 作業範囲','対象アプリの開発担当に渡す原稿。別アプリのソース、既存URL、保存領域、本番公開、販売を変更しない。現行版を読み直して必要な修正のみ提案・実装する。',
 '',
 ...w.units.flatMap(u=>['## '+u.grade+' '+u.curriculumSubject+' '+u.unitTitle,'確認区分：'+labels[u.priority]+'／'+u.useKind,'根拠資料：'+u.reference.url+'#page='+u.reference.pdfPage+'（印刷頁 '+u.reference.printedPage+'、'+u.reference.section+'）',
 '確認したソース：',...u.sources.map(s=>q(s.repository+'/'+s.path+' @ '+s.blobSha+'（'+s.kind+'）')),
 '確認内容：',...u.observed.map(q),'修正・確認事項：',...u.remaining.map(q),'']),
 '## 未確認の学年・教科の組',...(w.unreviewedPairs.length?w.unreviewedPairs.map(x=>q(x.grade+' '+x.subject)):['今回対象の明示学年・教科の組に候補あり。ただし全単元の確認完了ではない。']),
 ...(w.sourceConflictPaths.length?['','## 根拠版差分',...w.sourceConflictPaths.map(q)]:[]),
 '', '## 完了条件',...w.acceptance.map((s,i)=>(i+1)+'. '+s),
 '', 'この原稿は送信・Issue登録・修正完了・公開承認を意味しない。'
 ].join('\n')+'\n';
}
