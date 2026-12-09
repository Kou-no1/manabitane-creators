const LEARNING_PATHS=[
 {id:"first",roles:["","child","parent","teacher"],title:"まずはきほん",sub:"学習の入口・基本の練習",purpose:"basic",keepGrade:true},
 {id:"practice",roles:["","child","parent","teacher"],title:"苦手を復習する",sub:"できるところから繰り返す",purpose:"practice",keepGrade:true},
 {id:"explore",roles:["","child","parent","teacher"],title:"調べる・探究する",sub:"操作して考え、気づきを広げる",purpose:"explore",keepGrade:true},
 {id:"lesson",roles:["teacher"],title:"授業で使う教材",sub:"導入・予想・観察に活用する",purpose:"lesson",keepGrade:true},
 {id:"tool",roles:["teacher"],title:"授業準備・校務",sub:"学年を問わない先生用ツール",purpose:"tool",keepGrade:false}
];
const LANDING_FILTERS={role:"",grade:"",subject:"",unit:"",purpose:"",owner:"",device:"",price:"",login:"",q:""};
function learningPathFilters(f,id){
 const path=LEARNING_PATHS.find(x=>x.id===id);
 if(!path||!path.roles.includes(f.role))return null;
 return {...LANDING_FILTERS,role:f.role||"child",grade:path.keepGrade?f.grade||"":"",purpose:path.purpose};
}
function learningPaths(items,f,eligible){
 if(typeof eligible!=="function")return [];
 return LEARNING_PATHS.filter(x=>x.roles.includes(f.role)).map(x=>{
  const filters=learningPathFilters(f,x.id);
  return {id:x.id,title:x.title,sub:x.sub,count:items.filter(a=>eligible(a,filters)).length,filters};
 });
}
function showUnitChoices(f){return !!(f.grade||f.subject||f.unit);}
function activeFilterLabels(f,labels){
 const rows=[];
 for(const k of ["grade","subject","unit","purpose","owner","device","price","login","q"]){
  if(!f[k])continue;
  rows.push({key:k,label:k==="q"?"キーワード："+f.q:labels?.[k]?.[f[k]]||f[k]});
 }
 return rows;
}
function clearLearningFilter(f,key){
 if(!Object.hasOwn(LANDING_FILTERS,key)||key==="role")return {...f};
 const next={...f,[key]:""};
 if(key==="grade"){next.subject="";next.unit="";}
 if(key==="subject")next.unit="";
 return next;
}
// Only build-verified local fictional assets can enter this display plan.
// Production media requires a separate approval pipeline, not this demo contract.
function selectDemoMedia(app,revision,entries,verifiedPaths){
 if(!app||app.contentSource!=="fictional-demo"||!/^demo-[a-z0-9-]{1,64}$/.test(app.appId||"")||!Number.isInteger(revision)||revision<1||!Array.isArray(entries)||!(verifiedPaths instanceof Set))return [];
 const prefix="media/"+app.appId+"/v"+revision+"/";
 const seen=new Set(),out=[];
 for(const x of entries){
  if(!x||x.appId!==app.appId||x.revision!==revision||x.mode!=="fictional-demo"||x.status!=="mock-approved"||!["card","detail","poster","clip"].includes(x.slot)||typeof x.path!=="string"||!x.path.startsWith(prefix)||!/^[a-z0-9-]+\.(webp|png|jpg|mp4)$/.test(x.path.slice(prefix.length))||!verifiedPaths.has(x.path)||typeof x.sha256!=="string"||!/^[0-9a-f]{64}$/.test(x.sha256)||typeof x.alt!=="string"||!x.alt.trim()||x.alt.length>240||!Number.isInteger(x.width)||!Number.isInteger(x.height)||x.width<1||x.height<1||x.width>4096||x.height>4096||seen.has(x.slot))continue;
  const isClip=x.slot==="clip";
  if(isClip!==x.path.endsWith(".mp4"))continue;
  if(isClip&&(!Number.isFinite(x.duration)||x.duration<3||x.duration>8||x.muted!==true||x.captions!==true))continue;
  seen.add(x.slot);
  out.push({slot:x.slot,path:x.path,alt:x.alt,width:x.width,height:x.height,sha256:x.sha256,...(isClip?{duration:x.duration,muted:true,captions:true}:{})});
 }
 return out;
}

export {LEARNING_PATHS,LANDING_FILTERS,learningPathFilters,learningPaths,showUnitChoices,activeFilterLabels,clearLearningFilter,selectDemoMedia};
