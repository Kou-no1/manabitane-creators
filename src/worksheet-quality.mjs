// Master v2.7: optional paper-material review rehearsal, never approval or evidence.
const PAPER_MODES={unknown:'提供予定を確認する',none:'紙教材の提供なし',planned:'紙教材を制作予定',existing:'紙教材がある想定'};
const PAPER_STATES={unknown:'未確認',review:'要改善',read:'確認の印（練習）'};
const PAPER_CRITERIA=[
 {id:'goal',label:'学習目標と視覚素材',hint:'図・写真・表などが何を考える助けになるか整理。文章中心の課題は図を省く学習上の理由を確認する。'},
 {id:'diagram',label:'図・設問・数値の一致',hint:'数・目盛り・位置・記号・ラベルをデータと照合し、問題用と解説用で答えの漏れを防ぐ。'},
 {id:'writing',label:'書き込む場所と手順',hint:'指示→見る・考える→記入→確認が自然につながり、鉛筆で書ける余白があるか。'},
 {id:'answers',label:'解答・考え方・つまずき支援',hint:'正答だけでなく必要な図、途中過程、考え方を示す。問題と別ページにできるか確認。'},
 {id:'print',label:'白地・文字・白黒識別',hint:'読みやすい文字、余白、線・形・ラベル。色がなくても分かり、不要なインク消費がないか。'},
 {id:'render',label:'全ページの実レンダリングと実寸確認',hint:'カラー・白黒、ページ切れ、記入欄、重なり、文字・画像の実効解像度を確認する。'},
 {id:'rights',label:'素材・出典・印刷配布の権利',hint:'実写・生成イラスト・説明用モデルを区別し、版・出典・用途・許諾を確認する。'},
 {id:'connection',label:'紙とアプリの対応・利用条件',hint:'lessonId・worksheetId・appId等の対応、実機で確認したリンクのみ。印刷だけでも必要な活動を理解できるか。'}
];
function paperSnapshot(state,role){
 if(role!=='teacher')return null;
 const mode=Object.hasOwn(PAPER_MODES,state?.mode)?state.mode:'unknown';
 const applicable=['planned','existing'].includes(mode),marks=state?.marks&&typeof state.marks==='object'&&!Array.isArray(state.marks)?state.marks:{};
 const rows=applicable?PAPER_CRITERIA.map(c=>({...c,status:Object.hasOwn(marks,c.id)&&Object.hasOwn(PAPER_STATES,marks[c.id])?marks[c.id]:'unknown'})):[];
 return {mode:'fictional-paper-quality',scope:mode,applicable,rows,total:rows.length,read:rows.filter(r=>r.status==='read').length,review:rows.filter(r=>r.status==='review').length,unknown:rows.filter(r=>r.status==='unknown').length,actualFiles:0,printQualityVerified:false,rightsVerified:false,reviewPassed:false,publicationApproved:false};
}
function paperSetMode(state,mode,role){
 if(role!=='teacher'||!Object.hasOwn(PAPER_MODES,mode))return null;
 const s=paperSnapshot(state,role);
 return {mode,marks:mode===s.scope?Object.fromEntries(s.rows.map(r=>[r.id,r.status])):{}};
}
function paperSetMark(state,id,status,role){
 const s=paperSnapshot(state,role);
 if(!s?.applicable||!s.rows.some(r=>r.id===id)||!Object.hasOwn(PAPER_STATES,status))return null;
 return {mode:s.scope,marks:Object.fromEntries(s.rows.map(r=>[r.id,r.id===id?status:r.status]))};
}
function paperDraft(s){
 if(s?.mode!=='fictional-paper-quality'||s.publicationApproved!==false||s.printQualityVerified!==false)return null;
 return ['【紙教材の品質確認・練習用・未審査】','対象：'+PAPER_MODES[s.scope],s.applicable?'確認の印 '+s.read+' / '+s.total+'（実証跡ではない）':'紙教材なし／提供状況の確認では、紙教材制作を強制しない。',...s.rows.map(r=>r.label+'：'+PAPER_STATES[r.status]+'｜'+r.hint),'全ページの目視、実寸・白黒印刷、正答・権利の確認は別工程。印は審査合格、実ファイル確認、掲載許諾を意味しない。','外部送信・申請・公開は行わない。'].join('\n');
}
// A single independent Originals demonstration. Counts and answer use one canonical model.
function paperSample(app,visible){
 if(visible!==true||app?.appId!=='demo-times'||app.ownerType!=='original'||app.contentSource!=='fictional-demo'||app.url!=='https://demo-times.example.invalid/')return null;
 const exercises=[{id:'a',perGroup:3,groups:4},{id:'b',perGroup:5,groups:3}].map(x=>({...x,total:x.perGroup*x.groups}));
 return {mode:'fictional-originals-paper-sample',appId:'demo-times',lessonId:'demo-times-mul-grouping',worksheetId:'demo-times-mul-paper-v1',title:'おなじ数のまとまりを式にしよう',exercises,officialAlignmentVerified:false,publicationApproved:false};
}
const paperEsc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function paperSampleMarkup(s,scope='both'){
 if(s?.mode!=='fictional-originals-paper-sample'||s.publicationApproved!==false||!['student','answer','both'].includes(scope))return '';
 const diagram=x=>'<div class="paper-diagram" role="img" aria-label="同じ数の点を囲ったまとまりの図。点とまとまりの数を数えます。">'+Array.from({length:x.groups},()=>'<span class="paper-group" aria-hidden="true">'+Array.from({length:x.perGroup},()=>'<span class="paper-dot"></span>').join('')+'</span>').join('')+'</div>';
 const blank=label=>'<span class="paper-blank" aria-label="'+paperEsc(label)+'"></span>';
 const header=(title,n)=>'<div class="paper-header"><p>まなびたね Originals｜架空の紙面設計見本</p><h3>'+paperEsc(title)+'</h3><p>開発・確認用／配布・販売不可／学年・実教材は未照合　'+(n===1?'児童用問題':'教師用解答')+'</p></div>';
 const student=s.exercises.map((x,i)=>'<section class="paper-question" data-paper-exercise="'+x.id+'"><h4>もんだい '+(i+1)+'</h4><p>まとまりを見て、数と式をかこう。</p>'+diagram(x)+'<p class="paper-fields">1つに '+blank('1つのまとまりの数')+' こ ／ まとまり '+blank('まとまりの数')+' つ</p><p class="paper-equation">しき： '+blank('かけられる数')+' × '+blank('かける数')+' ＝ '+blank('全部の数')+'</p><p>どうしてその式になるのかな？</p><div class="paper-writing" aria-label="考え方を書く場所"><span></span><span></span></div></section>').join('');
 const answer=s.exercises.map((x,i)=>'<section class="paper-question" data-paper-answer="'+x.id+'"><h4>もんだい '+(i+1)+' の考え方</h4>'+diagram(x)+'<p>1つのまとまりは '+x.perGroup+'こ。それが '+x.groups+'つ あります。</p><p class="paper-equation">'+x.perGroup+' × '+x.groups+' ＝ '+x.total+'</p><p>「1つ分の数 × いくつ分」で、全部の数を表します。</p><p class="paper-hint">つまずいたら、先に囲みの中の点を数え、そのあと囲みの数を数えてみましょう。</p></section>').join('');
 const studentPage='<section class="paper-sheet" data-paper-page="student">'+header(s.title,1)+'<p class="paper-instruction">点のまとまりを見て、1つ分・いくつ分・全部の数を考えよう。</p>'+student+'<p class="paper-end">かけ算タイル（架空）と対応する紙面の試作。実アプリURL・QRコードなし。</p></section>';
 const answerPage='<section class="paper-sheet" data-paper-page="answer">'+header('解答と考え方',2)+answer+'<p class="paper-end">この解説は架空の設計見本です。正式な学年配当・配布・販売の承認はありません。</p></section>';
 return '<div id="paper-preview" class="paper-preview" data-print-scope="'+scope+'">'+(scope==='student'?studentPage:scope==='answer'?answerPage:studentPage+answerPage)+'</div>';
}

