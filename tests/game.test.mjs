import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {make,run,module} from './bench.mjs'
import {checkpoint} from './fixtures.mjs'
import {branch,node,layout,rank,dish,size} from '../docs/play/schema.js'
import {hazards,warnings,story} from '../docs/play/tale.js'

test('freestanding Wasm, deployed guide and browser match the Blood catalogue',()=>{
  const game=make()
  assert.deepEqual(WebAssembly.Module.imports(module),[])
  assert.equal(game.w.game_size(),size*4)
  assert.equal(game.call('validate'),1)
  assert.equal(node.length,90)
  assert.equal(branch.length,9)
  assert.equal(rank.length,6)
  assert.equal(dish.length,8)
  assert.equal(new Set(node.map(v=>v[0])).size,node.length)
  const guide=JSON.parse(readFileSync('docs/upgrades.json'))
  assert.deepEqual(guide,{title:'Crumb Brigade',upgrades:node.map(([name,description],id)=>({id,name,description,branch:branch[Math.floor(id/10)][0]}))})
  const source=[...readFileSync('src/sim/book.blood','utf8').matchAll(/^\/\/ @node (.+)$/gm)]
  assert.deepEqual(source.map(m=>m[1].split(' | ')),node)
  for(let i=0;i<90;i++){
    assert.ok(game.cost(i)>0&&game.need(i)<=20)
    assert.equal(game.parent(i),i%10===0?-1:i%10===1?i-1:i-2)
    assert.equal(game.call('buy',i),0)
  }
})
test('the first pea waits for a human, timed catches beat holds, and the early-game targets are met',()=>{
  const sim=make(),s=sim.state
  sim.step(3000)
  assert.equal(s.timer,6)
  assert.equal(sim.stat(15),1)
  assert.equal(s.heart,100)
  assert.equal(s.earned,0)
  assert.equal(sim.action(0),1)
  assert.equal(s.perfects,1)
  assert.equal(s.earned,6)
  assert.equal(s.wins,1)
  assert.equal(sim.action(0),0)
  sim.step(104,true)
  assert.equal(s.wins,2)
  assert.equal(s.perfects,1)
  const r=run('idle',{until:4})
  assert.ok(r.firstLoot<3)
  assert.ok(r.firstBuy>=15&&r.firstBuy<=40)
  assert.ok(r.pat<=35)
  assert.ok(r.watch<=120)
  assert.ok(r.auto>0)
})
test('missed timing never gives a free hit and one-handed assists work independently',()=>{
  const sim=make(),s=sim.state
  assert.equal(sim.action(0),0)
  assert.equal(s.whiffs,1)
  assert.equal(s.hp,s.maximum)
  sim.call('option',4,1)
  sim.step(10)
  assert.equal(s.tick,5)
  const w=sim.stat(4)
  sim.call('option',3,1)
  assert.equal(sim.stat(4),w+12)
  assert.equal(sim.action(1,0),1)
  sim.step(240)
  assert.equal(s.lane,0)
  sim.call('option',5,1)
  sim.step(4,true)
  assert.equal(s.lane,1)
  assert.equal(s.wins,1)
})
test('boss warnings match the four courses, can be interrupted and expose the boss',()=>{
  assert.deepEqual(hazards.slice(1),['Triple damage','Drains 35 rally','Heals the rival','Strips your shield'])
  for(const stage of [4,9,14,19]){
    const sim=checkpoint(stage,'sword',s=>s.foe>=9&&s.signal&&s.rest===0)
    const s=sim.state
    assert.equal(s.signal,Math.floor(stage/5)+1)
    assert.ok(hazards[s.signal]&&warnings[s.signal])
    const previous=s.interrupts
    for(let i=0;i<3;i++)sim.call('option',i,0)
    // Isolate the incoming attack from the damage of the active party.
    const hp=s.hp
    while(s.timer>sim.stat(5)&&!s.rest)sim.step(1)
    if(s.rest){assert.ok(hp<s.maximum);continue}
    sim.action(1,s.target)
    assert.ok(sim.action(0))
    assert.equal(s.interrupts,previous+1)
    assert.ok(s.stagger>=100)
  }
})
test('crew order, dishes, watch preferences and three loadouts round-trip through the ABI',()=>{
  const sim=checkpoint(21),s=sim.state
  for(let i=1;i<=8;i++){
    if(!s.crafted[i-1])assert.ok(sim.call('cook',i))
    assert.equal(sim.call('cook',i),0)
  }
  const records=[]
  for(let j=0;j<3;j++){
    assert.ok(sim.call('position',j+1,0))
    assert.ok(sim.call('serve',j+1,0))
    assert.ok(sim.call('serve',j+4,1))
    sim.call('option',j,1)
    const key=()=>[...s.team,s.meal,s.side,s.auto_guard,s.auto_lane,s.auto_burst]
    records.push([key,key()])
    assert.ok(sim.call('preset',j,1))
  }
  records.forEach(([key,expected],j)=>{
    assert.ok(sim.call('preset',j,0))
    assert.deepEqual(key(),expected)
    assert.equal(sim.call('validate'),1)
  })
  const old=s.meal
  sim.call('serve',s.side,0)
  assert.equal(s.side,old)
  assert.notEqual(s.meal,s.side)
  assert.equal(sim.call('position',4,0),0)
  assert.equal(sim.call('serve',13,0),0)
})
test('the leader adds a different rally and Quick Pickle reverses the choice',()=>{
  for(const lead of [1,2,3]){
    const sim=checkpoint(12,'sword',s=>s.burst===100&&!s.rest)
    for(const i of [0,1])sim.call('serve',0,i)
    sim.call('position',lead,0)
    assert.equal(sim.stat(20),lead)
    assert.ok(sim.action(2))
    const s=sim.state
    if(lead===1)assert.ok(s.butter===200&&s.beat<=5)
    if(lead===2)assert.equal(s.jam,200)
    if(lead===3)assert.equal(s.storm,3)
    if(!s.crafted[5])sim.call('cook',6)
    sim.call('serve',6,0)
    assert.equal(sim.stat(20),s.team[2])
    assert.equal(sim.stat(21),1)
  }
})
test('the walk home cannot be auto-cleared and missed steps can be retried',()=>{
  const sim=checkpoint(20,'idle'),s=sim.state
  assert.equal(s.waiting,20)
  assert.ok(sim.call('continue'))
  sim.step(1000)
  assert.equal(s.steps,0)
  sim.call('option',5,1)
  sim.step(180,true)
  assert.ok(s.steps>0)
  sim.step(1800,true)
  assert.equal(s.stage,21)
  assert.equal(s.delivery,1)
  assert.equal(s.waiting,21)
  sim.step(3000,true)
  assert.equal(s.delivery,1)
  assert.equal(sim.call('continue'),1)
  assert.equal(s.waiting,22)
  assert.equal(sim.call('continue'),0)
  assert.ok(sim.call('remix',0))
  assert.equal(s.stage,0)
  assert.equal(s.allies,3)
  assert.ok(sim.call('validate'))
  assert.ok(sim.call('remix',4))
  assert.ok(sim.call('validate'))
})
for(const style of ['sword','trap','storm','armor','idle'])test('full campaign and every remix · '+style,()=>{
  let last=-1
  const visited=new Set(),notes=new Set()
  const inspect=(g,t)=>{
    if(g.state.stage!==last)last=g.state.stage
    if(!(t%50))assert.equal(g.call('validate'),1,'unsafe autosave at '+last+' / '+t)
  }
  const r=run(style,{limit:2500,beforeStep:inspect,onStage:g=>{
    visited.add(g.state.stage)
    if(g.state.waiting)notes.add(g.state.waiting)
  }})
  const sim=r.sim,s=sim.state
  assert.equal(r.stage,21)
  assert.equal(visited.size,21)
  assert.deepEqual([...notes],Object.keys(story).map(Number))
  assert.equal(s.ended,1)
  assert.ok(r.nodes>40&&r.links>25)
  assert.ok(r.seconds>400&&r.seconds<2250)
  if(style==='idle')assert.ok(r.auto>300)
  for(const choice of [1,2,3]){
    const previous=sim.stat(0)
    assert.equal(sim.call('continue'),1)
    assert.equal(sim.call('remix',choice),1)
    assert.equal(s.stage,4)
    assert.equal(sim.stat(19),12+2*choice)
    const harder=run(style,{sim,limit:1400,beforeStep:inspect})
    assert.equal(harder.stage,21,'remix '+choice)
    assert.equal(s.waiting,23)
    assert.ok(s.trophies[choice-1])
    assert.equal(s.souvenir,choice)
    assert.ok(sim.stat(0)>=previous)
    assert.equal(sim.call('validate'),1)
  }
  assert.equal(s.delivery,4)
  assert.ok(s.levels.every(v=>v===1),'all 90 recipes purchased through game actions')
  assert.equal(sim.call('buy',5),0)
  assert.ok(s.crumbs>0)
  for(let i=0;i<10;i++){
    const quoted=sim.call('refund',i),before=s.crumbs
    assert.equal(sim.call('respec',i),quoted)
    assert.equal(s.crumbs,before+quoted)
    assert.equal(sim.call('respec',i),0)
    assert.equal(sim.call('validate'),1)
  }
  assert.equal(s.crumbs,s.earned)
  for(let i=0;i<90;i++){
    const before=sim.snapshot(),diff=sim.call('preview',i,0)
    assert.deepEqual(sim.snapshot(),before,'preview is pure')
    assert.ok(sim.call('buy',i))
    assert.equal(diff,sim.stat(0))
  }
  assert.ok(s.levels.every(Boolean))
})
test('a fork can be completed from either side, and a refunded parent relocks both',()=>{
  const sim=checkpoint(19)
  for(let j=0;j<10;j++)sim.call('respec',j)
  for(let b=0;b<9;b++){
    for(const side of [1,2]){
      for(const i of [0,side,side+2,side+4,side+6,9])assert.ok(sim.call('buy',b*10+i))
      assert.ok(sim.call('validate'))
      assert.ok(sim.call('respec',b))
      assert.equal(sim.offer(b*10+side),3)
      assert.equal(sim.offer(b*10+9),3)
    }
  }
})
test('rank batches use exact marginal prices. Full refunds and the 40 rank cap apply to all six',()=>{
  const {sim}=run('sword')
  sim.call('remix',3)
  run('sword',{sim})
  for(let j=0;j<10;j++)sim.call('respec',j)
  for(let i=0;i<6;i++){
    const start=sim.state.crumbs
    for(const count of [5,1,40]){
      const before=sim.snapshot()
      const [price,qty,after]=[0,1,2].map(f=>sim.call('quote',i,count,f))
      assert.deepEqual(sim.snapshot(),before)
      assert.equal(sim.call('rank',i,count),qty)
      assert.equal(before[layout.crumbs[0]]-sim.state.crumbs,price)
      assert.equal(sim.stat([0,1,2,6,7,11][i]),after)
    }
    assert.equal(sim.state.ranks[i],40)
    assert.equal(sim.call('rank_price',i),0)
    assert.equal(sim.call('rank',i,1),0)
    sim.call('respec',9)
    assert.equal(sim.state.crumbs,start)
  }
})
