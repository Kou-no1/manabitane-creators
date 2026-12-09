import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adaptLegacyCatalog} from '../src/legacy-adapter.mjs';
import {CURRICULUM_REFERENCE,inspectLegacy,curriculumAuditSummary} from '../src/curriculum-audit.mjs';
const sample={
  "schemaVersion": 1,
  "items": [
    {
      "id": "demo-math",
      "name": "架空算数",
      "description": "計算を練習",
      "subjects": [
        "算数"
      ],
      "grades": [
        2
      ],
      "gradeScope": "specified",
      "audiences": [
        "家庭",
        "授業"
      ],
      "student": {
        "stages": [
          "lower"
        ]
      },
      "appUrl": "https://manabitane.jp/demo-math/",
      "status": "published",
      "review": "eligible",
      "guideUrl": "https://manabitane.jp/guide/demo/",
      "demo": {
        "src": "/demo.mp4"
      },
      "images": [
        {
          "path": "/x.png"
        }
      ],
      "contact": "not-public"
    },
    {
      "id": "demo-tool",
      "name": "架空ツール",
      "description": "記録を保存。Google同期は任意",
      "subjects": [
        "授業支援"
      ],
      "grades": [],
      "gradeScope": "unspecified",
      "audiences": [
        "先生"
      ],
      "appUrl": "https://manabitane.jp/demo-tool/",
      "status": "published",
      "review": "eligible"
    },
    {
      "id": "demo-stage",
      "name": "架空図鑑",
      "description": "カメラを使う",
      "subjects": [
        "理科"
      ],
      "grades": [],
      "gradeScope": "unspecified",
      "audiences": [
        "家庭"
      ],
      "student": {
        "stages": [
          "middle"
        ]
      },
      "appUrl": "https://manabitane.jp/demo-stage/",
      "status": "published",
      "review": "eligible"
    },
    {
      "id": "demo-unknown",
      "name": "架空練習",
      "description": "練習する",
      "subjects": [
        "国語"
      ],
      "grades": [],
      "gradeScope": "unspecified",
      "audiences": [
        "家庭"
      ],
      "appUrl": "https://manabitane.jp/demo-unknown/",
      "status": "published",
      "review": "eligible"
    },
    {
      "id": "demo-held",
      "name": "架空未承認",
      "description": "保留",
      "subjects": [
        "国語"
      ],
      "grades": [],
      "gradeScope": "unspecified",
      "audiences": [
        "家庭"
      ],
      "appUrl": "https://manabitane.jp/demo-held/",
      "status": "draft",
      "review": "eligible"
    }
  ]
};
const audit=inspectLegacy(sample,adaptLegacyCatalog);const summary=curriculumAuditSummary(audit);
test("count and holds",()=>assert.equal(Boolean(summary.sourceCount===5&&summary.eligibleCandidates===4&&summary.held===1),true));
test("purpose-first teacher tool",()=>assert.equal(Boolean(summary.classification['purpose-first']===1),true));
test("specified grades preserved",()=>assert.equal(Boolean(audit.rows.find(x=>x.appId==='demo-math').gradeBySubject['算数'].join()==='e2'),true));
test("stage recommendation not verified",()=>assert.equal(Boolean(audit.rows.find(x=>x.appId==='demo-stage').classification==='stage-recommendation'&&audit.rows.find(x=>x.appId==='demo-stage').referenceStatus==='not-aligned'),true));
test("undetermined no invented grade",()=>assert.equal(Boolean(audit.rows.find(x=>x.appId==='demo-unknown').classification==='undetermined'),true));
test("media gaps",()=>assert.equal(Boolean(summary.missingMedia.guide===3&&summary.missingMedia.demo===3&&summary.missingMedia.image===3),true));
test("risk prompts not proof",()=>assert.equal(Boolean(summary.reviewPrompts['camera-or-media-review']===1&&summary.reviewPrompts['external-sync-review']===1&&summary.reviewPrompts['storage-review']===1),true));
test("purpose excluded from curriculum need",()=>assert.equal(Boolean(summary.needsUnitReview===3),true));
test("no official alignment or launch",()=>assert.equal(Boolean(summary.officiallyAligned===0&&summary.publicationApproved===0&&summary.launchEnabled===0&&audit.rows.every(x=>!x.launchEnabled)),true));
test("no private contact or launch URL",()=>assert.equal(Boolean(!JSON.stringify(audit).includes('not-public')&&!JSON.stringify(audit).includes('https://manabitane.jp')),true));
test("aggregate no per-app ID",()=>assert.equal(Boolean(!JSON.stringify(summary).includes('demo-math')),true));
