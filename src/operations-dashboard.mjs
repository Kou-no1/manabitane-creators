const AUTHOR_REQUESTS={
 content:{label:"教材内容・利用条件の変更を予定",action:"update"},
 url:{label:"公開URLの変更を予定",action:"update"},
 privacy:{label:"データ取扱いの変更を予定",action:"update"},
 withdraw:{label:"作品の掲載撤回を希望",action:"withdraw"}
};
function fictionalAuthor(c,apps){
 return !!c&&/^demo-[a-z0-9-]+$/.test(c.id||"")&&typeof c.displayName==="string"&&c.displayName.includes("架空")&&apps.some(a=>a.creatorId===c.id&&a.ownerType==="creator"&&a.contentSource==="fictional-demo");
}
function authorSnapshot(author,apps,book,requests,role,visible){
 if(role!=="teacher"||!fictionalAuthor(author,apps))return null;
 const rows=apps.filter(a=>a.creatorId===author.id&&a.ownerType==="creator"&&a.contentSource==="fictional-demo"&&Object.hasOwn(book,a.appId)).map(a=>{
 const r=book[a.appId];
 const pending=requests.filter(q=>q.mode==="mock-only"&&q.appId===a.appId&&q.creatorId===author.id&&q.status==="open");
 return {appId:a.appId,title:a.title,slug:a.slug,revision:r.revision,status:r.status,visible:visible(a,book),pending:pending.map(q=>({id:q.id,type:q.type,label:AUTHOR_REQUESTS[q.type]?.label||"確認待ち"}))};
 });
 return {creatorId:author.id,displayName:author.displayName,rows,visibleCount:rows.filter(x=>x.visible).length,metrics:{visits:null,outboundClicks:null,feedback:null},mode:"mock-only"};
}
function authorRequest(author,app,record,type,role,requests){
 if(role!=="teacher"||!fictionalAuthor(author,[app].filter(Boolean))||!app||app.creatorId!==author.id||!Object.hasOwn(AUTHOR_REQUESTS,type)||!record||!Number.isInteger(record.revision)||record.revision<1||!Array.isArray(requests)||requests.length>=30)return null;
 const rule=AUTHOR_REQUESTS[type];
 if(rule.action==="update"&&record.status!=="published")return null;
 if(rule.action==="withdraw"&&["withdrawn","rejected"].includes(record.status))return null;
 if(requests.some(q=>q.appId===app.appId&&q.status==="open"))return null;
 return {id:"mock-author-"+String(requests.length+1).padStart(2,"0"),mode:"mock-only",appId:app.appId,creatorId:author.id,revision:record.revision,type,status:"open"};
}
function applyAuthorRequest(request,app,record,role,incidents,move){
 if(role!=="teacher"||!request||request.mode!=="mock-only"||request.status!=="open"||!app||app.appId!==request.appId||app.creatorId!==request.creatorId||app.ownerType!=="creator"||app.contentSource!=="fictional-demo"||!record||record.revision!==request.revision||!Object.hasOwn(AUTHOR_REQUESTS,request.type)||typeof move!=="function")return null;
 const action=AUTHOR_REQUESTS[request.type].action;
 if(action==="update"&&incidents.some(i=>i.appId===app.appId&&i.priority==="urgent"&&i.status==="open"))return null;
 const next=move(record,action);
 if(!next||next.approval!==null||!["reviewing","withdrawn"].includes(next.status))return null;
 return {request:{...request,status:"processed"},review:next};
}
function closeStaleRequest(request,app,record,role){
 if(role!=="teacher"||request?.mode!=="mock-only"||request.status!=="open"||!app||app.appId!==request.appId||app.creatorId!==request.creatorId||!record||!Object.hasOwn(AUTHOR_REQUESTS,request.type))return null;
 const action=AUTHOR_REQUESTS[request.type].action;
 if(record.revision===request.revision&&!["withdrawn","rejected"].includes(record.status)&&!(action==="update"&&record.status!=="published"))return null;
 return {...request,status:"superseded"};
}
function operationSnapshot(apps,book,incidents,requests,visible){
 const rows=apps.filter(a=>a.ownerType==="creator"&&a.contentSource==="fictional-demo"&&Object.hasOwn(book,a.appId));
 const ids=new Set(rows.map(a=>a.appId)),counts={draft:0,submitted:0,reviewing:0,changes_requested:0,approved_candidate:0,published:0,suspended:0,withdrawn:0,rejected:0};
 for(const a of rows){const s=book[a.appId].status;if(Object.hasOwn(counts,s))counts[s]++;}
 const pending=incidents.filter(x=>x.mode==="mock-only"&&ids.has(x.appId)&&x.status==="open");
 const pendingRequests=requests.filter(x=>x.mode==="mock-only"&&ids.has(x.appId)&&x.status==="open");
 return {mode:"mock-only",scope:"current-session-snapshot",total:rows.length,visible:rows.filter(a=>visible(a,book)).length,counts,urgent:pending.filter(x=>x.priority==="urgent").length,normal:pending.filter(x=>x.priority==="normal").length,openRequests:pendingRequests.length,metrics:{periodStart:null,periodEnd:null,visits:null,outboundClicks:null,feedback:null,reviewMinutes:null,creatorRetention:null}};
}
function weeklyDraft(s){
 if(!s||s.mode!=="mock-only"||s.scope!=="current-session-snapshot")return null;
 const labels={draft:"下書き",submitted:"申請済み",reviewing:"審査中",changes_requested:"修正依頼",approved_candidate:"承認候補",published:"模擬掲載状態",suspended:"停止",withdrawn:"撤回",rejected:"見送り"};
 return ["【架空・週次報告の記入例】","集計範囲：現在の操作セッション。実際の週間実績ではない。","期間：未設定","Creators作品候補："+s.total+"件","模擬掲載："+s.visible+"件",...Object.entries(labels).map(([k,v])=>v+"："+s.counts[k]+"件"),"未対応の優先相談："+s.urgent+"件","未対応の通常相談："+s.normal+"件","作者の変更・撤回依頼："+s.openRequests+"件","実際のアクセス・送客・利用報告・審査工数・継続意向：未計測／未取得","次の対応："+(s.urgent?"優先相談を確認":s.openRequests?"作者の依頼を確認":s.counts.submitted?"新規申請を確認":"未確認の掲載条件を整理"),"公開承認・安全性・収益の保証なし。"].join("\n");
}

export {AUTHOR_REQUESTS,fictionalAuthor,authorSnapshot,authorRequest,applyAuthorRequest,closeStaleRequest,operationSnapshot,weeklyDraft};
