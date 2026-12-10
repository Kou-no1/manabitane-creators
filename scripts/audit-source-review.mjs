import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildLocalSourceReview} from '../src/local-source-review.mjs';
try{
 const args=process.argv.slice(2);
 if(args.length<3||args.length>4||(args.length===4&&args[3]!=='--details'))throw Error('usage: npm run audit:source-review -- <catalog.json> <evidence.json> <observation.json> [--details]');
 const raw=readFileSync(args[0]),blob=createHash('sha1').update(Buffer.from('blob '+raw.length+'\0')).update(raw).digest('hex');
 const result=buildLocalSourceReview(JSON.parse(raw.toString('utf8')),JSON.parse(readFileSync(args[1],'utf8')),blob,JSON.parse(readFileSync(args[2],'utf8')));
 if(args[3])console.error('Local-only observation. Do not publish actual review records.');
 console.log(JSON.stringify(args[3]?result:result.summary,null,2));
}catch(e){console.error('Source review failed: '+e.message);process.exitCode=1;}
