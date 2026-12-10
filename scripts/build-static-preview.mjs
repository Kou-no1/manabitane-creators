import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {GATES,makePendingFixture,initReviewBook,reviewMove,reviewCheck} from '../src/demo-review.mjs';
import {buildStaticPreview} from '../src/static-preview.mjs';
import {replacePreview} from '../src/preview-writer.mjs';
import {auditSeoPreview} from '../src/seo-preview-audit.mjs';
const args=process.argv.slice(2);
const scenario=args[0]??'--scenario=initial';
if(args.length>1||!['--scenario=initial','--scenario=approved','--scenario=stopped'].includes(scenario)){
 console.error('Usage: node scripts/build-static-preview.mjs [--scenario=initial|approved|stopped]');process.exit(1);
}
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const catalog=JSON.parse(html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const pending=makePendingFixture(catalog);
const book=initReviewBook([...catalog.items,pending],pending.appId);
if(scenario!=='--scenario=initial'){
 let r=reviewMove(book[pending.appId],'submit');r=reviewMove(r,'start');
 for(const key of GATES)r=reviewCheck(r,key,true);
 r=reviewMove(r,'candidate');r=reviewMove(r,'publish',{explicit:true});
 if(scenario==='--scenario=stopped')r=reviewMove(r,'suspend');
 book[pending.appId]=r;
}
const output=buildStaticPreview(catalog,book);
const audit=auditSeoPreview(output.files);
if(!audit.passed)throw Error('local SEO preview audit failed: '+JSON.stringify(audit.issues));
const result=replacePreview(fileURLToPath(new URL('../',import.meta.url)),output.files);
console.log(JSON.stringify({demo:true,scenario:scenario.slice(11),visible:output.visibleCount,pages:output.counts,seoAudit:audit.summary,fileCount:result.count,output:'dist/static-preview/'},null,2));
