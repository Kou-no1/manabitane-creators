// Local editorial preparation only. Does not import, publish, or launch real applications.
import {reviewCurriculumCrosswalk} from './curriculum-crosswalk.mjs';
import {adaptLegacyCatalog} from './legacy-adapter.mjs';
const gradeLabel=g=>'小学'+g.slice(1)+'年';
const unique=a=>[...new Set(a)];
function mediaPlan(group,remaining){
 return {mode:'capture-plan-only',assetsReady:false,rightsVerified:false,actualFiles:0,slots:[
  {id:'overview',kind:'actual-screenshot',label:'教材の開始・学年選択画面',requirement:'実配信版または隔離した同版の画面。学習者の記録や氏名を写さない。'},
  ...group.map((r,i)=>({id:'learning-'+(i+1),kind:'actual-screenshot',label:gradeLabel(r.grade)+' '+r.unitTitle+' の操作・結果',requirement:r.useKind==='practice-reflection-support'?'架空の練習記録・振り返り画面のみ。実際の運動技能の指導や評価を保証しない。':r.useKind==='teacher-prepared-practice'?'先生の教材作成・印刷プレビューと正答確認。児童名・実成績を写さない。':r.useKind==='guided-practice-support'?'学習操作・確認用のお手本を撮影。実際の演奏や対面での発話・理解を自動評価できるとは表示しない。個人の声や記録を写さない。':'学年・教科・単元に対応する実機能を一つずつ確認。説明用のイラストを実画面と呼ばない。'})),
  {id:'short-demo',kind:'actual-video',label:'学習操作の短い紹介動画',requirement:'架空の入力・記録のみで撮影。操作・変化・結果を示し、日本語字幕と文字手順を添える。'},
  {id:'ogp',kind:'editorial-graphic',label:'紹介用のOGP画像（1200×630）',requirement:'タイトル・対象・学習のねらい。画像の権利、実画面とイラストの区別、表示内容を確認。'}
 ],next:remaining.length?'未確認事項の解消と素材確認が必要':'素材確認が必要'};
}
export function buildLocalIntroductionDrafts(input,evidence,blob){
 const checked=reviewCurriculumCrosswalk(input,evidence,blob), candidates=adaptLegacyCatalog(input).candidates, groups=new Map();
 for(const row of checked.rows){if(!groups.has(row.appId))groups.set(row.appId,[]);groups.get(row.appId).push(row);}
 const works=[];
 for(const [id,items] of groups){
  const c=candidates.find(x=>x.appId===id);
  const sorted=items.slice().sort((a,b)=>a.grade.localeCompare(b.grade)||a.subject.localeCompare(b.subject)||a.unitId.localeCompare(b.unitId));
  const pairs=Object.entries(c.gradeBySubject).flatMap(([subject,grades])=>grades.map(grade=>({subject,grade})));
  const documented=pairs.filter(p=>sorted.some(r=>r.grade===p.grade&&r.subject===p.subject));
  const notDocumented=pairs.filter(p=>!sorted.some(r=>r.grade===p.grade&&r.subject===p.subject));
  const flags=unique(sorted.flatMap(r=>r.reviewFlags)),priority=flags.includes('content-correction')?'correction-first':flags.length?'focused-review':'standard-review';
  const remaining=unique(sorted.flatMap(r=>r.remaining)),subjects=unique(sorted.map(r=>r.subject)),grades=unique(sorted.map(r=>gradeLabel(r.grade)));
  const title=c.title+'｜'+grades.join('・')+' '+subjects.join('・')+'の学習';
  const kindLabels={'learning-content-candidate':'学習内容の候補','teacher-prepared-practice':'先生・保護者による教材作成・練習支援','practice-reflection-support':'実活動の記録・振り返り支援','guided-practice-support':'指導・対面活動と組み合わせる練習支援'};
  const description='資料照合候補：'+c.title+'。'+sorted.map(r=>gradeLabel(r.grade)+' '+r.curriculumSubject+' '+r.unitTitle+'（'+kindLabels[r.useKind]+'）').join('／')+'の活用案。実機・正式単元対応・公開条件は未確認。'+(priority==='correction-first'?'内容修正を優先するため紹介掲載は保留。':priority==='focused-review'?'個別の確認事項が残っています。':'');
  works.push({appId:id,title:c.title,status:'documented-candidate',reviewFlags:flags,reviewPriority:priority,metadataDraft:{title,description,indexable:false,canonical:null},mappingCount:sorted.length,documentedPairs:documented,unreviewedPairs:notDocumented,
   units:sorted.map(r=>({grade:r.grade,subject:r.subject,unitId:r.unitId,unitTitle:r.unitTitle,curriculumSubject:r.curriculumSubject,useKind:r.useKind,useKindLabel:kindLabels[r.useKind],reviewFlags:r.reviewFlags,reviewPriority:r.reviewPriority,reference:r.reference,sources:r.sources,observed:r.observed,learningUse:r.learningUse,remaining:r.remaining})),
   urlConflict:sorted.some(r=>r.urlConflict),remaining,media:{...mediaPlan(sorted,remaining),captureBlocked:priority==='correction-first',next:priority==='correction-first'?'内容修正・再確認を先に行う。誤った内容を紹介素材にしない。':mediaPlan(sorted,remaining).next},
   runtimeVerified:false,officiallyAligned:false,publicationApproved:false,launchEnabled:false});
 }
 return {mode:'local-introduction-drafts',catalogBlob:blob,summary:{...checked.summary,explicitPairsWithCandidate:works.reduce((n,w)=>n+w.documentedPairs.length,0),explicitPairsStillUnreviewed:works.reduce((n,w)=>n+w.unreviewedPairs.length,0),allUnitCoverageVerified:0,mediaReady:0},works,publicationReady:false};
}
