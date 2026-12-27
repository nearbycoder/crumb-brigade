import test from 'node:test'
import assert from 'node:assert/strict'
import {make,run} from './bench.mjs'
import {checkpoint} from './fixtures.mjs'
import {Notebook,serialize,unpack,SAVE,PREVIOUS,preferences,PREFS} from '../docs/play/save.js'
import {layout} from '../docs/play/schema.js'

function memory(){
  const map=new Map()
  globalThis.localStorage={
    setItem(k,v){map.set(k,String(v))},getItem(k){return map.get(k)??null},removeItem(k){map.delete(k)}
  }
  return map
}
const now=1775000000000
test('reload is deterministic at all twenty courses and during the carry',()=>{
  for(let stage=0;stage<=20;stage++){
    const sim=checkpoint(stage,'trap',s=>stage===20?s.steps===5:s.wave===1)
    const raw=serialize(sim,now)
    const copy=make()
    assert.deepEqual(unpack(copy,raw),{date:now})
    assert.deepEqual(copy.snapshot(),sim.snapshot())
    assert.ok(raw.length<32768)
    for(const t of [25,120,800,2048]){
      copy.step(t,true);sim.step(t,true)
      assert.deepEqual(copy.snapshot(),sim.snapshot())
    }
    assert.ok(copy.call('validate'))
  }
})
test('bad JSON, digest, game, edition, dates and unsafe words fail without changing live memory',()=>{
  const sim=checkpoint(9),before=sim.snapshot(),raw=serialize(sim,now)
  for(const bad of [null,42,'',raw.slice(0,-6),'[]','{}','null',raw.replace('Brigade','Army'),raw.replace('"edition":1','"edition":2'),serialize(sim,-1),serialize(sim,Number.MAX_SAFE_INTEGER),raw+' '.repeat(32768)]){
    assert.equal(unpack(sim,bad),null)
    assert.deepEqual(sim.snapshot(),before)
  }
  for(const bad of [[],{},new Int32Array(66),before.slice(1),[...before,1],null])assert.equal(sim.restore(bad),false)
  // Valid integrity check, invalid actual state. Recalculate the digest with
  // the export code so this exercises the semantic validator, not just JSON.
  for(const [key,value,offset] of [
    ['version',0],['timer',0],['lane',3],['stage',19],['foe',13],['target',100],['team',0],['team',2],
    ['maximum',-1],['levels',4],['levels',2,89],['ranks',41],['crafted',1,7],['meal',9],['slot',3],
    ['heart',0],['shield',300],['farthest',17],['signal',5],['waiting',22],['tick',9000000],['hp',999999],
    ['presets',2,3],['crumbs',before[layout.crumbs[0]]+1],['assist',2],['auto_lane',7],['remix',2],
    ['seconds',7201],['storm',4],['combo',10000],['played',900000001],['played',-.1],['played',null],
    ['played','0'],['played',NaN],['played',{}],['played',true]
  ]){
    const state=before.slice()
    state[layout[key][0]+(offset||0)]=value
    assert.equal(unpack(sim,serialize({snapshot:()=>state},now)),null,'reject '+key)
    assert.deepEqual(sim.snapshot(),before)
  }
})
test('offline income never advances a fight, caps elapsed, handles clock reversal, and reopens once',()=>{
  const map=memory(),sim=checkpoint(2),book=new Notebook(sim)
  const s=sim.state
  const {timer,hp,wins,stage,played,crumbs}=s
  const rate=sim.stat(9)
  assert.equal(book.away(now,now+59999),null)
  assert.equal(book.away(now,now-99999),null)
  assert.ok(book.write(false,now))
  assert.ok(map.has(SAVE))
  const later=now+101*86400000
  const resumed=make(),newBook=new Notebook(resumed)
  assert.deepEqual(newBook.load(later),{elapsed:101*86400,seconds:3600,amount:60*rate,spice:0,rate,cap:3600})
  assert.equal(resumed.state.crumbs,crumbs+60*rate)
  for(const [key,n] of Object.entries({timer,hp,wins,stage,played}))assert.equal(resumed.state[key],n)
  assert.ok(newBook.write(false,later))
  assert.equal(new Notebook(make()).load(later),null)
  const novice=make()
  assert.equal(novice.call('offline',3600),0)
  assert.equal(novice.state.earned,0)
  assert.equal(resumed.call('offline',-100),0)
  assert.equal(resumed.call('validate'),1)
})
test('the trained pantry doubles the cap, grants spice, and pauses at the identical finale',()=>{
  const g=checkpoint(20)
  for(let i=0;i<10;i++)g.call('respec',i)
  for(let i=50;i<=59;i++)assert.ok(g.call('buy',i))
  const before=g.state.spice,rate=g.stat(9)
  assert.equal(g.stat(10),7200)
  assert.equal(g.call('offline',30000),rate*120)
  assert.equal(g.state.spice,before+24)
  assert.equal(g.state.waiting,20)
  assert.equal(g.state.steps,0)
  assert.ok(g.call('validate'))
})
test('restart and import offer an independent undo slot that survives autosaves and reloads',()=>{
  memory()
  const sim=checkpoint(5),book=new Notebook(sim)
  const old=sim.snapshot()
  book.write()
  assert.equal(book.replace('broken'),false)
  assert.deepEqual(old,sim.snapshot())
  assert.equal(book.replace(null),true)
  assert.equal(sim.state.stage,0)
  sim.step(77)
  book.write();book.write()
  const second=new Notebook(make())
  second.load()
  assert.ok(second.undoAvailable())
  assert.ok(second.restorePrevious())
  assert.deepEqual(second.sim.snapshot(),old)
  const fresh=checkpoint(9)
  assert.ok(second.replace(serialize(fresh,0)))
  assert.deepEqual(second.sim.snapshot(),fresh.snapshot())
  assert.ok(second.restorePrevious())
  assert.deepEqual(second.sim.snapshot(),old)
})
test('corrupted current save falls back to the last intact automatic backup',()=>{
  const map=memory(),sim=checkpoint(8),book=new Notebook(sim)
  book.write(false,now)
  const good=map.get(SAVE)
  sim.call('continue')
  sim.step(51,true)
  book.write(false,now+2000)
  assert.equal(map.get(PREVIOUS),good)
  map.set(SAVE,'truncated')
  const recovered=new Notebook(make())
  recovered.load(now+3000)
  assert.ok(recovered.recovered)
  assert.equal(recovered.sim.state.waiting,8)
  assert.ok(recovered.write(false,now+4000))
  assert.equal(map.get(PREVIOUS),good)
  map.set(SAVE,'broken')
  map.set(PREVIOUS,'also broken')
  const damaged=new Notebook(make())
  damaged.load()
  assert.equal(damaged.damaged,true)
  assert.equal(damaged.saved,false)
})
test('a second tab cannot clobber a newer save',()=>{
  const map=memory(),primary=new Notebook(checkpoint(4))
  primary.write()
  const secondary=new Notebook(make())
  secondary.load()
  primary.sim.step(55)
  primary.write()
  const latest=map.get(SAVE)
  secondary.sim.step(95)
  assert.equal(secondary.write(),false)
  assert.ok(secondary.changed)
  assert.equal(map.get(SAVE),latest)
})
test('no storage and damaged options still allow play and export',()=>{
  const map=memory()
  map.set(PREFS,JSON.stringify({sfx:300,speech:-3,music:'0',contrast:'true',quiet:true}))
  const p=preferences()
  assert.equal(p.sfx,100)
  assert.equal(p.speech,0)
  assert.equal(p.music,55)
  assert.equal(p.contrast,false)
  assert.equal(p.quiet,true)
  globalThis.localStorage={getItem(){throw Error('unavailable')},setItem(){throw Error('full')}}
  const book=new Notebook(make())
  assert.equal(book.load(),null)
  assert.equal(book.write(),false)
  const r=run('idle',{sim:book.sim,until:4})
  assert.equal(r.stage,4)
  const copy=make()
  assert.ok(unpack(copy,serialize(r.sim)))
  assert.equal(copy.state.stage,4)
})
