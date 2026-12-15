import React,{useState} from 'react'
import {ArrowRight,Building2,Mail,Users,Settings,Clock,ShieldCheck} from 'lucide-react'
import {Brand} from './Landing.jsx'

export const defaults={name:'Demo organization',industry:'',procurement:0,finance:0,legal:null}
const jobs=['Admin','Author','Department lead','Procurement','Finance','Legal','Viewer']
export function routeFor(org,value){
 return ['Department lead',...jobs.slice(3,6).filter(job=>{
   const threshold=org[job.toLowerCase()]
   return threshold!=null&&Number(value)>=Number(threshold)
 })]
}

export function Setup({user,invitations,create,join,exit,local}){
 const [error,warn]=useState('')
 const [busy,setBusy]=useState(false)
 async function act(fn){
  setBusy(true)
  try{await fn()}catch(e){warn(e.message);setBusy(false)}
 }
 return <main className="setup">
 <header><Brand/><button onClick={exit}>{local?'Back':'Sign out'}</button></header>
 {local&&<p>Local demo · Changes stay in this browser.</p>}
 {invitations.map(s=><article key={s.id}><h3>Join {s.invited_to}</h3><p>{s.email} · {s.roles.join(', ')}</p>
 <button disabled={busy} className="primary" onClick={()=>act(()=>join(s))}>Accept invitation</button></article>)}
 <h1>Create an organization</h1>
 <p>You’ll be its first administrator and author. You can invite your team and set approval rules next.</p>
 <form onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget)
 act(()=>create({name:data.get('name').trim(),industry:data.get('industry').trim()}))}}>
 <label>Organization name<input name="name" required pattern=".*\S.*" maxLength={90} placeholder="Acme Studio"/></label>
 <label>Industry (optional)<input name="industry" maxLength={100} placeholder="Design services"/></label>
 <button disabled={busy} className="primary">Create organization <ArrowRight/></button>
 </form>
 <p>{user?.email}</p>{error&&<p role="alert">{error}</p>}</main>
}

function Roles({initial}) {
 return <fieldset><legend>Roles</legend>{jobs.map(name=><label key={name}>
 <input name="roles" type="checkbox" value={name} defaultChecked={initial.includes(name)}/>{name}</label>)}</fieldset>
}

