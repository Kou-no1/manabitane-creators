import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildLocalReviewHandoffs,formatLocalReviewHandoff} from '../src/local-review-handoff.mjs';
try{
 const args=process.argv.slice(2),opt=args[2]||'';
 if(args.length<2||args.length>3||(opt!==''&&opt!=='--details'&&!/^--app=[a-z0-9][a-z0-9-]{0,63}$/.test(opt)))throw Error('usage: npm run prepare:handoffs -- <local-catalog.json> <local-evidence.json> [--details|--app=ID]');
 const raw=readFileSync(args[0]),blob=createHash('sha1').update(Buffer.from('blob '+raw.length+'\0')).update(raw).digest('hex');
 const result=buildLocalReviewHandoffs(JSON.parse(raw.toString('utf8')),JSON.parse(readFileSync(args[1],'utf8')),blob);
 if(opt)console.error('Local review handoffs only. No external actions. Do not publish actual review records.');
 if(opt.startsWith('--app='))process.stdout.write(formatLocalReviewHandoff(result,opt.slice(6)));
 else console.log(JSON.stringify(opt==='--details'?result:result.summary,null,2));
}catch(e){console.error('Handoff preparation failed: '+e.message);process.exitCode=1;}
