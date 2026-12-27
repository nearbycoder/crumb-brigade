// Isolated A/B checks. Reachability is tested separately with uninterrupted
// campaigns in game.test.mjs. Both variants here start at the same real fight,
// buy the prerequisites through game_buy, then face the same controlled turn.
// Only the test harness writes these transient turn conditions into memory.
import test from 'node:test'
import assert from 'node:assert/strict'
import {node,layout} from '../docs/play/schema.js'
import {make} from './bench.mjs'
import {checkpoint} from './fixtures.mjs'

function base(stage){
  const g=checkpoint(stage,'sword',s=>stage===19?s.foe===12:s.wave===1&&!s.rest)
  for(let i=0;i<10;i++)g.call('respec',i)
  g.call('serve',0,0);g.call('serve',0,1)
  for(let i=0;i<3;i++)g.call('option',i,0)
  return g.snapshot()
}
const cloche=base(19),early=base(18)
function patch(g,values){
  for(const [key,value] of Object.entries(values)){
    const [at,n]=layout[key]
    if(n===1)g.words[at]=value
    else g.words.set(value,at)
  }
}
function learn(g,id){
  if(id<0||g.state.levels[id])return
  learn(g,g.parent(id))
  assert.ok(g.call('buy',id),'buy '+id)
}
const plainTurn={tick:11,timer:15,signal:0,stagger:0,rest:0,recovery:0,lane:1,target:1,slot:0,beat:51,
  heart:55,shield:0,minions:0,dash:0,shift:0,cooldown:0,burst:0,jam:0,butter:0,sneeze:0,storm:0,
  fire:0,pepper_cycle:0,echo:0,echo_power:0,team:[1,2,3],attacks:3,guards:0,charge:0,ward:0}
const probe=(id,setup,act,metric,expect='more',prereqs=[])=>{
  test(String(id).padStart(2,'0')+' · '+node[id][0],()=>{
    const values=[false,true].map(enabled=>{
      const g=make(),s=g.state
      assert.ok(g.restore(id===29?early:cloche))
      learn(g,g.parent(id))
      for(const p of prereqs)learn(g,p)
      // Apply one-time unlocks before measuring capacity or first-use effects.
      patch(g,{...plainTurn,...setup})
      if(enabled)assert.ok(g.call('buy',id))
      assert.equal(g.call('validate'),1,'valid controlled input')
      const before={hp:s.hp,earned:s.earned,spice:s.spice}
      act(g,s)
      const v=metric(g,s,before)
      assert.equal(g.call('validate'),1,'valid controlled result')
      return v
    })
    const [a,b]=values
    const note=`expected ${expect}, got ${a} → ${b}`
    if(expect==='more')assert.ok(b>a,note)
    else if(expect==='less')assert.ok(b<a,note)
    else if(Array.isArray(expect))assert.deepEqual(values,expect)
    else assert.equal(b-a,expect,note)
  })
}
const nothing=()=>{},parry=g=>g.action(0),next=g=>g.step(),rally=g=>g.action(2)
const stat=i=>g=>g.stat(i)
const key=k=>(g,s)=>s[k]
const damage=(g,s,b)=>b.hp-s.hp,paid=(g,s,b)=>s.earned-b.earned,salted=(g,s,b)=>s.spice-b.spice
const crew=slot=>({slot,beat:1})
const miss={timer:1},auto={timer:2},perfect={timer:4},warning={timer:4,signal:4},bell={burst:100}

probe(0,{},parry,damage,6)
probe(1,perfect,parry,damage,28)
probe(2,{},nothing,stat(4),4)
probe(3,{attacks:2},parry,damage,56)
probe(4,{target:0},parry,key('attacks'),1)
probe(5,{},parry,damage)
probe(6,{dash:20},parry,damage)
probe(7,warning,parry,damage)
probe(8,{dash:20},parry,key('echo'),20)
probe(9,{hp:1500},parry,damage)

probe(10,crew(0),next,key('butter'),100)
probe(11,{butter:80},nothing,stat(4),6)
probe(12,{...crew(0),target:0},next,paid,60)
probe(13,{...crew(0),jam:50},next,damage)
probe(14,{...crew(0),lane:0},next,key('shield'),5)
probe(15,{butter:80},parry,key('fire'),150)
probe(16,{},g=>g.action(1,0),key('butter'),100)
probe(17,{fire:51},next,damage,22)
probe(18,{...crew(2),team:[3,2,1]},next,key('heart'),5)
probe(19,crew(0),next,damage,44)

