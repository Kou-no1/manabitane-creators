export function unitChoices(items,f,eligible){
 const map=new Map();
 for(const a of items){
  if(!eligible(a,f,["unit","purpose","owner","device","price","login","q"]))continue;
  for(const t of a.alignments){
   if((f.grade&&t.grade!==f.grade)||(f.subject&&t.subject!==f.subject))continue;
   const key=JSON.stringify([t.subject,t.unitId]);
   if(!map.has(key))map.set(key,{subject:t.subject,unitId:t.unitId,unitTitle:t.unitTitle,childTitle:t.childTitle,grades:[],titles:[]});
   const row=map.get(key);
   if(!row.grades.includes(t.grade))row.grades.push(t.grade);
   if(!row.titles.includes(t.unitTitle))row.titles.push(t.unitTitle);
  }
 }
 return [...map.values()].map(row=>({...row,count:items.filter(a=>eligible(a,{...f,subject:row.subject,unit:row.unitId})).length}));
}

export function selectUnit(f,subject,unitId,choices){
 if(!choices.some(c=>c.subject===subject&&c.unitId===unitId))return {...f};
 return {...f,subject,unit:f.subject===subject&&f.unit===unitId?"":unitId};
}

export function starterFilters(f,task){
 const clear={subject:"",unit:"",purpose:"",owner:"",device:"",price:"",login:"",q:""};
 if(task==="unsure")return {...f,...clear};
 if(task==="practice")return {...f,...clear,purpose:"practice"};
 if(task==="teacher-tool"&&f.role==="teacher")return {...f,...clear,grade:"",purpose:"tool"};
 return {...f};
}

export function createMarketingDraft(a,c,audience){
 if(!a||!c||a.contentSource!=="fictional-demo"||a.ownerType!=="creator"||!/^demo-[a-z0-9-]+$/.test(a.appId)||a.creatorId!==c.id||!["teacher","parent"].includes(audience)||!a.audiences.includes(audience))return null;
 const clean=x=>String(x??"").replace(/[\u0000-\u001f\u007f]/g," ").trim();
 const title=clean(a.title),name=clean(c.displayName),summary=clean(a.summary),goal=a.learningGoals.map(clean).join("、"),steps=a.steps.map(clean),gradeNames={early:"幼児",e1:"小1",e2:"小2",e3:"小3",e4:"小4",e5:"小5",e6:"小6",j1:"中1",j2:"中2",j3:"中3",high:"高校",any:"学年非限定"};
 const units=[...new Set(a.alignments.map(t=>`${gradeNames[t.grade]??"未確認"}・${clean(t.subject)}・${clean(t.unitTitle)}`))].join("／");
 const opening=audience==="teacher"?"授業で使える教材を探している先生へ。":"家庭で一緒に学べる教材を探している保護者へ。";
 const use=audience==="teacher"?"授業前にねらいと操作を確認し、提示・個別学習などに合う場面を検討する。":"大人が先に操作と利用条件を確認し、子どもと一緒に取り組む場面を選ぶ。";
 return {
 notice:"【架空・未承認の下書き】実作品の説明ではありません。作者確認、権利・利用条件・掲載承認の後に編集してください。",
 introduction:`${title}（${name}）\n${summary}\n学習のねらい：${goal}\n対象の目安：${units}\n使い方：${steps.map((x,i)=>`${i+1}. ${x}`).join("／")}\n${use}\n料金・安全性・端末・リンクは実作品確認後に記載。`,
 social:`${opening}\n${title}：${summary}\nねらい：${goal}\n対象の目安：${units}\n紹介ページのURLは掲載承認後に追記。\n#教育アプリ #教材研究`,
 seo:`title案：${title}｜${clean(a.alignments[0]?.subject)}の学習教材｜まなびたね Creators\ndescription案：${summary} ${goal}。対象・使い方・利用条件・作者の紹介を確認できるページ。\ncanonical・OGP URL：公開先確定後に設定。`,
 ogp:`横長1200×630の構成案。左に「${title}」、右に許諾済み実画面（未取得）。作者：${name}。Creators／外部作品の表示。文字のコントラストを確保し、児童の氏名・顔・学校情報は載せない。`,
 video:`0–3秒：${title}と学習のねらい\n3–9秒：${steps[0]??"実操作を確認"}\n9–15秒：${steps[1]??"次の操作を確認"}\n15–21秒：${steps[2]??"結果を確認"}\n21–25秒：利用対象・条件・作者を表示（確認後）。実画面の許諾と字幕の確認が必要。`,
 useCase:use+"\n学習のねらいに合う活動を選び、操作後に理由や気付きを言葉にする。所要時間・効果は未計測。"
 };
}
