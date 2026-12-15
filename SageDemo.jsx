import React,{useEffect,useState} from 'react'
import {Sparkles,ArrowRight,Play,Pause,Check,RotateCcw,FileText} from 'lucide-react'

const projects=[
 ['Website','Website redesign','Redesign our website by September. Make it easy to use on phones and train our team to update it.',
  'Build responsive templates and train two editors.','Approve prototypes in July and launch in September.','Editors publish a page without vendor help.'],
 ['Software','Customer portal','Build a portal where customers can track orders and download invoices. Pilot it with 20 customers.',
  'Build order tracking and PDF invoice downloads.','Pilot with 20 customers before general release.','Each customer sees only their own orders.'],
 ['Consulting','Operations review','Review our order process. Find where orders get stuck and recommend three fixes in six weeks.',
  'Map each handoff from order entry to delivery.','Review findings in week four and report in week six.','Deliver three fixes with owners and cost estimates.']
]
const labels=['Scope','Milestones','Acceptance criteria']
const steps=['Brief','Suggestions','Draft','Approval']
const titles=['What do you need?','Choose what to keep','Your SOW draft','Ready for approval']
const durations=[9500,12000,10500,7000]

export default function SageDemo(){
 const [step,change]=useState(0)
 const [project,pick]=useState(0)
 const [keep,select]=useState([true,true,true])
 const [visible,setVisible]=useState(false)
 const tour=React.useRef(null)
 const [playing,play]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
 const [,title,brief,...sections]=projects[project]
 const count=keep.filter(Boolean).length
 const actions=['Draft with Sage','Apply selected ('+count+')','Send for review','Start over']
 useEffect(()=>{
   const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.35})
   observer.observe(tour.current)
   return ()=>observer.disconnect()
 },[])
 useEffect(()=>{
   if(!playing||!visible)return
   const id=setTimeout(()=>change((step+1)%steps.length),durations[step])
   return ()=>clearTimeout(id)
 },[step,playing,visible])
 function choose(index){
   play(false)
   change(index)
 }
 function selectProject(index){
   pick(index)
   select([true,true,true])
   play(false)
 }
 return <div className="tour" ref={tour}>
   <div className="orbit"/><div className="spark">✦</div>
   <section className="sample" aria-label="Sage interactive example">
    <header><span className="sageName"><i><Sparkles size={19}/></i>Sage</span><span className="exampleTag">Demo</span></header>
    <div className="demoBody" key={step}>
     <h2>{titles[step]}</h2>
     {step===0?<div>
       <p>Pick a project to see how Sage drafts it.</p>
       <div className="projects">{projects.map(([name],i)=><button key={name} aria-pressed={project===i} onClick={()=>selectProject(i)}>{name}</button>)}</div>
       <div className="brief" key={project}>{brief}</div>
     </div>:step===3?<div>
       <p>{title} · Sent for review</p>
       {['Department lead','Procurement','Finance'].map((name,i)=><div className="task" key={name}><span>{name}</span>{i===2?<span className="await">Up next</span>:<i><Check size={15}/></i>}</div>)}
     </div>:<>
       <p className="demoTitle"><FileText size={16}/>{title}</p>
       {sections.map((text,i)=>step===2&&!keep[i]?null:
        <label className="snippet" key={i} style={{animationDelay:i*140+'ms'}}>
         {step===1&&<input aria-label={labels[i]} type="checkbox" checked={keep[i]} onChange={()=>{play(false);select(keep.map((k,j)=>i===j?!k:k))}}/>}
         <span><b>{labels[i]}</b>{text}</span>
        </label>)}
     </>}
    </div>
    <button className="primary" disabled={step===1&&!count} onClick={()=>{
      if(step===3)select([true,true,true])
      choose((step+1)%steps.length)
    }}>{step===0&&<Sparkles/>}{actions[step]}{step===3?<RotateCcw/>:<ArrowRight/>}</button>
    <div className="control" role="group" aria-label="Demo steps">
     <button disabled={!count} aria-label={playing?'Pause demo':'Play demo'} onClick={()=>play(!playing)}>{playing?<Pause/>:<Play/>}</button>
     {steps.map((name,i)=><button key={name} disabled={!count&&i>1} aria-pressed={step===i} aria-label={name} title={name} onClick={()=>choose(i)}><span/></button>)}
    </div>
   </section>
 </div>
}
