import {runner} from '../tests/fixtures.mjs'
import {perform,setup} from './camera.mjs'
import {storyboard} from './shot-list.mjs'
import {gallery} from '../docs/gallery.js'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const qa=await runner()
const shots=storyboard()
const only=process.argv.slice(2)
await mkdir('docs/media',{recursive:true})
try{
  for(const {id,scene,frame} of gallery){
    if(only.length&&!only.includes(id))continue
    const s=shots.find(t=>t.name===scene)
    const page=await setup(qa,s.save,{width:1440,height:810,deviceScaleFactor:4/3})
    for(let i=0;i<(s.warm||0);i++)await perform(page,i,{...s,action:null})
    for(let i=0;i<=frame;i++)await perform(page,i,s)
    await page.evaluate(async()=>{
      await document.fonts.ready
      await Promise.all([...document.images].map(i=>i.decode()))
    })
    assert.doesNotMatch(await page.locator('body').innerText(),/undefined|NaN|\bPip\b/)
    await page.screenshot({type:'jpeg',quality:94,path:'docs/media/'+id+'.jpg'})
    console.log('Captured',id)
    await page.close()
  }
  assert.deepEqual(qa.errors,[])
}finally{await qa.close()}
