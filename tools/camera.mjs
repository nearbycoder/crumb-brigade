// Frame-accurate capture from the live shipping page. No runtime debug flags,
// injected overlays, UI hiding or simulation changes. Only the test clock and
// an observer for the synchronized sound-effects cue sheet are installed.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {runner} from '../tests/fixtures.mjs'
export const fps=30
export const out='.work/footage'
export const captureOptions={manual:true,record:true,width:1920,height:1080,preferences:{
  master:true,music:0,sfx:0,speech:0,captions:false,quiet:false,flashes:true
}}
export async function setup(qa,save,options={}){
  const page=await qa.open({...captureOptions,save,...options})
  if(save){
    await page.keyboard.press('Enter') // Welcome back
    await page.evaluate(()=>window.frame(20))
  }
  await page.evaluate(async()=>{
    await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))
    await document.fonts.ready
  })
  return page
}

export async function perform(page,frame,config={}){
  const {auto=true,perfect=6,rally=false,action}=config
  if(action)await action(page,frame)
  const keys=await page.evaluate(({auto,perfect,rally})=>{
    const g=window.sim
    if(!g||document.querySelector('#panel').open)return []
    const s=g.state
    if(!auto||s.rest||s.recovery)return []
    const keys=[]
    if(rally&&s.burst===100&&s.signal)keys.push('r')
    else{
      if(s.timer<31&&s.target!==s.lane)keys.push(s.target===(s.lane+1)%3?'ArrowDown':'ArrowUp')
      if(s.timer<=perfect)keys.push('Space')
    }
    return keys
  },{auto,perfect,rally})
  for(const key of keys)await page.keyboard.press(key)
  await page.evaluate(ms=>window.frame(ms),1000/fps)
}
export async function film(qa,config){
  const {name,save,frames,before,warm=0,press=false,probe=false,options={}}=config
  await mkdir(out,{recursive:true})
  const page=await setup(qa,save,options)
  try{
    if(before)await before(page)
    for(let i=0;i<warm;i++)await perform(page,i-warm,{...config,action:null})
    const start=await page.evaluate(()=>{window.cues=[];return performance.now()})
    const dest=press?'press/gameplay.mp4':out+'/'+name+'.mkv'
    let enc,finished
    if(!probe){
      const flags=press?['-crf','17','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart']:['-crf','8','-preset','ultrafast','-pix_fmt','yuv444p']
      enc=spawn('ffmpeg',['-v','error','-y','-framerate',String(fps),'-f','image2pipe','-vcodec','png','-i','-','-an','-c:v','libx264','-threads','4',...flags,dest],{stdio:['pipe','inherit','inherit']})
      finished=once(enc,'close')
    }
    for(let i=0;i<frames;i++){
      await perform(page,i,config)
      if(!probe){
        const data=await page.screenshot({type:'png'})
        if(!enc.stdin.write(data))await once(enc.stdin,'drain')
      }else if(probe.includes(i))await page.screenshot({path:out+'/'+name+'-'+i+'.png'})
    }
    const events=await page.evaluate(stamp=>window.cues.map(e=>({...e,at:(e.at-stamp)/1000})),start)
    if(enc){
      enc.stdin.end()
      const [status]=await finished
      assert.equal(status,0,'ffmpeg '+name)
      await writeFile(press?'press/gameplay.json':out+'/'+name+'.json',JSON.stringify({name,frames,events},null,2)+'\n')
    }
    console.log(name,frames/fps+' s',events.map(e=>Math.round(e.at*fps)+'/'+e.name).join(' '))
    return {events,dest}
  }finally{await page.close()}
}

export async function shoot(shots){
  const qa=await runner()
  try{
    for(const shot of shots)await film(qa,shot)
    assert.deepEqual(qa.errors,[])
  }finally{await qa.close()}
}
