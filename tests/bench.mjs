// Strategies call the exact same exports as play/. No debug currency, damage or stage skips.
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {Simulation} from '../docs/play/sim.js'
export const module = new WebAssembly.Module(fs.readFileSync(new URL('../docs/play/game.wasm',import.meta.url)))
export function make(){return new Simulation(module)}
const orders={
  sword:[0,1,3,5,2,6,9,8,40,43,80,85,7,4,50,53,51,61],
  trap:[10,20,21,11,13,22,23,27,25,26,70,71,75,72,74,79,50,51,52],
  storm:[30,31,33,35,37,32,34,38,39,70,71,75,73,79,80,82,86,51,52],
  idle:[60,61,62,63,65,64,66,68,69,7,70,71,73,75,79,50,52,53,40,42,44],
  armor:[40,41,42,44,46,48,49,43,45,47,70,71,73,74,76,78,79,50,51],
}
export function shop(sim,style) {
  const s=sim.state
  const first=orders[style]||orders.sword
  const ids=Array.from({length:90},(_,i)=>i)
  const options=[...new Set([...first,...ids.sort((a,b)=>sim.cost(a)-sim.cost(b))])]
  const priorities=style==='idle'?[6,3,7]:style==='trap'?[2,8,1]:style==='armor'?[7,4,1]:style==='storm'?[3,8,6]:[1,8,2]
  for(const dish of priorities) if(!s.crafted[dish-1])sim.call('cook',dish)
  let p=0
  for(const dish of priorities) if(s.crafted[dish-1]&&p<sim.stat(16))sim.call('serve',dish,p++)
  let bought=false
  // Build around up to five favored ranks per act, then spend on the tree.
  const ranks=style==='sword'?[0,3]:style==='armor'?[1,5,2]:[1,4]
  if (s.farthest>0 && (style!=='idle'||s.levels[61])) {
    for (const id of ranks) if(s.ranks[id] < s.farthest && sim.call('rank',id,1)) bought=true
  }
  for (const id of options) {
    if (sim.offer(id)!==0) continue
    if (style==='idle' && s.farthest===1 && !s.levels[61] && id!==60 && id!==61) continue
    if (sim.call('buy',id)) bought=true
  }
  if (style!=='idle') {
    sim.call('option',0,0)
    sim.call('option',1,0)
    sim.call('option',2,0)
  }
  return bought
}
export function run(style='sword',cfg={}) {
  const sim=cfg.sim||make(),s=sim.state
  let t=0,bought=0,firstAuto=0,firstLoot=0,lastStage=-1,firstPat=0
  let shopAt=0
  const marks=[]
  const end=cfg.until??21
  const limit=(cfg.limit??7200)*50
  while(s.stage<end&&t<limit) {
    if(s.stage!==lastStage){
      marks.push([s.stage,Math.round(t/50),s.earned,s.levels.reduce((a,b)=>a+b,0),s.ranks.join('/'),s.faints])
      lastStage=s.stage
      cfg.onStage?.(sim,t)
    }
    if (s.waiting) sim.call('continue')
    if (t>=shopAt || (!bought && s.crumbs>=42)) {
      if(shop(sim,style) && !bought)bought=t
      if(!firstAuto&&s.levels[60])firstAuto=t
      shopAt=t+(cfg.cadence??600)
    }
    if (!firstLoot&&s.earned>0)firstLoot=t
    if (!firstPat&&s.allies>0)firstPat=t
    if ((style!=='idle'||!s.levels[60]||s.stage===20)&&s.rest===0&&!s.recovery) {
      if (s.timer<=32&&s.lane!==s.target)sim.action(1,s.target)
      if(s.burst===100 && s.stage<20 && (!sim.stat(17) || s.signal))sim.action(2)
      if (s.timer<=sim.stat(5))sim.action(0)
    }
    if(cfg.beforeStep)cfg.beforeStep(sim,t)
    sim.step(2)
    t+=2
  }
  return {sim,style,firstLoot:firstLoot/50,firstBuy:bought/50,pat:firstPat/50,watch:firstAuto/50,seconds:t/50,stage:s.stage,earned:s.earned,nodes:s.levels.reduce((a,b)=>a+b,0),faints:s.faints,attacks:s.attacks,auto:s.guards,links:s.links,marks}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  for (const style of Object.keys(orders)){
    const {sim,marks,...result}=run(style)
    if(process.argv.includes('--remixes')&&result.stage===21){
      const times=[]
      for(const choice of [1,2,3]){
        sim.call('continue')
        sim.call('remix',choice)
        const extra=run(style,{sim})
        if(extra.stage!==21||!sim.call('validate'))throw Error(style+' remix '+choice)
        times.push(extra.seconds)
      }
      result.remixSeconds=times
      result.finalRecipes=sim.state.levels.reduce((a,b)=>a+b)
    }
    console.log(result)
    if(process.argv.includes('--full'))console.table(marks)
    if(result.stage!==21)process.exitCode=1
  }
}
