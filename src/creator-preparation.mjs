// Pre-intake rehearsal. Fixed choices only; never creates an application or grants permission.
const CREATOR_PREP=[
 {id:'authority',group:'作者・権利',label:'作品の管理権限と活動条件',hint:'作者自身が公開先を管理でき、所属先の服務・活動条件を確認する。実際の許可の要否は別途確認。',next:'管理権限、所属先の条件、必要な許可を確認する。'},
 {id:'rights',group:'作者・権利',label:'第三者素材と紹介利用の許諾',hint:'画像・音源・文章・コード等の利用条件と、紹介画像・動画に使用できる範囲を整理する。',next:'第三者素材の出典・利用条件・紹介利用の許諾を整理する。'},
 {id:'scope',group:'学習内容',label:'学習のねらいと対象',hint:'学年は目安として扱い、教科・単元・学習の目的を根拠と照合する。',next:'対象、学ぶ力、教材の範囲を実装と資料で確認する。'},
 {id:'accuracy',group:'学習内容',label:'問題・解答・解説の正確さ',hint:'内容の誤り、誤解を招く図、選択肢や解答の不整合を確認する。',next:'正答・解説・図・操作の結果を点検する。'},
 {id:'conditions',group:'利用条件・安全',label:'料金・登録・対応端末',hint:'無料範囲、登録の要否、通信や端末、基本操作とアクセシビリティを確認する。',next:'実際の利用条件と端末別の操作を確認する。'},
 {id:'privacy',group:'利用条件・安全',label:'児童情報・外部通信・広告等',hint:'児童・学校の情報、追跡、広告、購入誘導、チャット、投稿、未審査AIの有無を確認する。',next:'データの扱い、外部通信、広告・購入誘導・投稿等を点検し、問題を解消する。'},
 {id:'media',group:'紹介素材',label:'操作画像・短い動画・代替テキスト',hint:'実画面と説明用イラストを区別し、個人情報を映さず、素材の権利を確認する。',next:'許諾済みの紹介素材、字幕、代替テキストの準備計画を作る。'},
 {id:'support',group:'掲載後',label:'問い合わせ・更新・停止・撤回',hint:'責任主体、窓口、変更時の再確認、掲載を止める方法を決める。実連絡先はこの画面に入力しない。',next:'問い合わせ、重大変更、再審査、撤回手順を整理する。'}
];
const CREATOR_PREP_STATES={unknown:'未確認',review:'要確認',read:'確認できた（練習）'};
function creatorPrepSnapshot(state,role){
 if(role!=='teacher')return null;
 const input=state&&typeof state==='object'&&!Array.isArray(state)?state:{};
 const rows=CREATOR_PREP.map(item=>({...item,status:Object.hasOwn(input,item.id)&&Object.hasOwn(CREATOR_PREP_STATES,input[item.id])?input[item.id]:'unknown'}));
 const confirmed=rows.filter(r=>r.status==='read').length,review=rows.filter(r=>r.status==='review').length;
 return {mode:'fictional-pre-intake',rows,confirmed,review,unknown:rows.length-confirmed-review,total:rows.length,allRead:confirmed===rows.length,applicationCreated:false,reviewPassed:false,publicationApproved:false,sendEnabled:false};
}
function updateCreatorPrep(state,id,value,role){
 if(role!=='teacher'||!CREATOR_PREP.some(r=>r.id===id)||!Object.hasOwn(CREATOR_PREP_STATES,value))return null;
 const snapshot=creatorPrepSnapshot(state,role);
 return Object.fromEntries(snapshot.rows.map(r=>[r.id,r.id===id?value:r.status]));
}
function creatorPrepDraft(snapshot){
 if(snapshot?.mode!=='fictional-pre-intake'||snapshot.applicationCreated!==false||snapshot.publicationApproved!==false)return null;
 const pending=snapshot.rows.filter(r=>r.status!=='read');
 return ['【参加準備の練習・未申請・未承認・送信不可】','確認できた（練習）：'+snapshot.confirmed+' / '+snapshot.total+'項目','要確認：'+snapshot.review+'項目／未確認：'+snapshot.unknown+'項目','次に整理すること：',...(pending.length?pending.map(r=>'・'+r.label+'（'+CREATOR_PREP_STATES[r.status]+'）：'+r.next):['・実際の教材・権利・利用条件・許可・安全を別途確認する。']),'この自己確認は6項目の架空申告・15項目の審査・本人確認・掲載許可を代替しません。','実情報・連絡先・証跡を含まない固定文です。外部送信・申請・公開は行っていません。'].join('\n');
}

export {CREATOR_PREP,CREATOR_PREP_STATES,creatorPrepSnapshot,updateCreatorPrep,creatorPrepDraft};
