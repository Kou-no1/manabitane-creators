import {readFileSync} from 'node:fs';
import {adaptLegacyCatalog} from '../src/legacy-adapter.mjs';
import {inspectLegacy,curriculumAuditSummary} from '../src/curriculum-audit.mjs';
try {
 const args=process.argv.slice(2);
 if(args.length<1||args.length>2||(args.length===2&&args[1]!=='--details'))throw Error('usage');
 const a=inspectLegacy(JSON.parse(readFileSync(args[0],'utf8')),adaptLegacyCatalog);
 if(args[1]==='--details')console.error('ローカル審査用です。公開リポジトリ・公開カタログへ転記しないでください。');
 console.log(JSON.stringify(args[1]==='--details'?a:curriculumAuditSummary(a),null,2));
}catch{console.error('監査に失敗しました。入力形式を確認してください。個別の入力データは出力しません。');process.exitCode=1;}
