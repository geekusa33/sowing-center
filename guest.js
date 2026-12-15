// Guest navigation always reloads the app so no signed-in client survives the switch.
export const guest = new URLSearchParams(location.search).get('demo') === '1'
export const demoDataKey = guest ? 'sowing-guest-v1' : 'sowing-center-v1'
export const demoTeamKey = guest ? 'sowing-guest-team' : 'sowing-demo-team'

function storage(){
  return guest ? sessionStorage : localStorage
}

export function readDemo(key){
  try {return JSON.parse(storage().getItem(key))}
  catch {return null}
}
export function writeDemo(key,data){
  storage().setItem(key,JSON.stringify(data))
}
export function removeDemo(key){
  storage().removeItem(key)
}
export function leaveGuest(reset=false){
  if(reset&&!confirm('Reset this demo? This removes your sample edits in this tab.'))return
  for(const key of [demoTeamKey,demoDataKey,demoDataKey+'-recovery'])removeDemo(key)
  if(reset)location.reload()
  else location.replace(location.pathname)
}
