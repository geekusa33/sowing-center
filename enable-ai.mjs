// Connect only the preview environment. Resolve the model ARN from this AWS Region.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const json=(...args)=>JSON.parse(execFileSync('aws',[...args,'--no-cli-pager','--output','json'],{encoding:'utf8'}))
const run=(cmd,...args)=>execFileSync(cmd,args,{stdio:'inherit'})

try {
  const {modelSummaries}=json('bedrock','list-foundation-models','--by-provider','Amazon','--by-inference-type','ON_DEMAND')
  const wanted=process.env.SOW_MODEL_ID?[process.env.SOW_MODEL_ID]:['amazon.nova-lite-v1:0','amazon.nova-micro-v1:0']
  const model=wanted.map(id=>modelSummaries.find(m=>m.modelId===id&&m.modelLifecycle?.status==='ACTIVE'&&m.outputModalities.includes('TEXT'))).find(Boolean)
  if(!model?.modelArn)throw Error('No eligible in-region Nova model found. Set SOW_MODEL_ID to an active on-demand Amazon text model supporting Converse in your Region.')
  console.log('Preview assistant model',model.modelId)
  run('npm','install','@aws-sdk/client-bedrock-runtime','@aws-amplifygen3/adapter-nodejs')
  run('node','--test','test-assistant.mjs')
  run('aws','amplifygen3','integration','connect','bedrock','--name','sowing_ai','--app','sowing-center','--env','preview','--arn',model.modelArn)
  run('aws','amplifygen3','integration','get','--name','sowing_ai')
  run('npm','run','deploy:preview')
}catch(e){console.error(e.message);process.exitCode=1}
