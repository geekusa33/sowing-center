import {handler} from './assistant-api.mjs'
import {Readable} from 'node:stream'
import {test} from 'node:test'
import assert from 'node:assert/strict'

const input={team:'00000000-0000-4000-8000-000000000001',brief:'Create a website',mode:'draft',document:{title:'Site',history:['private']}}
const reply=({suggestions={title:'New',stage:'Closed',amount:50},answer='Draft ready'}={})=>({
 stopReason:'end_turn',output:{message:{content:[{text:JSON.stringify({answer,suggestions})}]}}
})
async function call(body=input,access='ok',token=true,generate=async()=>reply()){
 let status,data,called=false,writing
 const req=Readable.from([Buffer.from(JSON.stringify(body))])
 Object.assign(req,{url:'/api/assistant',method:'POST',headers:{authorization:token?'Bearer test-token-example':'','content-type':'application/json'}})
 await handler({authorize:async(jwt,org,w)=>{assert.equal(org,input.team);writing=w;return access},generate:async request=>{called=true;return generate(request)}})(req,{writeHead:s=>status=s,end:s=>data=JSON.parse(s)})
 return {status,data,called,writing}
}
test('deny anonymous, inactive, over-limit and invalid requests before generation',async()=>{
 for(const [response,expected] of [[await call(input,'ok',false),401],[await call(input,'forbidden'),403],[await call(input,'limited'),429],[await call({...input,mode:'submit'}),400],[await call({...input,brief:'x'.repeat(70000)}),413]]){
   assert.equal(response.status,expected)
   assert.equal(response.called,false)
 }
})
test('ignore unrequested fields, financial amounts and workflow changes',async()=>{
 const result=await call(input,'ok',true,async request=>{
   assert(!JSON.stringify(request).includes('private'))
   assert.equal(request.inferenceConfig.maxTokens,2200)
   return reply()
 })
 assert.equal(result.writing,true)
 assert.deepEqual(result.data.suggestions,{title:'New'})
 const read=await call({...input,mode:'ask'})
 assert.equal(read.writing,false)
 assert.deepEqual(read.data.suggestions,{})
})
test('refuse broken responses and changes with no previous version',async()=>{
 assert.equal((await call(input,'ok',true,async()=>({}))).status,502)
 assert.equal((await call({...input,mode:'changes'})).status,400)
 assert.equal((await call({...input,mode:'improve',field:'stage'})).status,400)
})
