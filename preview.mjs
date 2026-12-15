import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))

const aws=(...args)=>execFileSync('aws',[...args,'--no-cli-pager'],{stdio:'inherit'})
try {
  if(process.argv.length>2)throw Error('Manage access under Settings → People in Sowing Center.')
  aws('sts','get-caller-identity')
  aws('amplifygen3','app','list')
  execFileSync('npm',['run','build'],{stdio:'inherit'})
  aws('amplifygen3','deploy','--env','preview')
  aws('amplifygen3','migration','list','--env','preview')
} catch(err) {console.error(err.message);process.exitCode=1}
