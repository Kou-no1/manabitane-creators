'use strict';
const $=id=>document.getElementById(id);
const states={draft:'下書き',submitted:'申請済み',reviewing:'審査中',changes_requested:'修正依頼',approved_candidate:'承認待ち',published:'模擬掲載中',suspended:'停止',withdrawn:'撤回',rejected:'見送り'};
const roleLabels={author:'架空作者',reviewer:'架空審査担当',approver:'架空最終承認担当'};
const actionLabels={submit:'架空申請を提出する',start:'審査を開始する',candidate:'掲載候補にする',changes:'修正を依頼する',reject:'見送り',publish:'この版を明示承認する',suspend:'掲載を停止する',update:'旧承認を解除して再審査へ',withdraw:'掲載を撤回する'};
const policy={author:{draft:['submit'],changes_requested:['submit']},reviewer:{submitted:['start'],reviewing:['candidate','changes','reject'],approved_candidate:['start'],suspended:['start']},approver:{approved_candidate:['publish'],published:['suspend','update','withdraw'],suspended:['withdraw']}};
let credential='',session=null,works=[],selected='',busy=false,audience='child',publicSeq=0,publicBusy=false,reportData=null,queueData=null,queueFilter='all';
function el(tag,text,cls){
 const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;
}
function button(text,fn,{id,disabled=false,secondary=false,pressed}={}){
 const n=el('button',text,secondary?'secondary':'');n.type='button';if(id)n.id=id;n.disabled=disabled;if(pressed!==undefined)n.setAttribute('aria-pressed',String(pressed));n.addEventListener('click',fn);return n;
}
function setMessage(text){$('message').textContent=text;}
function controls(disabled){for(const n of document.querySelectorAll('#workspace button,#workspace input,#login-form button,#login-form input')){if(disabled){n.dataset.wasDisabled=String(n.disabled);n.disabled=true;}else if(n.dataset.wasDisabled!==undefined){n.disabled=n.dataset.wasDisabled==='true';delete n.dataset.wasDisabled;}}}
async function api(route,body,auth=true){
 const key=auth?credential:'';
 const response=await fetch(route,{method:body===undefined?'GET':'POST',headers:{...(auth&&credential?{Authorization:'Bearer '+credential}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
 if(!response.ok){const e=Error('request failed');e.status=response.status;throw e;}
 const result=await response.json();if(auth&&key!==credential){const e=Error('session ended');e.status=401;throw e;}return result;
}
function errorText(e){return ({401:'試験資格が無効です。再接続してください。',403:'この操作の権限がありません。',404:'対象作品が見つかりません。',409:'状態・版・未対応相談または作者依頼を確認してください。',503:'台帳の保存状態に問題があります。公開・操作を中断しました。',400:'入力・操作条件を確認してください。'})[e?.status]||'通信または操作に失敗しました。状態を更新して確認してください。';}
function resetSession(){
 credential='';session=null;works=[];selected='';$('credential').value='';$('identity').textContent='';$('works').replaceChildren();$('detail').replaceChildren();$('audit').replaceChildren();$('audit-panel').hidden=true;$('summary').replaceChildren();$('summary-panel').hidden=true;clearQueue(true);clearReport();$('report-panel').hidden=true;$('report-after').value='0';$('report-budget').value='120';$('workspace').hidden=true;$('login-panel').hidden=false;
}
async function privateRun(fn){
 if(busy)return;busy=true;controls(true);
 try{await fn();}catch(e){if(e.status===401)resetSession();if(e.status===503){resetSession();$('catalog').replaceChildren();$('public-count').textContent='台帳確認中：取得不可';}setMessage(errorText(e));}finally{busy=false;controls(false);}
}
function checkbox(container,text,id,checked,fn){
 const label=el('label',undefined,'check'),input=el('input');input.type='checkbox';input.id=id;input.checked=checked;label.append(input,el('span',text));input.addEventListener('change',()=>fn(input));container.append(label);return input;
}
const requestStatus={open:'未対応',processed:'処理済み',superseded:'版・状態変更のため終了'};
const caseStatus={open:'未対応',resolved:'対応済み'};
function renderCases(row,detail){
 const role=session.actor.role,requests=row.requests||[],cases=row.incidents||[],openRequest=requests.some(q=>q.status==='open');
 const terminal=['withdrawn','rejected'].includes(row.status);
 const section=el('section',undefined,'case-section');
 if(role!=='author'){
  section.append(el('h3','相談・通報（架空）'));
  if(!cases.length)section.append(el('p','相談記録なし','muted'));
  for(const c of cases){
   const card=el('article',undefined,'case-card');
   card.append(el('strong',c.label),el('p',(c.priority==='urgent'?'優先相談':'通常相談')+' ｜ '+caseStatus[c.status]+' ｜ 対象版 '+c.revision,'muted'));
   if(role==='approver'&&c.status==='open'){
    const allowed=c.priority==='normal'||['suspended','withdrawn','rejected'].includes(row.status);
    card.append(button('対応済みにする',()=>move(row,'resolve_report',{caseId:c.id}),{id:'resolve-'+c.id,disabled:!allowed,secondary:true}));
    if(!allowed)card.append(el('p','掲載停止・撤回を確認してから対応済みにします。','muted'));
   }
   section.append(card);
  }
  if(role==='reviewer'&&row.status==='published'){
   section.append(el('p','固定された架空の相談カテゴリを選びます。実相談者からの受付ではありません。','muted'));
   const buttons=el('div',undefined,'actions');
   for(const [type,info] of Object.entries(session.definitions.reportTypes||{})){
    buttons.append(button(info.label,()=>move(row,'report',{type}),{id:'report-'+type,secondary:true,disabled:cases.some(c=>c.type===type&&c.status==='open')||cases.length>=20}));
   }
   section.append(buttons);
  }
 }
 section.append(el('h3','作者の変更・撤回依頼（架空）'));
 if(!requests.length)section.append(el('p','依頼記録なし','muted'));
 for(const q of requests){
  const card=el('article',undefined,'case-card');
  card.append(el('strong',q.label),el('p',requestStatus[q.status]+' ｜ 対象版 '+q.revision,'muted'));
  if(role==='approver'&&q.status==='open'){
   const stale=q.revision!==row.revision||terminal||(q.type!=='withdraw'&&row.status!=='published');
   if(stale)card.append(button('古い依頼として終了',()=>move(row,'close_request',{requestId:q.id}),{id:'close-'+q.id,secondary:true}));
   else card.append(button(q.type==='withdraw'?'撤回依頼を受理':'更新依頼を受理・再審査',()=>move(row,'accept_request',{requestId:q.id}),{id:'accept-'+q.id,disabled:q.type!=='withdraw'&&row.urgent===true}));
  }
  section.append(card);
 }
 if(role==='author'&&!terminal&&!openRequest&&requests.length<30){
  const buttons=el('div',undefined,'actions');
  for(const [type,info] of Object.entries(session.definitions.requestTypes||{})){
   if(type==='withdraw'||row.status==='published')buttons.append(button(info.label,()=>move(row,'request_change',{type}),{id:'request-'+type,secondary:true}));
  }
  section.append(buttons,el('p','依頼の登録だけでは掲載状態は変わりません。','muted'));
 }
 detail.append(section);
}
function showWork(id){
 selected=id;
 const row=works.find(w=>w.appId===id),detail=$('detail');
 if(!row){detail.replaceChildren(el('p','作品を選んでください。'));return;}
 for(const b of $('works').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.appId===id));
 detail.replaceChildren(el('h2',row.title),el('p',states[row.status]||row.status),el('p','作品版 '+row.revision+' ／ 操作版 '+row.version+' ／ '+(row.visible?'模擬掲載中':'非掲載'),'muted'));
 const actions=(policy[session.actor.role]||{})[row.status]||[];
 const pendingRequest=(row.requests||[]).some(q=>q.status==='open');
 const blocked=action=>(row.urgent&&['start','check','candidate','publish','update'].includes(action))||(pendingRequest&&['candidate','publish','update'].includes(action));
 if(row.urgent)detail.append(el('p','優先相談が未対応です。停止・撤回後に対応済みとして記録してください。','notice'));
 if(pendingRequest)detail.append(el('p','作者の依頼が未対応です。掲載・更新の前に処理してください。','muted'));
 const actionBox=el('div',undefined,'actions');
 if(actions.includes('submit')){
  detail.append(el('h3','自己申告（架空）'));
  const declarations=session.definitions.declarations.flatMap(s=>s.checks),selectedKeys=new Set();
  const submit=button(actionLabels.submit,()=>move(row,'submit',{declarations:[...selectedKeys]}),{id:'action-submit',disabled:true});
  for(const [k,label] of declarations)checkbox(detail,label,'declaration-'+k,false,input=>{if(input.checked)selectedKeys.add(k);else selectedKeys.delete(k);submit.disabled=selectedKeys.size!==declarations.length;});
  actionBox.append(submit);
 }else if(session.actor.role==='reviewer'&&row.status==='reviewing'){
  const keys=row.checks||[];
  detail.append(el('h3','審査証跡の確認（架空）'),el('p',keys.length+' / '+session.definitions.gates.length+' 項目','muted'));
  for(const g of session.definitions.gates){const input=checkbox(detail,g.label,'gate-'+g.key,keys.includes(g.key),input=>move(row,'check',{gate:g.key,checked:input.checked}));input.disabled=!!blocked('check');}
 }
 for(const action of actions.filter(x=>x!=='submit')){
  if(action==='publish'){
   const b=button(actionLabels[action],()=>move(row,action,{explicit:true}),{id:'action-publish',disabled:true});
   checkbox(detail,'作品版 '+row.revision+' と15項目の架空証跡を確認し、模擬掲載を明示承認します。','explicit-confirm',false,input=>{b.disabled=!!blocked(action)||!input.checked;});
   actionBox.append(b);
  }else actionBox.append(button(actionLabels[action],()=>move(row,action),{id:'action-'+action,disabled:!!blocked(action)||(action==='candidate'&&(row.checks||[]).length!==session.definitions.gates.length),secondary:['changes','reject','suspend','update','withdraw'].includes(action)}));
 }
 if(!actions.length)detail.append(el('p','この役割で実行できる操作はありません。','muted'));
 if(session.actor.role!=='author'&&row.approval)detail.append(el('p','承認済み版：'+row.approval.revision+'（架空）','muted'));
 detail.append(actionBox);renderCases(row,detail);
}
function renderWorks(){
 const list=$('works');list.replaceChildren();
 const priority=w=>w.urgent?0:(w.requests||[]).some(q=>q.status==='open')?1:['submitted','reviewing','approved_candidate','changes_requested'].includes(w.status)?2:3;
 const ordered=[...works].sort((a,b)=>priority(a)-priority(b));
 for(const w of ordered){const b=button(w.title+' ｜ '+(states[w.status]||w.status)+(w.urgent?' ｜ 優先相談あり':(w.requests||[]).some(q=>q.status==='open')?' ｜ 作者依頼あり':''),()=>showWork(w.appId),{pressed:w.appId===selected});b.dataset.appId=w.appId;list.append(b);}
 if(!works.length){list.append(el('p','対象作品なし'));$('detail').replaceChildren();return;}
 if(!works.some(w=>w.appId===selected))selected=works[0].appId;showWork(selected);
}
async function loadWorks(){
 clearQueue(false);
 const data=await api('/private/works');
 works=data.works;renderWorks();
 if(session.actor.role!=='author'){await loadSummary();await loadQueue();}
}
async function move(row,action,extra={}){
 await privateRun(async()=>{
  try{await api('/private/works/'+row.appId,{action,expectedVersion:row.version,...extra});}
  catch(e){if(e.status===409){await loadWorks();await refreshPublic();}else if(e.status!==401){await loadWorks();}throw e;}
  await loadWorks();await refreshPublic();
  if(session.actor.role!=='author')await loadAudit();
  setMessage('架空操作を反映しました。');
  const n=$('detail').querySelector('h2');if(n){n.tabIndex=-1;n.focus({preventScroll:true});}
 });
}
async function loadSummary(){
 clearReport();$('report-panel').hidden=false;
 const s=await api('/private/summary');$('summary-panel').hidden=false;$('summary').replaceChildren();
 for(const [label,n] of [['掲載中',s.visible],['申請済み',s.statusCounts.submitted],['審査中',s.statusCounts.reviewing],['承認待ち',s.statusCounts.approved_candidate],['優先相談',s.urgent],['通常相談',s.normal],['作者依頼',s.requests]]){
  const card=el('div',undefined,'summary-item');card.append(el('span',label),el('strong',String(n)));$('summary').append(card);
 }
 $('summary').append(el('p','訪問・送客：未計測','muted'));
}
function clearQueue(reset){
 queueData=null;$('queue-panel').hidden=true;for(const id of ['queue-summary','queue-filters','queue-list'])$(id).replaceChildren();$('queue-count').textContent='';
 if(reset){queueFilter='all';$('queue-search').value='';}
}
async function loadQueue(){
 const q=await api('/private/queue');
 if(q.mode!=='fictional-operator-queue'||q.role!==session.actor.role||q.automaticActions!==false)throw Error('wrong queue scope');
 queueData=q;$('queue-panel').hidden=false;renderQueue();
}
function renderQueue(){
 if(!queueData||!session||session.actor.role==='author')return;
 const q=queueData,s=q.summary;
 $('queue-summary').replaceChildren(...[['対応対象の作品',s.works],['優先相談の作品',s.urgentWorks],['優先相談の件数',s.urgentCases],['現在の役割が次の担当',s.ownRole]].map(([label,n])=>{const card=el('div',undefined,'summary-item');card.append(el('span',label),el('strong',String(n)));return card;}));
 $('queue-filters').replaceChildren(...[['all','すべて'],['mine','現在の担当'],...Object.entries(q.categories)].map(([k,label])=>{
  const n=k==='all'?s.works:k==='mine'?s.ownRole:s.counts[k];
  const b=button(label+' '+n,()=>{if(busy)return;queueFilter=k;renderQueue();$('queue-filters').querySelector('[aria-pressed=true]')?.focus();},{secondary:true,pressed:k===queueFilter});b.dataset.queueFilter=k;return b;
 }));
 const query=$('queue-search').value.normalize('NFKC').trim().toLowerCase().slice(0,120);
 const filtered=q.rows.filter(r=>(queueFilter==='all'||queueFilter==='mine'&&r.next.forCurrentRole||r.category===queueFilter)&&(!query||(r.title+' '+r.appId).normalize('NFKC').toLowerCase().includes(query)));
 $('queue-count').textContent='操作番号 '+q.sequence+' ｜ '+filtered.length+'作品（主区分で重複なし）';
 const root=$('queue-list');root.replaceChildren();
 for(const r of filtered){
  const card=el('article',undefined,'queue-card'+(r.category==='urgent'?' queue-urgent':''));card.dataset.queueApp=r.appId;
  card.append(el('h3',r.title),el('p',q.categories[r.category]+' ｜ '+(states[r.status]||r.status)+' ｜ '+(r.visible?'模擬掲載中':'非掲載'),'muted'));
  if(r.signals.length>1)card.append(el('p','関連：'+r.signals.slice(1).map(k=>q.categories[k]).join('・'),'muted'));
  if(r.urgentCount||r.normalCount||r.openRequests)card.append(el('p','優先 '+r.urgentCount+'件・通常 '+r.normalCount+'件・作者依頼 '+r.openRequests+'件'+(r.staleRequests?'（古い依頼 '+r.staleRequests+'件）':'')));
  card.append(el('strong','次の担当：'+(roleLabels[r.next.owner]||r.next.owner)),el('p',r.next.text));
  if(['reviewing','approved_candidate'].includes(r.status)){
   card.append(el('p','確認済みの架空証跡 '+r.checks.confirmed+' / '+r.checks.total+' 項目','muted'));
   if(r.checks.missing.length){const details=el('details');details.append(el('summary','未確認の項目を表示'));const ul=el('ul');for(const g of r.checks.missing)ul.append(el('li',g.label));details.append(ul);card.append(details);}
  }
  card.append(button('作品の詳細・既存操作を確認',()=>{
   if(busy)return;
   const row=works.find(w=>w.appId===r.appId);
   if(!row||row.version!==r.version){setMessage('一覧と作品の版が一致しません。台帳を更新してください。');return;}
   showWork(r.appId);const h=$('detail').querySelector('h2');if(h){h.tabIndex=-1;h.focus();}
  },{secondary:true}));
  root.append(card);
 }
 if(!filtered.length)root.append(el('p','該当する対応対象はありません。','muted'));
}
$('queue-search').addEventListener('input',()=>{if(!busy)renderQueue();});
function clearReport(){
 reportData=null;$('report-result').hidden=true;$('report-text').value='';$('report-range').textContent='';$('report-plan').replaceChildren();$('report-note').textContent='';
}
async function generateReport(){
 const after=$('report-after'),budget=$('report-budget');
 clearReport();
 if(!after.value.trim()||!budget.value.trim()||!after.checkValidity()||!budget.checkValidity()){setMessage('操作番号と作業枠の範囲を確認してください。');return;}
 const s=await api('/private/report',{afterSequence:Number(after.value),budgetMinutes:Number(budget.value)});
 if(s.mode!=='fictional')throw Error('wrong report mode');
 reportData=s;$('report-result').hidden=false;
 $('report-range').textContent='最新操作番号 '+s.range.throughSequence+' ｜ 指定範囲の操作 '+s.range.operationCount+' 件（日時集計ではありません）';
 const cards=[['全体の仮見積り',s.plan.estimatedTotalMinutes+'分'],['今回の仮割当',s.plan.allocatedMinutes+'分'],['未対応優先相談',String(s.plan.urgentPending)]];
 for(const [label,n] of cards){const card=el('div',undefined,'summary-item');card.append(el('span',label),el('strong',n));$('report-plan').append(card);}
 if(s.plan.routinePaused)$('report-plan').append(el('p','優先相談を先に確認。通常作業の割当を保留しています。','notice'));
 $('report-text').value=s.text;$('report-note').textContent='架空集計のみ。台帳を更新すると原稿を消去します。保存したファイルは自動撤回されません。';
 setMessage('架空の運営集計を生成しました。');
}
$('report-generate').addEventListener('click',()=>privateRun(generateReport));
for(const id of ['report-after','report-budget'])$(id).addEventListener('input',clearReport);
$('report-copy').addEventListener('click',async()=>{
 if(!reportData||!session||session.actor.role==='author')return;
 const ta=$('report-text');ta.focus();ta.select();
 const fallback=()=>{$('report-note').textContent='原稿を選択しました。端末のコピー操作を使ってください。';};
 try{if(!navigator.clipboard?.writeText){fallback();return;}await navigator.clipboard.writeText(ta.value);if(reportData)$('report-note').textContent='架空原稿をコピーしました。';}catch{if(reportData)fallback();}
});
$('report-download').addEventListener('click',()=>{
 if(!reportData||!session||session.actor.role==='author')return;
 const url=URL.createObjectURL(new Blob([reportData.csv],{type:'text/csv;charset=utf-8'}));
 const a=el('a');a.href=url;a.download='creators-fictional-report-'+reportData.range.throughSequence+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('report-note').textContent='架空CSVの保存操作を開始しました。保存先は端末で確認してください。';
});
async function loadAudit(){
 if(session.actor.role==='author')return;
 const data=await api('/private/audit');$('audit').replaceChildren();
 for(const event of data.events.slice().reverse().slice(0,50))$('audit').append(el('li','#'+event.seq+' '+event.appId+' / '+event.action+' / '+(states[event.to]||event.to)+' / '+roleLabels[event.role]));
}
async function refreshPublic(){
 const seq=++publicSeq;publicBusy=true;
 $('public-refresh').disabled=true;
 try{
  const data=await api('/catalog?audience='+audience,undefined,false);
  if(seq!==publicSeq)return;
  $('catalog').replaceChildren();
  $('public-count').textContent=data.items.length+'件の架空作品';
  for(const a of data.items){const article=el('article',undefined,'work');article.dataset.appId=a.appId;article.append(el('h3',a.title),el('p',a.summary),el('p',a.ownerType==='original'?'Originals':'Creators','muted'));$('catalog').append(article);}
 }catch{if(seq===publicSeq){$('catalog').replaceChildren();$('public-count').textContent='取得できません。再更新してください。';}}finally{if(seq===publicSeq){publicBusy=false;$('public-refresh').disabled=false;}}
}
$('login-form').addEventListener('submit',async event=>{
 event.preventDefault();if(busy)return;const value=$('credential').value;$('credential').value='';
 if(!/^[0-9a-f]{64}$/.test(value)){setMessage('試験用資格の形式を確認してください。');return;}
 await privateRun(async()=>{
  credential=value;
  try{session=await api('/private/session');await loadWorks();}catch(e){resetSession();throw e;}
  $('identity').textContent=roleLabels[session.actor.role];$('login-panel').hidden=true;$('workspace').hidden=false;$('audit-panel').hidden=session.actor.role==='author';
  if(! $('audit-panel').hidden)await loadAudit();setMessage('架空台帳に接続しました。');$('identity').tabIndex=-1;$('identity').focus();
 });
});
$('refresh').addEventListener('click',()=>privateRun(async()=>{await loadWorks();await refreshPublic();if(session.actor.role!=='author')await loadAudit();setMessage('現在の状態を取得しました。');}));
$('logout').addEventListener('click',()=>{if(busy)return;resetSession();setMessage('画面から退出しました。');$('credential').focus();});
$('revoke').addEventListener('click',()=>privateRun(async()=>{await api('/private/revoke',{});resetSession();setMessage('試験資格を失効しました。');$('credential').focus();}));
$('audit-refresh').addEventListener('click',()=>privateRun(loadAudit));
for(const [key,label] of [['child','子ども'],['parent','保護者'],['teacher','先生']])$('audiences').append(button(label,()=>{audience=key;for(const b of $('audiences').children)b.setAttribute('aria-pressed',String(b.dataset.audience===key));refreshPublic();},{id:'audience-'+key,pressed:key===audience}));
for(const b of $('audiences').children)b.dataset.audience=b.id.slice('audience-'.length);
$('public-refresh').addEventListener('click',()=>refreshPublic());
window.addEventListener('pagehide',()=>resetSession());
window.addEventListener('pageshow',event=>{if(event.persisted){resetSession();refreshPublic();}});
refreshPublic();
