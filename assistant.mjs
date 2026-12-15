export const sections={
 title:'Title',scope:'Scope and deliverables',objectives:'Objectives',milestones:'Milestones',
 criteria:'Acceptance criteria',responsibilities:'Vendor responsibilities',
 exclusions:'Assumptions and exclusions',risks:'Risks and dependencies',terms:'Payment terms'
}
export const extra=['objectives','milestones','responsibilities','exclusions','risks']
export const modes={draft:'Draft with Sage',improve:'Improve writing',gaps:'Find gaps',review:'Review my SOW',milestones:'Suggest milestones',changes:'Summarize changes',ask:'Ask Sage'}
export const writes=mode=>['draft','improve','milestones'].includes(mode)
export function excerpt(doc){
 const result={}
 for(const field of [...Object.keys(sections),'amount','start','end','vendor']){
   const value=doc?.[field]
   if(typeof value==='string'||Number.isFinite(value)) result[field]=String(value).trim()
 }
 return result
}
export function allowed(mode,field){
 if(mode==='draft')return Object.keys(sections)
 if(mode==='milestones')return ['milestones']
 if(mode==='improve'&&Object.hasOwn(sections,field))return [field]
 return []
}
