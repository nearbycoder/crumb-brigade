// Observe the real WebAudio graph only from the harness. No testing hooks
// ship on the page. Instrument before user activation to catch the first hit.
import assert from 'node:assert/strict'
import {checkpoint} from './fixtures.mjs'
import {Driver} from './campaign.mjs'
import {snap} from './site.mjs'
export async function sound(qa){
  const p=await qa.open({touch:true,width:390,height:844})
  const tap=selector=>p.locator(selector).first().tap()
  const go=what=>tap('[data-go="'+what+'"]')
  try{
    const initial=await p.evaluate(async()=>{
      const {Sound}=await import('./sound.js')
      const unlock=Sound.prototype.unlock
      Sound.prototype.unlock=function(...args){window.audioProbe=this;return unlock.apply(this,args)}
      const info={started:[],played:0}
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        info.started.push([this.loop,this.buffer.duration])
        return start.apply(this,args)
      }
      window.starts=info.started
      return performance.getEntriesByType('resource').filter(e=>e.name.includes('/audio/')).length
    })
    assert.equal(initial,0,'audio is opt-in at first gesture')
    await p.waitForSelector('#parry.ready')
    await p.waitForTimeout(360)
    await tap('#parry')
    await p.waitForFunction(()=>document.querySelector('#crumbs').textContent==='6')
    await p.waitForFunction(()=>window.audioProbe?.talking&&window.audioProbe?.ctx.state==='running')
    assert.match(await p.locator('#caption').innerText(),/Rusk.*En garde, garden pea!/)
    await snap(p,'first-voice')
    await p.waitForFunction(()=>window.starts.some(([loop])=>loop)&&window.starts.some(([,dt])=>dt<1))
    const sample=await p.evaluate(()=>({started:window.starts,active:window.audioProbe.current}))
    assert.equal(sample.active,'march')
    assert.ok(sample.started.some(([loop,d])=>!loop&&d>1.85&&d<2.2))
    await tap('[data-do=pause]')
    await go('open:options')
    for(const [bus,target] of [['music',.3],['speech',.4],['sfx',.6]]){
      const input=p.locator('[data-volume='+bus+']')
      await input.scrollIntoViewIfNeeded()
      const box=await input.boundingBox()
      await p.touchscreen.tap(box.x+box.width*target,box.y+box.height/2)
      const next=Number(await input.inputValue())
      assert.ok(Math.abs(next-target*100)<=10,bus+' change via touch '+next)
      assert.equal(await p.evaluate(k=>window.audioProbe.settings[k],bus),next)
    }
    await go('voice:pip1')
    await p.waitForFunction(()=>window.audioProbe.talking)
    await p.waitForTimeout(260)
    const duck=await p.evaluate(()=>[window.audioProbe.music.gain.value,window.audioProbe.sfx.gain.value,window.audioProbe.speech.gain.value])
    assert.ok(duck[0]<.14&&duck[1]<.42&&duck[2]>=.29,'voice duck '+duck)
    await snap(p,'volume-voice')
    // Hold the page hidden longer than this line's annotated duration.
    // The caption must resume with the speech instead of expiring offscreen.
    await p.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await p.waitForFunction(()=>audioProbe.ctx.state==='suspended')
    await p.waitForTimeout(2550)
    assert.match(await p.locator('#pageVoice').innerText(),/En garde, garden pea!/)
    assert.ok(await p.locator('#pageVoice').isVisible())
    await p.evaluate(()=>{
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await p.waitForFunction(()=>audioProbe.ctx.state==='running')
    assert.ok(await p.evaluate(()=>audioProbe.talking))
    await p.waitForSelector('#pageVoice',{state:'hidden'})
    assert.equal(await p.evaluate(()=>audioProbe.talking),false)
    await go('voice:pip1')
    await p.waitForFunction(()=>window.audioProbe.talking)
    await go('setting:captions')
    assert.ok(await p.locator('#pageVoice').isHidden())
    await go('setting:master')
    await p.waitForTimeout(180)
    assert.ok(await p.evaluate(()=>window.audioProbe.master.gain.value<.01))
    await go('setting:quiet')
    await go('setting:contrast')
    await go('simopt:3');await go('simopt:4');await go('simopt:5')
    await go('back');await go('back')
    assert.ok(await p.evaluate(()=>['quiet','contrast','muted'].every(c=>document.body.classList.contains(c))))
    await tap('#mute')
    await p.waitForTimeout(220)
    assert.ok(await p.evaluate(()=>window.audioProbe.master.gain.value>.99))
    // The actual platform audio context is suspended and resumed by visibility.
    await p.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await p.waitForFunction(()=>audioProbe.ctx.state==='suspended')
    await p.evaluate(()=>{
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await p.waitForFunction(()=>audioProbe.ctx.state==='running')
    await p.reload();await p.locator('#loading').waitFor({state:'hidden'})
    await go('resume')
    await tap('[data-do=pause]');await go('open:options')
    for(const option of ['setting:master','setting:quiet','setting:contrast','simopt:3','simopt:4','simopt:5'])
      assert.equal(await p.locator('[data-go="'+option+'"]').getAttribute('aria-pressed'),'true',option)
    assert.equal(await p.locator('[data-go="setting:captions"]').getAttribute('aria-pressed'),'false')
    console.log('✓ Gesture unlock, audible sources for score, speech and hits, captions, sliders, ducking, mute, suspend and assist preferences')
  }finally{await p.close()}
}

export async function controller(qa){
  const p=await qa.open({width:1170,height:680,manual:true,pad:true,preferences:{master:false}})
  const d=new Driver(p,'pad')
  try{
    await p.evaluate(()=>window.frame(100,24))
    await d.press('parry')
    assert.equal(await p.evaluate(()=>window.sim.state.perfects),1)
    await d.press('book')
    assert.equal(await p.locator('#panel').getAttribute('class'),'book camp')
    assert.ok(await p.locator('.padFocus').count()===1)
    await d.pad(5) // RB to kitchen
    assert.equal(await p.locator('#panel').getAttribute('class'),'kitchen camp')
    await d.pad(4)
    assert.ok(await p.locator('#panel.book').count())
    await d.menu('branch:1')
    assert.equal(await p.locator('.chooseBranch select').inputValue(),'1')
    await d.press('back')
    await p.evaluate(()=>{pad.axes[1]=-1;window.frame();pad.axes[1]=0;window.frame()})
    assert.equal(await p.evaluate(()=>window.sim.state.lane),0)
    assert.equal(await p.locator('#parry kbd').textContent(),'A')
    await p.evaluate(()=>{pad.connected=false;window.frame()})
    assert.ok(await p.locator('#panel.pause').count())
    assert.match(await p.locator('#pageTip').innerText(),/disconnected/)
    assert.equal(await p.locator('#parry kbd').textContent(),'Space')
    await p.evaluate(()=>{pad.connected=true;window.frame()})
    await d.primary()
    assert.equal(await p.locator('dialog[open]').count(),0)
    await d.press('pause');await d.menu('open:options')
    await d.pad(7)
    const now=await p.evaluate(()=>document.activeElement.dataset.go)
    await d.pad(7)
    assert.notEqual(await p.evaluate(()=>document.activeElement.dataset.go),now)
    await d.press('back');await d.press('back')
    await p.keyboard.press('w')
    assert.equal(await p.locator('#parry kbd').textContent(),'Space')
    console.log('✓ Simulated standard gamepad, shoulder tabs, triggers, analog lane, prompts, disconnect pause, reconnect and keyboard handoff')
  }finally{await p.close()}
}

export async function touch(qa){
  const p=await qa.open({manual:true,touch:true,width:320,height:568,preferences:{master:false},save:checkpoint(0,'sword',s=>s.wins===7)})
  const hit=code=>p.locator('[data-go="'+code+'"]').first().tap()
  try{
    await hit('resume')
    await p.evaluate(()=>window.frame())
    await p.locator('#recipes').tap()
    assert.equal(await p.locator('.preview').textContent(),'Parry power 12 → 18')
    await hit('buy')
    assert.equal(await p.evaluate(()=>window.sim.state.levels[0]),1)
    await p.waitForSelector('#pageVoice')
    const back=p.locator('.bookFoot .return')
    assert.ok(await back.isVisible())
    const visible=await back.evaluate(el=>{
      const r=el.getBoundingClientRect()
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el
    })
    assert.ok(visible)
    await snap(p,'mobile-purchase')
    await hit('refund:0');await hit('confirm')
    assert.equal(await p.evaluate(()=>window.sim.state.crumbs),42)
    await back.tap()
    await p.evaluate(()=>window.frame(100,6))
    await p.locator('[data-do=down]').tap()
    const lane=await p.evaluate(()=>window.sim.state.lane)
    await p.locator('[data-do=up]').tap()
    assert.equal(await p.evaluate(()=>window.sim.state.lane),(lane+2)%3)
    if(qa.browser.browserType().name()==='chromium'){
      const cdp=await qa.browser.contexts().at(-1).newCDPSession(p)
      const fire=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:155,y}]:[]})
      await fire('touchStart',281)
      const start=await p.evaluate(()=>window.sim.state.lane)
      await fire('touchMove',192);await fire('touchEnd')
      assert.equal(await p.evaluate(()=>window.sim.state.lane),(start+2)%3)
      await cdp.detach()
    }
    console.log('✓ Small-screen touch purchase, caption beside return, branch refund and lane controls')
  }finally{await p.close()}
}
