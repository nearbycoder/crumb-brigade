import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {checkpoint} from './fixtures.mjs'
import {serialize} from '../docs/play/save.js'
import {snap} from './site.mjs'
const worlds=['run','soup','pastry','service','road','home']
const required=async p=>p.evaluate(async()=>Object.keys((await import('./paint.js')).images))
async function seen(p,key){
  await p.waitForFunction(async key=>!!(await import('./paint.js')).images[key],key,{polling:40})
}

export async function budget(qa){
  const phone={width:390,height:844,touch:true,manual:true,connection:{saveData:true},preferences:{master:false,quiet:true}}
  const p=await qa.open(phone)
  try{
    await p.evaluate(()=>window.frame(80,26))
    await p.waitForTimeout(220)
    const names=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name))
    const resources=[...new Set(names.filter(name=>name.startsWith(qa.root)).map(name=>name.slice(qa.root.length)))]
    assert.ok(resources.every(name=>!name.includes('/audio/')&&!name.endsWith('.mp4')),'No audio or footage on entry')
    assert.ok(!resources.some(name=>/(?:bosses|rivals|kit|home|soup|pastry|service|road)\.webp$/.test(name)),resources.join(','))
    const total=resources.concat(['play/index.html']).reduce((a,id)=>a+statSync('docs/'+id).size,0)
    assert.ok(total<2.2*1024*1024,'First play uses '+total+' bytes')
    console.log('✓ First table,',total,'uncompressed bytes across',resources.length+1,'unique resources')
    await snap(p,'cold-pea')
    await p.locator('#dock [data-do=map]').tap()
    await p.locator('.chapter img').evaluateAll(nodes=>Promise.all(nodes.map(img=>img.decode())))
    assert.deepEqual(await p.locator('.chapter img').evaluateAll(nodes=>nodes.map(img=>img.naturalWidth)),Array(5).fill(256))
    await p.locator('.bookHead .close').tap()

    // Delay the art needed by an imported save. First attempt fails, then
    // retry from the player-facing overlay. No time may pass while loading.
    const different=checkpoint(16,'trap',s=>s.wave>1&&!s.rest)
    let request=0
    await p.route('**/art/service.webp',route=>++request===1?route.abort('failed'):route.continue())
    await p.locator('[data-do=pause]').tap()
    await p.locator('[data-go="open:data"]').tap()
    await p.locator('#import').setInputFiles({name:'late.json',mimeType:'application/json',buffer:Buffer.from(serialize(different))})
    await p.locator('[data-go=confirm]').tap()
    await p.locator('#loading button').waitFor()
    const state=await p.evaluate(()=>{window.frame(100,80);return sim.snapshot()})
    assert.deepEqual(state,different.snapshot())
    await p.locator('#loading button').tap()
    await p.locator('#loading').waitFor({state:'hidden'})
    await seen(p,'service')
    assert.equal(request,2)
    assert.ok(!(await required(p)).includes('road'))
    await p.evaluate(()=>window.frame(80,10))
    assert.ok(await p.evaluate(t=>sim.state.played>t,different.state.played))
    await snap(p,'transfer-recovered')
    console.log('✓ Map thumbnails, failed transfer, preserved fight, retry and imported chapter')
  }finally{await p.close()}

  for(const [stage,current,prefetch] of [[0,'run','rivals'],[3,'run','soup'],[8,'soup','pastry'],[13,'pastry','service'],[18,'service','road'],[19,'service','home']]){
    const q=await qa.open({...phone,save:stage?checkpoint(stage):checkpoint(0,'sword',s=>s.wave===3)})
    try{
      await seen(q,prefetch)
      const loaded=await required(q)
      assert.ok(loaded.includes(current))
      if(stage===3)await seen(q,'bosses')
      for(const key of worlds)if(![current,prefetch,...(stage===19?['road']:[])].includes(key))assert.ok(!loaded.includes(key),key+' fetched early at '+stage)
    }finally{await q.close()}
  }
  const g=checkpoint(21)
  g.call('continue')
  const end=await qa.open({...phone,save:g})
  try{
    assert.ok((await required(end)).includes('home'))
    await end.locator('[data-go=resume]').tap()
    await end.locator('[data-go="remix:1"]').tap()
    await end.locator('#loading').waitFor({state:'hidden'})
    for(const id of ['run','bosses','rivals','soup'])await seen(end,id)
    await end.evaluate(()=>window.frame(50,8))
    assert.deepEqual(await end.evaluate(()=>[sim.state.stage,sim.state.remix,sim.call('validate')]),[4,1,1])
    console.log('✓ Save-Data preloads just ahead of each chapter, the ending and a fresh remix')
  }finally{await end.close()}
}
