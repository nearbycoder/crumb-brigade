import {cues} from './captions.js'
import {setPreferences} from './save.js'
export const names={pip:'Rusk',pat:'Captain Pat',jam:'Bramble',pepper:'Seer Pepper',cloche:'The Cloche'}

export class Sound {
  constructor(settings,caption){
    this.settings=settings
    this.caption=caption
    this.files=new Map()
    this.active=new Map()
    this.unlocked=false
    this.want='march'
    this.stopped=false
    this.blocked=false
    this.voiceSerial=0
    this.lastTalk=0
    this.lastSfx={}
  }
  unlock(){
    if(!this.ctx && !this.blocked){
      try{
        this.ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
        this.master=this.ctx.createGain()
        const limiter=this.ctx.createDynamicsCompressor()
        limiter.threshold.value=-5;limiter.ratio.value=8;limiter.attack.value=.006;limiter.release.value=.15
        this.master.connect(limiter).connect(this.ctx.destination)
        for(const bus of ['music','sfx','speech']){
          this[bus]=this.ctx.createGain()
          this[bus].connect(this.master)
        }
        this.apply()
      }catch{this.blocked=true;this.ctx=null;return}
    }
    if(!this.ctx)return
    if(this.ctx.state==='suspended'&&!this.stopped)this.ctx.resume().catch(()=>{})
    if(this.unlocked)return
    this.unlocked=true
    if(this.settings.master){
      this.prefetch()
      this.track(this.want)
    }
  }
  prefetch(){
    for(const id of ['crunch','parry','swish','dash','coins','snap','pip1','bounce','chime','rustle','forks','knock','sparkle','splat','clang','zap','slide'])this.load(id)
  }
  load(id){
    if(!this.ctx)return Promise.resolve(null)
    if(!this.files.has(id))this.files.set(id,
      fetch(new URL('../assets/audio/'+id+'.mp3',import.meta.url)).then(r=>{
        if(!r.ok)throw Error('No cue')
        return r.arrayBuffer()
      }).then(data=>this.ctx.decodeAudioData(data)).catch(()=>{this.files.delete(id);return null}))
    return this.files.get(id)
  }
  level(node,value,time=.045){
    if(!this.ctx||!node)return
    const now=this.ctx.currentTime
    node.gain.cancelScheduledValues(now)
    node.gain.setTargetAtTime(value,now,time)
  }
  apply(save=false){
    const p=this.settings
    if(save)setPreferences(p)
    if(!this.ctx)return
    this.level(this.master,p.master?1:0,.014)
    this.level(this.music,p.music/100*(this.talking?.21:.72),.095)
    this.level(this.sfx,p.sfx/100*(this.talking?.50:.85))
    this.level(this.speech,p.speech/100)
    if(p.master&&this.unlocked)this.track(this.want)
  }
  async track(id){
    this.want=id
    if(!this.ctx || !this.settings.master || !this.settings.music || this.current===id)return
    const buffer=await this.load(id)
    if(!buffer||this.current===id||this.want!==id)return
    const now=this.ctx.currentTime
    if(this.song){
      this.level(this.song.gain,0,.24)
      this.song.src.stop(now+1.35)
    }
    const src=this.ctx.createBufferSource(),gain=this.ctx.createGain()
    src.buffer=buffer;src.loop=true
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(1,now+.7)
    src.connect(gain).connect(this.music)
    src.start()
    this.song={src,gain}
    this.current=id
  }
  async fx(id,volume=1,pitch=1,delay=0){
    if(!this.ctx||!this.settings.master||!this.settings.sfx||this.stopped)return
    const start=this.ctx.currentTime
    if((this.lastSfx[id]??-1)+.074>start)return
    this.lastSfx[id]=start
    const buffer=await this.load(id)
    if(!buffer||this.stopped||this.ctx.currentTime-start>.5)return
    const src=this.ctx.createBufferSource(),gain=this.ctx.createGain()
    src.buffer=buffer;src.playbackRate.value=pitch;gain.gain.value=volume
    src.connect(gain).connect(this.sfx);src.start(this.ctx.currentTime+delay)
  }
  hush(){
    this.voiceSerial++
    if(this.voice){
      this.level(this.voice.gain,0,.022)
      try{this.voice.src.stop(this.ctx.currentTime+.13)}catch{}
    }
    this.voice=null
    clearTimeout(this.silence)
    this.talking=false
    this.caption(null)
    this.apply()
  }
  async say(id,priority=false,then=''){
    const meta=cues[id]
    if(!meta)return
    const now=performance.now()
    if(!priority && (this.talking||now-this.lastTalk<6500))return
    this.hush()
    this.lastTalk=now
    const token=this.voiceSerial
    const text={name:names[meta[0]],text:meta[1]}
    const duration=Math.max(2350,meta[2]+340)
    const display=()=>this.caption(this.settings.captions?text:null)
    const dismiss=ms=>{this.silence=setTimeout(()=>{if(token===this.voiceSerial)this.caption(null)},ms)}
    // A silent playthrough still gets dialogue. For audible lines, follow
    // the buffer's clock so suspension and slow decoding never cut words off.
    display()
    dismiss(duration)
    if(!this.ctx||!this.settings.master||!this.settings.speech||this.stopped)return
    const buffer=await this.load(id)
    if(!buffer||token!==this.voiceSerial||this.stopped)return
    if(this.ctx.state==='running'){
      clearTimeout(this.silence)
      if(performance.now()-now>=duration)display()
    }
    this.talking=true
    this.apply()
    const src=this.ctx.createBufferSource(),gain=this.ctx.createGain()
    src.buffer=buffer
    src.connect(gain).connect(this.speech)
    this.voice={src,gain}
    src.onended=()=>{
      if(token!==this.voiceSerial)return
      this.talking=false;this.voice=null;this.apply()
      if(then)this.say(then,true)
      else dismiss(Math.max(340,duration-meta[2]))
    }
    src.start(this.ctx.currentTime+.04)
  }
  suspend(paused){
    this.stopped=paused
    if(!this.ctx)return
    if(paused) this.ctx.suspend().catch(()=>{})
    else this.ctx.resume().catch(()=>{})
  }
  event(tag,a,b,d,s){
    const pitch=.96+Math.random()*.08
    if(tag===1){
      this.fx('swish',a===0?.23:.52,1.12*pitch)
      this.fx(a>=2?'crunch':'snap',a===0?.42:.85,pitch,.025)
      if(a>=2)this.fx('parry',.6,pitch,.05)
      if(a===1&&s.attacks%21===7)this.say('pip2')
    }
    if(tag===3){
      this.fx('coins',.48,pitch,.14)
      if(d>=9){this.fx('slam',.88,.84);this.fx('sparkle',.82,1,.5)}
      else this.fx('bounce',.46,1.04*pitch)
    }
    if(tag===4){
      if(a===1){this.fx('slide',.15,1.46);if(s.drill%23===8)this.say(s.jam>0?'pat2':'pat1')}
      if(a===2)this.fx('splat',.21,1.35)
      if(a===3){
        this.fx('forks',.2,1.3)
        if(s.drill%23===4)this.say('pepper1')
        else if(s.drill%4===1)this.fx('sneeze',.46,1.18,.07)
      }
    }
    if(tag===5)this.fx('dash',b?.37:.17,1.32*pitch)
    if(tag===6){
      this.fx('chime',.8);this.fx('forks',.69,.94,.11)
      if(d)this.fx(['','slide','splat','zap'][d],.5,1,.18)
      if(s.charge%4===1)this.say('pip3')
    }
    if(tag===7)this.fx('clang',.7,.87,.1)
    if(tag===8)this.fx('knock',.7,.72)
    if(tag===9&&a>=9){this.fx('slam',.76,.86);if(a===9)this.say('pat4')}
    if(tag===10)this.fx('chime',.63)
    if(tag===11)this.fx('sparkle',.8)
    if(tag===12){
      if(a===7){this.fx('splat',.62);if(s.links%11===1)this.say('jam1')}
      else if(a===8||a===9){this.fx('zap',.7);this.fx('forks',.48,.78,.09);if(s.links%12===1)this.say('pepper2')}
      else this.fx('bite',.45,1.27)
    }
    if(tag===14)this.fx('swish',.38,.88)
    if(tag===15)this.fx(d?'slam':'knock',.64,pitch)
    if(tag===16){this.fx('bounce',.52,1.42);this.fx('marching',.53,1.3,.09)}
    if(tag===18){this.fx('bubble',.74,1.1);if(a===2)this.say('jam2',true)}
    if(tag===20)this.fx('parry',.62,1+a*.025)
    if(tag===21)this.fx('forks',.53,.9)
    if(tag===22)this.fx('chime',.78,.82)
  }
}
