import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildStageIntroductionDrafts,formatStageIntroductionDraft} from '../src/stage-introduction-drafts.mjs';
try{
 const args=process.argv.slice(2),opt=args[2]||'';
 if(args.length<2||args.length>3||(opt!==''&&opt!=='--details'&&!/^--app=[a-z0-9][a-z0-9-]{0,63}$/.test(opt)))throw Error('usage: npm run prepare:stage-introductions -- <catalog.json> <stage-evidence.json> [--details|--app=ID]');
 const raw=readFileSync(args[0]),blob=createHash('sha1').update(Buffer.from('blob '+raw.length+'\0')).update(raw).digest('hex');
 const r=buildStageIntroductionDrafts(JSON.parse(raw.toString('utf8')),JSON.parse(readFileSync(args[1],'utf8')),blob);
 if(opt.startsWith('--app='))process.stdout.write(formatStageIntroductionDraft(r,opt.slice(6)));
 else console.log(JSON.stringify(opt==='--details'?r:r.summary,null,2));
}catch(e){console.error('Stage introduction preparation failed: '+e.message);process.exitCode=1;}
