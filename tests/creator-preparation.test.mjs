import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CREATOR_PREP,creatorPrepSnapshot,updateCreatorPrep,creatorPrepDraft} from '../src/creator-preparation.mjs';
test('eight preparation checks, unknown distinct from needs review',()=>{
 const s=creatorPrepSnapshot({},'teacher');assert.equal(s.total,8);assert.equal(s.unknown,8);assert.equal(s.review,0);
 const first=updateCreatorPrep({},'privacy','review','teacher');
 const second=updateCreatorPrep(first,'rights','read','teacher');
 const q=creatorPrepSnapshot(second,'teacher');
 assert.equal(q.review,1);assert.equal(q.confirmed,1);assert.equal(q.unknown,6);assert.equal(first.rights,'unknown');
 assert.match(creatorPrepDraft(q),/児童情報・外部通信・広告等（要確認）/);
 assert.doesNotMatch(creatorPrepDraft(q),/第三者素材と紹介利用の許諾（/);
});
test('all read never creates application or approval',()=>{
 let state={};for(const r of CREATOR_PREP)state=updateCreatorPrep(state,r.id,'read','teacher');
 const s=creatorPrepSnapshot(state,'teacher');assert.equal(s.allRead,true);
 assert.equal(s.applicationCreated,false);assert.equal(s.reviewPassed,false);assert.equal(s.publicationApproved,false);assert.equal(s.sendEnabled,false);
 assert.match(creatorPrepDraft(s),/未申請・未承認/);assert.match(creatorPrepDraft(s),/15項目の審査/);
 assert.equal(creatorPrepDraft({...s,publicationApproved:true}),null);
});
test('role, unknown key and arbitrary value rejected; no private input propagated',()=>{
 assert.equal(creatorPrepSnapshot({},'child'),null);assert.equal(creatorPrepSnapshot({},'parent'),null);
 assert.equal(updateCreatorPrep({},'privacy','read','parent'),null);assert.equal(updateCreatorPrep({},'unknown-key','read','teacher'),null);
 assert.equal(updateCreatorPrep({},'privacy','private-contact','teacher'),null);
 const s=creatorPrepSnapshot({privacy:'private-contact',contact:'PRIVATE',rights:'constructor'},'teacher');
 assert.equal(s.unknown,8);assert.doesNotMatch(JSON.stringify(s),/private-contact|PRIVATE|constructor/);
});
