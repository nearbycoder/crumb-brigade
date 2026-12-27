// Fixtures are snapshots of the release Wasm played through the regular input ABI.
// The browser loads them through the same save reader used by the shipped game.
import {make, run} from './bench.mjs'
import {serialize} from '../docs/play/save.js'
import {serve} from '../tools/serve.mjs'
import {chromium,firefox,webkit} from 'playwright'

export function checkpoint(stage,style='sword',test=null){
  const sim=make(),stop={}
  try{
    run(style,{sim,until:test ? stage+1 : stage,beforeStep:(sim,t)=>{
      if(sim.state.stage===stage&&test?.(sim.state,sim,t))throw stop
    }})
  }catch(e){if(e!==stop)throw e}
  if(sim.state.stage!==stage||!sim.call('validate'))throw Error('Checkpoint unavailable at course '+(stage+1))
  return sim
}

export async function runner(engine='chromium'){
  const local=process.env.QA_BASE?null:await serve()
  const root=process.env.QA_BASE||'http://127.0.0.1:'+local.address().port+'/crumb-brigade/'
  const bin=engine==='webkit'?process.env.WEBKIT_BIN:undefined
  const browser=await ({chromium,firefox,webkit}[engine]).launch({executablePath:bin}).catch(e=>{local?.close();throw e})
  const errors=[]
  const open=async ({width=1280,height=800,touch=false,save,preferences,manual=false,pad=false,home=false,record=false,deviceScaleFactor=1,shared=false,connection}={})=>{
    const options={viewport:{width,height},hasTouch:touch,isMobile:touch&&engine!=='firefox',deviceScaleFactor,acceptDownloads:true}
    const page=shared?await (await browser.newContext(options)).newPage():await browser.newPage(options)
    page.setDefaultTimeout(8500)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    await page.addInitScript(({save,preferences,manual,pad,record,connection})=>{
      if(connection)Object.defineProperty(navigator,'connection',{value:connection})
      const key='crumb-brigade:v1'
      if(save&&!sessionStorage.getItem('seeded')){
        localStorage.setItem(key,save)
        sessionStorage.setItem('seeded','1')
      }
      if(preferences)localStorage.setItem(key+':preferences',JSON.stringify(preferences))
      if(manual){
        const q=new Map()
        const alarms=new Map(),animations=new WeakMap()
        let seq=0,stamp=1000
        performance.now=()=>stamp
        window.requestAnimationFrame=f=>{q.set(++seq,f);return seq}
        window.cancelAnimationFrame=id=>q.delete(id)
        if(record){
          // Match CSS keyframes, button feedback and subtitle timers to the
          // exact frame clock, independent of how fast a PNG can be encoded.
          window.setTimeout=(fn,delay=0,...args)=>{alarms.set(++seq,[stamp+delay,fn,args]);return seq}
          window.clearTimeout=id=>alarms.delete(id)
        }
        window.frame=(ms=20,count=1)=>{
          for(let n=0;n<count;n++){
            stamp+=ms
            for(const [id,[end,fn,args]] of alarms)if(stamp>=end){alarms.delete(id);fn(...args)}
            const batch=Array.from(q.values())
            q.clear()
            for(const f of batch)f(stamp)
            if(record)for(const anim of document.getAnimations()){
              if(!animations.has(anim)){anim.pause();animations.set(anim,stamp)}
              anim.currentTime=stamp-animations.get(anim)
            }
          }
        }
      }
      if(pad){
        const device={index:0,connected:true,mapping:'standard',buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]}
        navigator.getGamepads=()=>device.connected?[device]:[]
        window.pad=device
      }
    },{save:!save||typeof save==='string'?save:serialize(save),preferences,manual,pad,record,connection})
    await page.goto(root+(home?'':'play/'),{waitUntil:'load'})
    if(!home){
      await page.waitForFunction(()=>document.querySelector('#loading')?.hidden,undefined,{polling:30,timeout:20000})
      if(manual)await page.evaluate(async recording=>{
        // Test-only observers, with no hooks or test flags in the release.
        const {Simulation}=await import('./sim.js')
        const {Sound}=await import('./sound.js')
        const original=Simulation.prototype.stat
        Simulation.prototype.stat=function(...args){window.sim=this;return original.apply(this,args)}
        if(recording){
          window.cues=[]
          const fx=Sound.prototype.fx
          Sound.prototype.fx=function(name,volume=1,pitch=1,delay=0){
            window.cues.push({at:performance.now(),name,volume,pitch,delay})
            return fx.call(this,name,volume,pitch,delay)
          }
        }
        window.frame()
        await document.fonts.ready
      },record)
    }
    return page
  }
  return {browser,open,errors,root,close:async()=>{await browser.close();local?.close()}}
}
