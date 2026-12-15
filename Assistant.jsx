import React,{useEffect,useRef,useState} from 'react'
import {Sparkles,ArrowRight,ChevronDown,Undo2} from 'lucide-react'
import {backend} from './cloud.jsx'
import {sections,modes,excerpt,writes} from './assistant.mjs'
import './assistant.css'

const example='Redesign our corporate website with a $75,000 budget. Launch by September.'
const sample={
 title:'Corporate website redesign',
 objectives:'Make it easier for visitors to find services and contact the right team.',
 scope:'Audit existing pages, propose a new navigation structure, design responsive templates and hand off the website with an editor guide.',
 milestones:'1. Discovery — approve the site map.\n2. Design — sign off on desktop and mobile prototypes.\n3. Launch — verify redirects, forms and analytics.',
 criteria:'The project owner verifies each approved template on mobile and desktop. All contact forms must route a test submission to the designated inbox.',
 responsibilities:'The vendor delivers prototypes, implements templates and trains the content team.',
 exclusions:'Proposed exclusion for review — new photography and translation.',
 risks:'Late content approvals could delay launch. Confirm an owner and due date for each page.',
 terms:'Suggested payment checkpoints — design acceptance and launch acceptance. Confirm amounts and invoice terms.'
}
function demonstration(mode,field,doc){
 const suggestions=mode==='draft'?sample:mode==='improve'?{[field]:sample[field]}:mode==='milestones'?{milestones:sample.milestones}:{}
 const answers={
  draft:'Sample draft for a corporate website redesign. Confirm the budget and dates separately.',
  changes:'Changed fields: '+(Object.keys(excerpt(doc)).filter(k=>excerpt(doc)[k]!==excerpt(doc.versions?.[0])[k]).join(', ')||'none'),
  gaps:'Check the handoff requirements and identify the person responsible for final acceptance.',
  ask:'Example answer for a website project — the scope includes a site map and responsive templates.',
  review:'Example review — “responsive” is hard to test without specifying devices and browsers.'
 }
 return {answer:answers[mode]||'Website redesign example',questions:['draft','gaps'].includes(mode)?['Which pages are included in the launch?','Who will approve the final designs?']:[],suggestions}
}
async function request(data,signal){
 const {data:auth,error}=await backend.auth.getSession()
 if(error||!auth?.session?.access_token)throw Error('Sign in again to use the assistant.')
 const response=await fetch('/api/assistant',{method:'POST',signal,
  headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth.session.access_token},
  body:JSON.stringify(data)})
 if(!response.headers.get('content-type')?.includes('application/json'))throw Error('The assistant service could not be reached.')
 const result=await response.json()
 if(!response.ok)throw Error(result.error||'Please try again.')
 return result
}

