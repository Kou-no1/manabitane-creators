// Internal fictional-only planning; never infer causes, real demand or publication readiness.
const IMPROVE_NOTICE='【架空・未承認】固定見本を使う改善計画。実績・効果・作者確認・実公開を示しません。';
const IMPROVE_GRADES={early:'幼児',e1:'小学1年',e2:'小学2年',e3:'小学3年',e4:'小学4年',e5:'小学5年',e6:'小学6年',j1:'中学1年',j2:'中学2年',j3:'中学3年',high:'高校',any:'学年非限定'};
const IMPROVE_CHANNELS={portal:'ポータル内',search:'検索',social:'SNS・記事',other:'直接・その他'};
const improveEsc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const improvementFixture=a=>a?.ownerType==='creator'&&a.contentSource==='fictional-demo'&&/^demo-[a-z0-9-]+$/.test(a.appId)&&a.url==='https://'+a.appId+'.example.invalid/'&&Array.isArray(a.audiences)&&a.audiences.includes('teacher')&&Array.isArray(a.alignments)&&Array.isArray(a.steps)&&a.steps.length===3&&a.steps.every(x=>typeof x==='string'&&x.trim())&&Array.isArray(a.learningGoals)&&a.learningGoals.length>0&&a.learningGoals.every(x=>typeof x==='string'&&x.trim());
function improvementFeatureChoices(a,apps,book,themes,candidatesFactory,visible){
 const choices=[],seen=new Set();
 for(const t of themes){
  for(const align of a.alignments){
   if(!align||align.subject!==t.subject||!Object.hasOwn(IMPROVE_GRADES,align.grade)||!(/^[a-z0-9-]+$/.test(align.unitId))||typeof align.unitTitle!=='string')continue;
   const grade=align.grade==='any'?'':align.grade;
   if(t.id==='lesson-tools'&&grade)continue;
   const key=[t.id,grade,align.unitId].join(':');if(seen.has(key))continue;
   const match=candidatesFactory(apps,book,t.id,grade,visible).some(x=>x.appId===a.appId&&x.revision===book[a.appId]?.revision);
   if(!match)continue;
   choices.push({key,themeId:t.id,grade,unit:align.unitId,label:t.title+'｜'+IMPROVE_GRADES[align.grade]+'・'+align.unitTitle});seen.add(key);
  }
 }
 return choices;
}
function makeAuthorImprovements({author,apps,book,role,period,visible,analyticsFactory,themes,candidatesFactory}){
 if(role!=='teacher'||!['7','30'].includes(period)||typeof visible!=='function'||typeof analyticsFactory!=='function'||typeof candidatesFactory!=='function'||!Array.isArray(themes)||!Array.isArray(apps)||!book||!/^demo-[a-z0-9-]+$/.test(author?.id||'')||typeof author.displayName!=='string'||!author.displayName.includes('架空'))return null;
 const snapshot=analyticsFactory(author,apps,book,role,period,visible);
 if(snapshot?.mode!=='fictional-aggregate-only'||snapshot.creatorId!==author.id||snapshot.period!==period||snapshot.collectionEnabled!==false||snapshot.publicationApproved!==false||!Array.isArray(snapshot.rows))return null;
 const rows=[],seen=new Set();
 for(const r of snapshot.rows){
  if(!r||seen.has(r.appId))continue;
  const a=apps.find(x=>x.appId===r.appId),record=book[r.appId];
  if(!improvementFixture(a)||a.creatorId!==author.id||!visible(a,book)||!Number.isInteger(record?.revision)||record.revision<1)continue;
  const sample=r.status==='fictional-sample'&&record.revision===1&&Number.isSafeInteger(r.views)&&r.views>=0&&Number.isSafeInteger(r.outboundClicks)&&r.outboundClicks>=0&&(r.views!==0||r.outboundClicks===0)&&r.channels&&Object.keys(IMPROVE_CHANNELS).every(k=>Number.isSafeInteger(r.channels[k])&&r.channels[k]>=0)&&Object.keys(IMPROVE_CHANNELS).reduce((n,k)=>n+r.channels[k],0)===r.views;
  const status=!sample?'unmeasured':r.views===0?'no-views':r.outboundClicks===0?'no-actions':'sample';
  const featureChoices=improvementFeatureChoices(a,apps,book,themes,candidatesFactory,visible);
  const goal=a.learningGoals.join('、'),steps=a.steps.join(' → '),isTool=a.alignments.some(x=>x?.subject==='授業支援');
  const audience=isTool?'先生（授業準備・提示）':a.audiences.includes('parent')?'先生・保護者':'先生';
  const observation=!sample?'現行版の見本値がありません。実際の利用も未計測です。':r.views+'回の表示・'+r.outboundClicks+'回の移動操作（固定見本）。実際の訪問・起動・学習成果は未計測です。';
  const labels={unmeasured:'現行版の確認から','no-views':'紹介の入口を点検','no-actions':'次の操作を点検',sample:'紹介の分かりやすさを確認'};
  const first={unmeasured:'現行版と紹介文、利用条件、端末対応、素材の許諾を照合する。未計測をゼロと扱わない。','no-views':'学年・教科・単元・用途の分類と紹介の入口を確認する。表示0回の理由は特定できない。','no-actions':'次の操作が伝わるボタンか、利用条件やボタン位置を確認する。操作0回だけでは原因は特定できない。',sample:'紹介の冒頭で、誰が何をできるか、次に何をするかが伝わるか確認する。集客効果は未検証。'};
  const check=isTool?'対象の先生が、準備と提示の流れ・必要条件を説明できるか確認する。':'成人の確認者が、教材のねらいと最初の操作、利用条件を自分の言葉で説明できるか確認する。';
  const tasks=[{id:'detail',label:labels[status],action:first[status]+' ねらい：'+goal,check},{id:'media',label:'紹介素材を整える',action:'操作の流れ「'+steps+'」を撮影・紹介原稿の候補にする。実画面・字幕・権利・利用条件は確認後に使用する。',check:'3場面の説明と素材が一致するか、個人情報や無許諾素材がないかを確認する。'},{id:'feature',label:featureChoices.length?'特集の掲載候補を検討':'特集との適合を再確認',action:featureChoices.length?'対象・教科・単元・目的が一致する編集テーマの候補。掲載・送客は未承認。':'現在の編集条件に合う候補がありません。無理に特集へ登録しない。',check:'関連性と利用条件を確認し、公開・発信は別途承認する。'}];
  const max=sample?Math.max(...Object.keys(IMPROVE_CHANNELS).map(k=>r.channels[k])):0;
  const channelLabels=max>0?Object.keys(IMPROVE_CHANNELS).filter(k=>r.channels[k]===max).map(k=>IMPROVE_CHANNELS[k]):[];
  rows.push({appId:a.appId,revision:record.revision,title:a.title,audience,goal,status,priority:labels[status],observation,tasks,featureChoices,channelNote:channelLabels.length?'固定見本で表示回数が最多の区分：'+channelLabels.join('・')+'。区分別の移動操作や効果は不明。':'流入区分から改善効果は判断しない。',publicationReady:false});seen.add(a.appId);
 }
 const text=[IMPROVE_NOTICE,author.displayName+'｜'+snapshot.periodLabel,'7日間は30日間に含まれるため、この見本で増減を評価しない。以下は作品ごとの作業順であり、作品間の優劣・人気のランキングではありません。',...rows.flatMap(r=>[r.title+'｜版 '+r.revision,'対象：'+r.audience,r.observation,r.channelNote,...r.tasks.flatMap((t,i)=>[(i+1)+'. '+t.label+'：'+t.action,'確認すること：'+t.check]),...(r.featureChoices.length?['特集候補：'+r.featureChoices.map(c=>c.label).join('／')]:[])]),'実測・公開・送信・掲載・広告・追跡は行いません。改善の効果は未確認。'].join('\n\n');
 return {mode:'fictional-improvement-plan',creatorId:author.id,period,rows,text,ready:rows.length>0,publicationReady:false,collectionEnabled:false};
}
// Recompute the plan before calling; never trust a stale UI button.
function improvementTarget(plan,{appId,revision,action,key}={}){
 if(plan?.mode!=='fictional-improvement-plan'||plan.publicationReady!==false||plan.collectionEnabled!==false||!Array.isArray(plan.rows))return null;
 const r=plan.rows.find(x=>x.appId===appId&&x.revision===revision);
 if(!r)return null;
 if(action==='studio')return {route:'studio',appId:r.appId,revision:r.revision};
 if(action==='feature'){const c=r.featureChoices.find(x=>x.key===key);return c?{route:'editor',appId:r.appId,revision:r.revision,themeId:c.themeId,grade:c.grade,unit:c.unit}:null;}
 return null;
}
function improvementMarkup(plan){
 if(plan?.mode!=='fictional-improvement-plan'||plan.publicationReady!==false||plan.collectionEnabled!==false)return '';
 const E=improveEsc;
 const target=(r,action,key='',label)=>'<button data-improvement-action="'+E(action)+'" data-improvement-app="'+E(r.appId)+'" data-improvement-revision="'+r.revision+'" data-improvement-key="'+E(key)+'">'+E(label)+'</button>';
 return '<section class="improve-panel" aria-labelledby="improve-title"><div class="improve-hero"><p class="improve-eyebrow">CREATOR ACTION PLAN / 架空</p><h2 id="improve-title">次の一手を考える</h2><p>見本値と作品の学習・利用目的から、確認する作業を3段階に整理します。</p></div><p class="improve-note">'+E(IMPROVE_NOTICE)+' 7日間は30日間に含まれます。増減・人気・効果の評価はしません。</p>'+(plan.rows.length?plan.rows.map(r=>'<article class="improve-work" data-improvement-work="'+E(r.appId)+'" data-improvement-status="'+E(r.status)+'"><div class="improve-work-head"><p class="improve-eyebrow">CREATORS / 版 '+r.revision+'</p><h3>'+E(r.title)+'</h3><p>'+E(r.audience)+'</p><strong class="improve-priority">'+E(r.priority)+'</strong></div><p class="improve-observation">'+E(r.observation)+' '+E(r.channelNote)+'</p><ol class="improve-tasks">'+r.tasks.map(t=>'<li><strong>'+E(t.label)+'</strong><p>'+E(t.action)+'</p><p class="improve-check">確認：'+E(t.check)+'</p></li>').join('')+'</ol><div class="improve-actions">'+target(r,'studio','','この作品の紹介素材を確認')+'</div><div class="improve-feature"><h4>編集特集の候補</h4>'+(r.featureChoices.length?r.featureChoices.map(c=>target(r,'feature',c.key,c.label+' の特集案に切替')).join(''):'<p>適合する編集テーマはありません。</p>')+'</div></article>').join(''):'<p>現在の模擬掲載作品はありません。</p>')+'<label for="improve-copy">改善計画の原稿（内部用）</label><textarea id="improve-copy" readonly rows="8">'+E(plan.text)+'</textarea><button data-improvement-copy="1" '+(plan.ready?'':'disabled')+'>改善計画をコピー</button><p id="improve-status" role="status"></p></section>';
}
export {makeAuthorImprovements,improvementTarget,improvementMarkup};
