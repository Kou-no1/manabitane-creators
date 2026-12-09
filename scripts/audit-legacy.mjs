import {readFileSync} from 'node:fs';
import {adaptLegacyCatalog,auditSummary} from '../src/legacy-adapter.mjs';
try {
 if(process.argv.length!==3) throw Error('usage');
 const result=adaptLegacyCatalog(JSON.parse(readFileSync(process.argv[2],'utf8')));
 console.log(JSON.stringify(auditSummary(result),null,2));
} catch {console.error('監査失敗: ファイル形式またはIDを確認してください。個別データは出力しません。');process.exitCode=1;}
