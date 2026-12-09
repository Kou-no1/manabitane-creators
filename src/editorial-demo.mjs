
const EDITOR_THEMES=[
 {id:"math-practice",title:"算数の苦手を復習する",role:"parent",subject:"算数",purposes:["basic","practice"],intro:"数や図形の意味を操作しながら確かめる教材を集める。"},
 {id:"science-lesson",title:"理科の授業で予想・観察する",role:"teacher",subject:"理科",purposes:["lesson","preview","explore"],intro:"予想・観察・考察につながる教材を集める。"},
 {id:"social-inquiry",title:"社会の調べ学習に使う",role:"child",subject:"社会",purposes:["explore"],intro:"地図や産業のつながりを調べる教材を集める。"},
 {id:"language-practice",title:"ことばと文章を学ぶ",role:"child",subject:"国語",purposes:["basic","practice"],intro:"ことばの意味や文章の根拠を考える教材を集める。"},
 {id:"lesson-tools",title:"授業準備・提示を助ける",role:"teacher",subject:"授業支援",purposes:["presentation","tool"],intro:"先生の授業準備や提示に使うツールを集める。"}
];
const EDITOR_GRADES={e1:"小学1年",e2:"小学2年",e3:"小学3年",e4:"小学4年",e5:"小学5年",e6:"小学6年",early:"幼児",j1:"中学1年",j2:"中学2年",j3:"中学3年",high:"高校"};
function editorialCandidates(apps,book,themeId,grade,visible){
 const theme=EDITOR_THEMES.find(t=>t.id===themeId);
 if(!theme||typeof visible!=="function"||(grade&&!Object.hasOwn(EDITOR_GRADES,grade))||(themeId==="lesson-tools"&&grade))return [];
 return apps.filter(a=>a.contentSource==="fictional-demo"&&visible(a,book)&&a.audiences.includes(theme.role)&&a.purposes.some(p=>theme.purposes.includes(p))&&a.alignments.some(t=>t.subject===theme.subject&&(!grade||t.grade===grade))).map(a=>({appId:a.appId,revision:book[a.appId].revision,title:a.title,summary:a.summary,creatorId:a.creatorId,ownerType:a.ownerType,gradeLabels:[...new Set(a.alignments.filter(t=>t.subject===theme.subject).map(t=>EDITOR_GRADES[t.grade]??"学年非限定"))]}));
}
function editorialSelect(selection,candidates,id,action){
 if(!Array.isArray(selection)||!Array.isArray(candidates)||!["toggle","up","down"].includes(action))return null;
 const current=selection.filter((s,i)=>candidates.some(c=>c.appId===s.appId&&c.revision===s.revision)&&selection.findIndex(t=>t.appId===s.appId)===i).slice(0,5);
 const i=current.findIndex(s=>s.appId===id),candidate=candidates.find(c=>c.appId===id);
 if(action==="toggle"){
  if(i>=0)return current.filter(s=>s.appId!==id);
  if(!candidate||current.length>=5)return null;
  return [...current,{appId:id,revision:candidate.revision}];
 }
 const j=i+(action==="up"?-1:1);
 if(i<0||j<0||j>=current.length)return null;
 [current[i],current[j]]=[current[j],current[i]];return current;
}
function editorialDraft(apps,book,themeId,grade,selection,visible,creators){
 const theme=EDITOR_THEMES.find(t=>t.id===themeId);
 if(!theme||!Array.isArray(selection))return null;
 const available=editorialCandidates(apps,book,themeId,grade,visible);
 const chosen=selection.filter((s,i)=>available.some(a=>a.appId===s.appId&&a.revision===s.revision)&&selection.findIndex(x=>x.appId===s.appId)===i).slice(0,5).map(s=>available.find(a=>a.appId===s.appId));
 const audience={child:"子ども",parent:"保護者",teacher:"先生"}[theme.role];
 const title=theme.title+(grade&&Object.hasOwn(EDITOR_GRADES,grade)?"｜"+EDITOR_GRADES[grade]:"");
 const notice="【架空・未承認】編集特集の原稿見本。実作品・実作者・利用実績の紹介ではありません。";
 const rows=chosen.map(a=>({...a,author:creators.find(c=>c.id===a.creatorId)?.displayName??"架空作者（未確認）",reason:theme.subject+"・"+a.gradeLabels.join("／")+"・目的に合う架空作品"}));
 const text=[notice,title,"対象："+audience,theme.intro,"選定基準：対象者・教科・利用目的"+(grade?"・選んだ学年":""),"作品の順序は編集者の指定であり、人気や学習効果のランキングではありません。",...rows.flatMap((a,i)=>[(i+1)+". "+a.title+"（"+(a.ownerType==="original"?"Originals":"Creators")+"）",a.summary,"作者："+a.author,"選定理由："+a.reason]),"利用条件・単元配当・画像許諾・公開URLは実確認後に追記。掲載・発信は別途承認。"].join("\n\n");
 return {title,notice,rows,removed:selection.length-rows.length,description:theme.intro,audience,text,ready:rows.length>0,publicationReady:false};
}

export {EDITOR_THEMES,EDITOR_GRADES,editorialCandidates,editorialSelect,editorialDraft};
