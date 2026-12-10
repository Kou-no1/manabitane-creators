// Checks only our controlled static HTML format, not arbitrary web pages.
// No crawling, network, analytics, search volume or indexing.
const ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=x=>String(x).replace(/[&<>"']/g,c=>ESC[c]);
const pathOK=x=>typeof x==='string'&&/^(?:[a-z0-9-]+\/)*index\.html$/.test(x);
const distinct=xs=>[...new Set(xs)];
const normalized=x=>String(x).normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
function readJSON(files,path){try{return JSON.parse(files.get(path));}catch{return null;}}
function localPath(page,href){
 if(href==='#main')return '#main';
 if(!/^(?:[a-z0-9-]+|\.\.)[a-z0-9./-]*$/.test(href)||href.includes('//'))return null;
 const stack=page.split('/').slice(0,-1);
 for(const part of href.split('/')){
  if(part==='..'){if(!stack.length)return null;stack.pop();}
  else if(!/^[a-z0-9-]+(?:\.[a-z0-9]+)?$/.test(part))return null;
  else stack.push(part);
 }
 return stack.join('/');
}
export function auditSeoPreview(files){
 if(!(files instanceof Map))throw Error('generated file map required');
 const issues=[],add=(code,path)=>issues.push({code,path});
 const htmlPaths=[...files.keys()].filter(x=>typeof x==='string'&&x.endsWith('.html')).sort();
 const manifest=readJSON(files,'seo-preview.json'),plan=readJSON(files,'search-intents.json');
 if(!manifest||manifest.demo!==true||manifest.indexable!==false||manifest.canonicalOrigin!==null||manifest.productionSitemap!==false||!Array.isArray(manifest.items))add('manifest-safety','seo-preview.json');
 if(!plan||plan.mode!=='fictional-search-intent-plan'||plan.demo!==true||plan.indexable!==false||plan.publicationApproved!==false||plan.searchDemandVerified!==false||!Array.isArray(plan.items))add('intent-safety','search-intents.json');
 if(files.get('robots.txt')!=='User-agent: *\nDisallow: /\n'||files.has('sitemap.xml'))add('robots-safety','robots.txt');
 const declared=new Map(),intentMap=new Map(),titles=new Map(),descriptions=new Map(),queryOwners=new Map(),graph=new Map();
 for(const p of Array.isArray(manifest?.items)?manifest.items:[]){
  if(!p||!pathOK(p.path)||declared.has(p.path)||!htmlPaths.includes(p.path)||!['home','app','author','feature','grade','unit'].includes(p.kind)||p.indexable!==false||p.canonicalCandidatePath!=='/creators/'+p.path.replace(/index\.html$/,'')||typeof p.title!=='string'||!p.title.trim()||typeof p.description!=='string'||!p.description.trim()){add('manifest-page','seo-preview.json');continue;}
  declared.set(p.path,p);
 }
 for(const item of Array.isArray(plan?.items)?plan.items:[]){
  if(!item||!declared.has(item.path)||intentMap.has(item.path)||item.kind!==declared.get(item.path).kind||item.basis!=='fictional-visible-content'||item.searchDemandVerified!==false||!Array.isArray(item.queries)||!item.queries.length||item.queries.length>5||item.queries.some(q=>typeof q!=='string'||!q.trim()||q.length>180||/[\x00-\x1f\x7f]/.test(q))){add('intent-entry','search-intents.json');continue;}
  intentMap.set(item.path,item);
  for(const q of item.queries){const key=normalized(q);if(queryOwners.has(key)&&queryOwners.get(key)!==item.path)add('intent-overlap',item.path);else queryOwners.set(key,item.path);}
 }
 for(const path of htmlPaths){
  const html=files.get(path),p=declared.get(path);
  if(!p)add('page-not-in-manifest',path);
  if(!intentMap.has(path))add('intent-missing',path);
  if(typeof html!=='string'){add('html-invalid',path);continue;}
  const head=html.match(/<head>([\s\S]*?)<\/head>/i)?.[1]||'';
  const title=[...head.matchAll(/<title>([\s\S]*?)<\/title>/gi)].map(m=>m[1]);
  const attr=(type,key)=>[...head.matchAll(new RegExp('<meta '+type+'="'+key+'" content="([^"]*)"\\s*>','gi'))].map(m=>m[1]);
  const d=attr('name','description'),ogt=attr('property','og:title'),ogd=attr('property','og:description');
  const robots=attr('name','robots');
  if(title.length!==1||!title[0]?.trim()||p&&title[0]!==esc(p.title+'｜まなびたね Creators（架空見本）'))add('title-mismatch',path);
  if(d.length!==1||!d[0]?.trim()||p&&d[0]!==esc('架空データによる静的紹介見本。'+p.description))add('description-mismatch',path);
  if(ogt.length!==1||ogt[0]!==title[0]||ogd.length!==1||ogd[0]!==d[0])add('social-metadata-mismatch',path);
  if(robots.length!==1||robots[0]!=='noindex,nofollow,noarchive'||/<link\b[^>]*\brel\s*=\s*["']?canonical\b/i.test(html)||/<meta\b[^>]*\bproperty\s*=\s*["']og:url["']/i.test(html))add('page-index-safety',path);
  if(!/<html lang="ja">/i.test(html)||!/<meta name="viewport" content="width=device-width,initial-scale=1">/.test(head)||(html.match(/<h1>/g)||[]).length!==1||!/<main id="main"/.test(html))add('document-structure',path);
  if(/<(?:script|iframe|form|object|embed)\b/i.test(html)||/\b(?:src|srcset|href|action)\s*=\s*["'](?:https?:|\/\/|javascript:)/i.test(html)||/<meta\b[^>]*http-equiv\s*=\s*["']?refresh/i.test(html))add('external-or-active-content',path);
  for(const [value,map,code] of [[title[0],titles,'duplicate-title'],[d[0],descriptions,'duplicate-description']]){
   if(!value)continue;const key=normalized(value);if(map.has(key))add(code,path);else map.set(key,path);
  }
  const links=new Set();
  for(const match of html.matchAll(/\bhref="([^"]+)"/g)){
   const target=localPath(path,match[1]);
   if(target==='#main')continue;
   if(!target||!files.has(target)){add('unresolved-link',path);continue;}
   if(target.endsWith('.html')&&target!==path)links.add(target);
  }
  graph.set(path,links);
 }
 const visited=new Set(),todo=htmlPaths.includes('index.html')?['index.html']:[];
 while(todo.length){const p=todo.shift();if(visited.has(p))continue;visited.add(p);for(const link of graph.get(p)||[])if(!visited.has(link))todo.push(link);}
 for(const p of htmlPaths)if(!visited.has(p))add('unreachable-from-home',p);
 if(!htmlPaths.includes('index.html'))add('home-missing','index.html');
 const byKind=Object.fromEntries(['home','app','author','feature','grade','unit'].map(k=>[k,[...declared.values()].filter(p=>p.kind===k).length]));
 return {mode:'local-fictional-seo-audit',passed:issues.length===0,summary:{pages:htmlPaths.length,reachablePages:visited.size,byKind,intentPages:intentMap.size,queryIdeas:queryOwners.size,issueCount:issues.length},issues,searchDemandVerified:false,rankingMeasured:false,indexingEnabled:false,publicationApproved:false};
}
