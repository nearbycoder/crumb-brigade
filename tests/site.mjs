import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {gallery} from '../docs/gallery.js'
import {crew} from '../docs/play/tale.js'
import {cues} from '../docs/play/captions.js'

const sizes=[[1920,1080],[1440,900],[1180,820],[1024,768],[820,1180],[768,1024],[844,390],[667,375],[568,320],[430,932],[390,844],[360,640],[320,568]]
export async function checkLayout(page,name){
  await page.evaluate(()=>document.fonts.ready)
  const problems=await page.evaluate(()=>{
    const issues=[]
    if(document.documentElement.scrollWidth>innerWidth+1)issues.push('document overflow')
    const modal=document.querySelector('dialog[open]')
    const bounds=modal?.getBoundingClientRect()
    if(bounds&&(bounds.left<0||bounds.right>innerWidth+1||bounds.bottom>innerHeight+1||bounds.top<0))issues.push('modal out of bounds')
    for(const node of (modal||document).querySelectorAll('button,a,input[type=range],select,video,.sceneName,h2,.tagline')){
      if(!node.getClientRects().length)continue
      const box=node.getBoundingClientRect()
      if(box.right>innerWidth+1||box.left< -1)issues.push(node.outerHTML.slice(0,90)+' outside width')
      if(node.matches('button,a,h2')&&node.scrollWidth>node.clientWidth+3&&node.clientWidth&&!node.closest('.line,.tool'))issues.push(node.outerHTML.slice(0,90)+' clipped label')
    }
    return issues
  })
  assert.deepEqual(problems,[],name+' '+JSON.stringify(problems))
}
export async function snap(page,name){
  if(!process.env.SNAPS)return
  const path='.work/screens/'+(process.env.ENGINE||'chromium')+'/'
  await mkdir(path,{recursive:true})
  await page.screenshot({path:path+name+'.png'})
}
export async function site(qa){
  const p=await qa.open({home:true,touch:true,width:390,height:844})
  try{
    await p.emulateMedia({reducedMotion:'reduce'})
    assert.equal(await p.locator('h1 img').getAttribute('alt'),'Crumb Brigade')
    const links=await p.locator('.hero a, footer a').evaluateAll(els=>els.map(a=>a.href))
    assert.deepEqual(links,[qa.root+'play/','https://github.com/nearbycoder/crumb-brigade','https://buymeacoffee.com/nearbycoder'])
    const tap=async s=>p.locator(s).first().tap()
    const key=k=>p.keyboard.press(k)
    for(const [width,height] of sizes){
      await p.setViewportSize({width,height})
      await checkLayout(p,'homepage '+width)
      if(height>width||width>=1100||height<=550){
        const box=await p.locator('.hero .choices').boundingBox()
        assert.ok(box.y+box.height<=height,'Play visible '+width+'×'+height)
      }
      await snap(p,'site-'+width)
    }
    await tap('[data-menu]')
    await checkLayout(p,'menu')
    await tap('[data-food=pea]')
    assert.match(await p.locator('#ticket').innerText(),/throne/)
    await snap(p,'site-order')
    await key('Escape')
    await tap('[data-zoom]')
    await checkLayout(p,'gallery')
    const shot=p.locator('#viewer img')
    for(let k=0;k<gallery.length;k++){
      const item=gallery[(k+3)%gallery.length]
      await shot.evaluate(e=>e.decode())
      assert.equal(await shot.getAttribute('alt'),item.alt)
      assert.equal(await shot.evaluate(e=>e.naturalWidth),1920)
      if(k<3)await key('ArrowRight')
      else await tap('#viewer [data-slide="1"]')
    }
    await tap('#viewer .close')
    for(const [i,[name,id]] of crew.entries()){
      await tap('[data-actor="'+i+'"]')
      await p.waitForFunction(()=>document.querySelector('#castAudio').currentTime>.05)
      assert.equal(await p.locator('#quote').innerText(),'“'+cues[id+'0'][1]+'”')
      assert.equal(await p.locator('#sample').getAttribute('aria-label'),'Stop '+name+'’s voice')
      await tap('#sample')
      assert.ok(await p.evaluate(()=>document.querySelector('#castAudio').paused))
    }
    await p.waitForSelector('.sprite canvas')
    assert.equal(await p.locator('.sprite canvas').count(),4)
    await snap(p,'site-crew')
    for(const [input,needle] of [['pad','D-pad'],['key','Space'],['touch','Tap or hold Parry']]){
      await tap('[data-input='+input+']')
      assert.ok((await p.locator('#controlList').innerText()).includes(needle))
      await checkLayout(p,'controls '+input)
    }
    await tap('footer [data-credits]')
    await checkLayout(p,'credits')
    await tap('#credits .close')
    await p.setViewportSize({width:390,height:844})
    await tap('[data-menu]')
    for(const food of ['toast','jam','butter','pea'])await tap('[data-food='+food+']')
    await checkLayout(p,'secret order')
    await p.locator('#royalArt').evaluate(i=>i.decode())
    await snap(p,'site-secret')
    await tap('#order a')
    await p.locator('#loading').waitFor({state:'hidden'})
    assert.equal(p.url(),qa.root+'play/#royal-pea')
    assert.ok(await p.locator('#parry').isVisible())
    console.log('✓ Homepage, '+sizes.length+' sizes, all eight stills, four playable voices, controls, credits and hidden order')
  }finally{await p.close()}
}

