// Operator-local editorial preparation. No sending, publishing, media generation or claims of results.
const clean=x=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/https?:\/\/[^\s]+/gi,'（URL省略）').trim():'';
const compact=(x,n)=>{const chars=Array.from(clean(x));return chars.length<=n?chars.join(''):chars.slice(0,n-1).join('')+'…';};
const take=(items,n=3,limit=96)=>[...new Set((items||[]).map(x=>compact(x,limit)).filter(Boolean))].slice(0,n);
const audienceLabels={teacher:'先生',parent:'保護者'};
const channelLabels={threads:'Threads投稿案',note:'note紹介記事案',youtube:'YouTube紹介動画案',ogp:'紹介画像・縦型SNS素材案'};
export function buildLocalMarketingDraft(draft,kind,audience){
 if(!draft||!['unit','stage'].includes(kind)||!Object.hasOwn(audienceLabels,audience)||draft.publicationApproved!==false||draft.captureAuthorized!==false||draft.launchEnabled!==false||draft.metadataDraft?.indexable!==false||draft.media?.mode!=='capture-plan-only'||draft.media?.assetsReady!==false)throw Error('unapproved local draft required');
 const title=compact(draft.title,60);
 if(!title)throw Error('title required');
 const label=audienceLabels[audience];
 const topics=kind==='stage'?take(draft.stageLabels):take(draft.units.map(u=>u.grade.replace(/^e(\d)$/,'小$1')+' '+u.curriculumSubject+' '+u.unitTitle));
 const goals=kind==='stage'?take(draft.learningGoals):take(draft.units.flatMap(u=>u.observed));
 const uses=kind==='stage'?take(draft.learningUse):take(draft.units.flatMap(u=>u.learningUse));
 const scope=topics.join('／')||'対象の目安は要確認';
 const goal=goals[0]||'教材のねらいを確認する';
 const use=uses[0]||'教材の使い方を確認する';
 const blocked=draft.media.captureBlocked===true;
 const hold=blocked?'撮影・紹介準備は確認事項の解消まで保留。':'撮影・紹介は別途確認と許可が必要。';
 const notice='【内部編集用・未承認・投稿不可】資料調査に基づく候補であり、実機・権利・正式配当・利用条件・掲載は未確認。'+hold;
 const opening=audience==='teacher'?'授業や教材研究で使える教材を探す先生へ。':'家庭での学びを支えたい保護者へ。';
 const next=audience==='teacher'?'授業のねらいと利用条件を確認し、実物活動や振り返りと組み合わせる。':'大人が操作と利用条件を確認してから、子どもと一緒に取り組む。';
 const channels={
  threads:[notice,opening,'「'+title+'」の紹介候補。','対象の目安：'+compact(scope,65),'資料上の学習候補：'+compact(goal,70),'活用候補：'+compact(use,65),'作者・利用条件・掲載先は確認後に追記。','#教育アプリ #教材研究'].join('\n'),
  note:[notice,'見出し案：'+title+'｜'+label+'向けの学び方','1. どんな場面で使う？ '+use,'2. 対象の目安：'+scope,'3. 資料から確認した学習・機能の候補：'+goals.join('／'),'4. 活用案：'+uses.join('／'),next,'5. 確認済み実画面・操作手順（未取得）','6. 作者、料金、対応端末、登録・データの扱い、利用条件（未確認）','7. 確認済み紹介先（掲載承認後のみ）','学習効果・所要時間・利用実績は保証しない。'].join('\n'),
  youtube:[notice,'タイトル案：'+title+'｜'+label+'向け教材紹介','25秒構成案（未撮影）','0〜3秒：教材タイトル・対象の目安','3〜9秒：確認済みの入口画面（未取得）','9〜15秒：主要な操作を一つ確認（未取得）','15〜21秒：結果と活用候補「'+use+'」（未取得）','21〜25秒：利用条件・作者・掲載先（確認後）','実操作・字幕・無音での理解・個人情報の映り込み・権利を確認。'].join('\n'),
  ogp:[notice,'横長1200×630／縦型1080×1920の構成案。','主見出し：'+title,'副見出し：'+compact(scope,80),'学習候補：'+compact(goal,70),'確認済み実画面を配置する予定（未取得）。実画面と説明イラストを区別。','作者・制作元・許諾を確認。児童名、顔、学校情報、実学習履歴を含めない。','代替テキストと字幕を素材完成後に作成する。'].join('\n')
 };
 return {mode:'local-marketing-draft',audience,audienceLabel:label,kind,captureBlocked:blocked,notice,channels,channelLabels:{...channelLabels},actualAssets:0,captureAuthorized:false,rightsVerified:false,publicationApproved:false,sendEnabled:false,bundle:Object.keys(channelLabels).map(k=>'■ '+channelLabels[k]+'\n'+channels[k]).join('\n\n')};
}
