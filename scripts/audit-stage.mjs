import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reviewStageEvidence} from '../src/local-stage-review.mjs';
try{
 const a=process.argv.slice(2);if(a.length<2||a.length>3||(a[2]&&a[2]!=='--details'))throw Error('usage: npm run audit:stage -- <catalog.json> <stage-evidence.json> [--details]');
 const raw=readFileSync(a[0]),blob=createHash('sha1').update(Buffer.from('blob '+raw.length+'\0')).update(raw).digest('hex');
 const r=reviewStageEvidence(JSON.parse(raw.toString('utf8')),JSON.parse(readFileSync(a[1],'utf8')),blob);
 console.log(JSON.stringify(a[2]?r:r.summary,null,2));
}catch(e){console.error('Stage review failed: '+e.message);process.exitCode=1;}