export async function video(qa){
  const p=await qa.open({home:true,width:1366,height:768})
  try{
    const film=p.locator('#film')
    const wait=t=>p.waitForFunction(time=>{
      const v=document.querySelector('#film')
      return v.error||(!v.seeking&&v.currentTime>time&&v.readyState>=2)
    },t,{timeout:24000})
    await p.locator('.hero [data-watch]').click()
    await wait(.4)
    const state=await film.evaluate(v=>[v.videoWidth,v.videoHeight,v.duration,v.paused,v.muted,v.error?.message||null])
    assert.deepEqual(state,[1280,720,48,false,false,null])
    await checkLayout(p,'video')
    await p.waitForFunction(()=>document.querySelector('#film').textTracks[0]?.cues?.length===24)
    assert.equal(await film.evaluate(v=>v.textTracks[0].mode),'showing')
    for(const mode of ['disabled','showing']){
      await p.locator('#cc').click()
      assert.equal(await film.evaluate(v=>v.textTracks[0].mode),mode)
    }
    if(process.env.FULL){
      await p.waitForFunction(()=>document.querySelector('#film').ended,undefined,{timeout:85000})
      console.log('  Full 48 s playback',await film.evaluate(v=>{
        const q=v.getVideoPlaybackQuality?.()
        return {time:v.currentTime,frames:q?.totalVideoFrames,dropped:q?.droppedVideoFrames}
      }))
      await film.evaluate(v=>{v.currentTime=0;return v.play()})
    }
    for(const [width,height,t] of [[1280,800,13],[390,844,21],[320,568,25],[844,390,31],[568,320,34],[1024,768,43]]){
      await p.setViewportSize({width,height})
      await film.evaluate((v,t)=>{v.currentTime=t},t)
      await wait(t+.08)
      await checkLayout(p,'trailer '+width)
      await snap(p,'film-'+width)
    }
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>document.querySelector('#film').paused)
    await p.locator('[data-menu]').click()
    await p.locator('#menu [data-watch]').click()
    await p.waitForFunction(()=>!document.querySelector('#film').paused)
    await p.locator('#theatre .close').click()
    assert.equal(await p.locator('dialog[open]').count(),0)
    console.log('✓ Native trailer playback, captions, seeking, closing, reopening and orientation changes')
  }finally{await p.close()}
}

export async function coverPad(qa){
  const p=await qa.open({home:true,pad:true,manual:true,width:1280,height:720})
  const press=i=>p.evaluate(i=>{
    const button=pad.buttons[i]
    button.value=1;button.pressed=true;window.frame()
    button.value=0;button.pressed=false;window.frame()
  },i)
  try{
    await press(15)
    assert.ok(await p.locator('.hero [data-watch].padFocus').isVisible())
    await press(0)
    assert.ok(await p.locator('#film.padFocus').isVisible())
    await press(1)
    await press(14)
    await press(14)
    assert.ok(await p.locator('[data-menu].padFocus').isVisible())
    await press(0);await press(13)
    assert.ok(await p.locator('#menu a.padFocus[href="play/"]').isVisible())
    await press(1)
    assert.ok(await p.locator('#padHints').isVisible())
    await p.evaluate(()=>{pad.connected=false;window.frame()})
    assert.equal(await p.locator('.padFocus').count(),0)
    await p.evaluate(()=>{pad.connected=true;dispatchEvent(new Event('gamepadconnected'))})
    await press(15)
    assert.ok(await p.locator('.hero a.padFocus').isVisible())
    await Promise.all([p.waitForURL(qa.root+'play/'),press(0)])
    await p.locator('#loading').waitFor({state:'hidden',timeout:20000})
    await p.evaluate(()=>window.frame(100,26))
    await press(0)
    assert.equal(await p.locator('#crumbs').innerText(),'6')
    console.log('✓ Standard pad from cover to trailer, menu, reconnect, play and first parry')
  }finally{await p.close()}
}
