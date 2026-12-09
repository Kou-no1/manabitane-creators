// Aggregate-only fictional pilot reporting. No real usage analytics or time tracking.
const STATUS_LABELS={draft:'下書き',submitted:'申請済み',reviewing:'審査中',changes_requested:'修正依頼',approved_candidate:'承認待ち',published:'模擬掲載状態',suspended:'停止',withdrawn:'撤回',rejected:'見送り'};
const ACTION_LABELS={submit:'申告提出',start:'審査開始・再審査開始',check:'審査チェック操作',candidate:'掲載候補化',changes:'修正依頼',reject:'見送り',publish:'明示承認',suspend:'停止',update:'直接版更新',withdraw:'直接撤回',report:'相談登録',resolve_report:'相談対応済み',request_change:'作者依頼登録',accept_request:'作者依頼受理',close_request:'古い依頼終了'};
const TASKS=[
 {key:'normal',label:'通常相談の確認',minutes:10},
 {key:'requests',label:'作者依頼の確認',minutes:10},
 {key:'submitted',label:'新規・再提出の確認',minutes:20},
 {key:'reviewing',label:'審査中の確認',minutes:15},
 {key:'approved_candidate',label:'承認候補の最終確認',minutes:5}
];
const fail=()=>{throw Object.assign(new Error('invalid report scope or budget'),{status:400});};
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
const sum=a=>a.reduce((x,y)=>x+y,0);
export function buildPilotReport(snapshot,audit,options){
 if(!snapshot||snapshot.mode!=='fictional'||snapshot.scope!=='current-ledger'||!Array.isArray(audit)||!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).length!==2||!Object.hasOwn(options,'afterSequence')||!Object.hasOwn(options,'budgetMinutes'))fail();
 const {afterSequence,budgetMinutes}=options,latest=audit.length;
 if(!nonnegative(afterSequence)||afterSequence>latest||!Number.isInteger(budgetMinutes)||budgetMinutes<15||budgetMinutes>480)fail();
 const counts=Object.fromEntries(Object.keys(STATUS_LABELS).map(k=>[k,snapshot.statusCounts[k]]));
 if(Object.values(counts).some(n=>!nonnegative(n))||![snapshot.total,snapshot.visible,snapshot.urgent,snapshot.normal,snapshot.requests].every(nonnegative)||sum(Object.values(counts))!==snapshot.total||snapshot.visible>snapshot.total)fail();
 if(audit.some((e,i)=>e.seq!==i+1||!Object.hasOwn(ACTION_LABELS,e.action)))fail();
 const selected=audit.slice(afterSequence);
 const actions=Object.fromEntries(Object.keys(ACTION_LABELS).map(k=>[k,selected.filter(e=>e.action===k).length]));
 const transitions={
  published:selected.filter(e=>e.from!==e.to&&e.to==='published').length,
  suspended:selected.filter(e=>e.from!==e.to&&e.to==='suspended').length,
  withdrawn:selected.filter(e=>e.from!==e.to&&e.to==='withdrawn').length,
  reviewing:selected.filter(e=>e.from!==e.to&&e.to==='reviewing').length
 };
 const taskCounts={normal:snapshot.normal,requests:snapshot.requests,submitted:counts.submitted,reviewing:counts.reviewing,approved_candidate:counts.approved_candidate};
 const estimatedTotal=sum(TASKS.map(t=>t.minutes*taskCounts[t.key]));
 // Urgent issues never wait for the weekly routine budget. If any remain, no routine allocation.
 let remaining=budgetMinutes,paused=snapshot.urgent>0,limited=false;
 const tasks=TASKS.map(t=>{
  const count=taskCounts[t.key],planned=paused||limited?0:Math.min(count,Math.floor(remaining/t.minutes));
  remaining-=planned*t.minutes;
  if(planned<count)limited=true;
  return {...t,count,planned,deferred:count-planned};
 });
 const plan={mode:'assumption-only',budgetMinutes,urgentPending:snapshot.urgent,routinePaused:paused,estimatedTotalMinutes:estimatedTotal,allocatedMinutes:budgetMinutes-remaining,unallocatedMinutes:remaining,tasks,actualMinutes:null};
 const range={afterSequence,throughSequence:latest,operationCount:selected.length,distinctWorks:new Set(selected.map(e=>e.appId)).size,calendarPeriod:null,includesRecoveryActions:true};
 const rows=[
  ['種別','項目','値','注記'],
  ['範囲','前回の操作番号（除外）',afterSequence,'同じ履歴系列のみ'],
  ['範囲','最新操作番号',latest,'日時範囲ではない'],
  ['範囲','成功操作数',selected.length,'復元時の操作を含む'],
  ['範囲','操作対象作品数',range.distinctWorks,'重複除外'],
  ['現在','Creators候補総数',snapshot.total,'架空'],
  ['現在','模擬掲載作品数',snapshot.visible,'架空'],
  ...Object.entries(STATUS_LABELS).map(([k,label])=>['現在',label,counts[k],'架空']),
  ['現在','未対応優先相談',snapshot.urgent,'案件数'],
  ['現在','未対応通常相談',snapshot.normal,'案件数'],
  ['現在','未対応作者依頼',snapshot.requests,'案件数'],
  ...Object.entries(ACTION_LABELS).map(([k,label])=>['操作集計',label,actions[k],'選択範囲の成功操作数']),
  ['状態遷移','模擬掲載へ',transitions.published,'選択範囲'],
  ['状態遷移','停止へ',transitions.suspended,'選択範囲'],
  ['状態遷移','撤回へ',transitions.withdrawn,'選択範囲'],
  ['状態遷移','審査中へ',transitions.reviewing,'選択範囲'],
  ['計画','通常作業枠（分）',budgetMinutes,'仮定'],
  ['計画','通常作業全体の仮見積り（分）',estimatedTotal,'重複作業の可能性あり'],
  ['計画','今回の仮割当（分）',plan.allocatedMinutes,paused?'優先相談対応まで保留':'見積りのみ'],
  ...tasks.flatMap(t=>[['計画',t.label+'／未対応数',t.count,'単位は作業'],['計画',t.label+'／1件の仮時間（分）',t.minutes,'実測なし'],['計画',t.label+'／仮割当数',t.planned,'実行承認ではない']]),
  ['実績','期間','未計測','操作連番による集計'],
  ['実績','アクセス・送客・運営工数','未計測','実績の推定は行わない']
 ];
 const csv='\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
 const text=[
  '【架空】Creators 運営報告（週次振り返り用）',
  '同じ履歴系列の操作番号 '+afterSequence+' より後〜 '+latest+'（成功操作 '+range.operationCount+' 件、対象作品 '+range.distinctWorks+' 件）',
  '日時集計ではありません。復元時の操作を含みます。期間・訪問・送客・実運営工数は未計測です。',
  '',
  '■ 現在の台帳',
  '候補 '+snapshot.total+' 件／模擬掲載 '+snapshot.visible+' 件',
  ...Object.entries(STATUS_LABELS).map(([k,label])=>label+'：'+counts[k]+' 件'),
  '優先相談 '+snapshot.urgent+' 件／通常相談 '+snapshot.normal+' 件／作者依頼 '+snapshot.requests+' 件',
  '',
  '■ 指定範囲の操作',
  ...Object.entries(ACTION_LABELS).map(([k,label])=>label+'：'+actions[k]+' 回'),
  '状態遷移：掲載 '+transitions.published+'／停止 '+transitions.suspended+'／撤回 '+transitions.withdrawn+'／審査中 '+transitions.reviewing,
  '',
  '■ 通常作業の仮計画（実測ではない）',
  '作業枠 '+budgetMinutes+' 分／全体の仮見積り '+estimatedTotal+' 分／仮割当 '+plan.allocatedMinutes+' 分',
  ...(paused?['優先相談が残っています。週次作業枠で待たせず、まず安全対応を判断してください。通常作業の割当は保留。']:['優先相談がない現在値での順序案。安全確認・承認を省略しません。']),
  ...tasks.map(t=>t.label+'：'+t.count+' 作業 × 仮 '+t.minutes+' 分、割当 '+t.planned+'、繰越候補 '+t.deferred),
  '作業の重複・難易度・再確認で時間は変わります。実際の所要時間、対応期限、掲載可否、収益は保証しません。',
  '次回は同じ履歴系列の最新操作番号 '+latest+' を起点に指定します。復元後に系列が不明なら0から集計してください。',
  '公開・送信・外部募集・実データ取得は行っていません。'
 ].join('\n');
 return {mode:'fictional',scope:'sequence-range-and-current-ledger',range,snapshot:{total:snapshot.total,visible:snapshot.visible,statusCounts:counts,urgent:snapshot.urgent,normal:snapshot.normal,requests:snapshot.requests,visits:null,outboundClicks:null},actions,transitions,plan,text,csv};
}
