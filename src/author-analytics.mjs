// Fixed aggregate-only fictional analytics. No event collection, identity tracking or real usage.
const ANALYTICS_CHANNELS={portal:'ポータル内',search:'検索',social:'SNS・記事',other:'直接・その他'};
const ANALYTICS_PERIODS={'7':'7日間の見本','30':'30日間の見本'};
// Each row: [portal, search, social, other, outbound-clicks]; 30d includes 7d.
// Fixed test data, not estimates of the creator's real audience.
const ANALYTICS_FIXTURES={
 'demo-frac':{'7':[92,48,34,16,56],'30':[310,167,145,70,201]},
 'demo-reading':{'7':[41,20,12,9,19],'30':[166,82,54,32,83]},
 'demo-maps':{'7':[104,71,38,19,79],'30':[377,250,169,71,287]},
 'demo-industry':{'7':[24,12,8,6,8],'30':[103,60,37,25,41]},
 'demo-water':{'7':[118,78,56,28,84],'30':[410,302,213,95,318]},
 'demo-timer':{'7':[32,18,0,8,0],'30':[125,79,21,30,23]}
};
function analyticsRate(views,clicks){return views>0?Math.round(clicks/views*1000)/10:null;}
function authorAnalytics(author,apps,book,role,period,visible){
 if(role!=='teacher'||!author||!/^demo-[a-z0-9-]+$/.test(author.id||'')||typeof author.displayName!=='string'||!author.displayName.includes('架空')||!Object.hasOwn(ANALYTICS_PERIODS,period)||typeof visible!=='function'||!Array.isArray(apps))return null;
 const owned=apps.filter(a=>a?.creatorId===author.id&&a.ownerType==='creator'&&a.contentSource==='fictional-demo'&&/^demo-[a-z0-9-]+$/.test(a.appId)&&/^https:\/\/[a-z0-9-]+\.example\.invalid\/$/.test(a.url||''));
 if(!owned.length)return null;
 const rows=owned.filter(a=>visible(a,book)).map(a=>{
  const sample=book[a.appId]?.revision===1&&Object.hasOwn(ANALYTICS_FIXTURES,a.appId)?ANALYTICS_FIXTURES[a.appId][period]:null;
  if(!sample)return {appId:a.appId,title:a.title,status:'not-measured',views:null,outboundClicks:null,rate:null,channels:null};
  const channels=Object.fromEntries(Object.keys(ANALYTICS_CHANNELS).map((k,i)=>[k,sample[i]]));
  const views=Object.values(channels).reduce((n,v)=>n+v,0),outboundClicks=sample[4];
  return {appId:a.appId,title:a.title,status:'fictional-sample',views,outboundClicks,rate:analyticsRate(views,outboundClicks),channels};
 });
 const measured=rows.filter(r=>r.status==='fictional-sample');
 const channels=measured.length?Object.fromEntries(Object.keys(ANALYTICS_CHANNELS).map(k=>[k,measured.reduce((n,r)=>n+r.channels[k],0)])):null;
 const views=channels?Object.values(channels).reduce((n,v)=>n+v,0):null,outboundClicks=measured.length?measured.reduce((n,r)=>n+r.outboundClicks,0):null;
 return {mode:'fictional-aggregate-only',creatorId:author.id,displayName:author.displayName,period,periodLabel:ANALYTICS_PERIODS[period],rows,visibleCount:rows.length,sampledCount:measured.length,unsampledCount:rows.length-measured.length,metrics:{views,outboundClicks,rate:views===null?null:analyticsRate(views,outboundClicks),channels},realMetrics:{views:null,outboundClicks:null,uniqueVisitors:null,learningOutcomes:null},collectionEnabled:false,authenticated:false,publicationApproved:false};
}
function analyticsDraft(s){
 if(s?.mode!=='fictional-aggregate-only'||s.collectionEnabled!==false||s.publicationApproved!==false)return null;
 const value=n=>n===null?'未計測':String(n);
 return ['【架空の分析練習・実績ではない・未送信】',s.displayName+' ｜ '+s.periodLabel,'現在の模擬掲載作品：'+s.visibleCount+'件、見本値あり：'+s.sampledCount+'件、未計測：'+s.unsampledCount+'件','見本の紹介ページ表示回数：'+value(s.metrics.views),'見本の移動ボタン操作回数：'+value(s.metrics.outboundClicks),'見本の操作率（操作回数÷表示回数）：'+(s.metrics.rate===null?'未計測':s.metrics.rate.toFixed(1)+'%'),'実際の訪問・送客・学習成果はすべて未計測。個人・端末・学校・学習履歴の追跡なし。','次に確認すること：教材紹介の対象・操作説明・利用条件・素材の正確性を確認する。実測の裏付けなしに集客や学習成果を断定しない。'].join('\n');
}

export {ANALYTICS_CHANNELS,ANALYTICS_PERIODS,authorAnalytics,analyticsDraft};
