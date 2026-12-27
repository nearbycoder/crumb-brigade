// Spend a real postgame purse through the touch UI, including every node.
// This complements isolated effect tests with the actual purchase path.
import assert from 'node:assert/strict'
import {runner} from './fixtures.mjs'
import {run} from './bench.mjs'
import {node,branch,dish} from '../docs/play/schema.js'
import {snap} from './site.mjs'

const {sim}=run('sword')
for(const choice of [1,2,3]){
  sim.call('continue')
  sim.call('remix',choice)
  run('sword',{sim})
}
sim.call('continue')
for(let i=0;i<=9;i++)sim.call('respec',i)
assert.equal(sim.call('validate'),1)
assert.equal(sim.state.crumbs,sim.state.earned)

const qa=await runner(process.env.ENGINE||'chromium')
const problems=[]
const screens=[[568,320],[320,568],[667,375],[360,640],[390,844],[820,1180],[1024,768],[844,390],[375,667]]
try{
  const p=await qa.open({width:568,height:320,manual:true,touch:true,save:sim,preferences:{master:false,quiet:true}})
  const act=code=>p.locator(`[data-go="${code}"]`).filter({visible:true}).first()
  const hit=async code=>{
    const control=act(code)
    assert.ok(await control.isEnabled(),code+' enabled')
    await control.tap()
  }
  const verify=async (name,el)=>{
    const problem=await el.evaluate(element=>{
      const wrap=element.closest('.paper').getBoundingClientRect()
      const box=element.getBoundingClientRect()
      const who=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)
      if(!element.contains(who))return 'covered by '+who?.tagName
      if(box.bottom>wrap.bottom+1 || box.top<wrap.top-1)return 'clipped by '+Math.ceil(box.bottom-wrap.bottom)
      if(element.scrollWidth>element.clientWidth+2)return 'overflow by '+(element.scrollWidth-element.clientWidth)
      return ''
    })
    if(problem){
      await snap(p,'pantry-'+name)
      problems.push([name,problem,p.viewportSize()])
    }
  }
  await hit('resume')
  await hit('open:book')
  let remaining=sim.state.crumbs
  for(const [path,[name]] of branch.entries()){
    const [width,height]=screens[path]
    await p.setViewportSize({width,height})
    await p.locator('[data-choose=branch]').selectOption(String(path))
    for(let q=0;q<10;q++){
      const id=path*10+q
      await hit('node:'+id)
      assert.equal(await p.locator('.detail h2').textContent(),node[id][0])
      assert.equal(await p.locator('.detail p').textContent(),node[id][1])
      assert.equal(await p.locator('#need').textContent(),'Ready to learn')
      const cost=sim.cost(id)
      const quote=await act('buy').locator('.cost').textContent()
      assert.equal(parseInt(quote.replaceAll(',',''),10),cost)
      await verify('node-'+id,act('buy'))
      await hit('buy')
      remaining-=cost
      assert.deepEqual(await p.evaluate(id=>[sim.state.levels[id],sim.state.crumbs,sim.call('validate')],id),[1,remaining,1])
    }
    console.log('✓',name,width+'×'+height)
  }
  assert.equal(await act('suggest').innerText(),'View training')
  await hit('suggest')
  await hit('batch:5');await hit('rank:2')
  assert.equal(await p.evaluate(()=>sim.state.ranks[2]),5)
  await hit('batch:40');await hit('rank:2')
  assert.equal(await p.evaluate(()=>sim.state.ranks[2]),40)
  await hit('refund:9');await hit('confirm')
  assert.equal(await p.evaluate(()=>sim.state.crumbs),remaining)
  await hit('open:kitchen')
  for(let i=1;i<=dish.length;i++){
    const [width,height]=screens[(i-1)%4]
    await p.setViewportSize({width,height})
    await hit('dish:'+i)
    assert.equal(await p.locator('.detail h2').innerText(),dish[i-1][0])
    if(await act('cook').count()){
      await verify('cook-'+i,act('cook'))
      await hit('cook')
    }
    const slot=(i-1)%2
    await verify('serve-'+i,act('serve:'+slot))
    if(await act('serve:'+slot).innerText()!=='Clear '+(slot?'side':'main'))await hit('serve:'+slot)
    assert.equal(await p.evaluate(slot=>slot?sim.state.side:sim.state.meal,slot),i)
  }
  await p.setViewportSize({width:320,height:568})
  await hit('open:party')
  for(let i=0;i<3;i++){
    await hit('preset:'+i)
    await hit('member:1');await hit('move:'+i)
    await hit('record')
    await verify('set-'+i,act('equip'))
    const preview=await p.locator('.stored').innerText()
    assert.match(preview,/Stale Pudding \/ High Tea/)
    assert.match(preview,/Captain Pat/)
  }
  await snap(p,'stored-orders')
  for(let i=0;i<3;i++){
    await hit('preset:'+i)
    await hit('equip')
    assert.equal(await p.evaluate(()=>sim.state.team.indexOf(1)),i)
  }
  assert.ok(await p.evaluate(()=>sim.call('validate')))
  console.log('✓ All recipes, training batches, eight dishes and three stored formations with touch input')
  if(problems.length)console.log(problems)
  assert.equal(problems.length,0)
  assert.deepEqual(qa.errors,[])
}finally{await qa.close()}
