// Fictional, adult-facing teaching/usage proposals, never verified lesson plans.
// Curated per demo fixture, with exact content signature and no arbitrary external links.
const USAGE_IDEAS={
 'demo-frac':{title:'分数のピース工房',creator:'demo-math',goal:'同じ大きさの部分を比べる',steps:['ピースを選ぶ','重ねる','大小を考える'],prep:'同じ大きさの紙片・鉛筆',teacher:[['予想','同じ大きさの紙を2等分・4等分したとき、1/2と1/4のどちらが大きいかな？'],['比較','ピースを選び、重ねる手順を試して比べる。全体の大きさが同じか確認する。'],['説明','紙を折って1/2と1/4を描き、分母が大きいだけでは分数が大きくならない理由を説明する。']],parent:[['予想','同じ大きさの紙を2枚用意して、半分と4分の1のどちらが大きいか聞く。'],['比較','ピースを選んで重ねる手順を一緒に確認する。'],['説明','紙を折って比べ、どこが違うか子どもの言葉で聞く。']],look:'全体の大きさをそろえ、部分の大きさを図や言葉で説明できるか。',offline:'同じ大きさの紙を2等分・4等分して重ねる。'},
 'demo-maps':{title:'都道府県の旅カード',creator:'demo-social',goal:'地域の位置を地図で確かめる',steps:['地域を選ぶ','地図で探す','特徴を確認する'],prep:'学習用の日本地図・鉛筆',teacher:[['予想','選んだ都道府県は日本のどのあたりにあるかな？ 位置の手がかりを考える。'],['探索','地域を選び、地図で探す手順を確認。周辺の県や海との位置関係にも注目する。'],['説明','白地図に位置を書き、近くの県や海を手がかりに位置を説明する。']],parent:[['予想','地図で知っている都道府県を一つ選ぶ。'],['探索','地域を選んで地図で探し、近くに何があるか話す。'],['説明','地図を指さし、位置の手がかりを一つ説明してもらう。']],look:'地図上の位置と、その位置を判断した手がかりを結び付けられるか。',offline:'手元の正確な日本地図で位置を探し、白地図で確かめる。'},
 'demo-water':{title:'水のとけ方ラボ',creator:'demo-science',goal:'条件をそろえて比べる視点を持つ',steps:['予想する','条件を選ぶ','結果を比べる'],prep:'条件比較の記録用紙・鉛筆',teacher:[['予想','水の量と温度のどちらか一つを変えたら、物の溶け方はどうなると予想する？'],['条件比較','変える条件とそろえる条件を表に整理し、条件を選んで結果を比べる手順を確認する。'],['考察','どの条件を変えた比較なのかを説明し、実際の実験で確かめたいことを記録する。']],parent:[['予想','水の量や温度を変えると何が変わりそうか聞く。'],['条件比較','一度に変える条件を一つにする理由を話しながら、比較の手順を確かめる。'],['考察','予想と比較の見方を紙に書く。家庭で加熱実験は求めない。']],look:'変える条件とそろえる条件を区別し、比較の根拠を説明できるか。',offline:'条件カードを並べ、どの2条件なら公平に比較できるかを紙上で考える。'},
 'demo-industry':{title:'ものが届くまで',creator:'demo-social',goal:'生産と輸送のつながりを考える',steps:['商品を選ぶ','道のりを見る','理由を考える'],prep:'紙・鉛筆（流れ図用）',teacher:[['予想','身近な商品は工場から店に届くまで、どんな場所を通るだろう？'],['探索','商品を選んで道のりを見る手順を確認し、生産・輸送・販売のつながりを整理する。'],['説明','想定した道のりを矢印で描き、運ぶ仕組みが必要な理由を説明する。']],parent:[['予想','家にある商品を一つ選び、どこから来たか考える。'],['探索','道のりを見る手順を一緒に確かめる。'],['説明','工場・運ぶ人・お店を紙に描いてつなげる。']],look:'物が届くまでの役割とつながりを、自分の流れ図で説明できるか。',offline:'工場・輸送・店舗のカードを並べて流れと理由を考える。'},
 'demo-reading':{title:'文章のひみつメモ',creator:'demo-math',goal:'理由を文章から探す',steps:['文章を読む','根拠を選ぶ','説明する'],prep:'利用許可のある短い文章・鉛筆',teacher:[['読む','問いに対する自分の考えを持ち、本文のどこが手がかりになりそうか探す。'],['根拠を選ぶ','文章から根拠を選ぶ手順を確認し、自分の考えと本文の記述を結び付ける。'],['説明','「本文に〜とあるから、〜と考えた」の形で説明し、根拠が適切か見直す。']],parent:[['読む','短い文章を読み、どう考えたか聞く。'],['根拠を選ぶ','どの言葉が手がかりになったか、本文を指してもらう。'],['説明','考えと根拠を一つずつ話し、別の考えも本文で確かめる。']],look:'考えと、それを支える本文の記述を分けて説明できるか。',offline:'短い文章の根拠に線を引き、理由を紙に書く。'},
 'demo-timer':{title:'授業の時間ボード',creator:'demo-teacher',goal:'活動ごとの時間を見通せるようにする',steps:['時間を選ぶ','提示する','次の活動へ'],prep:'提示用画面・授業の活動予定',teacher:[['準備','活動の目的と終了の合図を決め、提示画面が見えるか確認する。'],['提示','活動時間を選んで提示する手順を確認。終了前の声かけなど、必要な配慮を併用する。'],['切り替え','次の活動を言葉でも伝え、必要なら予定を調整する。時間で児童の能力を評価しない。']],look:'活動の見通しと切り替えを支援できたか、先生が運用を振り返る。',offline:'黒板に活動の順番と終了時刻を書き、声かけで補う。'}
};
const usageEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function makeUsagePlan(app,role,visible,revision){
 if(visible!==true||!['teacher','parent'].includes(role)||!app||app.contentSource!=='fictional-demo'||app.ownerType!=='creator'||!Object.hasOwn(USAGE_IDEAS,app.appId)||app.url!=='https://'+app.appId+'.example.invalid/'||!Array.isArray(app.audiences)||!app.audiences.includes(role)||!Number.isInteger(revision)||revision<1)return null;
 const x=USAGE_IDEAS[app.appId];
 // Invalidate a curated teaching proposal if fixture content changes.
 if(app.title!==x.title||app.creatorId!==x.creator||!Array.isArray(app.learningGoals)||app.learningGoals.length!==1||app.learningGoals[0]!==x.goal||!Array.isArray(app.steps)||app.steps.length!==3||!app.steps.every((s,i)=>s===x.steps[i])||!x[role])return null;
 const tool=app.appId==='demo-timer';
 const phases=x[role].map(([label,activity],i)=>({id:['before','during','after'][i],label,activity}));
 return {mode:'fictional-usage-plan',appId:app.appId,revision,role,title:x.title,goal:x.goal,kind:tool?'teacher-tool':'learning',prep:x.prep,phases,look:x.look,offline:x.offline,actualAppVerified:false,officialAlignmentVerified:false,publicationApproved:false,learningEffectVerified:false};
}
function usagePlanDraft(p){
 if(p?.mode!=='fictional-usage-plan'||p.actualAppVerified!==false||p.officialAlignmentVerified!==false||p.publicationApproved!==false||p.learningEffectVerified!==false)return null;
 return ['【架空・未承認の活用提案／編集用】','作品：'+p.title+'（版 '+p.revision+'）','対象：'+(p.role==='teacher'?'先生':'保護者'),(p.kind==='teacher-tool'?'利用のねらい：':'学習のねらい：')+p.goal,'用意：'+p.prep,...p.phases.map((x,i)=>(i+1)+'. '+x.label+'｜'+x.activity),'見取り・振り返り：'+p.look,'端末なしの代替：'+p.offline,'正式な単元配当・実操作・授業時間・学習効果・掲載許諾は未確認。実アプリの機能や結果を保証しない。'].join('\n');
}
function usagePlanMarkup(p){
 if(!usagePlanDraft(p))return '';
 const E=usageEsc,role=p.role==='teacher'?'授業':'家庭';
 return '<section class="usage-plan" data-usage-app="'+E(p.appId)+'" data-usage-role="'+E(p.role)+'" data-usage-kind="'+E(p.kind)+'" data-usage-revision="'+E(p.revision)+'"><p class="usage-eyebrow">'+(p.kind==='teacher-tool'?'CLASSROOM SUPPORT':'LEARNING IN ACTION')+' / 架空見本</p><h2>'+role+'での具体的な活用プラン</h2><p class="usage-goal"><strong>'+(p.kind==='teacher-tool'?'利用のねらい':'学習のねらい')+'</strong><span>'+E(p.goal)+'</span></p><p class="usage-prep"><strong>用意するもの</strong> '+E(p.prep)+'</p><ol class="usage-flow">'+p.phases.map((x,i)=>'<li data-usage-phase="'+E(x.id)+'"><div class="usage-phase-head"><span class="usage-index">0'+(i+1)+'</span><span class="usage-stage">'+['使う前','使うとき','使ったあと'][i]+'</span></div><h3>'+E(x.label)+'</h3><p>'+E(x.activity)+'</p></li>').join('')+'</ol><div class="usage-reflection"><div><h3>'+(p.kind==='teacher-tool'?'運用の振り返り':p.role==='teacher'?'見取りの視点':'子どもの説明を聞く視点')+'</h3><p>'+E(p.look)+'</p></div><div><h3>端末を使わない代替活動</h3><p>'+E(p.offline)+'</p></div></div><p class="usage-disclosure">開発・編集用の架空提案です。実アプリの操作・正式な単元配当・所要時間・効果・掲載許諾は未確認です。</p></section>';
}
export {makeUsagePlan,usagePlanDraft,usagePlanMarkup};
