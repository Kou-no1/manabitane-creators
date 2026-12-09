export function adaptLegacyCatalog(input){
  if(!input || input.schemaVersion!==1 || !Array.isArray(input.items))throw Error("unsupported legacy schema");
  const allowedScopes=["specified","unspecified","all"], allowedStages=["early","lower","middle","upper","junior","senior"], idPattern=/^[a-z0-9][a-z0-9-]{0,63}$/;
  const clean=s=>typeof s==="string"&&s.trim().length>0&&!/[\x00-\x1f\x7f]/.test(s);
  const uniq=(a,p)=>Array.isArray(a)&&a.every(p)&&new Set(a).size===a.length;
  const grade=n=>Number.isInteger(n)&&n>=1&&n<=6;
  const validUrl=s=>typeof s==="string"&&s.length<=2048&&/^https:\/\/(?:manabitane\.jp|manabitane\.github\.io)\/[^\s\\\x00-\x1f\x7f]*$/.test(s);
  const candidates=[],held=[],seen=new Set();
  for(const i of input.items){
    const id=i?.id;
    if(typeof id!=="string"||!idPattern.test(id)||seen.has(id))throw Error("invalid or duplicate legacy ID");
    seen.add(id);
    if(i.status!=="published"||i.review!=="eligible"){held.push({id,reason:"legacy_not_eligible"});continue;}
    if(!clean(i.name)||!clean(i.description)||!validUrl(i.appUrl)||!allowedScopes.includes(i.gradeScope)||!uniq(i.grades,grade)||!uniq(i.subjects,clean)||i.subjects.length===0||!uniq(i.audiences,x=>["家庭","授業","先生"].includes(x))){held.push({id,reason:"invalid_legacy_fields"});continue;}
    const stages=i.student?.stages??[];
    if(!uniq(stages,s=>allowedStages.includes(s))){held.push({id,reason:"invalid_stage"});continue;}
    const sg=i.subjectGrades;
    if(sg!==undefined&&(!sg||typeof sg!=="object"||Array.isArray(sg)||Object.entries(sg).some(([s,g])=>!i.subjects.includes(s)||!uniq(g,grade)||g.some(n=>!i.grades.includes(n))))){held.push({id,reason:"invalid_subject_grade"});continue;}
    const audiences=[...(i.audiences.includes("家庭")?["parent"]:[]),...(i.audiences.some(a=>a==="授業"||a==="先生")?["teacher"]:[]),...(stages.length?["child"]:[])];
    const gradeBySubject=Object.fromEntries(i.subjects.map(s=>[s,i.gradeScope==="specified"?(sg?(sg[s]??[]):i.grades).map(n=>"e"+n):[]]));
    candidates.push({appId:id,ownerType:"original",title:i.name,summary:i.description,legacyUrl:i.appUrl,legacyGradeScope:i.gradeScope,subjects:[...i.subjects],gradeBySubject,stageHints:[...stages],audienceHints:audiences,unitIds:[],alignmentStatus:"unverified",status:"review_required",launchEnabled:false});
  }
  return {schemaVersion:1,mode:"private-review-only",candidates,held};
}

export function matchCandidate(c,{grade="",subject="",role=""}={}){
  if(c?.status!=="review_required"||c.launchEnabled!==false)return "none";
  if(role&&!c.audienceHints.includes(role))return "none";
  if(subject&&!c.subjects.includes(subject))return "none";
  if(!grade)return "candidate";
  const ss=subject?[subject]:c.subjects;
  if(ss.some(s=>(c.gradeBySubject[s]??[]).includes(grade)))return "legacy_grade";
  // Specific-grade assignments must not be widened by broad age-stage hints.
  if(c.legacyGradeScope==="specified"&&/^e[1-6]$/.test(grade))return "none";
  const stages={early:"early",e1:"lower",e2:"lower",e3:"middle",e4:"middle",e5:"upper",e6:"upper",j1:"junior",j2:"junior",j3:"junior",high:"senior"};
  return stages[grade]&&c.stageHints.includes(stages[grade])?"stage_hint":"none";
}

export function auditSummary(r){
  return {schemaVersion:r.schemaVersion,mode:r.mode,candidates:r.candidates.length,held:r.held.length,gradeScopes:Object.fromEntries(["specified","unspecified","all"].map(s=>[s,r.candidates.filter(c=>c.legacyGradeScope===s).length])),unitMappingPending:r.candidates.filter(c=>!c.unitIds.length).length,launchEnabled:r.candidates.filter(c=>c.launchEnabled).length,publicationApproved:0};
}
