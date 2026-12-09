const GATES=["adult_consent","ownership","media_rights","learning_accuracy","curriculum","device_test","free_login_terms","privacy_external","no_child_data","no_ads_tracking","no_chat_ai_posts","no_school_data","no_purchase_prompt","support_policy","change_notice"];
const LABELS=["成人確認・掲載同意","公開URLの管理根拠","画像・素材の利用許諾","学習内容の正確性","対象学年・単元の確認","端末・基本動作","料金・登録・利用条件","外部通信・プライバシー","児童データ入力・送信なし","広告・追跡なし","チャット・投稿・未審査AIなし","学校データ取扱いなし","購入誘導なし","規約・問い合わせ窓口","重大変更・撤回の手順"];
function demoFixture(a){
 return !!a&&a.contentSource==="fictional-demo"&&typeof a.appId==="string"&&/^demo-[a-z0-9-]{1,64}$/.test(a.appId)&&typeof a.slug==="string"&&/^demo-[a-z0-9-]{1,64}$/.test(a.slug)&&["original","creator"].includes(a.ownerType)&&typeof a.creatorId==="string"&&/^demo-[a-z0-9-]+$/.test(a.creatorId)&&typeof a.url==="string"&&/^https:\/\/[a-z0-9-]+\.example\.invalid\/$/.test(a.url);
}

function completeGates(checks){return Array.isArray(checks)&&checks.length===GATES.length&&new Set(checks).size===GATES.length&&GATES.every(g=>checks.includes(g));}

function makePendingFixture(catalog){
 const a=catalog.items.find(a=>a.appId==="demo-water");
 if(!demoFixture(a))throw Error("missing demo template");
 return {...a,appId:"demo-review-lab",slug:"demo-review-lab",title:"水の観察カード（架空申請）",summary:"観察の順序を考える架空の掲載候補。",learningGoals:["観察の順序を考える"],steps:["予想する","観察の条件を選ぶ","気付きを伝える"],url:"https://demo-review-lab.example.invalid/",creatorId:"demo-science"};
}

function initReviewBook(apps,pendingId){
 const book={},ids=new Set(),slugs=new Set();
 for(const a of apps){
  if(!demoFixture(a)||ids.has(a.appId)||slugs.has(a.slug))throw Error("invalid fictional fixture");
  ids.add(a.appId);slugs.add(a.slug);
  const pending=a.appId===pendingId;
  book[a.appId]={status:pending?"draft":"published",revision:1,checks:pending?[]:[...GATES],approval:pending?null:{revision:1,explicit:true,mode:"mock"},log:[]};
 }
 return book;
}

function reviewMove(record,action,{explicit=false}={}){
 if(!record||!Number.isInteger(record.revision)||record.revision<1||!Array.isArray(record.checks))return null;
 const routes={draft:{submit:"submitted",withdraw:"withdrawn"},submitted:{start:"reviewing",withdraw:"withdrawn"},reviewing:{candidate:"approved_candidate",changes:"changes_requested",reject:"rejected",withdraw:"withdrawn"},changes_requested:{submit:"submitted",withdraw:"withdrawn"},approved_candidate:{publish:"published",start:"reviewing",withdraw:"withdrawn"},published:{suspend:"suspended",update:"reviewing",withdraw:"withdrawn"},suspended:{start:"reviewing",withdraw:"withdrawn"},withdrawn:{},rejected:{}};
 if(!Object.hasOwn(routes,record.status)||!Object.hasOwn(routes[record.status],action))return null;
 const next=routes[record.status][action];
 if(next==="approved_candidate"&&!completeGates(record.checks))return null;
 if(next==="published"&&(explicit!==true||!completeGates(record.checks)))return null;
 const revision=record.revision+(action==="update"?1:0);
 const checks=["reviewing","submitted","changes_requested","withdrawn","rejected","suspended"].includes(next)?[]:[...record.checks];
 return {status:next,revision,checks,approval:next==="published"?{revision,explicit:true,mode:"mock"}:null,log:[`${record.status} → ${next} (v${revision})`,...(Array.isArray(record.log)?record.log:[])].slice(0,30)};
}

function reviewCheck(record,key,checked){
 if(!record||record.status!=="reviewing"||!Array.isArray(record.checks)||!GATES.includes(key)||typeof checked!=="boolean")return null;
 return {...record,checks:checked?[...new Set([...record.checks,key])]:record.checks.filter(g=>g!==key),approval:null};
}

function mockVisible(a,book){
 if(!demoFixture(a)||!book||!Object.hasOwn(book,a.appId))return false;
 const r=book[a.appId];
 return r?.status==="published"&&Number.isInteger(r.revision)&&r.revision>0&&r.approval?.mode==="mock"&&r.approval?.explicit===true&&r.approval.revision===r.revision&&completeGates(r.checks);
}

function demoProjection(apps,book){
 const scalar=["appId","slug","ownerType","creatorId","title","summary","url","pricingLabel","loginRequired","networkRequired","dataHandlingSummary","verificationScope","reviewedAt","updatedAt","contentSource","previewKind"];
 const arrays=["audiences","purposes","learningGoals","steps","freeFeatures","deviceSupport","featuredTags"];
 const fields=["grade","subject","unitId","unitTitle","childTitle","alignmentStatus"];
 const onlyScalar=(obj,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(obj,k)&&["string","boolean","number"].includes(typeof obj[k])).map(k=>[k,obj[k]]));
 return apps.filter(a=>mockVisible(a,book)).map(a=>{
  const out=onlyScalar(a,scalar);
  for(const k of arrays)out[k]=Array.isArray(a[k])?a[k].filter(x=>typeof x==="string"):[];
  out.alignments=Array.isArray(a.alignments)?a.alignments.filter(t=>t&&typeof t==="object").map(t=>onlyScalar(t,fields)):[];
  return out;
 });
}
export {GATES,LABELS,demoFixture,completeGates,makePendingFixture,initReviewBook,reviewMove,reviewCheck,mockVisible,demoProjection};
