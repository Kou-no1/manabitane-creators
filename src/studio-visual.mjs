// Local fictional wireframe only. No actual assets, publication, or network requests.
const VISUAL_GRADES={early:'幼児',e1:'小1',e2:'小2',e3:'小3',e4:'小4',e5:'小5',e6:'小6',j1:'中1',j2:'中2',j3:'中3',high:'高校',any:'学年非限定'};
const visualText=x=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,' ').trim():'';
const visualEscape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function makeStudioVisualPlan(app,creator,audience,revision,visible){
 if(visible!==true||!app||app.contentSource!=='fictional-demo'||app.ownerType!=='creator'||!/^demo-[a-z0-9-]+$/.test(app.appId)||!/^https:\/\/[a-z0-9-]+\.example\.invalid\/$/.test(app.url||'')||!creator||creator.id!==app.creatorId||!['teacher','parent'].includes(audience)||!Array.isArray(app.audiences)||!app.audiences.includes(audience)||!Number.isInteger(revision)||revision<1)return null;
 const title=visualText(app.title),author=visualText(creator.displayName),summary=visualText(app.summary);
 const goals=Array.isArray(app.learningGoals)?app.learningGoals.map(visualText).filter(Boolean):[];
 const steps=Array.isArray(app.steps)?app.steps.map(visualText):[];
 const alignments=Array.isArray(app.alignments)?app.alignments:[];
 const units=[...new Set(alignments.filter(t=>t&&Object.hasOwn(VISUAL_GRADES,t.grade)&&visualText(t.subject)&&visualText(t.unitTitle)).map(t=>VISUAL_GRADES[t.grade]+'・'+visualText(t.subject)+'・'+visualText(t.unitTitle)))];
 if(!title||!author||!summary||!goals.length||steps.length!==3||steps.some(x=>!x)||!units.length)return null;
 const subject=visualText(alignments[0]?.subject),teacherTool=subject==='授業支援';
 const who=audience==='teacher'?'先生':'保護者';
 const hook=teacherTool?'授業の準備・進行を考える':audience==='teacher'?'授業での使い方を考える':'家庭での学び方を考える';
 const cta=audience==='teacher'?'紹介ページで授業の使い方・利用条件を確認':'紹介ページで家庭の使い方・利用条件を確認';
 const purpose=teacherTool?'利用のねらい':'学習のねらい';
 const shots=[
 {id:'hook',start:0,end:3,label:'何を学ぶ・できる？',caption:goals[0],capture:'作品名と'+purpose+'を表示する。実画面は未取得。',slot:'ogp'},
 ...steps.map((step,i)=>({id:'step-'+(i+1),start:3+i*6,end:9+i*6,label:['始める操作','中心となる操作','結果・次につなぐ操作'][i],caption:step,capture:'「'+step+'」の実操作を撮影し、字幕と画面が一致するか確認する。',slot:'screens'})),
 {id:'cta',start:21,end:25,label:'次の行動',caption:cta,capture:'対象の目安、作者、確認済みの利用条件を表示。実URLは承認後に確認。',slot:'rights'}
 ];
 return {mode:'fictional-studio-visual-plan',appId:app.appId,revision,audience,who,title,author,summary,goals,steps,units,purpose,hook,cta,shots,formats:[{id:'ogp',label:'横長 OGP',width:1200,height:630},{id:'vertical',label:'縦型 SNS',width:1080,height:1920}],actualAssets:0,actualRightsApproved:false,publicationApproved:false,publicationReady:false};
}
function studioVisualDraft(p){
 if(p?.mode!=='fictional-studio-visual-plan'||p.actualAssets!==0||p.actualRightsApproved!==false||p.publicationApproved!==false||p.publicationReady!==false)return null;
 return ['【架空・未承認｜紹介素材の構図・撮影指示】','作品：'+p.title,'作者：'+p.author,'対象：'+p.who+'／版 '+p.revision,p.purpose+'：'+p.goals.join('、'),'対象の目安（正式配当未確認）：'+p.units.join('／'),'横長 1200×630：作品名・ねらい・作者と、許諾済み操作画面1枚（未取得）。','縦型 1080×1920：目的・操作・次の行動を上から配置。実画面（未取得）。','25秒の動画構成：',...p.shots.map(s=>s.start+'–'+s.end+'秒｜'+s.label+'｜字幕案：'+s.caption+'｜'+s.capture),'確認：画面と字幕の一致／氏名・顔・学校情報等が映らないこと／権利と許諾／文字・コントラスト／利用条件／作者確認。','実素材・実URL・投稿・販売・掲載許諾は未取得。配布・公開用の完成素材ではない。'].join('\n');
}
function studioVisualMarkup(p){
 if(!studioVisualDraft(p))return '';
 const E=visualEscape;
 const placeholder='<div class="sv-placeholder"><span class="sv-placeholder-icon" aria-hidden="true">▧</span><strong>操作画面の配置枠</strong><small>許諾済み実画面：未取得</small></div>';
 const top='<div class="sv-card-top"><span>CREATORS / 構図見本</span><span>'+E(p.who)+'向け</span></div>';
 const meta='<p class="sv-meta">'+E(p.units.join(' / '))+'（目安）</p>';
 const title='<div class="sv-title">'+E(p.title)+'</div><p class="sv-goal">'+E(p.purpose)+'：'+E(p.goals[0])+'</p>';
 const author='<p class="sv-author">作者：'+E(p.author)+' ／ 架空・未承認</p>';
 const formats='<div class="sv-formats"><section class="sv-format" data-visual-format="ogp"><h3>横長 OGP <small>1200 × 630</small></h3><div class="sv-art sv-ogp">'+top+'<div class="sv-ogp-body"><div>'+meta+title+'</div>'+placeholder+'</div>'+author+'</div><p class="info">作品名・ねらい・作者を一目で。操作画面は後で差し替える構図です。</p></section><section class="sv-format" data-visual-format="vertical"><h3>縦型 SNS <small>1080 × 1920</small></h3><div class="sv-art sv-vertical">'+top+'<p class="sv-hook">'+E(p.hook)+'</p>'+title+placeholder+'<div class="sv-steps">'+p.steps.map((s,i)=>'<div><span>'+(i+1)+'</span>'+E(s)+'</div>').join('')+'</div><div class="sv-cta">'+E(p.cta)+'</div>'+author+'</div><p class="info">上から目的・操作・利用条件へ。リンクや実画面はまだありません。</p></section></div>';
 const timeline='<ol class="sv-timeline" aria-label="25秒の紹介動画構成">'+p.shots.map(s=>'<li data-visual-shot="'+E(s.id)+'"><div class="sv-time">'+s.start+'–'+s.end+'秒</div><div class="sv-shot-content"><strong>'+E(s.label)+'</strong><p class="sv-caption">字幕案：'+E(s.caption)+'</p><p>'+E(s.capture)+'</p></div></li>').join('')+'</ol>';
 return '<section class="studio-visual" data-visual-app="'+E(p.appId)+'" data-visual-audience="'+E(p.audience)+'" data-visual-revision="'+p.revision+'"><h2>紹介素材のビジュアル構成</h2><p class="notice">架空・未承認のワイヤーフレーム。画像・録画・素材許諾は未取得。実際の作品画面、公開用素材ではありません。</p><p class="sv-brief">'+E(p.summary)+'</p>'+formats+'<h3>25秒の動画絵コンテ</h3><p class="info">各操作に字幕を添え、実画面撮影後に内容・時間・権利を再確認します。</p>'+timeline+'<div class="sv-check"><strong>撮影前の確認</strong><p>個人情報を映さない・権利を確認・実画面と字幕を照合・作者の確認を得る。完成や公開を意味しません。</p></div></section>';
}
export {makeStudioVisualPlan,studioVisualDraft,studioVisualMarkup};
