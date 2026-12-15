import {build} from 'vite'
import assert from 'node:assert/strict'

// Exercise the hosted build on a fake origin with the real Amplify SDK bundled.
// Any request to a remote service or API fails the test.
export async function guestTest(browser) {
 const {output}=await build({
   configFile:false,logLevel:'silent',
   define:{__BACKEND_URL__:JSON.stringify('https://backend.invalid'),__PUBLIC_KEY__:JSON.stringify('example-key')},
   resolve:{alias:{'workspace-client':'@aws-amplifygen3/backend-client-js'}},
   build:{write:false}
 })
 const site='https://sowing.invalid'
 const files=new Map(output.map(f=>['/'+f.fileName,f]))
 const p=await browser.newPage({viewport:{width:1360,height:920}})
 const unexpected=[]
 p.setDefaultTimeout(4000)
 p.on('pageerror',e=>unexpected.push(e.message))
 await p.route('**/*',route=>{
   const url=new URL(route.request().url())
   const file=files.get(url.pathname==='/'?'/index.html':url.pathname)
   if(url.origin!==site||!file){
     unexpected.push(url.origin+url.pathname)
     return route.abort()
   }
   const type={js:'text/javascript',html:'text/html',css:'text/css',woff2:'font/woff2',svg:'image/svg+xml'}[file.fileName.split('.').pop()]
   return route.fulfill({contentType:type,body:Buffer.from(file.code??file.source)})
 })
 await exerciseGuest(p,site,unexpected)
 console.log('Hosted guest build passed without network calls to auth, database or AI')
}

export async function exerciseGuest(p,site,unexpected){
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 const fill=(label,value)=>p.getByLabel(label,{exact:true}).fill(value)
 await p.goto(site+'/?demo=1')
 await p.getByText('Guest demo').waitFor()
 await p.evaluate(()=>{
   localStorage.setItem('sowing-center-v1','existing local data')
   sessionStorage.setItem('sowing-selected','existing selection')
 })
 if(process.env.CAPTURE)await p.screenshot({path:'/private/tmp/sowing-guest.png'})
 await click('Try Sage')
 await click('Preview example')
 await click('Apply selected (9)')
 await click('Submit for review')
 for(const name of ['Department lead','Procurement','Finance'])await click('Approve as '+name)
 await click('Close out SOW')
 await p.getByRole('checkbox').first().check()
 await p.getByRole('checkbox').last().check()
 await fill('Closeout notes','Test complete')
 await click('Confirm closeout')
 await p.reload()
 await p.getByText('Corporate website redesign',{exact:true}).first().waitFor()
 await p.setViewportSize({width:375,height:812})
 await click('New SOW')
 await click('Add vendor')
 await fill('Vendor name','Guest Studio')
 await click('Save vendor')
 await click('Close')
 await click('Settings')
 await click('Invite')
 await fill('Work email','guest@example.com')
 await click('Create invitation')
 await p.getByText('guest@example.com').waitFor()
 assert.equal(await p.locator('a[href^="mailto:"]').count(),0)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 p.once('dialog',d=>d.accept())
 await Promise.all([p.waitForEvent('load'),click('Reset demo')])
 await p.getByText('Guest demo').waitFor()
 assert.equal(await p.getByText('Corporate website redesign',{exact:true}).count(),0)
 assert.equal(await p.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('sowing-guest')).length),0)
 assert.deepEqual(await p.evaluate(()=>[localStorage.getItem('sowing-center-v1'),sessionStorage.getItem('sowing-selected')]),['existing local data','existing selection'])
 assert.deepEqual(unexpected,[])
 await p.close()
}