// Adult-facing editorial bridge. This is an internal learning sequence, not a real app deep link.
function paperLearningPlan(app,visible,role){
 if(!['parent','teacher'].includes(role)||!Array.isArray(app?.audiences)||!app.audiences.includes(role))return null;
 const sample=paperSample(app,visible);
 if(!sample)return null;
 const steps=[
  {id:'digital',label:'アプリでまとまりを考える',task:'「まとまりを選ぶ」「式を作る」「答えをたしかめる」という架空の操作手順を確認する。',support:role==='teacher'?'1つ分の数といくつ分かを、それぞれ指さして説明する場面を考える。':'「1つのまとまりに何個ある？」と声をかけ、子どもの説明を聞く。'},
  {id:'paper',label:'紙に数と式を書く',task:'点のまとまりを数え、1つ分・いくつ分・全部の数を区別し、式と考え方を記入する。',support:role==='teacher'?'解答解説は問題と分け、1つ分とまとまりの数を取り違えた場合の発問を準備する。':'答えを先に教えず、囲みの中を数える→囲みの数を数える、の順に支援する。'},
  {id:'transfer',label:'身近なものでもう一度考える',task:'紙に同じ数の丸をいくつかのまとまりに分けて描き、式で説明する。',support:role==='teacher'?'別のまとまりでも考え方が使えるか、説明や図を見て確かめる。点数で能力を断定しない。':'鉛筆と紙だけでも取り組める。子どもが作った図の式を一緒に確かめる。'},
  {id:'return',label:'アプリの学び方へ戻る',task:'紹介ページで学習目標と操作手順を見直し、次の練習を考える。',support:'実アプリの起動や学習履歴の共有は行わない。実際のモード連動は動作確認後に設計する。'}
 ];
 return {mode:'fictional-paper-learning-plan',appId:sample.appId,lessonId:sample.lessonId,worksheetId:sample.worksheetId,worksheetTitle:sample.title,role,steps,preparations:['紙','鉛筆','必要に応じて消しゴム'],printPages:2,externalLinkVerified:false,deepLinkVerified:false,qrAvailable:false,actualProduct:false,distributionApproved:false,publicationApproved:false};
}
function paperLearningDraft(p){
 if(p?.mode!=='fictional-paper-learning-plan'||p.publicationApproved!==false||p.distributionApproved!==false)return null;
 return ['【架空の紙・デジタル活用計画／内部確認用・配布不可】','対象：'+(p.role==='teacher'?'先生':'保護者'),'ねらい：1つ分・いくつ分・全部の数の関係を説明する。','用意するもの：'+p.preparations.join('・'),...p.steps.map((x,i)=>(i+1)+'. '+x.label+'｜'+x.task+' 支援：'+x.support),'対応：'+p.appId+' / '+p.lessonId+' / '+p.worksheetId,'A4問題・解説の設計見本2ページ。実物の紙教材・実アプリ・QR・配布許諾・学習効果は未確認。'].join('\n');
}

export {paperLearningPlan,paperLearningDraft,PAPER_MODES,PAPER_STATES,PAPER_CRITERIA,paperSnapshot,paperSetMode,paperSetMark,paperDraft,paperSample,paperSampleMarkup};
