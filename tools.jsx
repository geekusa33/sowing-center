import {extra,sections} from './assistant.mjs'
import React from 'react'
import {FilePenLine,ListChecks,Wallet,CalendarClock,Check,Clock,ChevronRight} from 'lucide-react'

const templates = {
  'Design': ['Brand design','Audit existing brand assets. Present two creative directions, refine the selected direction and deliver source files and a usage guide.','Design lead accepts the final files in editable and export formats after two review rounds.'],
  'Engineering': ['Software implementation','Document requirements, implement the agreed features and provide automated tests, deployment instructions and handover training.','Product owner signs off on acceptance tests with no critical defects open.'],
  'Consulting': ['Strategy engagement','Interview stakeholders, synthesize findings and present a prioritized action plan with cost estimates and owners.','Sponsor approves the written recommendations and roadmap after a review meeting.']
}
export function Starter({doc,set}) {
  if(doc.scope||doc.criteria) return null
  return <div className="starter">Start from a template<div className="pair">{Object.entries(templates).map(([name,[title,scope,criteria]])=>
    <button key={name} type="button" onClick={()=>set({...doc,title:doc.title||title,scope,criteria})}>{name}</button>)}</div></div>
}
export function Readiness({doc}) {
  const fields={Title:doc.title.trim(),Vendor:doc.vendor,Scope:doc.scope.trim(),Value:doc.amount!==''&&doc.amount>=0,Dates:doc.start&&doc.end&&doc.start<=doc.end}
  const missing=Object.keys(fields).filter(k=>!fields[k])
  return <div className="readiness"><progress max="5" value={5-missing.length}/><span aria-live="polite">{missing.length?'Still needed · '+missing.join(', '):'Ready for review'}</span></div>
}
export function Overview({docs,select,tab,reset,money,soon}) {
  const count=stage=>docs.filter(d=>d.stage===stage).length
  const active=docs.filter(d=>d.stage==='Active')
  const stats=[
    ['Draft',FilePenLine,'Drafts',count('Draft')],
    ['In review',ListChecks,'In review',count('In review')],
    ['Active',Wallet,'Active value',money(active.reduce((sum,d)=>sum+Number(d.amount),0))],
    ['Due',CalendarClock,'Ending within 30 days',active.filter(soon).length]
  ]
  return <section className="stats">{stats.map(([key,Icon,label,value])=>
    <button key={key} aria-pressed={tab===key} onClick={()=>{reset();select(tab===key?'All':key)}}>
      <i><Icon/></i><span>{label}<strong>{value}</strong></span><ChevronRight/>
    </button>)}</section>
}
export function Trail({doc,reviews}) {
  return <div className="trail">{reviews.map((name,i)=>{
    const done=i<doc.step,current=i===doc.step&&doc.stage==='In review'
    return <div key={name} className={done?'done':current?'current':''}><i>{done?<Check/>:current?<Clock/>:i+1}</i>
      <span>{name}<sub>{done?'Approved':current?'Up next':'Pending'}</sub></span></div>
  })}</div>
}
export function Versions({doc,money,date}) {
  if(!doc.versions?.length) return null
  return <details><summary>Previous versions ({doc.versions.length})</summary>
    {doc.versions.map((v,i)=><article key={i}><strong>{v.title} · {v.stage}</strong><p>{v.vendor} · {money(v.amount)} · {date(v.start)} – {date(v.end)}</p>
    <p className="scope">{v.scope}</p><p>{v.criteria}</p>{extra.map(k=>v[k]&&<p className="scope" key={k}><b>{sections[k]}</b> {v[k]}</p>)}<p>{v.terms}</p></article>)}</details>
}
