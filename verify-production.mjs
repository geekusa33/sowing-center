import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {exerciseGuest} from './test-guest.mjs'

const url=new URL(process.argv[2])
assert(url.protocol==='https:' && url.href===url.origin+'/', 'Use the HTTPS site root from Visit')
const site=url.origin
const browser=await chromium.launch({channel:'chrome'})
try{
 const landing=await browser.newPage()
 // A new Amplify domain can take a minute to propagate.
 for(let attempt=0;;attempt++){
  try{
   const response=await landing.goto(site,{timeout:15000})
   assert(response.ok() && new URL(response.url()).origin===site)
   await landing.getByRole('button',{name:'Sign in',exact:true}).waitFor({timeout:8000})
   break
  }catch(e){
   if(attempt>=6)throw e
   await wait(10000)
  }
 }
 assert.equal(await landing.getByRole('link',{name:'Explore demo'}).getAttribute('href'),'?demo=1')
 const response=await landing.request.post(site+'/api/assistant',{data:{},maxRedirects:0})
 assert.equal(response.status(),401)
 assert.equal((await response.json()).error,'Sign in to use the assistant.')
 await landing.close()
 const p=await browser.newPage({viewport:{width:1360,height:920},serviceWorkers:'block'})
 const unexpected=[]
 p.on('pageerror',e=>unexpected.push(e.message))
 await p.route('**/*',route=>{
  const req=route.request(),u=new URL(req.url())
  if(u.origin===site && req.method()==='GET' && ['document','script','stylesheet','font','image'].includes(req.resourceType()))return route.continue()
  unexpected.push(u.origin+u.pathname)
  return route.abort()
 })
 await exerciseGuest(p,site,unexpected)
 console.log('Passed hosted landing, anonymous API rejection and isolated guest workflow at',site)
}finally{await browser.close()}
