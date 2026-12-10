import {createReviewWorkbench} from '../src/review-workbench-http.mjs';
if(process.argv.length!==2)throw Error('usage: npm run review:local');
const app=createReviewWorkbench(),url=await app.listen();
console.log('Local-only review workbench. No file upload, no real data in server.');console.log(url+'/');
let stopping=false;const close=async()=>{if(stopping)return;stopping=true;await app.close();};process.once('SIGINT',close);process.once('SIGTERM',close);
