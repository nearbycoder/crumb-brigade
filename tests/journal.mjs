import assert from 'node:assert/strict'
import {serialize,SAVE,RESTORE} from '../docs/play/save.js'
import {layout} from '../docs/play/schema.js'
import {checkpoint} from './fixtures.mjs'
import {snap} from './site.mjs'
const value=(raw,key)=>JSON.parse(raw).state[layout[key][0]]
const game=p=>p.evaluate(key=>localStorage.getItem(key),SAVE)
const go=(p,cmd)=>p.locator('[data-go="'+cmd+'"]').first().click()
const present=(p,kind)=>p.locator('#panel.'+kind+'[open]').waitFor()
const back=p=>p.keyboard.press('Escape')
const pause=p=>p.locator('[data-do=pause]').click()

export async function journal(qa){
  const first=checkpoint(2)
  const initial=first.state.crumbs,rate=first.stat(9)
  const p=await qa.open({save:serialize(first,Date.now()-4*3600e3),manual:true,preferences:{master:false}})
  const act=cmd=>go(p,cmd)
  try{
    await present(p,'welcome')
    assert.match(await p.locator('.recap').innerText(),/4h 0m away · 1h 0m credited.*60 minutes/)
    await snap(p,'welcome')
    assert.equal(value(await game(p),'crumbs'),initial+rate*60,'offline award committed once')
    await p.reload();await present(p,'welcome')
    assert.equal(await p.locator('.recap').count(),0)
    assert.equal(value(await game(p),'crumbs'),initial+rate*60)
    await act('resume')
    await pause(p);await act('open:data')
    const [file]=await Promise.all([p.waitForEvent('download'),act('export')])
    assert.match(file.suggestedFilename(),/^crumb-brigade-\d{4}-\d\d-\d\d.json$/)
    const stream=await file.createReadStream(),pieces=[]
    for await(const chunk of stream)pieces.push(chunk)
    const exported=Buffer.concat(pieces)
    assert.deepEqual(JSON.parse(exported).state,JSON.parse(await game(p)).state)
    const load=async input=>{
      const [fc]=await Promise.all([p.waitForEvent('filechooser'),act('import')])
      await fc.setFiles({name:'journey.json',mimeType:'application/json',buffer:Buffer.from(input)})
    }
    const unchanged=JSON.parse(await game(p)).state
    await load('!'.repeat(32769))
    assert.match(await p.locator('#pageTip').innerText(),/too large/)
    await load('{"game":"Crumb Brigade"}')
    await act('confirm');await present(p,'data')
    assert.match(await p.locator('#pageTip').innerText(),/Invalid or damaged/)
    assert.deepEqual(JSON.parse(await game(p)).state,unchanged)
    await act('reset');await act('cancel')
    assert.deepEqual(JSON.parse(await game(p)).state,unchanged)
    await act('reset');await act('confirm')
    assert.equal(value(await game(p),'stage'),0)
    const before=await p.evaluate(key=>localStorage.getItem(key),RESTORE)
    assert.deepEqual(JSON.parse(before).state,unchanged,'separate recovery copy')
    await p.reload();await present(p,'welcome')
    await act('resume')
    await pause(p);await act('open:data');await act('restore');await act('confirm')
    assert.deepEqual(JSON.parse(await game(p)).state,unchanged,'recover after reload')
    await pause(p);await act('open:data')
    const different=checkpoint(9)
    await load(serialize(different,Date.now()-5*3600e3))
    await act('confirm')
    assert.deepEqual(JSON.parse(await game(p)).state,different.snapshot(),'import does not mint offline rewards')
    await pause(p);await act('open:data');await load(exported);await act('confirm')
    assert.deepEqual(JSON.parse(await game(p)).state,unchanged)
    await pause(p);await act('open:data');await act('restore');await act('confirm')
    assert.equal(value(await game(p),'stage'),9)
    console.log('✓ Four hours away, one capped award, reload, download, bad input, import, restart, cancellation and undo')
  }finally{await p.close()}
}

export async function visibility(qa){
  const p=await qa.open({save:checkpoint(2),manual:true,preferences:{master:false},shared:true})
  try{
    await go(p,'resume')
    // Simulate the Page Visibility transition and move the wall clock, while
    // leaving Wasm untouched. No background simulation ticks should occur.
    const test=await p.evaluate(()=>{
      window.frame(70,5)
      const snapshot=sim.snapshot()
      const now=Date.now()
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
      window.frame(100,180)
      const stayed=String(snapshot)===String(sim.snapshot())
      const shown=sim.state.played,old=sim.state.crumbs,rate=sim.stat(9)
      delete document.hidden
      const original=Date.now
      Date.now=()=>now+126000
      document.dispatchEvent(new Event('visibilitychange'))
      Date.now=original
      const next=sim.state.crumbs
      window.frame(100,25)
      return {stayed,stillStopped:sim.state.played===shown,awarded:next-old,rate}
    })
    assert.ok(test.stayed&&test.stillStopped)
    assert.equal(test.awarded,Math.floor(126*test.rate/60))
    await present(p,'offline')
    assert.match(await p.locator('.recap').innerText(),/2m away · 2m credited/)
    await go(p,'resume')
    const second=await p.context().newPage()
    await second.goto(qa.root)
    const alternate=checkpoint(12)
    const other=serialize(alternate)
    await second.evaluate(([key,raw])=>localStorage.setItem(key,raw),[SAVE,other])
    await present(p,'conflict')
    await second.close()
    await p.evaluate(()=>window.frame(100,140))
    assert.equal(await game(p),other,'stale tab never wrote')
    await go(p,'reload');await present(p,'welcome')
    assert.equal(value(await game(p),'stage'),12)
    console.log('✓ Page Visibility events, frozen combat, resumable recap and cross-tab save protection')
  }finally{await p.context().close()}
}

export async function recovery(qa){
  const p=await qa.open({save:checkpoint(4),manual:true,preferences:{master:false}})
  try{
    await go(p,'resume')
    await pause(p);await back(p)
    await p.evaluate(key=>localStorage.setItem(key,'damaged'),SAVE)
    await p.reload();await present(p,'welcome')
    assert.match(await p.locator('#panel').innerText(),/last good backup/)
    await go(p,'resume')
    await pause(p)
    assert.equal(value(await game(p),'stage'),4)
    await p.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('Blocked storage')}})})
    await p.reload()
    await p.locator('#loading').waitFor({state:'hidden'})
    await pause(p)
    assert.match(await p.locator('#saveLabel').innerText(),/unavailable/)
    await go(p,'open:data')
    assert.ok(await p.locator('[data-go=export]').isEnabled())
    console.log('✓ Automatic backup recovery and access to export when local storage is blocked')
  }finally{await p.close()}
}
