import {guest,demoTeamKey,readDemo,writeDemo,leaveGuest} from './guest.js'
import {extra} from './assistant.mjs'
import React, {useState, useEffect} from 'react'
import {createClient} from 'workspace-client'
import Landing from './Landing.jsx'
import {Setup,defaults} from './Team.jsx'

export const backend = !guest && __BACKEND_URL__ ? createClient(__BACKEND_URL__, __PUBLIC_KEY__) : null

async function result(request) {
  const {data,error} = await request
  if (error) throw Error(error.message)
  return data
}

async function list(table, field, org) {
  const rows = []
  for (let offset=0; ; offset+=100) {
    let query=backend.from(table).select('*')
    if(org)query=query.eq('org_id',org)
    const page=await result(query.order(field).range(offset,offset+99))
    rows.push(...page)
    if(page.length<100) return rows
  }
}

function unpack({body,...metadata}) {
  return {...body,...metadata,vendor:metadata.vendor||''}
}

export async function persistDocument(doc,note,org) {
  const {title,scope,start,end,amount,vendor,criteria='',terms='',stage,step}=doc
  const payload={body:{title,scope,start,end,amount,vendor,criteria,terms,...Object.fromEntries(extra.filter(k=>doc[k]).map(k=>[k,doc[k]]))},stage,step,note}
  const table=backend.from('agreements')
  const query=doc.revision
    ? table.update(payload).eq('id',doc.id).eq('revision',doc.revision).eq('org_id',org)
    : table.insert({...payload,org_id:org})
  const [row]=await result(query.select())
  if(!row) throw Error('This SOW changed or your access expired. Reload before continuing.')
  return unpack(row)
}

export async function persistVendor(entry,original,org) {
  const table=backend.from('vendors')
  const query=original ? table.update({email:entry.email}).eq('name',original).eq('org_id',org) : table.insert({...entry,org_id:org})
  if(!(await result(query.select())).length) throw Error('Vendor was not saved. Check access and refresh.')
}

const demoUser={id:'demo',email:'alex@example.com',name:'Alex Morgan'}
const demoTeam={org:defaults,people:[{id:'demo',user_id:'demo',roles:['Admin','Author'],email:demoUser.email,active:true}],events:[]}

const selected='sowing-selected'
function savedDemo(){
 const saved=readDemo(demoTeamKey)
 if(saved)return saved
 const team=structuredClone(demoTeam)
 if(guest){
   team.org.name='Meadow Studio'
   for(const [name,role] of [['Taylor','Department lead'],['Robin','Procurement'],['Sam','Finance']]){
     team.people.push({id:name,user_id:name,roles:[role],email:name.toLowerCase()+'@example.com',active:true})
   }
 }
 return team
}

