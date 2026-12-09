const INTAKE_SECTIONS=[
 {id:"identity",title:"作者・公開URL",checks:[["adult","成人の作者として申請する（架空）"],["ownership","作品URLを管理する作者である（架空）"]]},
 {id:"conditions",title:"教育内容・利用条件",checks:[["conditions","学年・教科・無料範囲・登録条件を確認"],["privacy","児童データ・広告・追跡・チャット等の確認項目を理解した"]]},
 {id:"consent",title:"権利・掲載同意",checks:[["rights","素材の権利・掲載許諾について確認する"],["consent","掲載・修正依頼・停止・撤回の条件を理解した"]]}
];
const INTAKE_KEYS=INTAKE_SECTIONS.flatMap(s=>s.checks.map(c=>c[0]));
const REPORT_TYPES={
 privacy:{label:"個人情報・外部送信のおそれ",priority:"urgent"},
 safety:{label:"危険な内容・不適切な広告",priority:"urgent"},
 rights:{label:"著作権・素材の権利",priority:"urgent"},
 broken:{label:"リンク切れ・動作不良",priority:"normal"},
 accuracy:{label:"学習内容・学年表記",priority:"normal"},
 update:{label:"作品情報の更新・掲載停止の相談",priority:"normal"}
};
function newIntake(){return {step:0,checks:[]};}
function intakeCheck(state,key,checked){
 if(!state||!Number.isInteger(state.step)||state.step<0||state.step>=INTAKE_SECTIONS.length||!INTAKE_SECTIONS[state.step].checks.some(c=>c[0]===key)||typeof checked!=="boolean"||!Array.isArray(state.checks))return null;
 const before=state.checks.filter(k=>INTAKE_KEYS.includes(k));
 return {...state,checks:[...new Set(checked?[...before,key]:before.filter(k=>k!==key))]};
}
function sectionReady(state){return !!state&&Number.isInteger(state.step)&&state.step>=0&&state.step<INTAKE_SECTIONS.length&&Array.isArray(state.checks)&&INTAKE_SECTIONS[state.step].checks.every(c=>state.checks.includes(c[0]));}
function intakeStep(state,direction){
 if(!state||!Number.isInteger(state.step)||state.step<0||state.step>=INTAKE_SECTIONS.length||![-1,1].includes(direction))return null;
 if(direction===1&&!sectionReady(state))return null;
 const step=state.step+direction;
 return step>=0&&step<INTAKE_SECTIONS.length?{...state,step}:null;
}
function intakeReady(state){return !!state&&state.step===INTAKE_SECTIONS.length-1&&Array.isArray(state.checks)&&INTAKE_KEYS.every(k=>state.checks.includes(k));}
function submitIntake(state,app,record,role,move){
 if(role!=="teacher"||!intakeReady(state)||!app||app.appId!=="demo-review-lab"||app.contentSource!=="fictional-demo"||app.url!=="https://demo-review-lab.example.invalid/"||!record||!["draft","changes_requested"].includes(record.status)||typeof move!=="function")return null;
 const next=move(record,"submit");
 if(next?.status!=="submitted"||next.approval!==null||next.checks.length!==0)return null;
 return {review:next,receipt:{id:"mock-intake-001",appId:app.appId,revision:next.revision,kind:"mock-only",declared:INTAKE_KEYS.slice(),verification:"self-declared-not-reviewed"}};
}
function makeIncident(app,type,role,book,visible,incidents){
 if(!["teacher","parent"].includes(role)||!Object.hasOwn(REPORT_TYPES,type)||!app||app.ownerType!=="creator"||app.contentSource!=="fictional-demo"||!Array.isArray(app.audiences)||!app.audiences.includes(role)||typeof visible!=="function"||!visible(app,book)||!Array.isArray(incidents)||incidents.length>=20)return null;
 if(incidents.some(x=>x.appId===app.appId&&x.type===type&&x.status==="open"))return null;
 return {id:"mock-case-"+String(incidents.length+1).padStart(2,"0"),appId:app.appId,type,priority:REPORT_TYPES[type].priority,status:"open",mode:"mock-only"};
}
function resolveIncident(incident,record,action,role,move){
 if(role!=="teacher"||!incident||incident.mode!=="mock-only"||incident.status!=="open"||!record||typeof move!=="function")return null;
 if(action==="suspend"){
  const next=move(record,"suspend");
  if(next?.status!=="suspended")return null;
  return {incident:{...incident,status:"suspended"},review:next};
 }
 if(action==="resolved"&&(incident.priority!=="urgent"||["suspended","withdrawn","rejected"].includes(record.status)))return {incident:{...incident,status:"resolved"},review:record};
 return null;
}
function queueEntries(apps,book,incidents){
 const rank={submitted:1,reviewing:2,changes_requested:3,approved_candidate:4,draft:5,suspended:6,published:7,withdrawn:8,rejected:9};
 return apps.filter(a=>a.ownerType==="creator"&&Object.hasOwn(book,a.appId)).map(a=>{
 const urgent=incidents.filter(x=>x.appId===a.appId&&x.status==="open"&&x.priority==="urgent").length;
 const open=incidents.filter(x=>x.appId===a.appId&&x.status==="open").length;
 return {appId:a.appId,urgent,open,status:book[a.appId].status,rank:urgent?0:(rank[book[a.appId].status]??10)};
 }).sort((a,b)=>a.rank-b.rank||b.open-a.open||a.appId.localeCompare(b.appId));
}

export {INTAKE_SECTIONS,INTAKE_KEYS,REPORT_TYPES,newIntake,intakeCheck,sectionReady,intakeStep,intakeReady,submitIntake,makeIncident,resolveIncident,queueEntries};
