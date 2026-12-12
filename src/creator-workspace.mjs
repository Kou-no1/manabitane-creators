// Fictional author-facing workspace. Read-only derivation, not authentication or approval.
const WORKSPACE_NOTICE='【架空・未承認】作者用の操作練習。実際の登録・権利確認・掲載・発信・計測は行いません。';
const WORKSPACE_STATES={draft:'下書き',submitted:'申請済み',reviewing:'審査中',changes_requested:'修正依頼',approved_candidate:'承認候補',published:'模擬掲載中',suspended:'停止中',withdrawn:'掲載終了',rejected:'見送り'};
const WS_STAGES=[['prepare','掲載準備'],['review','申請・審査'],['media','紹介素材'],['feature','掲載・特集'],['insights','振り返り・改善']];
const wsEsc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const workspaceFixture=a=>a?.ownerType==='creator'&&a.contentSource==='fictional-demo'&&/^demo-[a-z0-9-]+$/.test(a.appId||'')&&a.url==='https://'+a.appId+'.example.invalid/'&&Array.isArray(a.audiences)&&a.audiences.includes('teacher')&&typeof a.title==='string';
function makeCreatorWorkspace({author,apps,book,role,visible,improvementPlan,pendingId}){
 if(role!=='teacher'||!/^demo-[a-z0-9-]+$/.test(author?.id||'')||typeof author.displayName!=='string'||!author.displayName.includes('架空')||!Array.isArray(apps)||!book||typeof visible!=='function')return null;
 const eligiblePlan=improvementPlan?.mode==='fictional-improvement-plan'&&improvementPlan.creatorId===author.id&&improvementPlan.collectionEnabled===false&&improvementPlan.publicationReady===false&&Array.isArray(improvementPlan.rows);
 const rows=[],ids=new Set();
 for(const a of apps){
  if(!workspaceFixture(a)||a.creatorId!==author.id||ids.has(a.appId)||!Object.hasOwn(book,a.appId))continue;
  const r=book[a.appId];if(!r||!Object.hasOwn(WORKSPACE_STATES,r.status)||!Number.isInteger(r.revision)||r.revision<1)continue;
  ids.add(a.appId);
  const isVisible=r.status==='published'&&r.approval?.mode==='mock'&&r.approval?.explicit===true&&r.approval?.revision===r.revision&&visible(a,book)===true;
  const planRow=isVisible&&eligiblePlan?improvementPlan.rows.find(x=>x?.appId===a.appId&&x.revision===r.revision&&x.publicationReady===false):null;
  const featureChoices=planRow&&Array.isArray(planRow.featureChoices)?planRow.featureChoices.filter(x=>x&&typeof x.key==='string'&&typeof x.label==='string').map(x=>({key:x.key,label:x.label})):[];
  const openDraft=a.appId===pendingId&&a.appId==='demo-review-lab'&&a.creatorId==='demo-science'&&['draft','changes_requested'].includes(r.status);
  const terminal=['withdrawn','rejected'].includes(r.status),waiting=['submitted','reviewing','approved_candidate'].includes(r.status);
  const stages=WS_STAGES.map(([id,label])=>({id,label,state:'locked',detail:'模擬掲載条件を満たした後に確認できます。',actions:[]}));
  const set=(id,state,detail,actions=[])=>{Object.assign(stages.find(x=>x.id===id),{state,detail,actions});};
  const action=(id,label,key='')=>({id,label,key});
  if(!terminal)set('prepare','available','参加条件、権利、利用条件、公開範囲の準備を確認します。実証跡は未確認です。',[action('prepare','掲載準備ガイドを確認')]);
  else set('prepare','closed','掲載終了・見送りの作品は発信準備を進めません。');
  if(openDraft)set('review','next',r.status==='changes_requested'?'修正内容を確認し、架空の申請をやり直す練習ができます。':'架空の申請手順を確認できます。実送信はありません。',[action('join','この架空作品の申請練習')]);
  else if(waiting)set('review','waiting',r.status==='approved_candidate'?'承認候補。作者側から掲載承認はできません。':'運営側の確認を待つ状態です。',[action('status','作品の掲載状況を確認')]);
  else if(isVisible)set('review','observed','現行版は模擬審査・模擬承認済み。実際の許諾・安全性・公開承認は未確認です。',[action('status','掲載状況・更新依頼を確認')]);
  else if(r.status==='suspended')set('review','waiting','停止中。再審査・運営者の判断が必要です。発信素材を開きません。',[action('status','停止状態を確認')]);
  else if(terminal)set('review','closed','掲載終了・見送り。公開や再掲載は行いません。',[action('status','掲載状況を確認')]);
  else set('review','waiting','掲載条件や申請状態の確認が必要です。',[action('status','掲載状況を確認')]);
  if(isVisible){
   set('media','available','実素材・作者の確認・権利は未取得。現行版の構図と撮影計画の見本を確認できます。',[action('studio','この作品の紹介素材を確認')]);
   set('feature',featureChoices.length?'available':'waiting',featureChoices.length?'条件が一致する特集編集案へ移動できます。掲載・発信は未承認です。':'適合する特集候補はありません。無理に登録しません。',featureChoices.map(x=>action('feature',x.label+' の特集案へ',x.key)));
   const note=planRow?.status==='unmeasured'||!planRow?'現行版の見本値はありません。未計測をゼロと扱いません。':'固定見本の集計のみ。実際のアクセス・送客・学習成果は未計測です。';
   set('insights','available',note,[action('analytics','この作者の分析・改善計画へ')]);
  }else if(terminal){for(const id of ['media','feature','insights'])set(id,'closed','掲載終了・見送りのため、この作品の紹介・発信を行いません。');}
  const next=isVisible?'media':openDraft?'review':r.status==='draft'?'prepare':'review';
  rows.push({appId:a.appId,revision:r.revision,title:a.title,status:r.status,statusLabel:r.status==='published'&&!isVisible?'掲載条件の再確認':WORKSPACE_STATES[r.status],visible:isVisible,next,stages});
 }
 return {mode:'fictional-creator-workspace',creatorId:author.id,displayName:author.displayName,rows,visibleCount:rows.filter(x=>x.visible).length,actualApproval:false,authenticated:false,collectionEnabled:false};
}
// Caller MUST derive a fresh workspace from current ownership, approval and revision before using a target.
function workspaceTarget(workspace,{creatorId,appId,revision,action,key=''}={}){
 if(workspace?.mode!=='fictional-creator-workspace'||workspace.creatorId!==creatorId||workspace.actualApproval!==false||workspace.collectionEnabled!==false||workspace.authenticated!==false||!Array.isArray(workspace.rows))return null;
 const row=workspace.rows.find(r=>r.appId===appId&&r.revision===revision);
 if(!row||!row.stages.some(s=>s.actions.some(a=>a.id===action&&a.key===key)))return null;
 return {creatorId,appId,revision,action,key};
}
function workspaceMarkup(workspace,selectedId){
 if(workspace?.mode!=='fictional-creator-workspace'||workspace.actualApproval!==false||workspace.authenticated!==false||workspace.collectionEnabled!==false)return '';
 const E=wsEsc,r=workspace.rows.find(x=>x.appId===selectedId)||workspace.rows[0];
 const statusLabels={available:'確認できる',next:'次の手順',waiting:'確認待ち',observed:'模擬状態を確認',locked:'保留',closed:'終了'};
 const action=(a)=>'<button class="ws-action" data-ws-action="'+E(a.id)+'" data-ws-app="'+E(r.appId)+'" data-ws-creator="'+E(workspace.creatorId)+'" data-ws-revision="'+r.revision+'" data-ws-key="'+E(a.key)+'">'+E(a.label)+'</button>';
 return '<section class="ws-panel" aria-labelledby="ws-work-title"><div class="ws-stats"><div><small>架空の登録作品</small><strong>'+workspace.rows.length+'件</strong></div><div><small>模擬掲載中</small><strong>'+workspace.visibleCount+'件</strong></div><div><small>実公開承認</small><strong>未確認</strong></div></div><div class="ws-layout"><section class="ws-rail"><h2>作品を選ぶ</h2><div class="ws-choices">'+(workspace.rows.length?workspace.rows.map(x=>'<button data-ws-select="'+E(x.appId)+'" aria-pressed="'+(x.appId===r?.appId)+'"><strong>'+E(x.title)+'</strong><small>'+E(x.statusLabel)+'｜版 '+x.revision+'</small></button>').join(''):'<p>対象の架空作品はありません。</p>')+'</div></section><section class="ws-main">'+(r?'<header class="ws-work"><p class="ws-eyebrow">CREATORS / 版 '+r.revision+'</p><h2 id="ws-work-title">'+E(r.title)+'</h2><p>現在：<strong>'+E(r.statusLabel)+'</strong></p><p class="ws-note">進行状況は既存の模擬審査状態から表示。完了率や実際の掲載可否を示すものではありません。</p></header><div class="ws-flow">'+r.stages.map((s,i)=>'<article class="ws-stage" data-ws-stage="'+s.id+'" data-ws-state="'+s.state+'"><div class="ws-step"><span aria-hidden="true">'+(i+1)+'</span><div><p class="ws-state">'+E(statusLabels[s.state])+(r.next===s.id?'・次に確認':'')+'</p><h3>'+E(s.label)+'</h3></div></div><p>'+E(s.detail)+'</p>'+(s.actions.length?'<div class="ws-actions">'+s.actions.map(action).join('')+'</div>':'')+'</article>').join('')+'</div>':'<h2 id="ws-work-title">作品の状態</h2><p>作品がありません。</p>')+'</section></div><p id="ws-status" role="status" class="ws-note"></p><p class="ws-note">役割・作者選択は本人認証ではありません。実データ・公開・外部送信・永続保存なし。</p></section>';
}
export {makeCreatorWorkspace,workspaceTarget,workspaceMarkup};
