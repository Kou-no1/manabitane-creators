// Projection from already visibility-filtered fictional works only. No real author credentials.
function creatorPortfolio(c,visible){
 if(!c||!/^demo-[a-z0-9-]+$/.test(c.id)||typeof c.displayName!=='string'||!c.displayName.includes('架空')||typeof c.profile!=='string'||!Array.isArray(visible))return null;
 const list=visible.filter(a=>a?.creatorId===c.id&&a.contentSource==='fictional-demo'&&/^demo-[a-z0-9-]+$/.test(a.appId)&&['original','creator'].includes(a.ownerType));
 if(!list.length)return null;
 const distinct=xs=>[...new Set(xs)];
 const subjects=distinct(list.flatMap(a=>a.alignments.map(t=>t.subject)));
 const purposes=distinct(list.flatMap(a=>a.purposes));
 const audiences=distinct(list.flatMap(a=>a.audiences));
 const grades=distinct(list.flatMap(a=>a.alignments.map(t=>t.grade)));
 const goals=distinct(list.flatMap(a=>a.learningGoals));
 const themes=subjects.map(subject=>({subject,count:list.filter(a=>a.alignments.some(t=>t.subject===subject)).length,goals:distinct(list.filter(a=>a.alignments.some(t=>t.subject===subject)).flatMap(a=>a.learningGoals))}));
 return {mode:'fictional-portfolio',id:c.id,displayName:c.displayName,profile:c.profile,ownerTypes:distinct(list.map(a=>a.ownerType)),count:list.length,subjects,purposes,audiences,grades,goals,themes,verifiedIdentity:false,actualUseCases:0,externalLinks:[],publicationApproved:false};
}

export {creatorPortfolio};
