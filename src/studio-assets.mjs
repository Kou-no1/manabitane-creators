
const ASSET_SLOTS=[
 ["icon","作品アイコン","512×512pxを目安。小さな表示でも判別できるもの。","作者・利用許諾を確認"],
 ["screens","操作画面2〜4枚","開始・主操作・結果を説明する実画面。","児童情報を含まない撮影と紹介許諾"],
 ["ogp","OGP・横長紹介画像","1200×630pxを目安。タイトル・作者・制作元を明示。","文字・内容・権利の確認"],
 ["vertical","縦型SNS素材","1080×1920pxを目安。短い見出しと実操作。","読みやすさ・素材許諾"],
 ["video","操作動画","3〜8秒の無音字幕付きプレビュー。25秒紹介用は別台本。","実操作・字幕・静止画の確認"],
 ["alt","代替テキスト・字幕","操作と結果を説明し、色や音だけに依存しない。","素材との一致を確認"],
 ["rights","利用許諾","出典・作者・利用範囲・撤回方法を整理。","本人同意・第三者素材の権利を別途確認"]
].map(([id,label,spec,condition])=>({id,label,spec,condition}));
function makeStudioPlan(app,creator,audience,revision,draftFactory){
 if(!app||app.contentSource!=="fictional-demo"||app.ownerType!=="creator"||!/^demo-[a-z0-9-]+$/.test(app.appId)||!/^https:\/\/[a-z0-9-]+\.example\.invalid\/$/.test(app.url||"")||!Number.isInteger(revision)||revision<1||typeof draftFactory!=="function")return null;
 const draft=draftFactory(app,creator,audience);if(!draft)return null;
 const notice="【架空・未承認】実作品の素材・許諾・公開承認は未取得です。";
 const to=audience==="teacher"?"先生":"保護者",subject=[...new Set(app.alignments.map(t=>t.subject))].join("・");
 const channels={
 threads:draft.social+"\n投稿前：実画面・リンク・作者確認。",
 note:to+"向け教材紹介案｜"+app.title+"\n1. 対象の困りごとを確認\n2. "+app.summary+"\n3. "+app.steps.join(" → ")+"\n4. 目標・学年・教科の目安\n5. 無料範囲・登録・データ取扱い・端末を確認\n6. 作者・確認済み紹介ページ（承認後）",
 youtube:"タイトル案："+app.title+"｜"+subject+"の学習・操作紹介\n概要案："+draft.introduction+"\n動画構成：\n"+draft.video+"\n録画・字幕・素材許諾・リンクは未確認。"
 };
 const slots=ASSET_SLOTS.map(x=>({...x,status:"missing"}));
 const uses=audience==="teacher"?["授業前：ねらいと利用条件を確認して導入を考える。","授業中：操作の前に予想や理由を考える。","授業後：気付きを振り返り、実物活動や別教材につなぐ。"]:["始める前：大人が利用条件と操作を確かめる。","学習中：子どもが操作し、気付きを話す。","学習後：分からなかった点を振り返り、次の学習を選ぶ。"];
 const bundle=[notice,"作品："+app.title,"対象："+to,"版："+revision,"■ 作品紹介",draft.introduction,"■ Threads",channels.threads,"■ note",channels.note,"■ YouTube",channels.youtube,"■ SEO",draft.seo,"■ OGP構成",draft.ogp,"■ 活用場面",...uses,"■ 素材準備",...slots.map(x=>x.label+"｜未取得｜"+x.spec+"｜"+x.condition),"実公開URLは掲載承認後に確認。公開・効果・利用数の保証なし。"].join("\n\n");
 return {appId:app.appId,revision,audience,notice,channels,uses,slots,bundle};
}
function rehearsalKey(id,revision){return id+"@"+revision;}
function updateRehearsal(plan,previous,slot,checked){
 if(!plan||!plan.slots.some(x=>x.id===slot)||typeof checked!=="boolean")return null;
 const allowed=new Set(plan.slots.map(x=>x.id)),before=Array.isArray(previous)?previous.filter(x=>allowed.has(x)):[];
 return [...new Set(checked?[...before,slot]:before.filter(x=>x!==slot))];
}
function rehearsalSummary(plan,checked){
 if(!plan)return null;
 const ids=new Set(Array.isArray(checked)?checked:[]);
 return {practiced:plan.slots.filter(x=>ids.has(x.id)).length,total:plan.slots.length,actualAssets:0,actualRightsApproved:false,publicationReady:false};
}

export {ASSET_SLOTS,makeStudioPlan,rehearsalKey,updateRehearsal,rehearsalSummary};
