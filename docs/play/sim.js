import {size,layout} from './schema.js'

// Storage and presentation only. Inputs and queries cross a small freestanding ABI.
export class Simulation {
  constructor(module) {
    this.module=module
    this.w=new WebAssembly.Instance(module).exports
    this.w.__wasm_call_ctors?.()
    if (this.w.game_size() !== size*4) throw new Error('Asset versions differ. Refresh to load the new edition.')
    this.ptr=this.w.blood_alloc(size*4,16)
    if (!this.ptr) throw new Error('Unable to allocate the banquet.')
    this.words=new Int32Array(this.w.memory.buffer,this.ptr,size)
    this.state={}
    for (const [name,[at,n]] of Object.entries(layout)) {
      if (n===1) Object.defineProperty(this.state,name,{get:()=>this.words[at]})
      else this.state[name]=this.words.subarray(at,at+n)
    }
    this.reset()
  }
  reset(){
    this.words.fill(0)
    this.w.game_init(this.ptr)
    this.seen=this.state.event_id
  }
  step(n=1,held=false){ this.w.game_step(this.ptr,n,held?1:0) }
  action(id,value=0){ return this.w.game_action(this.ptr,id,value) }
  stat(id){ return this.w.game_stat(this.ptr,id) }
  cost(id){ return this.w.game_price(id) }
  need(id){ return this.w.game_need(id) }
  parent(id){ return this.w.game_parent(id) }
  offer(id){ return this.w.game_offer(this.ptr,id) }
  recipe(id,field=0){ return this.w.game_recipe(id,field) }
  call(name,...args){ return this.w['game_'+name](this.ptr,...args) }
  snapshot(){return Array.from(this.words.subarray(0,layout.event_id[0]))}
  restore(snapshot){
    if(!Array.isArray(snapshot)||snapshot.length!==layout.event_id[0]||
       !snapshot.every(x=>Number.isInteger(x)&&x>=0&&x<=900000000)) return false
    const old=this.words.slice()
    this.words.fill(0)
    this.words.set(snapshot)
    try { if(this.call('validate')!==1) {this.words.set(old); return false} }
    catch { this.words.set(old); return false }
    this.seen=0
    return true
  }
  drain(callback) {
    const {event_id,events}=this.state
    const n=Math.min(32,(event_id-this.seen+1000000)%1000000)
    this.seen=event_id
    for(let j=n;j>0;j--){
      const pos=((event_id-j+32)%32)*4
      callback(events[pos],events[pos+1],events[pos+2],events[pos+3])
    }
  }
}

export async function loadSimulation(url=new URL('game.wasm',import.meta.url)){
  const response=await fetch(url)
  if(!response.ok) throw new Error('Could not load the game ('+response.status+').')
  return new Simulation(await WebAssembly.compile(await response.arrayBuffer()))
}