export function Assistant({doc,set,org,guided=false}){
 const [open,toggle]=useState(guided)
 const [mode,select]=useState(set?'draft':'review')
 const [brief,write]=useState(guided?example:'')
 const [field,pick]=useState('scope')
 const [proposal,propose]=useState(null)
 const [selected,choose]=useState([])
 const [loading,wait]=useState(false)
 const [error,warn]=useState('')
 const [undo,remember]=useState(null)
 const operation=useRef(null)
 useEffect(()=>()=>operation.current?.abort(),[])
 const fields=Object.entries(sections).filter(([k])=>doc[k]?.trim())
 const available=Object.keys(modes).filter(m=>(set||!writes(m))&&(m!=='changes'||doc.versions?.length)&&(m!=='improve'||fields.length))
 const target=doc[field]?.trim()?field:fields[0]?.[0]
 const disabled=loading||(['draft','ask'].includes(mode)&&!brief.trim())||(mode!=='draft'&&!Object.values(excerpt(doc)).some(Boolean))
 function switchMode(m){select(m);propose(null);warn('');write('')}
 async function run(){
   if(disabled)return
   const controller=new AbortController()
   operation.current=controller
   wait(true);warn('');propose(null)
   try{
     const data={mode,team:org.id,brief,field:target,document:excerpt(doc)}
     if(mode==='changes')data.previous=excerpt(doc.versions?.[0])
     const result=backend?await request(data,controller.signal):demonstration(mode,target,doc)
     const suggestions=Object.fromEntries(Object.entries(result.suggestions).filter(([k,v])=>doc[k]!==v))
     propose({...result,suggestions,original:doc})
     choose(Object.keys(suggestions).filter(k=>!doc[k]))
   }catch(e){if(!controller.signal.aborted)warn(e.message)}
   finally{wait(false)}
 }
 function apply(){
   if(selected.some(k=>doc[k]!==proposal.original[k]))return warn('You edited one of these fields. Generate new suggestions to keep your edits.')
   const changes=Object.fromEntries(selected.map(k=>[k,proposal.suggestions[k]]))
   remember({changes,prior:Object.fromEntries(selected.map(k=>[k,doc[k]??'']))})
   set({...doc,...changes});propose(null);warn('');toggle(false)
 }
 return <section className="assistant">
  <button type="button" className="assistantToggle" aria-expanded={open} onClick={()=>toggle(!open)}>
   <Sparkles/><span>Sage · AI assistant</span><small>{backend?'Bedrock':'Sample'}</small><ChevronDown/></button>
  {undo&&<div role="status" className="undo">{Object.keys(undo.changes).length} suggestions applied
   <button type="button" disabled={Object.entries(undo.changes).some(([k,v])=>doc[k]!==v)} onClick={()=>{set({...doc,...undo.prior});remember(null)}}><Undo2/>Undo</button></div>}
  {open&&<div className="assistantBody">
   {backend&&!org.ai_enabled?<p>Your workspace doesn’t have Bedrock access enabled.</p>:<>
   <div className="choices">{available.map(m=><button type="button" aria-pressed={mode===m} key={m} disabled={loading} onClick={()=>switchMode(m)}>{modes[m]}</button>)}</div>
   {mode==='improve'&&<label>Section<select value={target} disabled={loading} onChange={e=>{pick(e.target.value);propose(null)}}>{fields.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>}
   <label>{mode==='draft'?'What are you looking to accomplish?':mode==='ask'?'What would you like to know?':'Focus on (optional)'}
    <textarea value={brief} disabled={loading} maxLength={3000} onChange={e=>write(e.target.value)}
      placeholder={mode==='draft'?example:mode==='ask'?'Who accepts the final deliverable?':'For example, flag unclear deadlines.'}/></label>
   {mode==='draft'&&!brief&&<button type="button" onClick={()=>write(example)}>Use example brief</button>}
   <p>{backend?'Sends your prompt and this SOW'+(mode==='changes'?' plus the prior version':'')+' to Amazon Bedrock. Verify the response before using it.':'Sample responses for a website redesign. No AI request is sent.'}</p>
   <button className="primary" type="button" disabled={disabled} onClick={run}>{loading?'Sage is working…':backend?writes(mode)?'Generate suggestions':'Get answer':'Preview example'}<ArrowRight/></button>
   {error&&<p role="alert">{error}</p>}
   {proposal&&<div className="proposal">
    <p role="status">{proposal.answer}</p>
    {proposal.questions.length>0&&<><strong>Details to confirm</strong><ul>{proposal.questions.map((q,i)=><li key={i}>{q}</li>)}</ul>
    {set&&<button type="button" onClick={()=>{write((brief+'\n'+proposal.questions.map(q=>q+' ').join('\n')).trimStart().slice(0,3000));select('draft');propose(null)}}>Add questions to brief</button>}</>}
    {Object.keys(proposal.suggestions).length>0&&<>
    <h3>Choose what to apply</h3>
    {Object.entries(proposal.suggestions).map(([k,v])=><div className="suggestion" key={k}>
     <label><input type="checkbox" checked={selected.includes(k)} onChange={e=>choose(e.target.checked?[...selected,k]:selected.filter(f=>f!==k))}/>{sections[k]}</label>
     {doc[k]&&<details><summary>Compare with current text</summary><p>{doc[k]}</p></details>}<p>{v}</p>
    </div>)}
    <button type="button" className="primary" disabled={!selected.length} onClick={apply}>Apply selected ({selected.length})</button>
    </>}
    <button type="button" onClick={()=>propose(null)}>Dismiss</button>
   </div>}
   </>}
  </div>}
 </section>
}