probe(20,crew(1),next,key('jam'),100)
probe(21,{...crew(1),butter:70},next,damage,132)
probe(22,crew(1),next,key('heart'),4)
probe(23,{...crew(1),butter:70},next,key('burst'),14)
probe(24,{...miss,jam:57},next,key('heart'))
probe(25,{...perfect,jam:50},parry,damage,88)
probe(26,{hp:1,jam:40},parry,salted,1)
probe(27,{...crew(1),butter:70},next,key('echo_power'),88)
probe(28,crew(1),next,key('shield'),12)
probe(29,{hp:0,rest:1},next,key('jam'),180)

probe(30,crew(2),next,key('sneeze'),100)
probe(31,{sneeze:60},parry,damage,132)
probe(32,{sneeze:60},nothing,stat(5),5)
probe(33,{sneeze:60},parry,key('burst'),20)
probe(34,{...crew(2),lane:2},next,damage,44)
probe(35,{sneeze:60},parry,key('sneeze'),75)
probe(36,{...crew(2),fire:40},next,damage,88)
probe(37,{sneeze:60},parry,damage,132)
probe(38,{...crew(2),jam:50},next,damage,88)
probe(39,{...crew(2),pepper_cycle:2},next,damage,176)

probe(40,{},nothing,stat(3),20)
probe(41,{},nothing,stat(2),35)
probe(42,{...miss,shield:8},next,key('minions'),1)
probe(43,perfect,parry,key('shield'),8)
probe(44,{minions:4,tick:99},next,damage,44)
probe(45,{tick:249},next,key('shield'),8)
probe(46,{},nothing,stat(11),2)
probe(47,{...miss,heart:1},next,key('recovery'),'less')
probe(48,{},nothing,key('minions'),2)
probe(49,{minions:2,tick:49},next,damage)

probe(50,{},nothing,stat(6),25)
probe(51,{},parry,paid,25)
probe(52,{hp:1,wins:3},parry,salted,2)
probe(53,{attacks:12},parry,paid)
probe(54,{},nothing,stat(9))
probe(55,{},nothing,stat(6),15)
probe(56,{},nothing,stat(10),3600)
probe(57,warning,parry,paid)
probe(58,{hp:1},parry,paid)
probe(59,{},g=>g.call('offline',3600),salted,12)

probe(60,auto,next,key('guards'),1)
probe(61,{timer:23,target:0},next,key('lane'),[1,0])
probe(62,auto,next,damage)
probe(63,{...auto,signal:4},next,key('interrupts'),1)
probe(64,{...auto,guards:4},next,key('perfects'),1)
probe(65,bell,next,key('charge'),1)
probe(66,auto,next,key('burst'),7)
probe(67,bell,next,key('burst'),[0,100])
probe(68,{...auto,guards:2},next,key('echo_power'),50)
probe(69,auto,next,key('heart'),3)

probe(70,{},nothing,stat(1),4)
probe(71,crew(0),next,key('beat'),-7)
probe(72,crew(0),next,damage,24)
probe(73,crew(1),next,key('burst'),10)
probe(74,crew(2),next,key('shield'),6)
probe(75,{},nothing,stat(1),12)
probe(76,crew(1),next,damage)
probe(77,crew(2),next,salted,1)
probe(78,{...crew(2),shield:5},next,key('heart'),12)
probe(79,crew(2),next,key('beat'),-8)

probe(80,bell,rally,damage)
probe(81,warning,nothing,stat(5),3)
probe(82,{},nothing,key('burst'),50)
probe(83,warning,parry,key('heart'),12)
probe(84,bell,rally,key('fire'),200)
probe(85,warning,parry,key('burst'),25)
probe(86,{...bell,charge:1},rally,key('echo_power'),100)
probe(87,warning,parry,key('stagger'),150)
probe(88,bell,g=>{g.call('serve',1,0);rally(g)},damage,88)
probe(89,bell,rally,salted,1)
