// Local-only curriculum evidence. A documented candidate is never a publication approval.
import {adaptLegacyCatalog} from './legacy-adapter.mjs';
import {inspectLegacy} from './curriculum-audit.mjs';
const DOCS={
 '算数':'https://www.mext.go.jp/content/20211102-mxt_kyoiku02-100002607_04.pdf',
 '社会':'https://www.mext.go.jp/content/20230308-mxt_kyoiku02-100002607_003.pdf',
 '理科':'https://www.mext.go.jp/content/20211020-mxt_kyoiku02-100002607_05.pdf',
 '国語':'https://www.mext.go.jp/component/a_menu/education/micro_detail/__icsFiles/afieldfile/2019/03/18/1387017_002.pdf',
 '体育':'https://www.mext.go.jp/content/20240918-mxt_kyoiku01-100002607.pdf',
 '音楽':'https://www.mext.go.jp/component/a_menu/education/micro_detail/__icsFiles/afieldfile/2019/03/18/1387017_007.pdf',
 '外国語':'https://www.mext.go.jp/component/a_menu/education/micro_detail/__icsFiles/afieldfile/2019/03/18/1387017_011.pdf'
};
const USE_KINDS=['learning-content-candidate','teacher-prepared-practice','practice-reflection-support','guided-practice-support'];
const REVIEW_FLAGS=['content-correction','scope-unverified','label-mismatch','data-handling-review','asset-accuracy-review','rights-review'];
function flagsOf(x){return Object.hasOwn(x,'reviewFlags')?x.reviewFlags:[];}
function validFlags(flags){return Array.isArray(flags)&&flags.length<=REVIEW_FLAGS.length&&new Set(flags).size===flags.length&&flags.every(f=>REVIEW_FLAGS.includes(f));}
function reviewPriority(flags){return flags.includes('content-correction')?'correction-first':flags.length?'focused-review':'standard-review';}
// Keep the catalog's existing subject key; the curriculum label is a distinct derived field.
function curriculumSubject(subject,grade){
 if(subject==='外国語')return ['e3','e4'].includes(grade)?'外国語活動':['e5','e6'].includes(grade)?'外国語科':null;
 return subject;
}
const kindOf=x=>Object.hasOwn(x,'useKind')?x.useKind:'learning-content-candidate';
const hex=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(x);
const str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n&&!/[\x00-\x1f\x7f]/.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const notes=x=>Array.isArray(x)&&x.length>=1&&x.length<=8&&x.every(s=>str(s,600));
const page=x=>Number.isInteger(x)&&x>=1&&x<=500;
function sourceOK(s){return exact(s,['repository','path','blobSha','kind'])&&typeof s.repository==='string'&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s.repository)&&str(s.path,240)&&!s.path.startsWith('/')&&!s.path.includes('\\')&&s.path.split('/').every(p=>p!==''&&p!=='.'&&p!=='..')&&hex(s.blobSha)&&['implementation','documentation'].includes(s.kind);}
function validRow(x){
 const keys=['appId','grade','subject','unitId','unitTitle','reference','sources','observed','learningUse','remaining','urlConflict'];
 const optional=['useKind','reviewFlags'].filter(k=>x&&Object.hasOwn(x,k));
 return exact(x,[...keys,...optional])&&USE_KINDS.includes(kindOf(x))&&validFlags(flagsOf(x))
 &&id(x.appId)&&typeof x.grade==='string'&&/^e[1-6]$/.test(x.grade)&&Object.hasOwn(DOCS,x.subject)&&curriculumSubject(x.subject,x.grade)!==null&&id(x.unitId)&&str(x.unitTitle,120)
 &&exact(x.reference,['edition','url','pdfPage','printedPage','section'])&&x.reference.edition==='平成29年告示'&&x.reference.url===DOCS[x.subject]&&page(x.reference.pdfPage)&&page(x.reference.printedPage)&&str(x.reference.section,160)
 &&Array.isArray(x.sources)&&x.sources.length>=1&&x.sources.length<=8&&x.sources.every(sourceOK)&&notes(x.observed)&&notes(x.learningUse)&&notes(x.remaining)&&typeof x.urlConflict==='boolean';
}
export function reviewCurriculumCrosswalk(input,evidence,catalogBlob){
 if(!hex(catalogBlob)||!exact(evidence,['schema','mode','catalogBlob','rows'])||evidence.schema!==1||evidence.mode!=='local-curriculum-review'||!hex(evidence.catalogBlob)||!Array.isArray(evidence.rows)||evidence.rows.length>200)throw Error('invalid evidence format');
 if(evidence.catalogBlob!==catalogBlob)throw Error('catalog changed: recheck evidence before use');
 const audit=inspectLegacy(input,adaptLegacyCatalog),byId=new Map(audit.rows.map(r=>[r.appId,r])),seen=new Set(),rows=[];
 for(const x of evidence.rows){
  if(!validRow(x))throw Error('invalid evidence row');
  const key=JSON.stringify([x.appId,x.grade,x.subject,x.unitId]);
  if(seen.has(key))throw Error('duplicate unit evidence');seen.add(key);
  const a=byId.get(x.appId);
  if(!a||a.unitReview!=='needs-content-and-curriculum-check'||!a.subjects.includes(x.subject)||!(a.gradeBySubject[x.subject]||[]).includes(x.grade))throw Error('evidence must match an explicit catalog grade and subject');
  rows.push({...JSON.parse(JSON.stringify(x)),useKind:kindOf(x),reviewFlags:[...flagsOf(x)],reviewPriority:reviewPriority(flagsOf(x)),curriculumSubject:curriculumSubject(x.subject,x.grade),title:a.title,status:'documented-candidate',officiallyAligned:false,publicationApproved:false,launchEnabled:false,runtimeVerified:false,sourceFreshness:'manual-recheck-required'});
 }
 const correctionWorks=new Set(rows.filter(r=>r.reviewPriority==='correction-first').map(r=>r.appId));
 const flaggedWorks=new Set(rows.filter(r=>r.reviewFlags.length).map(r=>r.appId));
 const matched=new Set(rows.map(r=>r.appId)),pending=audit.rows.filter(r=>r.unitReview==='needs-content-and-curriculum-check'&&!matched.has(r.appId)).map(r=>({appId:r.appId,title:r.title,status:'needs-evidence'})),purposeFirst=audit.rows.filter(r=>r.unitReview==='purpose-not-unit').map(r=>({appId:r.appId,title:r.title,status:'purpose-first'}));
 return {mode:'local-review-only',catalogBlob,summary:{legacyCount:input.items.length,eligible:audit.rows.length,held:audit.held.length,unitReviewTotal:matched.size+pending.length,documentedWorks:matched.size,documentedMappings:rows.length,correctionFirstWorks:correctionWorks.size,flaggedWorks:flaggedWorks.size,flaggedMappings:rows.filter(r=>r.reviewFlags.length).length,reviewFlagCounts:Object.fromEntries(REVIEW_FLAGS.map(k=>[k,rows.filter(r=>r.reviewFlags.includes(k)).length])),useKindCounts:Object.fromEntries(USE_KINDS.map(k=>[k,rows.filter(r=>r.useKind===k).length])),sourceImplementationWorks:new Set(rows.filter(r=>r.sources.some(s=>s.kind==='implementation')).map(r=>r.appId)).size,urlConflicts:new Set(rows.filter(r=>r.urlConflict).map(r=>r.appId)).size,remainingWithoutEvidence:pending.length,purposeFirst:purposeFirst.length,officiallyAligned:0,publicationApproved:0,launchEnabled:0},rows,pending,purposeFirst};
}
