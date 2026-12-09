
const CURRICULUM_REFERENCE={publisher:"文部科学省",edition:"平成29・30・31年改訂 学習指導要領（本文、解説）",url:"https://www.mext.go.jp/a_menu/shotou/new-cs/1384661.htm?nt=1",status:"reference-index-only"};
function inspectLegacy(input,adapt){
 const converted=adapt(input),raw=new Map(input.items.map(x=>[x.id,x]));
 const rows=converted.candidates.map(c=>{
  const x=raw.get(c.appId);
  const teacherOnly=c.audienceHints.includes("teacher")&&!c.audienceHints.includes("child")&&!c.audienceHints.includes("parent");
  const operational=teacherOnly&&c.subjects.some(s=>["授業支援","学校行事"].includes(s));
  const scope=operational?"purpose-first":c.legacyGradeScope==="specified"?"explicit-grade":c.legacyGradeScope==="all"?"broad-grade":c.stageHints.length?"stage-recommendation":"undetermined";
  const description=String(x.description||"");
  // These are evidence prompts, not findings of collection or unsafe behavior.
  const flags=[];
  if(/カメラ|撮影|動画を/.test(description))flags.push("camera-or-media-review");
  if(/同期|Google/.test(description))flags.push("external-sync-review");
  if(/記録|保存|履歴/.test(description))flags.push("storage-review");
  const missing=[];
  if(typeof x.guideUrl!=="string"||!x.guideUrl)missing.push("guide");
  if(!x.demo||typeof x.demo.src!=="string"||!x.demo.src)missing.push("demo");
  if(!Array.isArray(x.images)||!x.images.length)missing.push("image");
  return {appId:c.appId,title:c.title,subjects:c.subjects,gradeScope:c.legacyGradeScope,classification:scope,gradeBySubject:c.gradeBySubject,stageHints:c.stageHints,missingMedia:missing,reviewPrompts:flags,unitReview:operational?"purpose-not-unit":"needs-content-and-curriculum-check",referenceStatus:"not-aligned",status:"review_required",launchEnabled:false};
 });
 return {mode:"local-review-only",sourceSchemaVersion:input.schemaVersion,sourceCount:input.items.length,rows,held:converted.held,reference:CURRICULUM_REFERENCE};
}
function curriculumAuditSummary(a){
 const tally=(keys,pred)=>Object.fromEntries(keys.map(k=>[k,a.rows.filter(x=>pred(x,k)).length]));
 return {mode:a.mode,sourceCount:a.sourceCount,eligibleCandidates:a.rows.length,held:a.held.length,classification:tally(["purpose-first","explicit-grade","broad-grade","stage-recommendation","undetermined"],(x,k)=>x.classification===k),legacyGradeScope:tally(["specified","unspecified","all"],(x,k)=>x.gradeScope===k),missingMedia:tally(["guide","demo","image"],(x,k)=>x.missingMedia.includes(k)),reviewPrompts:tally(["camera-or-media-review","external-sync-review","storage-review"],(x,k)=>x.reviewPrompts.includes(k)),needsUnitReview:a.rows.filter(x=>x.unitReview==="needs-content-and-curriculum-check").length,officiallyAligned:0,publicationApproved:0,launchEnabled:0};
}

export {CURRICULUM_REFERENCE,inspectLegacy,curriculumAuditSummary};
