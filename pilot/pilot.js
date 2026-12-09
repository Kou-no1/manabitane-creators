'use strict';
const $=id=>document.getElementById(id);
const states={draft:'下書き',submitted:'申請済み',reviewing:'審査中',changes_requested:'修正依頼',approved_candidate:'承認待ち',published:'模擬掲載中',suspended:'停止',withdrawn:'撤回',rejected:'見送り'};
const roleLabels={author:'架空作者',reviewer:'架空審査担当',approver:'架空最終承認担当'};
const actionLabels={submit:'架空申請を提出する',start:'審査を開始する',candidate:'掲載候補にする',changes:'修正を依頼する',reject:'見送り',publish:'この版を明示承認する',suspend:'掲載を停止する',update:'旧承認を解除して再審査へ',withdraw:'掲載を撤回する'};
const policy={author:{draft:['submit'],changes_requested:['submit']},reviewer:{submitted:['start'],reviewing:['candidate','changes','reject'],approved_candidate:['start'],suspended:['start']},approver:{approved_candidate:['publish'],published:['suspend','update','withdraw'],suspended:['withdraw']}};
let credential='',session=null,works=[],selected='',busy=false,audience='child',publicSeq=0,publicBusy=false;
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
function errorText(e){return ({401:'試験資格が無効です。再接続してください。',403:'この操作の権限がありません。',404:'対象作品が見つかりません。',409:'状態または版が変わっています。台帳を更新して確認してください。',400:'入力・操作条件を確認してください。'})[e?.status]||'通信または操作に失敗しました。状態を更新して確認してください。';}
function resetSession(){
 credential='';session=null;works=[];selected='';$('credential').value='';$('identity').textContent='';$('works').replaceChildren();$('detail').replaceChildren();$('audit').replaceChildren();$('audit-panel').hidden=true;$('workspace').hidden=true;$('login-panel').hidden=false;
}
async function privateRun(fn){
 if(busy)return;busy=true;controls(true);
 try{await fn();}catch(e){if(e.status===401)resetSession();setMessage(errorText(e));}finally{busy=false;controls(false);}
}
function checkbox(container,text,id,checked,fn){
 const label=el('label',undefined,'check'),input=el('input');input.type='checkbox';input.id=id;input.checked=checked;label.append(input,el('span',text));input.addEventListener('change',()=>fn(input));container.append(label);return input;
}
function showWork(id){
 selected=id;
 const row=works.find(w=>w.appId===id),detail=$('detail');
 if(!row){detail.replaceChildren(el('p','作品を選んでください。'));return;}
 for(const b of $('works').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.appId===id));
 detail.replaceChildren(el('h2',row.title),el('p',states[row.status]||row.status),el('p','作品版 '+row.revision+' ／ 操作版 '+row.version+' ／ '+(row.visible?'模擬掲載中':'非掲載'),'muted'));
 const actions=(policy[session.actor.role]||{})[row.status]||[];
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
  for(const g of session.definitions.gates)checkbox(detail,g.label,'gate-'+g.key,keys.includes(g.key),input=>move(row,'check',{gate:g.key,checked:input.checked}));
 }
 for(const action of actions.filter(x=>x!=='submit')){
  if(action==='publish'){
   const b=button(actionLabels[action],()=>move(row,action,{explicit:true}),{id:'action-publish',disabled:true});
   checkbox(detail,'作品版 '+row.revision+' と15項目の架空証跡を確認し、模擬掲載を明示承認します。','explicit-confirm',false,input=>{b.disabled=!input.checked;});
   actionBox.append(b);
  }else actionBox.append(button(actionLabels[action],()=>move(row,action),{id:'action-'+action,disabled:action==='candidate'&&(row.checks||[]).length!==session.definitions.gates.length,secondary:['changes','reject','suspend','update','withdraw'].includes(action)}));
 }
 if(!actions.length)detail.append(el('p','この役割で実行できる操作はありません。','muted'));
 if(session.actor.role!=='author'&&row.approval)detail.append(el('p','承認済み版：'+row.approval.revision+'（架空）','muted'));
 detail.append(actionBox);
}
function renderWorks(){
 const list=$('works');list.replaceChildren();
 for(const w of works){const b=button(w.title+' ｜ '+(states[w.status]||w.status),()=>showWork(w.appId),{pressed:w.appId===selected});b.dataset.appId=w.appId;list.append(b);}
 if(!works.length){list.append(el('p','対象作品なし'));$('detail').replaceChildren();return;}
 if(!works.some(w=>w.appId===selected))selected=works[0].appId;showWork(selected);
}
async function loadWorks(){
 const data=await api('/private/works');
 works=data.works;renderWorks();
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
$('refresh').addEventListener('click',()=>privateRun(async()=>{await loadWorks();await refreshPublic();setMessage('現在の状態を取得しました。');}));
$('logout').addEventListener('click',()=>{if(busy)return;resetSession();setMessage('画面から退出しました。');$('credential').focus();});
$('revoke').addEventListener('click',()=>privateRun(async()=>{await api('/private/revoke',{});resetSession();setMessage('試験資格を失効しました。');$('credential').focus();}));
$('audit-refresh').addEventListener('click',()=>privateRun(loadAudit));
for(const [key,label] of [['child','子ども'],['parent','保護者'],['teacher','先生']])$('audiences').append(button(label,()=>{audience=key;for(const b of $('audiences').children)b.setAttribute('aria-pressed',String(b.dataset.audience===key));refreshPublic();},{id:'audience-'+key,pressed:key===audience}));
for(const b of $('audiences').children)b.dataset.audience=b.id.slice('audience-'.length);
$('public-refresh').addEventListener('click',()=>refreshPublic());
window.addEventListener('pagehide',()=>resetSession());
window.addEventListener('pageshow',event=>{if(event.persisted){resetSession();refreshPublic();}});
refreshPublic();
