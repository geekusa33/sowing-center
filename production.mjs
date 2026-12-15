import {execFileSync,spawn} from 'node:child_process'
import {stripVTControlCharacters} from 'node:util'
import {fileURLToPath} from 'node:url'
import {once} from 'node:events'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
process.env.AWS_PAGER=''
const run=(cmd,...args)=>execFileSync(cmd,args,{stdio:'inherit'})
const read=(...args)=>execFileSync('aws',args,{encoding:'utf8'})
const amplify=(...args)=>run('aws','amplifygen3',...args)

async function release(){
 if(process.argv.length!==2)throw Error('Run npm run deploy:production without arguments.')
 read('sts','get-caller-identity')
 read('amplifygen3','app','get','--app','sowing-center','--output','json')
 const result=JSON.parse(read('amplifygen3','integration','get','--name','sowing_ai','--output','json'))
 const model=(result.Integration??result).ResourceConfiguration?.Bedrock
 if(!model?.ModelId||!model.RegionName)throw Error('Expected an existing model-specific sowing_ai Bedrock integration.')
 console.log('Production Sage model',model.ModelId,model.RegionName)
 run('npm','run','test:ai')
 run('npm','run','test:db')
 run('npm','run','build')
 amplify('integration','connect','--name','sowing_ai','--app','sowing-center','--env','production')
 const child=spawn('aws',['amplifygen3','deploy','--env','production'],{stdio:['inherit','pipe','pipe']})
 let log=''
 for(const stream of [child.stdout,child.stderr]){
  stream.setEncoding('utf8')
  stream.on('data',text=>{log+=text;process.stdout.write(text)})
 }
 const [code]=await once(child,'close')
 if(code!==0)throw Error('Deployment did not finish successfully. Check Amplify and migration status before retrying.')
 console.log('Deployment completed. Checking production.')
 amplify('migration','list','--env','production')
 amplify('branch','get','--env','production','--name','production')
 const site=[...stripVTControlCharacters(log).matchAll(/Visit:\s*(https:\/\/[^\s]+)/gi)].at(-1)?.[1]
 if(!site)throw Error('Run npm run verify:production -- <Visit URL> with the deployed site URL.')
 run(process.execPath,'verify-production.mjs',site)
}
release().catch(e=>{console.error(e.message);process.exitCode=1})
