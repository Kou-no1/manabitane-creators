// In-memory read-only audit of fixed fictional scenarios; never writes or deploys.
import {readFileSync} from 'node:fs';
import {GATES,makePendingFixture,initReviewBook,reviewMove,reviewCheck} from '../src/demo-review.mjs';
import {buildStaticPreview} from '../src/static-preview.mjs';
import {auditSeoPreview} from '../src/seo-preview-audit.mjs';
if(process.argv.length!==2)throw Error('usage: npm run audit:seo');
const html=readFileSync(new URL('../demo/index.html',import.meta.url),'utf8');
const catalog=JSON.parse(html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const p=makePendingFixture(catalog),book=initReviewBook([...catalog.items,p],p.appId);
let r=reviewMove(book[p.appId],'submit');r=reviewMove(r,'start');for(const g of GATES)r=reviewCheck(r,g,true);
r=reviewMove(r,'candidate');const approved=reviewMove(r,'publish',{explicit:true}),stopped=reviewMove(approved,'suspend');
const scenarios={initial:book,candidate:{...book,[p.appId]:r},approved:{...book,[p.appId]:approved},stopped:{...book,[p.appId]:stopped}};
const results=Object.entries(scenarios).map(([scenario,b])=>({scenario,...auditSeoPreview(buildStaticPreview(catalog,b).files)}));
console.log(JSON.stringify({demo:true,publicationApproved:false,results},null,2));
if(results.some(x=>!x.passed))process.exitCode=1;
