// Editorial guidance for the fixed fictional catalog only. Not curriculum certification.
const GUIDES={
 "demo-times":{question:"同じ数のまとまりを、どう式に表せるかな？",watch:"同じ数ずつ並んでいることと、いくつ分あるかを確かめる。",prompts:["1つのまとまりには何個ある？","同じまとまりはいくつある？","式のそれぞれの数は何を表している？"],follow:"身の回りの同じ数のまとまりを探して、絵や式で説明してみる。"},
 "demo-frac":{question:"同じ大きさの全体を分けたとき、どちらが大きいかな？",watch:"全体の大きさが同じか、等しく分けられているかを意識する。",prompts:["何等分したピースかな？","同じ全体を使って重ねるとどうなる？","大きさを比べた理由を説明できる？"],follow:"紙の帯を等分して、分け方が違う分数の大きさを比べる。"},
 "demo-maps":{question:"地域は日本のどのあたりにあるかな？",watch:"形だけでなく、周囲の海や隣の地域との関係を確かめる。",prompts:["地図のどのあたりにある？","近くにどんな地域がある？","地図と地域の特徴をどう結び付けられる？"],follow:"地図帳で位置を確かめ、別の地域との共通点や違いを調べる。"},
 "demo-water":{question:"水に溶ける量を比べるには、何をそろえればよいかな？",watch:"比べたい条件以外をそろえることに注目する。溶ける速さと量を混同しない。",prompts:["今回変える条件は何？","同じにしておく条件は何？","結果から何がいえて、何はまだいえない？"],follow:"実験計画をノートに整理する。実際の実験は先生や保護者の指示と安全確認のもとで行う。"},
 "demo-words":{question:"この場面では、どのことばがぴったりかな？",watch:"言葉の意味だけでなく、誰が何をしている場面かを確かめる。",prompts:["どんな場面？","そのことばを選んだ理由は？","別の場面でも使えるかな？"],follow:"選んだことばを使って短い文を作り、意味が伝わるか読み返す。"},
 "demo-industry":{question:"身近な商品は、どんな人や場所を経て届くのかな？",watch:"生産と輸送を別々に見ず、仕事どうしのつながりに注目する。",prompts:["どこで作られている？","どんな経路で運ばれる？","運ぶ人の工夫にはどんなものがありそう？"],follow:"身近な商品の表示などを手がかりに、産地や輸送について調べる。"},
 "demo-nature":{question:"身近な生きものには、どんな共通点や違いがあるかな？",watch:"見えた事実と、自分の予想や解釈を分けて考える。",prompts:["どこに注目して観察した？","共通点と違いは何？","さらに何を確かめたい？"],follow:"安全な場所で大人と観察し、気付いた特徴を絵や言葉で記録する。"},
 "demo-timer":{question:"活動時間の見通しを、どう分かりやすく伝えるか。",watch:"時間表示が学習を急がせるだけにならないよう、活動の目的と残り時間を一緒に示す。",prompts:["活動の目的は明確か？","全員が表示を見やすいか？","時間を延ばすなど柔軟に調整できるか？"],follow:"授業の活動ごとに必要な時間と提示方法を振り返る。"},
 "demo-shape":{question:"形を回すと、何が変わり、何が変わらないかな？",watch:"向きの違いと、形そのものの違いを区別する。",prompts:["どの部分を見て同じ形と考えた？","回したあと重ねるとどうなる？","向きが変わっても残る特徴は何？"],follow:"紙の図形を実際に回して重ね、気付いたことを説明する。"},
 "demo-reading":{question:"自分の考えを支える文は、どこにあるかな？",watch:"文章に書いてあることと、自分の考えを区別する。",prompts:["どの言葉が手がかり？","その文は考えをどう支える？","別の根拠と合わせて説明できる？"],follow:"短い文章を読み、根拠の言葉と自分の考えを分けてメモする。"},
 "demo-review-lab":{question:"観察の順序をどう考えればよいかな？",watch:"何を確かめるかを決め、条件と観察する順番を整理する。",prompts:["何を予想した？","どの条件を確かめる？","どんな気付きがあった？"],follow:"観察計画と気付きを、順序に沿ってノートにまとめる。"}
};
export function editorialGuide(app){
 if(!app||app.contentSource!=='fictional-demo'||!Object.hasOwn(GUIDES,app.appId))return null;
 const g=GUIDES[app.appId];
 // These are proposed lesson prompts, not verified app features or achievement claims.
 return {question:g.question,watch:g.watch,prompts:[...g.prompts],follow:g.follow,mode:'fictional-editorial-suggestion',officiallyAligned:false};
}
const SUBJECT_SLUGS={'算数':'math','理科':'science','社会':'social','国語':'language','総合':'inquiry','授業支援':'lesson-tools','生活':'life','体育':'pe','音楽':'music','図工':'art','外国語':'foreign-language','家庭':'home-economics','道徳':'morality'};
export function unitGroups(items){
 const groups=new Map();
 for(const a of items){
  // Unit pages are learning guides, not teacher-only work pages.
  if(!a.audiences.some(r=>r==='child'||r==='parent'))continue;
  for(const t of a.alignments){
   if(t.grade==='any'||!Object.hasOwn(SUBJECT_SLUGS,t.subject)||!/^e[1-6]$|^j[1-3]$|^early$|^high$/.test(t.grade)||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(t.unitId))continue;
   const path='units/'+t.grade+'/'+SUBJECT_SLUGS[t.subject]+'/'+t.unitId+'/index.html';
   const prev=groups.get(path);
   if(prev&&prev.unitTitle!==t.unitTitle)throw Error('conflicting fictional unit title');
   const g=prev||{path,grade:t.grade,subject:t.subject,unitId:t.unitId,unitTitle:t.unitTitle,items:[]};
   if(!g.items.some(x=>x.appId===a.appId))g.items.push(a);
   groups.set(path,g);
  }
 }
 return [...groups.values()].sort((a,b)=>a.path.localeCompare(b.path));
}
