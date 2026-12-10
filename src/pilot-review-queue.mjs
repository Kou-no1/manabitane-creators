// Read-only projection for the fictional pilot. Never changes state or authorizes an action.
import {GATES,LABELS} from './demo-review.mjs';
const categories={urgent:'優先相談',withdrawal:'撤回依頼',request:'変更・古い依頼',normal:'通常相談',submitted:'新規・再提出',reviewing:'審査中',candidate:'最終確認待ち',changes:'作者の再提出待ち',suspended:'停止後の確認'};
const rank=Object.keys(categories);
const terminal=s=>['withdrawn','rejected'].includes(s);
const stopped=s=>['suspended','withdrawn','rejected'].includes(s);
function requestStale(q,r){return q.revision!==r.revision||terminal(r.status)||(q.type!=='withdraw'&&r.status!=='published');}
function nextStep(row,role,category,urgent,requests,normal,missing){
 const approver=role==='approver';
 if(category==='urgent'){
  if(!approver)return {owner:'approver',text:'最終承認担当へ優先相談を引き継ぎ、掲載停止・撤回の判断を求める。'};
  if(stopped(row.status))return {owner:'approver',text:'非掲載状態と相談内容を確認し、対応済み記録を検討する。'};
  return {owner:'approver',text:'相談内容を確認し、既存の停止・撤回操作を検討する。対応済みにする前に非掲載を確認する。'};
 }
 if(category==='withdrawal'||category==='request'){
  const q=requests.find(x=>x.type==='withdraw'&&!requestStale(x,row))||requests[0];
  if(!approver)return {owner:'approver',text:'作者依頼を最終承認担当へ引き継ぐ。'};
  if(requestStale(q,row))return {owner:'approver',text:'対象版・状態の差分を確認し、古い依頼の終了処理を検討する。'};
  return {owner:'approver',text:q.type==='withdraw'?'撤回希望と対象版を確認し、撤回受理を検討する。':'変更内容と対象版を確認し、旧承認解除と再審査への移行を検討する。'};
 }
 if(category==='normal')return {owner:'approver',text:approver?'通常相談の内容を確認し、必要な対応を検討する。':'通常相談を最終承認担当へ引き継ぐ。'};
 if(category==='submitted')return {owner:'reviewer',text:'自己申告・対象版を確認して審査開始を検討する。'};
 if(category==='reviewing')return {owner:'reviewer',text:missing.length?'未確認の審査項目を証跡と照合する。':'15項目の架空証跡と対象版を再確認し、掲載候補化の可否を判断する。'};
 if(category==='candidate')return {owner:'approver',text:'対象版と証跡を最終確認し、明示承認の可否を判断する。'};
 if(category==='changes')return {owner:'author',text:'作者による修正と再提出を待つ。'};
 return {owner:'reviewer',text:'停止理由と修正・安全確認を確認し、再審査の可否を判断する。'};
}
export function buildPilotReviewQueue(rows,role,sequence){
 if(!['reviewer','approver'].includes(role)||!Array.isArray(rows)||!Number.isSafeInteger(sequence)||sequence<0)throw Error('operator projection required');
 const result=[];
 for(const row of rows){
  if(!row||typeof row.appId!=='string'||typeof row.title!=='string'||!Array.isArray(row.checks)||!Array.isArray(row.incidents)||!Array.isArray(row.requests))throw Error('invalid operator row');
  const urgent=row.incidents.filter(c=>c.status==='open'&&c.priority==='urgent');
  const normal=row.incidents.filter(c=>c.status==='open'&&c.priority==='normal');
  const requests=row.requests.filter(q=>q.status==='open');
  const signals=[];
  if(urgent.length)signals.push('urgent');
  if(requests.some(q=>q.type==='withdraw'&&!requestStale(q,row)))signals.push('withdrawal');
  if(requests.some(q=>q.type!=='withdraw'||requestStale(q,row)))signals.push('request');
  if(normal.length)signals.push('normal');
  const stateSignal={submitted:'submitted',reviewing:'reviewing',approved_candidate:'candidate',changes_requested:'changes',suspended:'suspended'}[row.status];
  if(stateSignal)signals.push(stateSignal);
  if(!signals.length)continue;
  const category=signals[0];
  const missing=GATES.flatMap((key,i)=>row.checks.includes(key)&&row.evidence?.[key]?.revision===row.revision&&row.evidence[key].mode==='fictional'?[]:[{key,label:LABELS[i]}]);
  const step=nextStep(row,role,category,urgent,requests,normal,missing);
  result.push({appId:row.appId,title:row.title,revision:row.revision,version:row.version,status:row.status,visible:row.visible,category,signals,urgentCount:urgent.length,normalCount:normal.length,openRequests:requests.length,staleRequests:requests.filter(q=>requestStale(q,row)).length,checks:{confirmed:GATES.length-missing.length,total:GATES.length,missing:row.status==='reviewing'||row.status==='approved_candidate'?missing:[]},next:{...step,forCurrentRole:step.owner===role},automaticAction:false,approvalGranted:false});
 }
 result.sort((a,b)=>rank.indexOf(a.category)-rank.indexOf(b.category)||a.appId.localeCompare(b.appId,'en'));
 const counts=Object.fromEntries(rank.map(k=>[k,result.filter(r=>r.category===k).length]));
 return {mode:'fictional-operator-queue',scope:'current-ledger',role,sequence,rows:result,categories:{...categories},summary:{works:result.length,counts,urgentWorks:counts.urgent,urgentCases:result.reduce((n,w)=>n+w.urgentCount,0),ownRole:result.filter(w=>w.next.forCurrentRole).length},automaticActions:false,publicationApproved:false};
}
