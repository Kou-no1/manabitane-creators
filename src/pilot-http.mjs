// Local HTTP contract rehearsal. No public bind, no CORS, no user account or database.
import {createServer} from 'node:http';
const JSON_LIMIT=4096;
function problem(status,message){return Object.assign(new Error(message),{status});}
function json(res,status,body){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, max-age=0','Pragma':'no-cache','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"});
 res.end(JSON.stringify(body));
}
function bearer(req){
 const value=req.headers.authorization;
 return typeof value==='string'&&/^Bearer [0-9a-f]{64}$/.test(value)?value.slice(7):null;
}
async function readBody(req){
 if((req.headers['content-type']||'').split(';')[0].trim().toLowerCase()!=='application/json')throw problem(415,'JSON required');
 const len=Number(req.headers['content-length']||0);
 if(!Number.isSafeInteger(len)||len<0||len>JSON_LIMIT)throw problem(413,'body too large');
 let bytes=0,parts=[];
 for await(const chunk of req){bytes+=chunk.length;if(bytes>JSON_LIMIT)throw problem(413,'body too large');parts.push(chunk);}
 try{return JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw problem(400,'invalid JSON');}
}
export function createPilotHttp(ledger){
 const server=createServer({requestTimeout:5000,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
  try{
   const addr=server.address();
   if(!addr||typeof addr==='string'||req.headers.host!=='127.0.0.1:'+addr.port)throw problem(403,'loopback host required');
   if(req.headers.origin||req.headers['sec-fetch-site']==='cross-site')throw problem(403,'browser cross-origin calls disabled');
   if(!req.url?.startsWith('/')||req.url.startsWith('//'))throw problem(400,'invalid URL');
   const url=new URL(req.url,'http://127.0.0.1'),p=url.pathname;
   if([...url.searchParams.keys()].some(k=>k!=='audience')||url.searchParams.getAll('audience').length>1)throw problem(400,'invalid query');
   const audience=url.searchParams.get('audience')||'child',method=req.method,token=bearer(req);
   if(method==='GET'&&p==='/catalog')return json(res,200,{mode:'fictional',items:ledger.publicList(audience)});
   if(method==='GET'&&p==='/authors')return json(res,200,{mode:'fictional',authors:ledger.publicAuthors(audience)});
   const publicMatch=p.match(/^\/catalog\/(demo-[a-z0-9-]{1,64})$/);
   if(method==='GET'&&publicMatch){const a=ledger.publicWork(publicMatch[1],audience);return json(res,a?200:404,a?{mode:'fictional',item:a}:{error:'not found'});}
   if(url.search)throw problem(400,'private endpoint query not supported');
   if(method==='GET'&&p==='/private/works')return json(res,200,{mode:'fictional',works:ledger.myWorks(token)});
   if(method==='GET'&&p==='/private/audit')return json(res,200,{mode:'fictional',events:ledger.auditLog(token)});
   const workMatch=p.match(/^\/private\/works\/(demo-[a-z0-9-]{1,64})$/);
   if(workMatch&&method==='GET')return json(res,200,{mode:'fictional',work:ledger.getWork(token,workMatch[1])});
   if(workMatch&&method==='POST'){
    if(!ledger.authenticate(token))throw problem(401,'authentication required');
    const body=await readBody(req);
    return json(res,200,{mode:'fictional',work:ledger.move(token,workMatch[1],body)});
   }
   if(method==='POST'&&p==='/private/revoke'){
    if(!ledger.authenticate(token))throw problem(401,'authentication required');
    const body=await readBody(req);
    if(!body||Array.isArray(body)||typeof body!=='object'||Object.keys(body).length!==0)throw problem(400,'invalid command');
    return json(res,200,ledger.revoke(token));
   }
   return json(res,404,{error:'not found'});
  }catch(e){if(!res.headersSent)json(res,Number.isInteger(e.status)?e.status:500,{error:Number.isInteger(e.status)?e.message:'internal error'});else res.destroy();}
 });
 return {server,listen:()=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);resolve('http://127.0.0.1:'+server.address().port);});}),close:()=>new Promise(resolve=>server.close(resolve))};
}
