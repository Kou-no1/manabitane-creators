// Local fictional editorial preview only. Never a public catalog or a publication decision.
const featureEsc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FEATURE_GRADE_LABELS={early:'幼児',e1:'小学1年',e2:'小学2年',e3:'小学3年',e4:'小学4年',e5:'小学5年',e6:'小学6年',j1:'中学1年',j2:'中学2年',j3:'中学3年',high:'高校',any:'学年非限定'};
const featureFixture = a => a && a.contentSource==='fictional-demo' && ['creator','original'].includes(a.ownerType) && /^demo-[a-z0-9-]+$/.test(a.appId) && a.url==='https://'+a.appId+'.example.invalid/' && Array.isArray(a.alignments) && Array.isArray(a.audiences) && Array.isArray(a.learningGoals) && Array.isArray(a.steps);
const featureScopeRows=(a,theme,grade,unit='')=>!featureFixture(a)||!theme||!a.audiences.includes(theme.role)?[]:a.alignments.filter(t=>t&&t.subject===theme.subject&&(!grade||t.grade===grade)&&(!unit||t.unitId===unit)&&Object.hasOwn(FEATURE_GRADE_LABELS,t.grade)&&typeof t.unitId==='string'&&/^[a-z0-9-]+$/.test(t.unitId)&&typeof t.unitTitle==='string');
function featureUnitOptions(apps,candidates,theme,grade){
 if(!Array.isArray(apps)||!Array.isArray(candidates)||!theme||typeof theme.subject!=='string'||(grade&&!Object.hasOwn(FEATURE_GRADE_LABELS,grade)))return [];
 const units=new Map();
 for(const c of candidates){const a=apps.find(x=>x.appId===c.appId);for(const t of featureScopeRows(a,theme,grade)){
  if(!units.has(t.unitId))units.set(t.unitId,{id:t.unitId,titles:new Set(),works:new Set()});
  const u=units.get(t.unitId);u.titles.add(t.unitTitle);u.works.add(a.appId);
 }}
 return [...units.values()].map(u=>({id:u.id,label:[...u.titles].join('／'),count:u.works.size}));
}
function featureScopedApps(apps,candidates,theme,grade,unit){
 if(!unit)return apps;
 if(!featureUnitOptions(apps,candidates,theme,grade).some(x=>x.id===unit))return [];
 return apps.filter(a=>featureScopeRows(a,theme,grade,unit).length>0);
}
function makeFeatureArticle({draft,apps,theme,grade='',unit='',candidates,book,visible,usageFactory}){
 if(!draft||!theme||!Array.isArray(draft.rows)||!Array.isArray(candidates)||!Array.isArray(apps)||typeof visible!=='function'||!['teacher','parent','child'].includes(theme.role)||!Array.isArray(theme.purposes))return null;
 if(grade&&!Object.hasOwn(FEATURE_GRADE_LABELS,grade))return null;
 const options=featureUnitOptions(apps,candidates,theme,grade),chosenUnit=options.find(x=>x.id===unit);
 if(unit&&!chosenUnit)return null;
 const rows=[],seen=new Set();
 for(const r of draft.rows){
  const a=apps.find(x=>x.appId===r.appId),candidate=candidates.find(c=>c.appId===r.appId&&c.revision===r.revision);
  if(!featureFixture(a)||!candidate||seen.has(r.appId)||!visible(a,book)||book?.[a.appId]?.revision!==r.revision)continue;
  const scope=featureScopeRows(a,theme,grade,unit);
  if(!scope.length||!a.purposes?.some(p=>theme.purposes.includes(p)))continue;
  const goals=a.learningGoals.filter(x=>typeof x==='string'&&x.trim()),steps=a.steps.filter(x=>typeof x==='string'&&x.trim());
  if(!goals.length||!steps.length)continue;
  const usage=typeof usageFactory==='function'&&theme.role!=='child'?usageFactory(a,theme.role,true,r.revision):null;
  const scopedUnits=[...new Set(scope.map(t=>t.unitId))];
  const subjectUnits=[...new Set(scope.map(t=>FEATURE_GRADE_LABELS[t.grade]+'・'+t.unitTitle))];
  rows.push({appId:a.appId,revision:r.revision,title:a.title,summary:a.summary,author:r.author,ownerType:a.ownerType,goals,scope:subjectUnits,unitIds:scopedUnits,steps,
   reason:theme.subject+'｜'+subjectUnits.join('／')+'｜'+theme.title+'の候補',
   phases:usage?usage.phases.map(x=>({label:x.label,activity:x.activity})):steps.map((x,i)=>({label:'手順 '+(i+1),activity:x+'（紹介情報からの確認案）'})),
   reflection:usage?usage.look:(theme.role==='child'?'操作後に気付いたことを、自分の言葉でまとめる。':'作品の目標に合う活動か、操作手順と利用条件を事前に確認する。'),
   offline:usage?.offline??null,curated:!!usage});
  seen.add(a.appId);if(rows.length===5)break;
 }
 const allUnits=[...new Set(rows.flatMap(x=>x.unitIds))];
 const kind=rows.length===0?'empty':rows.length===1?'single':allUnits.length===1?'same-unit':'cross-unit';
 const scopeLabel=(grade?FEATURE_GRADE_LABELS[grade]:'学年指定なし')+' ／ '+theme.subject+' ／ '+(chosenUnit?.label??'単元指定なし');
 const notice='【架空・未承認】特集記事の編集用見本。実作品の掲載・公式単元対応・利用実績を示すものではありません。';
 const labels={empty:'教材を選ぶ',single:'1作品の紹介', 'same-unit':'同じ単元の教材比較', 'cross-unit':'単元を横断した教材紹介'};
 const guide={empty:'条件に合う模擬掲載作品から選んでください。',single:'該当作品は1件です。別教材や実物活動と組み合わせる場合は別途確認してください。','same-unit':'同じ単元の候補として、ねらいと操作手順の違いを比較します。','cross-unit':'異なる単元の候補です。同じ授業での連続使用や正式な学年配当を示すものではありません。'};
 const title=theme.title+'｜'+scopeLabel;
 const cta=theme.role==='teacher'?'授業のねらいに合うか、各作品の操作・利用条件を確認する。':theme.role==='parent'?'大人が先に操作・利用条件を確かめ、家庭で取り組む作品を選ぶ。':'学びたいことに合う作品を選び、使い方を確かめる。';
 const text=[notice,title,theme.intro,'編集区分：'+labels[kind],guide[kind],'順序は編集順でありランキングではありません。',...rows.flatMap((r,i)=>[(i+1)+'. '+r.title+'（'+(r.ownerType==='original'?'Originals':'Creators')+'）',r.summary,'作者：'+r.author,'選定理由：'+r.reason,'ねらい：'+r.goals.join('、'),...r.phases.map(p=>p.label+'：'+p.activity),'振り返り：'+r.reflection,...(r.offline?['端末なしの代替案：'+r.offline]:[])]),cta,'実アプリの動作・料金・学年配当・素材の許諾・掲載先は未確認。実発信・公開は別承認。'].join('\n\n');
 return {mode:'fictional-feature-preview',kind,label:labels[kind],guide:guide[kind],scopeLabel,title,notice,rows,cta,text,ready:rows.length>0,publicationReady:false,officialAlignmentVerified:false};
}
function featureArticleMarkup(p){
 if(p?.mode!=='fictional-feature-preview'||p.publicationReady!==false||p.officialAlignmentVerified!==false)return '';
 const E=featureEsc;
 return '<section class="feature-article" data-feature-kind="'+E(p.kind)+'"><div class="feature-banner"><p class="feature-eyebrow">EDITORIAL / 架空・未承認</p><h2>'+E(p.title)+'</h2><p>'+E(p.label)+'｜'+p.rows.length+'作品</p></div><p class="feature-guide">'+E(p.guide)+'</p>'+(p.rows.length?'<ol class="feature-works">'+p.rows.map((r,i)=>'<li data-feature-work="'+E(r.appId)+'"><div class="feature-work-top"><span class="feature-index">0'+(i+1)+'</span><div><p class="feature-owner">'+E(r.ownerType==='original'?'Originals':'Creators')+'｜'+E(r.author)+'</p><h3>'+E(r.title)+'</h3><p>'+E(r.summary)+'</p></div></div><p class="feature-reason"><strong>選定理由</strong> '+E(r.reason)+'</p><p><strong>ねらい</strong> '+E(r.goals.join('、'))+'</p><ol class="feature-phases">'+r.phases.map(x=>'<li><strong>'+E(x.label)+'</strong><span>'+E(x.activity)+'</span></li>').join('')+'</ol><p><strong>振り返り</strong> '+E(r.reflection)+'</p>'+(r.offline?'<p><strong>端末なしの代替案</strong> '+E(r.offline)+'</p>':'')+'</li>').join('')+'</ol><p class="feature-next"><strong>次の行動</strong> '+E(p.cta)+'</p>':'')+'<p class="feature-disclosure">'+E(p.notice)+' 紹介用の実画面は未取得です。</p></section>';
}
export {featureUnitOptions,featureScopedApps,makeFeatureArticle,featureArticleMarkup};
