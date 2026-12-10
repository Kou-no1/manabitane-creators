// Local editorial drafts for developmental-stage / broad-grade records.
import {reviewStageEvidence,STAGE_FLAGS} from './local-stage-review.mjs';
const PRACTICE={
 'foundation':{title:'具体物で試す',next:'実物や遊びで確かめ、気付いたことを言葉や動作で表す。'},
 'learning-practice':{title:'自分の考えを確かめる',next:'別の題材や資料でも試し、理由を説明する。'},
 'daily-support':{title:'実生活で使う',next:'本人と大人が使いやすい方法を選び、必要な支援を調整する。'},
 'reflection-support':{title:'実際の活動を振り返る',next:'記録の数値だけで評価せず、活動の様子や本人の気付きも確認する。'}
};
const priority={'correction-first':0,'focused-review':1,'standard-review':2};
const holds=new Set(['content-correction','data-handling-review','asset-accuracy-review','rights-review','adult-supervision','url-conflict']);
export function buildStageIntroductionDrafts(catalog,evidence,blob){
 const checked=reviewStageEvidence(catalog,evidence,blob);
 const works=checked.rows.map(w=>{
  const p=PRACTICE[w.kind],reasons=w.reviewFlags.map(f=>STAGE_FLAGS[f]);
  const captureBlocked=w.reviewFlags.some(f=>holds.has(f));
  const title=w.title+'｜'+w.kindLabel+'・'+w.subject;
  const description='資料調査に基づく紹介原稿案。'+w.title+'：'+w.stageLabels.join('・')+'を目安に、'+w.learningGoals.join('／')+'を試す活用候補。正式学年配当、実機、素材許可は未確認。'+(captureBlocked?'確認事項の解消まで撮影保留。':'');
  const captureRequirement=w.kind==='reflection-support'?'個人を特定できない架空記録・許諾済み見本のみ。映像・記録による技能の自動評価をうたわない。':w.kind==='daily-support'?'架空の支度や活動手順だけ。実際の利用者名・写真・支援記録は使わない。':w.kind==='foundation'?'実物の操作と見本を区別。発達の診断や習得の判定を示さない。':'確認できた学習操作を撮影。権利・正誤・説明の正確さを再確認する。';
  return {appId:w.appId,title:w.title,stageLabels:w.stageLabels,kind:w.kind,kindLabel:w.kindLabel,reviewPriority:w.reviewPriority,reviewFlags:w.reviewFlags,reasons,
    metadataDraft:{title,description,indexable:false,canonical:null},learningGoals:w.learningGoals,learningUse:w.learningUse,followUp:{title:p.title,text:p.next},observed:w.observed,remaining:w.remaining,sources:w.sources,
    media:{mode:'capture-plan-only',captureBlocked,assetsReady:false,actualFiles:0,rightsVerified:false,slots:[
      {id:'overview',kind:'actual-screenshot',label:'学習・活動の入口',requirement:'確認済みの版を隔離した環境で開く。個人名、履歴、外部アカウントを写さない。'},
      {id:'learning',kind:'actual-screenshot',label:'主な操作と結果',requirement:captureRequirement},
      {id:'short-demo',kind:'actual-video',label:'短い操作紹介',requirement:'架空の入力で操作・変化・振り返りを示す。日本語字幕と文字手順を添える。'+captureRequirement},
      {id:'ogp',kind:'editorial-graphic',label:'紹介画像（1200×630）',requirement:'タイトル・活用目的・発達段階の目安。実画面とイラストを区別し、利用許諾を確認。'}
    ]},sourceFreshness:'manual-recheck-required',gradeAssignment:null,unitAssignment:null,runtimeVerified:false,officiallyAligned:false,captureAuthorized:false,publicationApproved:false,launchEnabled:false};
 }).sort((a,b)=>priority[a.reviewPriority]-priority[b.reviewPriority]||a.appId.localeCompare(b.appId,'en'));
 return {mode:'local-stage-introductions',catalogBlob:blob,summary:{...checked.summary,draftWorks:works.length,captureBlocked:works.filter(w=>w.media.captureBlocked).length,mediaReady:0},works,publicationReady:false};
}
export function formatStageIntroductionDraft(result,appId){
 if(result?.mode!=='local-stage-introductions'||!Array.isArray(result.works))throw Error('local stage draft required');
 const w=result.works.find(w=>w.appId===appId);if(!w)throw Error('unknown stage work');
 const list=xs=>xs.map(x=>'    '+x.replace(/\r?\n/g,'\n    '));
 return ['# '+w.title+'｜紹介準備・開発引き継ぎ（未送信・未承認）','発達段階の目安：'+w.stageLabels.join('・'),'利用目的：'+w.kindLabel,'正式な学年・単元配当はありません。','素材撮影：'+(w.media.captureBlocked?'確認事項解消まで保留':'別途確認と許可が必要'),'カタログblob：'+result.catalogBlob,'','## 紹介原稿（公開不可）',w.metadataDraft.title,w.metadataDraft.description,'','## 学ぶ力の候補',...list(w.learningGoals),'','## 活用場面',...list(w.learningUse),w.followUp.title+'：'+w.followUp.text,'','## 確認した機能・仕様',...list(w.observed),'','## 残る確認事項',...list([...w.reasons,...w.remaining]),'','## 根拠ソース（最新の版は要再確認）',...list(w.sources.map(s=>s.repository+'/'+s.path+' @ '+s.blobSha+'（'+s.kind+'）')),'','## 素材準備',...list(w.media.slots.map(s=>s.label+'：'+s.requirement)),'','実機・権利・公開状態を再確認し、掲載承認を別途得る。既存URL・保存領域は変更しない。自動送信・公開・修正は行わない。'].join('\n')+'\n';
}
