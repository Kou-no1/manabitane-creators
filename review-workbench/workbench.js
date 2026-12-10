import {prepareWorkbench,filterWorkbench,PRIORITIES,SOURCE_LABELS,FILE_LABELS,MAX_FILE_BYTES} from './src/workbench-model.mjs';
import {STAGE_FLAGS} from './src/local-stage-review.mjs';
const $=id=>document.getElementById(id),requiredIds=['catalog-file','evidence-file','observation-file'],ids=[...requiredIds,'stage-file'];
let result=null,selected='',priority='all',source='all',generation=0,busy=false;
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn,{pressed=false,id='',secondary=true}={}){const n=el('button',text,secondary?'secondary':'');n.type='button';if(id)n.id=id;n.setAttribute('aria-pressed',String(pressed));n.addEventListener('click',fn);return n;}
const message=t=>{$('message').textContent=t;};
function canLoad(){return requiredIds.every(id=>$(id).files.length===1);}
function clearView(){generation++;busy=false;result=null;selected='';priority=source='all';$('search').value='';$('workspace').hidden=true;$('load').disabled=!canLoad();$('remove-stage').disabled=$('stage-file').files.length===0;$('observation').textContent='';$('result-count').textContent='';for(const id of ['summary','works','detail','pending','purpose','priority-filters','source-filters','stage-summary','stage-works'])$(id).replaceChildren();}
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
  result=data;$('workspace').hidden=false;renderSummary();renderFilters();renderWorks();renderStage();message('ローカル照合を完了しました。掲載・撮影許可は未承認です。');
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
  intro.append(el('p',draft.media.captureBlocked?'撮影保留：確認事項の解消が必要':'撮影は別途確認・許可が必要','notice'),el('strong','紹介タイトル案'),el('p',draft.metadataDraft.title),el('strong','紹介説明案'),el('p',draft.metadataDraft.description),el('strong',draft.followUp.title),el('p',draft.followUp.text),el('h3','素材の準備計画'));
  const ul=el('ul');for(const slot of draft.media.slots)ul.append(el('li',slot.label+'：'+slot.requirement));intro.append(ul);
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
 const label=el('label','個別の引き継ぎ原稿（未送信）');label.htmlFor='handoff';const text=el('textarea');text.id='handoff';text.readOnly=true;text.value=w.handoff;
 const status=el('p','','muted');status.id='copy-status';status.setAttribute('role','status');
 const copy=button('原稿をコピー',async()=>{text.focus();text.select();try{await navigator.clipboard.writeText(text.value);if(root.contains(status))status.textContent='未送信の原稿をコピーしました。';}catch{if(root.contains(status))status.textContent='原稿を選択しました。端末のコピー操作を使ってください。';}},{id:'copy-handoff'});
 root.append(label,text,copy,status);
}
