import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adaptLegacyCatalog,matchCandidate,auditSummary} from '../src/legacy-adapter.mjs';
const sample={
  "id": "demo-original",
  "name": "架空教材",
  "description": "操作例",
  "subjects": [
    "社会",
    "理科"
  ],
  "grades": [
    5,
    6
  ],
  "gradeScope": "specified",
  "subjectGrades": {
    "社会": [
      5,
      6
    ],
    "理科": [
      6
    ]
  },
  "audiences": [
    "家庭",
    "授業"
  ],
  "student": {
    "stages": [
      "upper"
    ]
  },
  "appUrl": "https://manabitane.jp/demo-fixture/",
  "status": "published",
  "review": "eligible",
  "contact": "never export"
};
test("preserves ID and URL",()=>assert.equal((()=>{const x=adaptLegacyCatalog({schemaVersion:1,items:[sample]}).candidates[0];return x.appId===sample.id&&x.legacyUrl===sample.appUrl;})(),true));
test("explicit review required",()=>assert.equal((()=>{const x=adaptLegacyCatalog({schemaVersion:1,items:[sample]}).candidates[0];return x.status==="review_required"&&!x.launchEnabled&&x.alignmentStatus==="unverified"&&x.unitIds.length===0;})(),true));
test("private fields excluded",()=>assert.equal((()=>!JSON.stringify(adaptLegacyCatalog({schemaVersion:1,items:[sample]})).includes("never export"))(),true));
test("subject-grade cross match",()=>assert.equal((()=>{const x=adaptLegacyCatalog({schemaVersion:1,items:[sample]}).candidates[0];return matchCandidate(x,{grade:"e5",subject:"理科"})==="none"&&matchCandidate(x,{grade:"e5",subject:"社会"})==="legacy_grade"&&matchCandidate(x,{grade:"e6",subject:"理科"})==="legacy_grade";})(),true));
test("no invented subject mapping",()=>assert.equal((()=>{const x=adaptLegacyCatalog({schemaVersion:1,items:[{...sample,subjectGrades:{"社会":[5,6]}}]}).candidates[0];return matchCandidate(x,{grade:"e6",subject:"理科"})==="none";})(),true));
test("unknown grade only hint",()=>assert.equal((()=>{const x=adaptLegacyCatalog({schemaVersion:1,items:[{...sample,gradeScope:"unspecified",subjectGrades:undefined,grades:[]}]}).candidates[0];return matchCandidate(x,{grade:"e5",subject:"理科"})==="stage_hint"&&x.gradeBySubject["理科"].length===0;})(),true));
test("adult-only not child",()=>assert.equal((()=>{const x=adaptLegacyCatalog({schemaVersion:1,items:[{...sample,student:undefined,audiences:["先生"]}]}).candidates[0];return matchCandidate(x,{role:"child"})==="none"&&matchCandidate(x,{role:"teacher"})==="candidate";})(),true));
test("draft and suspended excluded",()=>assert.equal((()=>adaptLegacyCatalog({schemaVersion:1,items:[{...sample,status:"draft"},{...sample,id:"demo-two",status:"suspended"}]}).candidates.length===0)(),true));
test("unknown review excluded",()=>assert.equal((()=>adaptLegacyCatalog({schemaVersion:1,items:[{...sample,review:"pending"}]}).held.length===1)(),true));
test("unsafe URL excluded",()=>assert.equal((()=>["http://manabitane.jp/x","https://manabitane.jp.evil.invalid/","https://manabitane.jp@evil.invalid/","javascript:alert(1)","https://manabitane.jp/\\evil"].every(appUrl=>adaptLegacyCatalog({schemaVersion:1,items:[{...sample,appUrl}]}).held.length===1))(),true));
test("invalid grade scope excluded",()=>assert.equal((()=>adaptLegacyCatalog({schemaVersion:1,items:[{...sample,gradeScope:"maybe"}]}).held.length===1)(),true));
test("duplicate ID fail closed",()=>assert.equal((()=>{try{adaptLegacyCatalog({schemaVersion:1,items:[sample,sample]});return false}catch{return true;}})(),true));
test("schema fail closed",()=>assert.equal((()=>{try{adaptLegacyCatalog({schemaVersion:2,items:[sample]});return false}catch{return true;}})(),true));
test("unapproved input cannot be matched",()=>assert.equal((()=>matchCandidate({...adaptLegacyCatalog({schemaVersion:1,items:[sample]}).candidates[0],launchEnabled:true})==="none")(),true));
test("no publication in audit",()=>assert.equal((()=>auditSummary(adaptLegacyCatalog({schemaVersion:1,items:[sample]})).publicationApproved===0)(),true));
