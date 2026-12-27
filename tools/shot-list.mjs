// Source edit decision list. Time units are captured frames at 30 frames/s.
// Save points are all earned by the same Wasm used by the page.
import {checkpoint} from '../tests/fixtures.mjs'
import assert from 'node:assert/strict'

const boss=(i,style)=>checkpoint(i,style,s=>s.foe>=9&&s.rest===0)
const first=(n)=>checkpoint(0,'sword',s=>s.wins===n)
const kitchen=()=>{
  const g=checkpoint(11,'sword',s=>s.wave===1&&!s.rest)
  assert.ok(!g.state.crafted[2]&&g.state.spice>=g.recipe(3))
  return g
}
function links(stage,style){
  const g=boss(stage,style)
  for(let i=0;i<10;i++)g.call('respec',i)
  const recipe=stage===4?[10,20,21]:[30,31,33,35,70,71]
  for(const id of recipe)assert.ok(g.call('buy',id))
  if(stage===9)g.call('position',3,g.state.slot)
  assert.ok(g.call('validate'))
  return g
}
function upgraded(){
 const g=first(7)
 assert.ok(g.call('buy',0))
 return g
}
function chair(){
  const g=checkpoint(16,'sword',s=>s.wave===3&&!s.rest)
  g.call('respec',3)
  g.call('respec',2)
  return g
}

const keys=items=>async(page,i)=>{if(items[i])await page.keyboard.press(items[i])}
const settings={width:1440,height:810,deviceScaleFactor:4/3}
const full={width:1920,height:1080,deviceScaleFactor:1}
export function storyboard(){
  const list=[
    {name:'appetizer',frames:99,probe:[0,28,50,58,89],options:full},
    {name:'pea',frames:144,source:'press/gameplay.mp4',sound:'press/gameplay.json'},
    {name:'swap',frames:78,save:first(5),warm:17,probe:[0,35,48,57]},
    {name:'learn',frames:102,save:first(7),warm:18,action:keys({7:'b',71:'Enter'}),probe:[3,17,59,75,98]},
    {name:'upgrade',frames:42,save:upgraded(),warm:40,probe:[0,21,32]},
    {name:'butter',frames:93,save:checkpoint(1),action:keys({48:'Enter'}),probe:[12,44,57,78,92]},
    {name:'jam',frames:75,save:links(4,'trap'),probe:[0,17,34,49,61]},
    {name:'pepper',frames:114,save:links(9,'storm'),probe:[9,38,56,66,88,109]},
    {name:'watch',frames:69,save:checkpoint(11,'idle',s=>s.wave===2&&!s.rest),auto:false,probe:[2,16,36,55]},
    {name:'kitchen',frames:102,save:kitchen(),action:async(p,i)=>{
      if(i===3)await p.keyboard.press('k')
      if(i===33)await p.locator('[data-go="dish:3"]').focus()
      if(i===37)await p.keyboard.press('Enter')
      if(i===69)await p.locator('[data-go="cook"]').focus()
      if(i===73)await p.keyboard.press('Enter')
    },probe:[2,22,49,87]},
    {name:'soup',frames:60,save:boss(9,'trap'),warm:20,probe:[0,14,26,48]},
    {name:'pastry',frames:66,save:boss(14,'armor'),warm:3,action:keys({24:'r'}),probe:[0,22,30,57]},
    {name:'chair',frames:111,save:chair(),auto:false,probe:[0,33,63,89],options:full},
    {name:'cloche',frames:120,save:boss(19,'armor'),probe:[3,26,57,83,105]},
    {name:'title',frames:165,save:checkpoint(20,'trap',s=>s.steps===1),probe:[5,39,87,124,150],options:full}
  ]
  let start=0
  for(const shot of list){
    shot.start=start
    shot.options??=settings
    start+=shot.frames
  }
  assert.equal(start,30*48)
  return list
}
