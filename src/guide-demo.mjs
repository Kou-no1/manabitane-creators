
const GUIDE_CONTENT={
 child:{title:"じぶんに合う教材を見つけよう",lead:"なんねんせいか、何を学びたいかを選んで、できることから始めよう。",steps:[["学年や教科をえらぶ","学年を決めなくても探せるよ。"],["教材の説明を見る","何ができるか、使い方を確かめよう。"],["大人と利用条件を確認する","分からないことがあったら、大人に聞こう。"]],links:[["home","教材を探す"]]},
 parent:{title:"家庭学習の教材を選ぶ",lead:"学年や目的だけでなく、使い方・料金・登録の有無・データの扱いを確かめてください。",steps:[["学年・困りごとを選ぶ","学年は目安です。復習や興味に合わせて選べます。"],["作品詳細を確認","実際の利用条件と作者の説明を確認します。"],["最初は大人と一緒に","外部サービスや入力を求められた場合は大人が確認。"],["気になる点を相談","このデモの相談画面は架空の操作例で、実際の窓口ではありません。"]],links:[["home","家庭学習の教材を探す"],["report","相談手順の見本"]]},
 teacher:{title:"先生の作品を紹介するためのガイド",lead:"作品を探す先生も、作った作品を紹介したい先生も、目的に合う手順から始められます。",steps:[["教材を探す","学年・教科・目的から探し、授業前に操作と利用条件を確認します。"],["作品を紹介する準備","外部URL、学習のねらい、利用条件、素材の利用許諾、変更・停止時の連絡方法を整理します。"],["申請・審査","架空の3段階申請を試し、審査室で15項目と掲載版を確認します。自己申告は承認ではありません。"],["紹介素材を用意","Creator Studioで紹介文、SNS原稿、画像・動画の準備項目を確認できます。実素材は別途確認が必要です。"],["掲載後の更新・撤回","作者の掲載状況画面から変更依頼を出し、運営者が再審査または撤回を処理します。"]],links:[["home","授業教材を探す"],["join","掲載申請を試す"],["review","審査室を試す"],["studio","紹介素材を準備する"],["author-dashboard","掲載状況・更新依頼"]]}
};
function guideContent(role){
 const key=Object.hasOwn(GUIDE_CONTENT,role)?role:"child";
 return {role:key,...GUIDE_CONTENT[key]};
}
function pilotReadiness(checks){
 const keys=["service-permission","privacy-owner","auth-and-access","review-evidence","licensed-media","curriculum","delivery-rollback","device-accessibility","support-contact","explicit-approval"];
 const safe=Array.isArray(checks)?checks:[];
 const completed=keys.filter(k=>safe.includes(k)).length;
 return {completed,total:keys.length,allDeclared:completed===keys.length,launchAuthorized:false};
}

export {GUIDE_CONTENT,guideContent,pilotReadiness};
