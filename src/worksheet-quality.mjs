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
function paperSampleMarkup(s){
 if(s?.mode!=='fictional-originals-paper-sample'||s.publicationApproved!==false)return '';
 const diagram=x=>'<div class="paper-diagram" role="img" aria-label="同じ数の点を囲ったまとまりの図。点とまとまりの数を数えます。">'+Array.from({length:x.groups},()=>'<span class="paper-group" aria-hidden="true">'+Array.from({length:x.perGroup},()=>'<span class="paper-dot"></span>').join('')+'</span>').join('')+'</div>';
 const blank=label=>'<span class="paper-blank" aria-label="'+paperEsc(label)+'"></span>';
 const header=(title,n)=>'<div class="paper-header"><p>まなびたね Originals｜架空の紙面設計見本</p><h3>'+paperEsc(title)+'</h3><p>開発・確認用／配布・販売不可／学年・実教材は未照合　'+n+' / 2</p></div>';
 const student=s.exercises.map((x,i)=>'<section class="paper-question" data-paper-exercise="'+x.id+'"><h4>もんだい '+(i+1)+'</h4><p>まとまりを見て、数と式をかこう。</p>'+diagram(x)+'<p class="paper-fields">1つに '+blank('1つのまとまりの数')+' こ ／ まとまり '+blank('まとまりの数')+' つ</p><p class="paper-equation">しき： '+blank('かけられる数')+' × '+blank('かける数')+' ＝ '+blank('全部の数')+'</p><p>どうしてその式になるのかな？</p><div class="paper-writing" aria-label="考え方を書く場所"><span></span><span></span></div></section>').join('');
 const answer=s.exercises.map((x,i)=>'<section class="paper-question" data-paper-answer="'+x.id+'"><h4>もんだい '+(i+1)+' の考え方</h4>'+diagram(x)+'<p>1つのまとまりは '+x.perGroup+'こ。それが '+x.groups+'つ あります。</p><p class="paper-equation">'+x.perGroup+' × '+x.groups+' ＝ '+x.total+'</p><p>「1つ分の数 × いくつ分」で、全部の数を表します。</p><p class="paper-hint">つまずいたら、先に囲みの中の点を数え、そのあと囲みの数を数えてみましょう。</p></section>').join('');
 return '<div id="paper-preview" class="paper-preview"><section class="paper-sheet" data-paper-page="student">'+header(s.title,1)+'<p class="paper-instruction">点のまとまりを見て、1つ分・いくつ分・全部の数を考えよう。</p>'+student+'<p class="paper-end">かけ算タイル（架空）と対応する紙面の試作。実アプリURL・QRコードなし。</p></section><section class="paper-sheet" data-paper-page="answer">'+header('解答と考え方',2)+answer+'<p class="paper-end">この解説は架空の設計見本です。正式な学年配当・配布・販売の承認はありません。</p></section></div>';
}

export {PAPER_MODES,PAPER_STATES,PAPER_CRITERIA,paperSnapshot,paperSetMode,paperSetMark,paperDraft,paperSample,paperSampleMarkup};
