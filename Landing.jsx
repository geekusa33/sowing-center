import React from 'react'
import {Sprout,ArrowRight,LayoutGrid} from 'lucide-react'
import SageDemo from './SageDemo.jsx'
import './landing.css'

export function Brand(){return <strong className="brand"><i><Sprout size={25}/></i>Sowing Center</strong>}

const benefits=[
 ['Create effortlessly','Describe the project in your own words. Sage suggests deliverables, milestones and acceptance criteria. You choose what stays.'],
 ['Approve confidently','Set approval rules by contract value. Each SOW goes to the right reviewers, and you can see who’s up next.'],
 ['Manage everything','Find vendors, compare revisions and track contract value in one workspace. When work wraps up, confirm delivery and close out the SOW.']
]

function Illustration({index}){
 return <svg className="benefitArt" viewBox="0 0 240 150" aria-hidden="true" fill="none" stroke="#18543f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
   <ellipse cx="120" cy="128" rx="87" ry="8" fill="#dcebdc" stroke="none"/>
   <circle cx="120" cy="77" r="65" fill={['#e5f1dd','#fff1cf','#e0f0e8'][index]} stroke="none"/>
   {index===0?<g>
     <rect x="76" y="27" width="84" height="100" rx="8" fill="#91c496" transform="rotate(-9 118 77)"/>
     <rect x="82" y="23" width="84" height="104" rx="8" fill="#fffef9"/>
     <path d="M97 44h29M97 61h52M97 73h44M97 85h26M97 108h16"/>
     <path d="M121 112l6-20 54-54q5-5 10 0l5 5q4 4 0 9l-55 55z" fill="#ffce72"/>
     <path d="M128 92l13 14m34-62 14 14M125 101l7 8-11 3z" fill="#18543f"/>
     <path d="M62 18q1 17 15 19-14 1-15 18-2-17-16-18 14-2 16-19z" fill="#ffd577"/>
     <path d="M41 60v12m-6-6h12"/>
   </g>:index===1?<g>
     <path d="M54 96V62q0-11 11-11h103q17 0 17 17v27" strokeDasharray="4 6"/>
     {[54,120,186].map((x,i)=><g key={x} transform={'translate('+x+' '+(i===1?48:96)+')'}>
       <circle r="26" fill={['#fffef9','#267858','#fffef9'][i]}/>
       <path d="M-11 0l8 8 15-17" stroke={i===1?'white':'#267858'} strokeWidth="4"/>
     </g>)}
     <path d="M107 96h26m-7-7 7 7-7 7M186 31v-9m11 14 8-7m-5 19h11"/>
   </g>:<g>
     <path d="M52 117V46q0-8 8-8h42l11 13h63q7 0 7 8v56z" fill="#82bf88"/>
     <rect x="82" y="24" width="79" height="83" rx="6" transform="rotate(8 122 66)" fill="#fffdf7"/>
     <path d="M105 41l36 5m-38 7 50 7"/>
     <path d="M52 117l12-42q1-6 9-6h118q7 0 5 7l-12 44q-2 7-10 7H61q-11 0-9-10z" fill="#ffda89"/>
     <path d="M80 88h30" strokeWidth="5"/>
     <circle cx="170" cy="106" r="25" fill="#267858"/>
     <path d="M159 106l8 8 15-17" stroke="white" strokeWidth="4"/>
   </g>}
 </svg>
}

export default function Landing({enter,local}){
 const start=<button className="primary" onClick={()=>enter(true)}>{local?'Try setup':'Get started'}<ArrowRight/></button>
 return <main className="landing">
  <div className="splash">
   <nav><div className="wrap"><Brand/><div className="pair">
     <button onClick={()=>enter(false)}>{local?'Local workspace':'Sign in'}</button>
     {start}
   </div></div></nav>
   <div className="wrap launch">
    <div className="pitch">
      <h1>Statements of work.<br/><em>Made simple.</em></h1>
      <p>Tell Sage, your AI assistant, what you need. Create a professional SOW, navigate approvals, and keep everyone on the same page.</p>
      <div className="pitchActions">{start}<a href="?demo=1"><LayoutGrid/>Explore demo</a></div>
    </div>
    <SageDemo/>
   </div>
   <div className="landscape" aria-hidden="true"/>
  </div>
  <section className="wrap benefits" aria-label="How Sowing Center works">
    {benefits.map(([title,description],index)=><div key={title}>
      <Illustration index={index}/>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>)}
  </section>
  <section className="closing">
    <Sprout size={34}/>
    <h2>Your next statement of work<br/> <em>shouldn’t feel like work.</em></h2>
    {start}
  </section>
 </main>
}
