// Serves only fixed, public source files. Local review data never enters this server.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const assets=new Map([
 ['/',['../review-workbench/index.html','text/html; charset=utf-8']],
 ['/workbench.css',['../review-workbench/workbench.css','text/css; charset=utf-8']],
 ['/workbench.js',['../review-workbench/workbench.js','application/javascript; charset=utf-8']],
 ...['legacy-adapter','curriculum-audit','curriculum-crosswalk','local-introduction-drafts','local-review-handoff','local-source-review','local-stage-review','stage-introduction-drafts','local-marketing-drafts','local-media-queue','workbench-model'].map(x=>['/src/'+x+'.mjs',['../src/'+x+'.mjs','application/javascript; charset=utf-8']])
]);
const headers={'Cache-Control':'no-store, max-age=0','Pragma':'no-cache','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; img-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'","Permissions-Policy":"camera=(), microphone=(), geolocation=()"};
export function createReviewWorkbench(){
 const server=createServer({requestTimeout:5000,headersTimeout:5000,maxHeaderSize:8192},(req,res)=>{
  const reply=(code,body,type='text/plain; charset=utf-8')=>{res.writeHead(code,{...headers,'Content-Type':type});res.end(body);};
  try{
   const a=server.address(),host=a&&typeof a!=='string'?'127.0.0.1:'+a.port:'',site=req.headers['sec-fetch-site'];
   if(!host||req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host)||(site&&!['same-origin','none'].includes(site)))return reply(403,'Forbidden');
   if(req.method!=='GET')return reply(405,'Method not allowed');
   if(req.headers['transfer-encoding']||Number(req.headers['content-length']||0)!==0)return reply(400,'No request body');
   const asset=assets.get(req.url);
   if(!asset)return reply(404,'Not found');
   return reply(200,readFileSync(new URL(asset[0],import.meta.url)),asset[1]);
  }catch{return reply(500,'Unable to load workbench');}
 });
 return {server,listen:()=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);resolve('http://127.0.0.1:'+server.address().port);});}),close:()=>new Promise(resolve=>server.close(resolve))};
}
