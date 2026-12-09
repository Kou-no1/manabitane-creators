import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createPilotLedger} from '../src/pilot-ledger.mjs';
import {createPilotHttp} from '../src/pilot-http.mjs';
import {openPilotStore,readPreviousBackup,createStoredPilotLedger} from '../src/pilot-store.mjs';
const arg=process.argv[2]||'';
if(process.argv.length>3||!['','--persistent','--recover-backup'].includes(arg))throw Error('usage: npm run pilot:local [-- --persistent|--recover-backup]');
const root=fileURLToPath(new URL('../',import.meta.url)),html=fs.readFileSync(path.join(root,'demo/index.html'),'utf8');
const catalog=JSON.parse(html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/)[1]);
let store=null,ledger,api;
try{
 if(arg){
  const local=path.join(root,'.local');if(!fs.existsSync(local))fs.mkdirSync(local,{mode:0o700});
  const stat=fs.lstatSync(local);if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('unsafe local directory');
  const primary=path.join(local,'pilot-ledger-v1');
  if(arg==='--recover-backup'){
   const events=readPreviousBackup(primary,catalog);
   const recovery=fs.mkdtempSync(path.join(local,'pilot-recovery-'));
   store=openPilotStore(path.join(recovery,'ledger'),catalog,{initialEvents:events});
  }else store=openPilotStore(primary,catalog);
  ledger=createStoredPilotLedger(catalog,store);
 }else ledger=createPilotLedger(catalog);
 api=createPilotHttp(ledger);const base=await api.listen();
 console.log('FICTIONAL LOOPBACK REHEARSAL ONLY. Never enter actual data.');
 console.log('Open local management screen: '+base+'/');
 console.log(store?'Local fictional journal: '+store.directory:'Memory-only mode. State discarded at exit.');
 if(store?.restored)console.log('Recovery safety hold: published and approval-candidate Creators works require renewed review/approval.');
 console.log('Ephemeral rehearsal credentials (local console only; do not share or commit):');
 for(const [actor,token] of Object.entries(ledger.tokens))console.log(actor+' '+token);
 let exiting=false;const shutdown=async()=>{if(exiting)return;exiting=true;try{await api.close();}finally{store?.close();}process.exit(0);};
 process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);
}catch(e){store?.close();console.error('Fictional pilot startup failed: '+e.message);process.exitCode=1;}
