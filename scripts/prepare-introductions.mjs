import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildLocalIntroductionDrafts} from '../src/local-introduction-drafts.mjs';
try{
 const args=process.argv.slice(2);
 if(args.length<2||args.length>3||(args.length===3&&args[2]!=='--details'))throw Error('usage: npm run prepare:introductions -- <local-catalog.json> <local-evidence.json> [--details]');
 const raw=readFileSync(args[0]),blob=createHash('sha1').update(Buffer.from('blob '+raw.length+'\0')).update(raw).digest('hex');
 const output=buildLocalIntroductionDrafts(JSON.parse(raw.toString('utf8')),JSON.parse(readFileSync(args[1],'utf8')),blob);
 if(args[2])console.error('Local drafts only. Do not publish or commit actual review records.');
 console.log(JSON.stringify(args[2]?output:output.summary,null,2));
}catch(e){console.error('Introduction preparation failed: '+e.message);process.exitCode=1;}