export function Gate({children}){
 const [state,setState]=useState(()=>({loading:!!backend}))
 const [screen,show]=useState(location.hash)
 useEffect(()=>{
   const sync=()=>show(location.hash)
   window.addEventListener('hashchange',sync)
   return ()=>window.removeEventListener('hashchange',sync)
 },[])
 async function connect(){
   try{
    const {session}=await result(backend.auth.getSession())
    if(!session)return setState({login:true})
    const user=session.user
    const seats=await result(backend.from('seats').select('*').eq('user_id',user.id).eq('active',true))
    const pending=await result(backend.from('seats').select('*').is('user_id',null).eq('email',user.email.toLowerCase()).eq('active',true))
    const invitations=pending.filter(p=>Date.parse(p.expires)>Date.now())
    if(!seats.length)return setState({user,invitations,setup:true})
    const mine=seats.find(s=>s.org_id===sessionStorage.getItem(selected))||seats[0]
    const id=mine.org_id
    const orgs=await result(backend.from('organizations').select('*').in('id',seats.map(s=>s.org_id)))
    const org=orgs.find(o=>o.id===id)
    if(!org)throw Error('Organization unavailable')
    const [vendors,docs,admin]=await Promise.all([list('vendors','name',id),list('agreements','id',id),
      mine.roles.includes('Admin')?getAdmin(id):{}])
    docs.sort((a,b)=>b.updated.localeCompare(a.updated))
    setState({user,invitations,org,orgs,...admin,roles:mine.roles,db:{vendors,docs:docs.map(unpack)}})
   }catch(e){setState({error:e.message})}
 }
 async function getAdmin(id){
   const [people,events]=await Promise.all([list('seats','email',id),
     result(backend.from('org_events').select('*').eq('org_id',id).order('id',{ascending:false}).limit(100))])
   return {people,events}
 }
 useEffect(()=>{if(backend)connect()},[])
 async function logout(){
   if(guest)return leaveGuest()
   if(backend){
     try{await result(backend.auth.signOut())}
     catch(e){setState({error:e.message});return}
   }
   sessionStorage.removeItem(selected)
   location.replace(location.pathname)
 }
 function enter(setup){
   if(backend) location.assign(backend.auth.hostedSignInUrl({redirectUri:location.origin+'/',page:setup?'sign-up':'sign-in'}))
   else location.hash=setup?'setup':'demo'
 }
 function switchOrg(id){
   sessionStorage.setItem(selected,id)
   location.reload()
 }
 async function join(invite){
   const [accepted]=await result(backend.from('seats').update({user_id:state.user.id}).eq('id',invite.id).select())
   if(!accepted)throw Error('Invitation expired or revoked.')
   switchOrg(invite.org_id)
 }
 async function create(values){
   if(!backend){
     const data=savedDemo()
     data.org={...data.org,...values}
     writeDemo(demoTeamKey,data)
     location.hash='demo'
     return
   }
   await result(backend.from('organizations').insert(values))
   sessionStorage.removeItem(selected)
   location.reload()
 }
 async function mutate(kind,body,id){
   if(!backend){
     const team=savedDemo()
     if(kind==='settings')team.org={...team.org,...body}
     else if(kind==='invite')team.people.push({...body,id:crypto.randomUUID(),active:true,expires:new Date(Date.now()+604800000)})
     else team.people=team.people.map(p=>p.id===id?{...p,...body}:p)
     team.events.unshift({id:crypto.randomUUID(),description:kind+' · '+(body.email||team.people.find(p=>p.id===id)?.email||team.org.name),actor:demoUser.email,happened:new Date()})
     writeDemo(demoTeamKey,team)
     setState({...team})
     return
   }
   const orgId=state.org.id
   const seats=backend.from('seats')
   const query=kind==='settings'?backend.from('organizations').update(body).eq('id',orgId):
     kind==='invite'?seats.insert({...body,org_id:orgId}):seats.update(body).eq('id',id).eq('org_id',orgId)
   const [row]=await result(query.select())
   if(!row)throw Error('Access changed. Refresh the workspace.')
   const info=await getAdmin(orgId)
   setState({...state,...info,org:kind==='settings'?row:state.org})
 }
 if(state.loading||state.error)return <main className="setup"><BrandMessage error={state.error} logout={logout}/></main>
 if(!guest&&(state.login||(!backend&&!['#demo','#setup'].includes(screen))))return <Landing local={!backend} enter={enter}/>
 if(!guest&&(state.setup||(!backend&&screen==='#setup')))return <Setup local={!backend} create={create} user={state.user} invitations={state.invitations||[]} join={join} exit={logout}/>
 const context=backend?state:{...savedDemo(),user:demoUser,roles:demoTeam.people[0].roles,invitations:[]}
 return children({...context,logout,mutate,switchOrg,join})
}

function BrandMessage({error,logout}){
 return error?<><h2>Workspace unavailable</h2><p role="alert">{error}</p><div className="pair"><button onClick={()=>location.reload()}>Retry</button><button onClick={logout}>Sign out</button><a href="?demo=1">Explore demo</a></div></>:<h2>Connecting to Sowing Center…</h2>
}