export function Team({org,user,people,events,mutate,local}){
 const [tab,select]=useState('People')
 const [edit,setEdit]=useState(null)
 const [message,notify]=useState('')
 const [busy,working]=useState(false)
 const [cost,estimate]=useState(50000)
 async function act(kind,body,id){
  if(busy)return
  working(true)
  notify('')
  try{
    await mutate(kind,body,id)
    setEdit(null)
    notify(kind==='invite'||kind==='renew'?local?'Simulated invitation saved. No email sent.':'Invitation ready. Use Email invite to send it from your mail app.':'Changes saved.')
  }catch(e){notify(e.message)}
  finally{working(false)}
 }
 function submit(e){
  e.preventDefault()
  const data=new FormData(e.currentTarget)
  const roles=data.getAll('roles')
  if(!roles.length)return notify('Choose at least one role.')
  if(edit.id) return act('access',{roles},edit.id)
  const email=data.get('email').trim().toLowerCase()
  if(people.some(p=>p.email===email))return notify('This email is listed below. Update the existing entry.')
  act('invite',{email,roles})
 }
 return <section className="team">
 <header><div><h1>Organization settings</h1><p>{org.name} · {local?'Demo administration':user.email}</p></div></header>
 <div className="tabs">{[['People',Users],['Approvals',ShieldCheck],['Organization',Building2],['Activity',Clock]].map(([label,I])=>
  <button key={label} className={tab===label?'chosen':''} onClick={()=>{select(label);notify('');setEdit(null)}}><I/>{label}</button>)}</div>
 {message&&<p role="status" className="notice">{message}</p>}
 <div className="teamPanel">
 {tab==='People'&&<>
 <header><h2>People & permissions</h2><button className="primary" onClick={()=>{setEdit({roles:['Viewer']});notify('')}}><Mail/> Invite</button></header>
 {edit&&<form key={edit.id||'new'} onSubmit={submit}>
 {edit.id?<strong>{edit.email}</strong>:<label>Work email<input type="email" name="email" required maxLength={320} autoFocus/></label>}
 <Roles initial={edit.roles}/>
 <p>All members can read the organization’s SOWs and vendors. Admins manage access. Authors can’t approve their own work.</p>
 <div className="pair"><button className="primary" disabled={busy}>{edit.id?'Save roles':'Create invitation'}</button><button type="button" onClick={()=>setEdit(null)}>Cancel</button></div>
 </form>}
 {people.map(p=>{
 const pending=!p.user_id,expired=pending&&Date.parse(p.expires)<=Date.now()
 const link=location.origin+'/'
 const subject='Join '+org.name+' on Sowing Center'
 const body='Visit '+link+' and sign in or register with '+p.email+'. Accept the invitation for '+org.name+' within seven days.'
 return <div className="person" key={p.id}>
 <div><strong>{p.email}{p.user_id===user.id?' (you)':''}</strong><p>{p.roles.join(' · ')}</p></div>
 <span className={'badge s'+(!p.active||expired?0:pending?1:2)}>{!p.active?'Inactive':expired?'Expired':pending?'Invited':'Active'}</span>
 {p.user_id!==user.id&&<div className="pair">
 {!local&&pending&&p.active&&!expired&&<a href={'mailto:'+encodeURIComponent(p.email)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)}>Email invite</a>}
 {pending&&p.active&&<button disabled={busy} onClick={()=>act('renew',{expires:new Date(Date.now()+604800000).toISOString()},p.id)}>Renew</button>}
 <button onClick={()=>setEdit(p)}>Edit roles</button>
 <button disabled={busy} onClick={()=>{if(!p.active||confirm('Remove access for '+p.email+'?'))act('access',{active:!p.active},p.id)}}>{p.active?pending?'Revoke':'Deactivate':'Reactivate'}</button>
 </div>}
 </div>})}
 <p>{local?'Use fictional addresses. Demo invitations stay in your browser.':'Invitations appear after sign-in with the verified address and expire after seven days. Email invite opens a draft in your mail app.'}</p></>}
 {tab==='Organization'&&<form onSubmit={e=>{e.preventDefault();const d=new FormData(e.target);act('settings',{name:d.get('name').trim(),industry:d.get('industry').trim()})}}>
 <label>Organization name<input name="name" required maxLength={90} defaultValue={org.name}/></label>
 <label>Industry<input name="industry" maxLength={100} defaultValue={org.industry}/></label><button disabled={busy} className="primary">Save organization</button></form>}
 {tab==='Approvals'&&<Policy org={org} save={data=>act('settings',data)} busy={busy} cost={cost} estimate={estimate}/>}
 {tab==='Activity'&&<>{!events.length&&<p>No changes recorded yet.</p>}{events.map(e=><article key={e.id}><strong>{e.description}</strong><p>{e.actor} · {new Date(e.happened).toLocaleString()}</p></article>)}</>}
 </div></section>
}

function Policy({org,save,busy,cost,estimate}){
 const [rules,set]=useState(org)
 return <form onSubmit={e=>{e.preventDefault();const values={}
 for(const k of ['procurement','finance','legal'])values[k]=rules[k]==null||rules[k]===''?null:Number(rules[k])
 save(values)}}>
 <h2>Approval thresholds</h2><p>The department lead always reviews first. Enter the minimum SOW value in USD for each additional reviewer. Use 0 for every SOW or leave blank to skip. Changes apply on submission or resubmission.</p>
 {['Procurement','Finance','Legal'].map(label=>{const k=label.toLowerCase();return <label key={k}>{label}<input type="number" min="0" step=".01" value={rules[k]??''} placeholder="Off" onChange={e=>set({...rules,[k]:e.target.value||null})}/></label>})}
 <article><label>Test a contract value<input type="number" min="0" step=".01" value={cost} onChange={e=>estimate(e.target.value)}/></label>
 <p>{routeFor(rules,cost).join(' → ')}</p></article>
 <button className="primary" disabled={busy}>Save approval rules</button>
 </form>
}
