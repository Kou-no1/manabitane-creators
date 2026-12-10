import {prepareWorkbench,filterWorkbench,PRIORITIES,SOURCE_LABELS,FILE_LABELS,MAX_FILE_BYTES} from './src/workbench-model.mjs';
import {buildLocalMarketingDraft} from './src/local-marketing-drafts.mjs';
import {buildLocalMediaQueue,filterMediaQueue,setPlanRead,formatMediaQueue,MEDIA_STATES} from './src/local-media-queue.mjs';
import {STAGE_FLAGS} from './src/local-stage-review.mjs';
const $=id=>document.getElementById(id),requiredIds=['catalog-file','evidence-file','observation-file'],ids=[...requiredIds,'stage-file'];
let result=null,selected='',priority='all',source='all',generation=0,busy=false,mediaQueue=null,mediaState='all',mediaRead=[];
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn,{pressed=false,id='',secondary=true}={}){const n=el('button',text,secondary?'secondary':'');n.type='button';if(id)n.id=id;n.setAttribute('aria-pressed',String(pressed));n.addEventListener('click',fn);return n;}
const message=t=>{$('message').textContent=t;};
function canLoad(){return requiredIds.every(id=>$(id).files.length===1);}
function clearView(){generation++;busy=false;result=null;mediaQueue=null;mediaState='all';mediaRead=[];$('media-search').value='';selected='';priority=source='all';$('search').value='';$('workspace').hidden=true;$('load').disabled=!canLoad();$('remove-stage').disabled=$('stage-file').files.length===0;$('observation').textContent='';$('result-count').textContent='';$('media-count').textContent='';for(const id of ['summary','works','detail','pending','purpose','priority-filters','source-filters','stage-summary','stage-works','media-summary','media-filters','media-list','media-copy'])$(id).replaceChildren();}
function clearAll(){for(const id of ids)$(id).value='';clearView();message('選択と確認画面を消去しました。');}
for(const id of ids)$(id).addEventListener('change',()=>{clearView();message(canLoad()?'3ファイルを照合できます。':'3ファイルを選んでください。');});
$('clear').addEventListener('click',clearAll);
$('remove-stage').addEventListener('click',()=>{$('stage-file').value='';clearView();message(canLoad()?'発達段階別記録を外しました。3ファイルを再照合できます。':'3ファイルを選んでください。');});
addEventListener('pagehide',clearAll);addEventListener('pageshow',e=>{if(e.persisted)clearAll();});
$('load').addEventListener('click',async()=>{
 if(busy||!canLoad())return;clearView();const turn=generation;busy=true;$('load').disabled=true;message('原文の版と確認記録を照合しています。');
 try{
  const files=requiredIds.map(id=>$(id).files[0]);const stageFile=$('stage-file').files[0];if(stageFile)files.push(stageFile);if(files.some(f=>!f||f.size===0||f.size>MAX_FILE_BYTES))throw Error('file size');
  const raw=await Promise.all(files.map(async f=>new Uint8Array(await f.arrayBuffer())));
  const data=await prepareWorkbench(raw[0],raw[1],raw[2],undefined,raw[3]??null);
  if(turn!==generation)return;
  result=data;$('workspace').hidden=false;renderSummary();renderFilters();renderWorks();renderStage();mediaQueue=buildLocalMediaQueue(result);renderMediaQueue();message('ローカル照合を完了しました。掲載・撮影許可は未承認です。');
 }catch(e){if(turn===generation){clearView();message('照合できません。原文の版・JSON形式・記録の対応を確認してください。');}}
 finally{if(turn===generation){busy=false;$('load').disabled=!canLoad();}}
});
function renderSummary(){
 const s=result.summary;$('observation').textContent='HEAD観測日 '+result.observedOn+' ｜ 選択した観測記録のみ。現在のGitHubへ自動接続していません。';
 for(const [label,value] of [['単元候補のある作品',s.documentedWorks+' / '+s.unitReviewTotal],['発達段階別の候補',s.documentedStageWorks+' / '+s.eligibleStageWorks],['調査記録あり（重複なし）',s.documentedAnyWorks],['発達段階別の撮影保留',s.stageCaptureBlocked],['単元候補',s.documentedMappings],['根拠ファイル',s.sourceFiles],['一致した作品',s.matchingWorks],['再確認が必要',s.reinspectionWorks],['観測不足',s.incompleteWorks],['修正優先',s.correctionFirst],['撮影保留',s.captureBlocked],['調査記録なし',s.unreviewedWorks],['掲載承認',0]]){
  const n=el('div',undefined,'summary-item');n.append(el('span',label),el('strong',String(value)));$('summary').append(n);
 }
 for(const [key,rows] of [['pending',result.unreviewed],['purpose',result.purposeFirst]]){const root=$(key);root.replaceChildren(...(rows.length?rows.map(w=>el('p',w.title+' ｜ '+w.appId)):[el('p','該当なし','muted')]));}
}
function renderMediaQueue(){
 const q=mediaQueue;if(!q)return;
 const rows=filterMediaQueue(q,{state:mediaState,query:$('media-search').value}),s=q.summary;
 const stats=[['対象作品（重複なし）',s.works],['画像予定枠',s.byKind.screenshots+s.byKind.graphics],['動画予定枠',s.byKind.videos],['計画を読んだ作品（今回のみ）',mediaRead.length],['実素材取得・掲載承認',0]];
 $('media-summary').replaceChildren(...stats.map(([label,n])=>{const card=el('div',undefined,'summary-item');card.append(el('span',label),el('strong',String(n)));return card;}));
 $('media-filters').replaceChildren(...[['all','すべて'],...Object.entries(MEDIA_STATES)].map(([key,label])=>{const b=button(label+' '+(key==='all'?s.works:s.counts[key]),()=>{mediaState=key;renderMediaQueue();$('media-filters').querySelector('[aria-pressed="true"]')?.focus();},{pressed:mediaState===key});b.dataset.mediaState=key;return b;}));
 $('media-count').textContent=rows.length+'作品 ｜ '+rows.reduce((n,w)=>n+w.slots.length,0)+'素材予定枠';
 const list=$('media-list');list.replaceChildren();
 for(const w of rows){
  const card=el('article',undefined,'intro-card media-row');card.dataset.mediaAppId=w.appId;
  card.append(el('h3',w.title),el('p',MEDIA_STATES[w.state]+' ｜ '+(w.kind==='unit'?'単元別':w.kind==='stage'?'発達段階別':'資料・用途整理'),'muted'),el('p',w.reasons.join('／')||'実機・権利・利用条件・撮影許可は別途確認'));
  if(w.slots.length){
   const details=el('details');details.append(el('summary',w.slots.length+'素材予定枠・確認事項を開く'));
   const ul=el('ul');for(const slot of w.slots)ul.append(el('li',slot.label+' ｜ 未取得：'+slot.requirement));details.append(ul);
   for(const item of w.remaining)details.append(el('p','残る確認：'+item,'muted'));
   card.append(details);
   const read=mediaRead.includes(w.appId),toggle=button(read?'計画確認の印を外す':'計画を読んだ印を付ける',()=>{mediaRead=setPlanRead(q,mediaRead,w.appId,!read);renderMediaQueue();const next=Array.from($('media-list').querySelectorAll('[data-media-app-id]')).find(n=>n.dataset.mediaAppId===w.appId);next?.querySelector('button')?.focus();},{pressed:read});toggle.dataset.planRead='true';card.append(toggle);
  }else card.append(el('p','素材予定枠は未作成。','muted'));
  list.append(card);
 }
 if(!rows.length)list.append(el('p','該当作品はありません。','muted'));
 const t=el('textarea');t.readOnly=true;t.value=formatMediaQueue(q,rows,mediaRead);t.setAttribute('aria-label','表示中の素材準備一覧（内部用）');
 const status=el('p','','muted');status.setAttribute('role','status');
 $('media-copy').replaceChildren(t,button('表示中の素材準備一覧をコピー',async()=>{t.focus();t.select();try{await navigator.clipboard.writeText(t.value);if(t.isConnected)status.textContent='内部編集用の一覧をコピーしました。';}catch{if(t.isConnected)status.textContent='一覧を選択しました。端末のコピー操作を使ってください。';}}),status);
}
$('media-search').addEventListener('input',()=>{if(mediaQueue)renderMediaQueue();});
// Editorial layout preview only: no links, remote assets, storage or launch buttons.
function marketingPreview(draft,kind){
 const panel=el('details');panel.className='marketing-preview';
 panel.append(el('summary','媒体別の紹介・集客原稿を準備（内部編集用）'),el('p','投稿・送信機能はありません。確認済み素材や作者、利用条件を別途確認してください。下書きには未承認の注意書きを残します。','notice'));
 const actions=el('div',undefined,'actions'),content=el('div',undefined,'marketing-content');
 let audience='teacher';
 const render=()=>{
  const pack=buildLocalMarketingDraft(draft,kind,audience);
  actions.replaceChildren(...[['teacher','先生向け'],['parent','保護者向け']].map(([id,label])=>button(label,()=>{audience=id;render();actions.querySelector('[aria-pressed="true"]')?.focus();},{pressed:audience===id})));
  content.replaceChildren(el('p',pack.notice,'notice'));
  for(const [id,label] of Object.entries(pack.channelLabels)){
   const section=el('section',undefined,'intro-card'),h=el('h4',label),t=el('textarea');t.readOnly=true;t.value=pack.channels[id];t.setAttribute('aria-label',label);
   const status=el('p','','muted');status.setAttribute('role','status');
   const copy=button('原稿をコピー（未承認）',async()=>{t.focus();t.select();try{await navigator.clipboard.writeText(t.value);if(section.contains(status))status.textContent='内部編集用の原稿をコピーしました。';}catch{if(section.contains(status))status.textContent='原稿を選択しました。端末のコピー操作を使ってください。';}});
   section.append(h,t,copy,status);content.append(section);
  }
  const all=el('textarea');all.readOnly=true;all.value=pack.bundle;all.setAttribute('aria-label','全媒体の内部編集用原稿');
  const status=el('p','','muted');status.setAttribute('role','status');
  content.append(el('h4','全媒体まとめ'),all,button('全原稿をコピー（未承認）',async()=>{all.focus();all.select();try{await navigator.clipboard.writeText(all.value);if(content.contains(status))status.textContent='内部編集用の全原稿をコピーしました。';}catch{if(content.contains(status))status.textContent='原稿を選択しました。端末のコピー操作を使ってください。';}}),status);
 };
 panel.append(actions,content);
 // Only render when the operator opens the section.
 panel.addEventListener('toggle',()=>{if(panel.open&&!content.childElementCount)render();});
 return panel;
}
function introductionPreview(draft,kind){
 const panel=el('section',undefined,'intro-preview');
 panel.append(el('p','LOCAL PREVIEW ｜ 未公開の紹介ページ構成案','intro-kicker'));
 const hero=el('div',undefined,'intro-hero');
 hero.append(el('p',kind==='stage'?'発達段階・活用場面の候補':'学年・単元別の資料照合候補','intro-kicker'),el('h3',draft.metadataDraft.title),el('p',draft.metadataDraft.description));
 panel.append(hero,el('p',draft.media.captureBlocked?'撮影保留：確認事項の解消が必要':'撮影は別途確認・許可が必要','notice'));
 const listCard=(label,items)=>{
  const card=el('section',undefined,'intro-card');card.append(el('h4',label));
  const list=el('ul');for(const item of items)list.append(el('li',item));card.append(list);return card;
 };
 const content=el('div',undefined,'intro-grid');
 if(kind==='stage'){
  content.append(listCard('学ぶ力の候補',draft.learningGoals),listCard('使い方の候補',draft.learningUse),listCard('確認した機能（資料上）',draft.observed),listCard('残る確認事項',draft.remaining));
 }else{
  for(const u of draft.units){
   const card=el('section',undefined,'intro-card');
   card.append(el('h4',u.grade+' '+u.curriculumSubject+' ｜ '+u.unitTitle),el('p',u.useKindLabel,'muted'),listCard('確認した機能（資料上）',u.observed),listCard('使い方の候補',u.learningUse));
   content.append(card);
  }
  content.append(listCard('残る確認事項',draft.remaining));
 }
 panel.append(content,el('h4','素材の準備計画（実画像・動画なし）'));
 const slots=el('div',undefined,'intro-grid');
 for(const slot of draft.media.slots){
  const card=el('section',undefined,'intro-card');
  card.append(el('div',slot.kind==='actual-video'?'動画素材の予定枠':slot.kind==='editorial-graphic'?'紹介画像の予定枠':'実画面の予定枠','intro-placeholder'),el('h4',slot.label),el('p',slot.requirement));
  slots.append(card);
 }
 panel.append(slots,el('p','正式な学年・単元対応、実機、権利、撮影、掲載は未確認・未承認。素材枠は見本であり実教材の画面ではありません。','muted'),marketingPreview(draft,kind));
 return panel;
}
function renderStage(){
 const s=result.stage.summary,root=$('stage-works');
 $('stage-summary').textContent=s.documentedStageWorks+' / '+s.eligibleStageWorks+'作品の資料調査記録。正式単元対応 0件。';
 if(!result.stage.rows.length){root.append(el('p','発達段階別の記録は未選択、または未登録です。','muted'));return;}
 for(const w of result.stage.rows){
  const card=el('section',undefined,'unit');card.dataset.stageAppId=w.appId;
  card.append(el('h3',w.title),el('p',w.subject+' ｜ '+w.stageLabels.join('・')+' ｜ '+w.kindLabel),el('p',PRIORITIES[w.reviewPriority]+' ｜ 根拠版は手動再確認・撮影未承認','muted'));
  for(const flag of w.reviewFlags)card.append(el('p',STAGE_FLAGS[flag],'muted'));
  for(const [label,items] of [['確認内容',w.observed],['学ぶ力の候補',w.learningGoals],['活用場面',w.learningUse],['残る確認',w.remaining],['根拠ソース',w.sources.map(x=>x.repository+'/'+x.path+' @ '+x.blobSha+'（'+x.kind+'）')]]){
   card.append(el('strong',label));const ul=el('ul');for(const x of items)ul.append(el('li',x));card.append(ul);
  }
  const intro=el('details'),heading=el('summary','紹介原稿・素材準備を確認');intro.append(heading);
  const draft=w.introduction;
  intro.append(introductionPreview(draft,'stage'),el('strong',draft.followUp.title),el('p',draft.followUp.text));
  const label=el('label','個別引き継ぎ原稿（未送信）'),text=el('textarea');text.id='stage-handoff-'+w.appId;label.htmlFor=text.id;text.readOnly=true;text.value=w.handoff;
  const status=el('p','','muted');status.setAttribute('role','status');
  intro.append(label,text,button('原稿をコピー',async()=>{text.focus();text.select();try{await navigator.clipboard.writeText(text.value);if(intro.contains(status))status.textContent='未送信の原稿をコピーしました。';}catch{if(intro.contains(status))status.textContent='原稿を選択しました。端末のコピー操作を使ってください。';}}),status);
  card.append(intro);root.append(card);
 }
}
function renderFilters(){
 for(const [root,labels,value,set] of [['priority-filters',PRIORITIES,priority,v=>priority=v],['source-filters',SOURCE_LABELS,source,v=>source=v]]){
  $(root).replaceChildren(...[['all','すべて'],...Object.entries(labels)].map(([id,label])=>button(label,()=>{set(id);renderFilters();renderWorks();},{pressed:value===id})));
 }
}
function renderWorks(){
 const items=filterWorkbench(result,{priority,source,query:$('search').value});$('result-count').textContent=items.length+'作品';
 if(!items.some(w=>w.appId===selected))selected=items[0]?.appId||'';
 $('works').replaceChildren(...items.map(w=>{const n=button('',()=>{selected=w.appId;renderWorks();$('detail-title')?.focus();},{pressed:w.appId===selected});n.dataset.appId=w.appId;n.append(el('strong',w.title),el('small',PRIORITIES[w.priority]+' ｜ '+SOURCE_LABELS[w.sourceStatus]+(w.captureBlocked?' ｜ 撮影保留':'')));return n;}));
 renderDetail(items.find(w=>w.appId===selected));
}
$('search').addEventListener('input',()=>{if(result)renderWorks();});
function renderDetail(w){
 const root=$('detail');root.replaceChildren();
 if(!w){root.append(el('p','該当作品はありません。'));return;}
 const title=el('h2',w.title);title.id='detail-title';title.tabIndex=-1;
 root.append(title,el('p',PRIORITIES[w.priority]+' ｜ '+SOURCE_LABELS[w.sourceStatus]),el('p',w.captureBlocked?'素材撮影は保留。問題解消と再確認が必要です。':'追加の撮影保留フラグなし。撮影・掲載の許可は未承認です。','notice'));
 for(const reason of w.reasons)root.append(el('p',reason,'muted'));
 for(const u of w.units){
  const section=el('section',undefined,'unit');section.append(el('h3',u.grade+' '+u.subject+' '+u.unitTitle),el('p',u.reinspectionRequired?'根拠の再確認が必要':'記録した根拠版のみ一致','muted'),el('strong','修正・確認事項'));
  const list=el('ul');for(const s of u.remaining)list.append(el('li',s));section.append(list,el('strong','根拠ファイル'));
  const files=el('ul');for(const f of u.refs){const item=el('li',FILE_LABELS[f.status]+' '),code=el('code',f.repository+'/'+f.path+' @ '+f.expectedBlob);item.append(code);files.append(item);}section.append(files);root.append(section);
 }
 root.append(el('h3','未確認の学年・教科'),el('p',w.unreviewedPairs.length?w.unreviewedPairs.map(p=>p.grade+' '+p.subject).join('、'):'今回の明示学年・教科の組に候補あり（全単元を確認した意味ではない）。'));
 const preview=el('details');preview.id='unit-introduction';preview.append(el('summary','紹介ページの構成を確認（未公開）'),introductionPreview(w.introduction,'unit'));root.append(preview);
 const label=el('label','個別の引き継ぎ原稿（未送信）');label.htmlFor='handoff';const text=el('textarea');text.id='handoff';text.readOnly=true;text.value=w.handoff;
 const status=el('p','','muted');status.id='copy-status';status.setAttribute('role','status');
 const copy=button('原稿をコピー',async()=>{text.focus();text.select();try{await navigator.clipboard.writeText(text.value);if(root.contains(status))status.textContent='未送信の原稿をコピーしました。';}catch{if(root.contains(status))status.textContent='原稿を選択しました。端末のコピー操作を使ってください。';}},{id:'copy-handoff'});
 root.append(label,text,copy,status);
}
