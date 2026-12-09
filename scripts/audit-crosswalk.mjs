import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reviewCurriculumCrosswalk} from '../src/curriculum-crosswalk.mjs';
try{
 const args=process.argv.slice(2);
 if(args.length<2||args.length>3||(args.length===3&&args[2]!=='--details'))throw Error('usage: npm run audit:crosswalk -- <local-catalog.json> <local-evidence.json> [--details]');
 const raw=readFileSync(args[0]);
 const blob=createHash('sha1').update(Buffer.from('blob '+raw.length+'\0')).update(raw).digest('hex');
 const r=reviewCurriculumCrosswalk(JSON.parse(raw.toString('utf8')),JSON.parse(readFileSync(args[1],'utf8')),blob);
 if(args[2]==='--details')console.error('Local review only. Do not publish or commit real records.');
 console.log(JSON.stringify(args[2]==='--details'?r:r.summary,null,2));
}catch(e){console.error('Crosswalk review failed: '+e.message);process.exitCode=1;}
