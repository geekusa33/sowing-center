import {guest,demoDataKey as key,readDemo,writeDemo,removeDemo,leaveGuest} from './guest.js'
import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Sprout,Plus,Search,SlidersHorizontal,Ellipsis,X,ArrowUpDown,Check,ChevronRight,ChevronLeft,Printer,Copy,CircleHelp,ClipboardCheck,Building2,LayoutGrid} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import {Assistant} from './Assistant.jsx'
import {extra,sections} from './assistant.mjs'
import {Team,routeFor} from './Team.jsx'
import {Settings,RotateCcw,Sparkles} from 'lucide-react'
import {Gate,backend,persistDocument,persistVendor} from './cloud.jsx'
import {Starter,Trail,Versions,Overview,Readiness} from './tools.jsx'

const stages=['Draft','In review','Active','Closed']
const reviews=['Department lead','Procurement','Finance']
const vendors=['Northstar Studio','Apex Systems','Bloom Creative','Meridian Partners','Orbit Digital','Summit Consulting'].map(name=>({name,email:''}))
const samples=[
 ['Website redesign',0,48500,1,'2027-03-31','Design and deliver a responsive marketing site, including accessible page templates and a handoff guide.'],
 ['Cloud infrastructure migration',1,125000,2,'2027-06-30','Migrate core applications and deliver a tested recovery plan.'],
 ['Brand identity refresh',2,32000,0,'2027-04-15','Develop a visual identity and brand guidelines.'],
 ['Q1 strategy consulting',3,75000,1,'2027-03-31','Deliver a market assessment and a quarterly operating plan.'],
 ['Mobile app development',4,96400,2,'2027-08-31','Build and test the mobile client and deliver release documentation.'],
 ['Security assessment',5,24500,0,'2027-02-28','Assess current controls and deliver a prioritized remediation report.'],
 ['Analytics implementation',1,58000,2,'2027-05-31','Implement reporting dashboards and train the operations team.'],
 ['Campaign production',2,18000,3,'2026-11-30','Deliver the final campaign artwork and production files.']
]
const seed={vendors,docs:samples.map(([title,i,amount,s,end,scope],j)=>({title,vendor:vendors[i].name,amount,stage:stages[s],end,start:s===3?'2026-09-01':s===2?'2026-12-01':'2027-01-05',scope,id:1048-j,step:s>1?3:j===3?1:0,history:['Example statement of work']}))}

