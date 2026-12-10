// Read-only planning projection of the validated workbench. No real assets or approval records.
export const MEDIA_STATES={'correction':'内容修正を優先','held':'撮影保留・再確認','evidence':'資料調査から','purpose':'用途から整理','planning':'計画あり・許可未承認'};
const order=Object.keys(MEDIA_STATES);
const labels={'content-correction':'教材内容の修正','scope-unverified':'対象範囲','label-mismatch':'名称','data-handling-review':'保存・外部通信','asset-accuracy-review':'図・素材の正確性','rights-review':'利用許諾','adult-supervision':'大人と利用条件','url-conflict':'URL'};
const distinct=xs=>[...new Set(xs)];
const normalize=x=>String(x??'').normalize('NFKC').toLowerCase();
export function buildLocalMediaQueue(data){
 if(data?.mode!=='local-review-workbench'||data.publicationReady!==false||!Array.isArray(data.works)||!Array.isArray(data.stage?.rows)||!Array.isArray(data.unreviewed)||!Array.isArray(data.purposeFirst))throw Error('validated local workbench required');
 const rows=new Map();
 const add=(w,kind)=>{
  const d=w.introduction;
  if(rows.has(w.appId)||!d||d.appId!==w.appId||d.publicationApproved!==false||d.captureAuthorized!==false||d.launchEnabled!==false||d.media?.mode!=='capture-plan-only'||d.media.actualFiles!==0||d.media.assetsReady!==false||d.media.rightsVerified!==false)throw Error('invalid local media plan');
  const flags=d.reviewFlags||[],reasons=[...flags.map(f=>labels[f]||'個別確認事項')];
  const correction=flags.includes('content-correction')||w.priority==='correction-first'||w.reviewPriority==='correction-first';
  if(kind==='unit'&&w.sourceStatus!=='matching-references')reasons.push('根拠ファイルの版・観測を再確認');
  if(kind==='stage')reasons.push('発達段階別の根拠版を手動再確認');
  if(d.urlConflict)reasons.push('URL差分の確認');
  if(d.unreviewedPairs?.length)reasons.push('未確認の学年・教科の組');
  const held=d.media.captureBlocked||w.captureBlocked||flags.length>0||kind==='stage'||w.sourceStatus!=='matching-references'||Boolean(d.urlConflict)||Boolean(d.unreviewedPairs?.length);
  const state=correction?'correction':held?'held':'planning';
  const slots=d.media.slots.map(s=>({id:s.id,kind:s.kind,label:s.label,requirement:s.requirement,status:'not-acquired'}));
  if(new Set(slots.map(s=>s.id)).size!==slots.length)throw Error('duplicate media slot');
  rows.set(w.appId,{appId:w.appId,title:w.title,kind,state,reasons:distinct(reasons),remaining:[...d.remaining],slots,actualFiles:0,captureAuthorized:false,publicationApproved:false});
 };
 for(const w of data.works)add(w,'unit');
 for(const w of data.stage.rows)add(w,'stage');
 const addPending=(w,state,reason)=>{if(!rows.has(w.appId))rows.set(w.appId,{appId:w.appId,title:w.title,kind:'unreviewed',state,reasons:[reason],remaining:[],slots:[],actualFiles:0,captureAuthorized:false,publicationApproved:false});};
 for(const w of data.purposeFirst)addPending(w,'purpose','教材の利用目的を整理してから資料・素材を計画する。');
 for(const w of data.unreviewed)addPending(w,'evidence','資料調査の記録がないため、素材計画を先に確定しない。');
 const sorted=[...rows.values()].sort((a,b)=>order.indexOf(a.state)-order.indexOf(b.state)||a.appId.localeCompare(b.appId,'en'));
 const counts=Object.fromEntries(order.map(s=>[s,sorted.filter(w=>w.state===s).length]));
 const byKind={screenshots:0,videos:0,graphics:0};
 for(const w of sorted)for(const s of w.slots){if(s.kind==='actual-screenshot')byKind.screenshots++;else if(s.kind==='actual-video')byKind.videos++;else if(s.kind==='editorial-graphic')byKind.graphics++;}
 return {mode:'local-media-queue',catalogBlob:data.catalogBlob,observedOn:data.observedOn,rows:sorted,summary:{works:sorted.length,counts,plannedSlots:sorted.reduce((n,w)=>n+w.slots.length,0),byKind,actualFiles:0,publicationApproved:0},publicationReady:false};
}
export function filterMediaQueue(queue,{state='all',query=''}={}){
 if(queue?.mode!=='local-media-queue'||!['all',...order].includes(state)||typeof query!=='string')return [];
 const q=normalize(query).trim().slice(0,120);
 return queue.rows.filter(w=>(state==='all'||w.state===state)&&(!q||normalize([w.title,w.appId,...w.reasons].join(' ')).includes(q)));
}
// Session-only selection acknowledges reading a plan, not completion or permission.
export function setPlanRead(queue,previous,appId,read){
 if(queue?.mode!=='local-media-queue'||typeof read!=='boolean'||!queue.rows.some(w=>w.appId===appId&&w.slots.length))throw Error('unknown plan');
 const allowed=new Set(queue.rows.filter(w=>w.slots.length).map(w=>w.appId));
 const next=new Set((Array.isArray(previous)?previous:[]).filter(x=>allowed.has(x)));
 if(read)next.add(appId);else next.delete(appId);return [...next];
}
export function formatMediaQueue(queue,rows,read=[]){
 if(queue?.mode!=='local-media-queue'||!Array.isArray(rows)||!rows.every(w=>queue.rows.includes(w)))throw Error('local queue required');
 const seen=new Set(read);
 return ['# 紹介素材準備一覧（内部編集用・未承認・投稿不可）','カタログblob：'+queue.catalogBlob,'HEAD観測日：'+queue.observedOn,'実素材取得・撮影許可・掲載承認：0件。計画を読んだ印は制作完了を意味しません。','対象：選択した資料の照合候補・未調査・用途整理候補のみ。保留カタログ全体の一覧ではありません。','',...rows.flatMap(w=>['## '+w.title+'（'+w.appId+'）',MEDIA_STATES[w.state]+' ｜ '+(seen.has(w.appId)?'計画を確認した（今回のみ）':'計画未確認'),'確認：'+(w.reasons.join('／')||'実機・権利・利用条件・撮影許可を別途確認'),...w.remaining.map(x=>'残る確認：'+x),...w.slots.map(s=>s.label+'：未取得／'+s.requirement),''])].join('\n')+'\n';
}
