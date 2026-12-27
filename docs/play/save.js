// A local notebook. The digest detects damaged or partial text. It isn't DRM.
export const SAVE='crumb-brigade:v1'
export const PREVIOUS=SAVE+':previous'
export const RESTORE=SAVE+':undo'
export const PREFS=SAVE+':preferences'
const defaults={master:true,music:55,sfx:72,speech:90,quiet:false,flashes:true,captions:true,contrast:false}
function store(key,value){
  try {localStorage.setItem(key,value);return true} catch {return false}
}
function read(key){
  try{return localStorage.getItem(key)}catch{return null}
}
export function preferences(){
  const p={...defaults}
  if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){p.quiet=true;p.flashes=false}
  try {
    const saved=JSON.parse(read(PREFS))
    for(const k of Object.keys(p)) {
      if(typeof p[k]==='boolean'&&typeof saved?.[k]==='boolean')p[k]=saved[k]
      if(typeof p[k]==='number'&&Number.isInteger(saved?.[k]))p[k]=Math.max(0,Math.min(100,saved[k]))
    }
  }catch{/* Fresh defaults */}
  return p
}
export function setPreferences(settings){return store(PREFS,JSON.stringify(settings))}
function check(s) {
  let n=2166136261
  for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619)
  return (n>>>0).toString(36)
}
export function serialize(sim,date=Date.now()){
  const data={game:'Crumb Brigade',edition:1,date,state:sim.snapshot()}
  return JSON.stringify({...data,check:check(JSON.stringify(data))})
}
export function unpack(sim,raw){
  if(typeof raw!=='string'||raw.length>32768)return null
  try {
    const {game,edition,date,state,check:signature}=JSON.parse(raw)
    if(game!=='Crumb Brigade'||edition!==1||!Number.isSafeInteger(date)||date<0||
       date>8640000000000000||signature!==check(JSON.stringify({game,edition,date,state})))return null
    if(!sim.restore(state))return null
    return {date}
  }catch{return null}
}

export class Notebook {
  constructor(sim){
    this.sim=sim
    this.persisted=null
    this.saved=false
    this.changed=false
  }
  load(now=Date.now()){
    const raw=read(SAVE)
    this.persisted=raw
    const original=unpack(this.sim,raw)
    const slot=original||unpack(this.sim,read(PREVIOUS))
    this.saved=!!slot
    this.recovered=!original&&!!slot
    this.damaged=!!raw&&!slot
    if(this.recovered)this.persisted=raw
    return slot ? this.away(slot.date,now):null
  }
  away(since,now=Date.now()){
    const elapsed=Math.max(0,Math.floor((now-since)/1000))
    if(elapsed<60)return null
    const amount=this.sim.call('offline',Math.min(elapsed,864000))
    const s=this.sim.state
    return amount?{elapsed,seconds:s.seconds,amount,spice:s.offline_spice,rate:this.sim.stat(9),cap:this.sim.stat(10)}:null
  }
  write(force=false,now=Date.now()){
    const current=read(SAVE)
    if(!force && current && current!==this.persisted){this.changed=true;return false}
    const raw=serialize(this.sim,now)
    if(this.saved && !this.recovered && this.persisted && this.persisted!==raw)store(PREVIOUS,this.persisted)
    if(!store(SAVE,raw))return false
    this.saved=true
    this.changed=false
    this.persisted=raw
    this.recovered=false
    return true
  }
  resumeHere(){this.changed=false;this.persisted=read(SAVE)}
  replace(raw){
    const last=serialize(this.sim)
    if(raw===null)this.sim.reset()
    else if(!unpack(this.sim,raw))return false
    // Adjacent autosaves never replace this manual recovery point.
    this.undo=last
    store(RESTORE,last)
    this.write(true)
    return true
  }
  undoAvailable(){return !!(this.undo||read(RESTORE))}
  restorePrevious(){
    const value=this.undo||read(RESTORE)
    return !!value&&this.replace(value)
  }
}