const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:2}).format(n)
const date=d=>d?new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'—'
const initials=v=>v.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()
function Dialog({title,close,children}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal()},[])
 return <dialog aria-label={title} ref={ref} onCancel={close}><header><h2>{title}</h2><button aria-label="Close" onClick={close}><X/></button></header>{children}</dialog>
}
function Badge({stage}){return <span className={'badge s'+stages.indexOf(stage)}>{stage}</span>}
function soon(d){
 const today=new Date()
 today.setHours(0,0,0,0)
 const until=new Date(today)
 until.setDate(until.getDate()+30)
 const end=new Date(d.end+'T00:00')
 return d.stage==='Active' && end>=today && end<=until
}
function App(props){
 const {user,roles,org,orgs,db:team,logout,invitations,join,switchOrg}=props
 const role=roles.join(', ')
 const author=roles.includes('Author')
 const vendorAccess=author||roles.includes('Procurement')
 const admin=roles.includes('Admin')
 const [settings,configure]=useState(false)
 const route=d=>d.route||reviews
 const [busy,working]=useState(false)
 const [recovery,recover]=useState(()=>backend?null:readDemo(key+'-recovery'))

 const [db,setDb]=useState(()=>team||readDemo(key)||seed)
 const [page,go]=useState('Workspace'),[query,search]=useState(''),[tab,select]=useState('All'),[filter,setFilter]=useState(''),[filters,toggle]=useState(false),[sort,order]=useState(null),[offset,move]=useState(0)
 const [mode,show]=useState(''),[doc,set]=useState({}),[vendor,manage]=useState(null),[error,warn]=useState('')
 const directory=page==='Vendors',queue=page==='Approvals'
 useEffect(()=>{
  if(backend||mode!=='edit'||!doc.title.trim())return
  try{writeDemo(key+'-recovery',doc);recover(doc)}
  catch{warn('Draft recovery unavailable. Check browser storage.')}
 },[mode,doc])
 function discardRecovery(){
  if(!backend){removeDemo(key+'-recovery');recover(null)}
 }
 function save(data){
  if(backend){setDb(data);warn('');return true}
  try{writeDemo(key,data);setDb(data);warn('');return true}
  catch{warn('Could not save. Check available browser storage and try again.');return false}
 }
 function reset(p=page){configure(false);go(p);search('');select('All');setFilter('');toggle(false);order(null);move(0)}
 const canReview=d=>d.stage==='In review'&&(!backend||roles.includes(route(d)[d.step])&&user.id!==d.owner)
 const docs=db.docs.filter(d=>!queue||canReview(d))
 const matches=(...values)=>values.join(' ').toLowerCase().includes(query.trim().toLowerCase())
 const rows=docs.filter(d=>(tab==='All'||tab===d.stage||tab==='Due'&&soon(d))&&(!filter||filter===d.vendor)&&matches(d.title,d.vendor,'SOW-'+d.id))
 if(sort)rows.sort((a,b)=>sort.dir*(sort.field==='amount'?a.amount-b.amount:String(a[sort.field]).localeCompare(String(b[sort.field]))))
 const next=Math.max(1000,...db.docs.map(d=>d.id))+1
 function open(d,m='detail'){
  if(m==='edit'&&recovery&&d!==recovery&&!window.confirm('Replace your unfinished edit?'))return
  if(m==='edit'&&recovery&&d!==recovery)discardRecovery()
  warn('')
  set(d)
  show(m)
 }
 async function update(stage,event,step=doc.step,note=''){
  if(busy)return
  working(true)
  try{
  let versions=doc.versions||[]
  const old=db.docs.find(d=>d.id===doc.id)
  if(!backend&&old&&mode==='edit'&&[...extra,'title','scope','criteria','terms','vendor','start','end','amount'].some(k=>String(old[k]??'')!==String(doc[k]??''))){
    const {history,versions:previous,...snapshot}=old
    versions=[snapshot,...versions]
  }
  const {guided,...content}=doc
  let changed={...content,route:mode==='edit'?routeFor(org,doc.amount):route(doc),versions,note,feedback:stage==='Draft'?(review&&event.startsWith('Changes requested')?event:doc.feedback):'',title:doc.title.trim(),amount:doc.amount===''?'':Number(doc.amount),stage,step,history:[new Date().toLocaleString()+' · '+event,...doc.history]}
  if(backend)changed=await persistDocument(changed,note,org.id)
  if(save({...db,docs:[changed,...db.docs.filter(d=>d.id!==changed.id)]})){if(mode==='edit')discardRecovery();reset(queue&&stage==='In review'?'Approvals':'Workspace');open(changed)}
  }catch(e){warn(e.message)}finally{working(false)}
 }
 function vendorLabel(name){if(!name)return "Unassigned";return <span className="vendor"><b className={'icon c'+(db.vendors.findIndex(v=>v.name===name)%6)}>{initials(name)}</b>{name}</span>}
 const pending=db.docs.filter(canReview).length
 const editable=author&&(!backend||user.id===doc.owner)
 const draft=doc.stage==='Draft',active=doc.stage==='Active',review=doc.stage==='In review'
 const field=(name,label,type='text',extra={})=><label>{label}<input required type={type} value={doc[name]} onChange={e=>set({...doc,[name]:e.target.value})} {...extra}/></label>
 const addVendor=()=>manage({name:'',email:''})
 const options=db.vendors.map(v=><option key={v.name}>{v.name}</option>)
 return <>
 <nav><div className="wrap"><strong><i><Sprout size={25}/></i>Sowing Center</strong>
 <div className="links">{[['Workspace',LayoutGrid],['Approvals',ClipboardCheck],['Vendors',Building2]].map(([p,I])=><button key={p} className={!settings&&page===p?'chosen':''} onClick={()=>reset(p)}><I/>{p}{p==='Approvals'&&<small>{pending}</small>}</button>)}</div>
 {backend?<><button onClick={()=>location.reload()}>Refresh</button><button onClick={logout}>Sign out</button></>:<button className="demo" onClick={logout}>Exit demo</button>}<button aria-label="Help" onClick={()=>show('help')}><CircleHelp size={21}/></button><span className="avatar" title={role||"Alex Morgan · Demo workspace"}>{user?initials(user.name||user.email||role):"AM"}</span></div></nav>
 <main className="wrap">
 <div className="workspaceBar">
 {orgs?.length>1?<select aria-label="Organization" value={org.id} onChange={e=>switchOrg(e.target.value)}>{orgs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>:<strong>{org.name}</strong>}
 {guest?<span className="guestLabel">Guest demo</span>:<span>{backend?role:'Local demo'}</span>}
 {guest&&<button className="resetGuest" onClick={()=>leaveGuest(true)}><RotateCcw/>Reset demo</button>}
 {admin&&<button onClick={()=>configure(!settings)}><Settings/>{settings?'Back to workspace':'Settings'}</button>}
 </div>
 {guest&&<aside className="guestGuide">
 <div><strong>Try the full workflow</strong><p>Use sample data only. Sage, approvals and invitations are simulated. Edits stay in this tab until you exit or reset.</p></div>
 {!settings&&!queue&&!directory&&<button className="outline" onClick={()=>open({id:next,title:'',vendor:db.vendors[0].name,amount:75000,start:'2027-06-01',end:'2027-09-01',scope:'',stage:'Draft',step:0,history:[],guided:true},'edit')}><Sparkles/>Try Sage</button>}
 </aside>}
 {admin&&!settings&&backend&&props.people.length===1&&<aside className="resume">
 <span>Set up your team to review SOWs. Invite a department lead and choose who else needs to sign off.</span>
 <button onClick={()=>configure(true)}>Set up team</button></aside>}
 {invitations.map(inv=><button key={inv.id} onClick={()=>join(inv).catch(e=>alert(e.message))}>Join {inv.invited_to} · {inv.roles.join(', ')}</button>)}
 {settings&&admin?<Team {...props} local={!backend}/>:<>
 <section className="hero"><h1>{directory?'Vendors':queue?'Approvals':'Statements of work'}</h1>
 <p>{directory?'Keep vendor details in one place.':queue?'Review scope and budget before signing off.':'Manage your SOWs from first draft to closeout.'}</p>
 {((directory?vendorAccess:author)||queue)&&<button className="primary" onClick={directory?addVendor:queue?()=>reset('Workspace'):()=>open({id:next,title:'',vendor:filter,amount:'',start:'',end:'',scope:'',stage:'Draft',step:0,history:[]},'edit')}>{queue?<ChevronLeft/>:<Plus/>}{directory?'Add vendor':queue?'Workspace':'New SOW'}</button>}</section>
 
 {recovery&&<aside className="resume"><span>Unfinished edit · {recovery.title}</span><button onClick={()=>open(recovery,'edit')}>Resume</button><button onClick={discardRecovery}>Dismiss</button></aside>}
 {!directory&&!queue&&<Overview docs={docs} reset={reset} tab={tab} select={select} money={money} soon={soon}/>}
 {tab==='Due'&&<button onClick={()=>reset()}>Ending within 30 days <X/></button>}
 <div className="tools">{!directory&&!queue?<div className="tabs">{['All',...stages].map(t=><button key={t} className={tab===t?'chosen':''} onClick={()=>{select(t);move(0)}}>{t}<small>{docs.filter(d=>t==='All'||d.stage===t).length}</small></button>)}</div>:<h2>{directory?'Vendor directory':'Awaiting review'}</h2>}
 <div className="search"><Search/><input type="search" aria-label="Search" placeholder={directory?'Search vendors...':'Search SOWs...'} value={query} onChange={e=>{search(e.target.value);move(0)}}/></div>
 {!directory&&<button className={'outline '+(filter?'selected':'')} onClick={()=>toggle(!filters)}><SlidersHorizontal/>Filters{filter?' (1)':''}</button>}</div>
 {filters&&<div className="filters"><select aria-label="Filter by vendor" value={filter} onChange={e=>{setFilter(e.target.value);move(0)}}><option value="">All vendors</option>{options}</select><button onClick={()=>{setFilter('');toggle(false);move(0)}}>Clear</button></div>}
 {directory?<div className="cards">{db.vendors.filter(v=>matches(v.name,v.email)).map(v=><button key={v.name} onClick={()=>{if(vendorAccess)manage({...v,original:v.name});else{reset('Workspace');setFilter(v.name)}}}>{vendorLabel(v.name)}<span>{v.email||(vendorAccess?'Add contact email':'No email')}</span>{docs.filter(d=>d.vendor===v.name).length} SOWs</button>)}{!db.vendors.some(v=>matches(v.name,v.email))&&<p>No matching vendors.</p>}</div>:
 <div className="sheet"><table><thead><tr>{[['Statement of work','title'],['Vendor','vendor'],['Value','amount'],['End date','end'],['Status','stage']].map(([label,f])=><th key={f}><button onClick={()=>{order({field:f,dir:sort?.field===f?-sort.dir:1});move(0)}}>{label}{sort?.field===f?(sort.dir===1?'↑':'↓'):f==='title'?<ArrowUpDown size={14}/>:null}</button></th>)}<th/></tr></thead>
 <tbody>{rows.slice(offset,offset+6).map(d=><tr key={d.id} onClick={()=>open(d)}><td><button>{d.title}</button><sub>SOW-{d.id}{d.stage==='In review'?' · '+route(d)[d.step]:d.feedback?' · Changes requested':''}</sub></td><td>{vendorLabel(d.vendor)}</td><td>{money(d.amount)}</td><td>{date(d.end)}</td><td><Badge stage={d.stage}/></td><td><button aria-label={'Actions for '+d.title} onClick={e=>{e.stopPropagation();open(d,'actions')}}><Ellipsis/></button></td></tr>)}</tbody></table>
 {!rows.length&&<center> {db.docs.length===0?(author?'Create your first SOW with New SOW above.':'No statements of work yet.'):queue&&!pending?'You’re all caught up.':<>No matching statements of work. <button onClick={()=>reset()}>Clear filters</button></>}</center>}
 <footer>{rows.length?offset+1:0}–{Math.min(offset+6,rows.length)} of {rows.length} SOWs<div><button aria-label="Previous" disabled={!offset} onClick={()=>move(offset-6)}><ChevronLeft/></button><button aria-label="Next" disabled={offset+6>=rows.length} onClick={()=>move(offset+6)}><ChevronRight/></button></div></footer></div>}
 {!backend&&!guest&&<p className="note">Demo workspace · Saved in this browser only · Approvals are simulated</p>}
 </>}
 </main>
 {mode&&<Dialog key={mode} title={mode==='help'?'Using Sowing Center':mode==='edit'?((backend?!doc.revision:doc.id===next)?'New SOW':'Edit SOW'):'SOW-'+doc.id} close={()=>{if(!busy)show('')}}>
 {doc.feedback&&['detail','edit'].includes(mode)&&<p className="feedback"><strong>Changes requested</strong><br/>{doc.feedback}</p>}
 {mode==='help'?<><p>Create a SOW and add a vendor directly in the form. Save a draft or submit the completed scope for review.</p><p>In Approvals, review pending work. Changes return the document to draft. Editing an active agreement restarts approval. Close it once work and invoices are complete.</p>{!backend&&<p>Examples and edits stay in this browser. No email is sent. Use sample data only.</p>}</>:mode==='edit'?
 <>
 <Assistant doc={doc} set={set} org={org} guided={guest&&doc.guided}/>
 <form onSubmit={e=>{e.preventDefault();const submit=e.nativeEvent.submitter?.value==='submit';update(submit?'In review':'Draft',submit?'Submitted for review':'Draft saved',0)}}>
 <Starter doc={doc} set={set}/>
 {field('title','Statement of work title','text',{pattern:'.*\\S.*',placeholder:'e.g. Website redesign'})}
 <label>Vendor<select value={doc.vendor} onChange={e=>set({...doc,vendor:e.target.value})} required><option value="">Choose a vendor</option>{options}</select></label><button type="button" onClick={addVendor}><Plus/>Add vendor</button>
 <label>Scope and deliverables<textarea required value={doc.scope} onChange={e=>set({...doc,scope:e.target.value})} placeholder="What will the vendor deliver?"/></label>
 <details open={extra.some(k=>doc[k])}><summary>Objectives, milestones & project details</summary>
 {extra.map(k=><label key={k}>{sections[k]}<textarea aria-label={sections[k]} value={doc[k]||''} onChange={e=>set({...doc,[k]:e.target.value})}/></label>)}</details>
 <details open={!!doc.criteria||!!doc.terms}><summary>Acceptance criteria & payment terms</summary>
 <label>Acceptance criteria<textarea value={doc.criteria||''} onChange={e=>set({...doc,criteria:e.target.value})}/></label>
 <label>Payment terms<textarea value={doc.terms||''} onChange={e=>set({...doc,terms:e.target.value})} placeholder="e.g. Net 30 after acceptance"/></label></details>
 {field('amount','Total value (USD)','number',{min:0,step:0.01})}
 <div className="pair">{field('start','Start date','date')}{field('end','End date','date',{min:doc.start})}</div>
 {!draft&&<p>Saving keeps a copy of the old version and restarts approvals.</p>}
 <p className="hint">Approval path · {routeFor(org,doc.amount).join(' → ')}</p>
 <p className="hint">Only a title is needed to save a draft. Acceptance criteria and payment terms are optional.</p><Readiness doc={doc}/><footer><button type="submit" value="draft" formNoValidate disabled={busy||!doc.title.trim()||!!(doc.end&&doc.start>doc.end)||doc.amount<0}>Save draft</button><button className="primary" value="submit" disabled={busy||!doc.scope.trim()||!doc.title.trim()}>Submit for review</button></footer></form></>:
 <><h2>{doc.title}</h2><Badge stage={doc.stage}/>
 {mode==='detail'&&<><p>{doc.vendor||'Vendor pending'} · {money(doc.amount)}</p><p>{date(doc.start)} – {date(doc.end)}</p><h3>Scope and deliverables</h3><p className="scope">{doc.scope||'Pending'}</p>
 {extra.map(k=>doc[k]&&<React.Fragment key={k}><h3>{sections[k]}</h3><p className="scope">{doc[k]}</p></React.Fragment>)}
 {doc.criteria&&<><h3>Acceptance criteria</h3><p className="scope">{doc.criteria}</p></>}
 {doc.terms&&<><h3>Payment terms</h3><p className="scope">{doc.terms}</p></>}
 {doc.stage==='Closed'&&doc.note&&<p>Closeout · {doc.note}</p>}
 <Assistant doc={doc} org={org}/>
 <h3>Approval progress {!backend&&'(simulation)'}</h3><Trail doc={doc} reviews={route(doc)}/>
 <Versions doc={doc} money={money} date={date}/>
 <details><summary>Activity history</summary>{doc.history.map((h,i)=><p key={i}>{h}</p>)}</details></>}
 <div className="actions">
 {mode==='actions'&&<button onClick={()=>show('detail')}>View SOW</button>}
 {editable&&(draft||review||active)&&<button onClick={()=>open(doc,'edit')}>Edit SOW</button>}
 {author&&<button onClick={()=>open({...Object.fromEntries(extra.map(k=>[k,doc[k]])),id:next,title:doc.title+' (copy)',scope:doc.scope,amount:doc.amount,start:doc.start,end:doc.end,vendor:doc.vendor,criteria:doc.criteria,terms:doc.terms,history:[],step:0,stage:'Draft'},'edit')}><Copy/>Duplicate</button>}
 {mode==='detail'&&<button onClick={()=>window.print()}><Printer/>Print / PDF</button>}</div>
 {mode==='detail'&&canReview(doc)&&<footer><button onClick={()=>show('changes')}>Request changes</button><button className="primary" onClick={()=>update(doc.step+1===route(doc).length?'Active':'In review',route(doc)[doc.step]+' approved'+(backend?'':' (simulation)'),doc.step+1)}>Approve as {route(doc)[doc.step]}</button></footer>}
 {mode==='detail'&&active&&editable&&<button className="primary" onClick={()=>show('close')}>Close out SOW</button>}
 {['close','changes'].includes(mode)&&<form onSubmit={e=>{e.preventDefault();const note=e.target.note.value.trim();if(note)update(active?'Closed':'Draft',(active?'Closed · ':'Changes requested by '+route(doc)[doc.step]+' · ')+note,active?route(doc).length:0,note)}}>
 {active&&<><label><input type="checkbox" required/> Deliverables accepted</label><label><input type="checkbox" required/> Final invoices settled</label></>}
 <label>{active?'Closeout notes':'What needs to change?'}<textarea required name="note"/></label><button className="primary">{active?'Confirm closeout':'Return to draft'}</button></form>}</>}
 {busy&&<p role="status">Saving…</p>}
 {error&&<p role="alert">{error}</p>}
 </Dialog>}
 {vendor&&<Dialog title={vendor.original?'Edit vendor':'Add vendor'} close={()=>manage(null)}><form onSubmit={async e=>{e.preventDefault()
 if(busy)return
 const name=vendor.name.trim(),entry={name,email:vendor.email.trim()}
 if(!name||db.vendors.some(v=>v.name!==vendor.original&&v.name.toLowerCase()===name.toLowerCase()))return warn('Enter a unique vendor name.')
 working(true)
 try{
 if(backend)await persistVendor(entry,vendor.original,org.id)
 if(save({vendors:vendor.original?db.vendors.map(v=>v.name===vendor.original?entry:v):[...db.vendors,entry],docs:db.docs.map(d=>d.vendor===vendor.original?{...d,vendor:name}:d)})){manage(null);if(mode==='edit')set({...doc,vendor:name});else search('')}
 }catch(e){warn(e.message)}finally{working(false)}
 }}><label>Vendor name<input required readOnly={!!(backend&&vendor.original)} value={vendor.name} onChange={e=>manage({...vendor,name:e.target.value})}/></label><label>Contact email (optional)<input type="email" value={vendor.email} onChange={e=>manage({...vendor,email:e.target.value})}/></label>{error&&<p role="alert">{error}</p>}<button className="primary">Save vendor</button></form></Dialog>}
 </>
}
createRoot(document.getElementById('root')).render(<Gate>{props=><App {...props}/>}</Gate>)
