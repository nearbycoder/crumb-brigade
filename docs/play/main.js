import {loadSimulation} from './sim.js'
import {prepare,prepared,lookAhead} from './paint.js'
import {Scene} from './scene.js'
import {Notebook,preferences,SAVE} from './save.js'
import {Sound} from './sound.js'
import {Pages} from './pages.js'
import {Controls} from './controls.js'
import {chapters,foes,warnings,hazards,rallyTricks,short} from './tale.js'

const $=id=>document.getElementById(id)
function text(id,value){
  const el=$(id),next=String(value)
  if(el.textContent!==next)el.textContent=next
}
function bar(id,fraction){
  const percent=Math.min(100,Math.max(0,100*fraction)).toFixed(2)+'%'
  if($(id).style.width!==percent)$(id).style.width=percent
}
const lanes=['top','middle','bottom']
class Game {
  constructor(sim){
    this.sim=sim
    this.s=sim.state
    this.settings=preferences()
    this.notebook=new Notebook(sim)
    this.recap=this.notebook.load()
    this.saved=this.notebook.saved
    this.mode='mouse'
    this.audio=new Sound(this.settings,cue=>{
      this.cue=cue
      this.pages?.voice(cue)
      const label=$('caption')
      label.hidden=!cue
      if(cue)label.innerHTML='<b>'+cue.name+'</b> · '+cue.text
    })
    this.scene=new Scene($('world'),sim,this.settings)
    this.pages=new Pages(this)
    this.controls=new Controls(this)
    this.applied=-1
    this.accum=0
    this.last=0
    this.hiddenAt=0
    this.lastSave=0
    this.lastFrame=0
    this.freeze=0
    this.dirty=true
    this.wasAway=false
    this.apply()
    this.refresh()
  }
  apply(){
    const p=this.settings
    document.body.classList.toggle('muted',!p.master)
    document.body.classList.toggle('contrast',p.contrast)
    document.body.classList.toggle('quiet',p.quiet)
    $('mute').setAttribute('aria-label',p.master?'Mute sound':'Enable sound')
    if(!p.captions){$('caption').hidden=true;this.cue=null;this.pages?.voice(null)}
    this.audio.apply(true)
    this.dirty=true
  }
  begin(){
    this.last=performance.now()
    this.checkArtwork()
    this.scene.paint()
    $('loading').hidden=true
    new ResizeObserver(()=>{this.scene.resize();this.scene.paint();this.refresh()}).observe($('world'))
    if(this.notebook.saved){
      this.pages.open('welcome')
      if(this.recap)this.persist()
    }else if(this.notebook.damaged){
      this.toast('Save unreadable. Import a backup in Pause → Save & restore.',5500)
    }
    this.tune()
    document.addEventListener('visibilitychange',()=>document.hidden?this.leave():this.returnHere())
    addEventListener('pagehide',()=>this.leave())
    addEventListener('pageshow',()=>this.returnHere())
    addEventListener('storage',e=>{
      if(e.key===SAVE && e.newValue && e.newValue!==this.notebook.persisted){
        this.notebook.changed=true
        this.pages.open('conflict')
      }
    })
    requestAnimationFrame(t=>this.frame(t))
  }
  leave(){
    if(this.hiddenAt)return
    this.release();this.persist()
    this.hiddenAt=Date.now()
    this.audio.suspend(true)
  }
  returnHere(){
    if(!this.hiddenAt||document.hidden)return
    this.last=performance.now();this.accum=0
    const since=this.hiddenAt
    this.hiddenAt=0
    if(this.audio.unlocked)this.audio.suspend(false)
    else this.audio.stopped=false
    if(this.notebook.changed)return
    const recap=this.notebook.away(since)
    if(recap){
      this.recap=recap
      this.persist()
      if(!this.pages.kind)this.pages.open('offline')
      else if(this.pages.kind==='welcome')this.pages.render()
      else this.pages.note('Away for '+Math.floor(recap.elapsed/60)+' min. Credited '+recap.amount+' crumbs for '+Math.floor(recap.seconds/60)+' min, capped at '+recap.cap/60+' min.')
    }
    this.refresh()
  }
  persist(){
    if(this.notebook.changed)return
    this.saved=this.notebook.write()
    if(!this.saved&&this.notebook.changed&&this.pages.kind!=='conflict')this.pages.open('conflict')
    else if(!this.saved && !this.warned){
      this.warned=true
      this.toast('Local saves unavailable. Use Pause → Save & restore to export.',6000)
    }
    this.lastSave=performance.now()
  }
  tune(){
    const camp=this.pages.camp
    const track=this.s.stage>=20||camp||['ending','credits','post'].includes(this.pages.kind)?'embers':this.s.foe>=9?'duel':'march'
    this.audio.track(track)
  }
  release(){this.controls?.release()}
  act(id,value=0){
    if(this.pages.kind||this.hiddenAt||this.loading)return
    if(id===2&&this.s.stage>=20){this.toast('Keep the plate steady with a timed catch.');return}
    if(id===2&&(this.s.farthest<1||this.s.burst<100)){
      this.toast(this.s.farthest?'Rally is '+this.s.burst+'% full. Parry to charge it.':'Recruit Captain Pat after the first eight peas to unlock rally.');return
    }
    const result=this.sim.action(id,value)
    this.process()
    if(result&&id===0&&this.s.attacks===1)this.persist()
    this.follow()
  }
  do(command){
    if(this.loading)return
    const ctrl=document.querySelector('#dock [data-do="'+command+'"]')
    if(ctrl){
      ctrl.classList.add('pressed')
      setTimeout(()=>ctrl.classList.remove('pressed'),85)
    }
    const s=this.s
    if(command==='parry')this.act(0)
    if(command==='up'||command==='down')this.act(1,(s.lane+(command==='up'?2:1))%3)
    if(command==='rally')this.act(2)
    if(command==='mute'){
      this.settings.master=!this.settings.master
      this.apply()
      if(this.settings.master)this.audio.fx('chime',.52)
    }
    if(['pause','book','kitchen','party','map'].includes(command)){
      this.persist()
      if(!this.notebook.changed)this.pages.open(command)
    }
  }
  toast(message,ms=2400){
    text('toast',message)
    $('toast').hidden=false
    clearTimeout(this.toaster)
    this.toaster=setTimeout(()=>$('toast').hidden=true,ms)
  }
  checkArtwork(){
    // An import, a remix or a very slow transfer can get ahead of prefetch.
    // Pause the clock until the exact world and opponents are ready.
    if(this.loading)return false
    const s=this.s,key=s.stage*32+s.wave
    if(key===this.artKey)return true
    if(prepared(s)){
      this.artKey=key
      lookAhead(s)
      return true
    }
    this.loading=true
    this.release()
    $('battle').inert=true
    $('loading').hidden=false
    text('loadText','Setting the table…')
    const attempt=()=>prepare(s).then(()=>{
      this.loading=false
      this.accum=0
      this.last=performance.now()
      this.dirty=true
      $('battle').inert=false
      $('loading').hidden=true
      this.refresh()
      this.scene.paint()
      this.follow()
    },()=>{
      text('loadText','The next scene couldn’t load. Your brigade is waiting safely.')
      const retry=document.createElement('button')
      retry.className='primary'
      retry.textContent='Try again'
      retry.onclick=()=>{retry.remove();text('loadText','Setting the table…');attempt()}
      $('loading').append(retry)
      retry.focus()
    })
    attempt()
    return false
  }
  follow(){
    if(!this.checkArtwork())return
    if(this.s.waiting&&!this.pages.kind){this.persist();this.pages.follow()}
  }
  process(){
    let updated=false
    this.sim.drain((tag,a,b,c)=>{
      updated=true
      this.scene.event(tag,a,b,c)
      if(!this.pages.kind||[11,18].includes(tag))this.audio.event(tag,a,b,c,this.s)
      if(tag===1&&a>=2&&!this.settings.quiet)this.freeze=.042
      if(tag===9||tag===10)this.tune()
      if(tag===10||tag===22)this.persist()
      if(tag===1&&this.s.attacks===1&&this.s.guards===0)this.audio.say('pip1',true)
      if(tag===11&&a===0)this.audio.say('pip4',true)
      if(tag===10&&a===2)this.toast('Spice cooks permanent dishes in Kitchen.')
      if(tag===17)this.toast('Catch your breath. The rival stays hurt.',2600)
    })
    if(updated)this.dirty=true
    this.refresh()
  }
  refresh(){
    const s=this.s,sim=this.sim
    const carry=s.stage>=20
    const closeUp=carry&&(innerWidth<1150||innerHeight<700||this.scene.small)
    const aligned=s.target===s.lane
    const ready=sim.stat(15)===1
    const perfect=s.timer<=sim.stat(5)&&ready
    if(this.dirty || this.applied!==s.turn || this.hp!==s.heart || this.armor!==s.shield){
      this.applied=s.turn
      this.hp=s.heart
      this.armor=s.shield
      this.dirty=false
      text('location',chapters[s.chapter][1])
      text('course',s.remix?'Remix '+s.remix+' · Round '+(s.chapter+1):'Chapter '+chapters[s.chapter][0]+' · '+(carry?'Finale':'Course '+(1+s.stage)))
      text('hp',s.heart+' / '+sim.stat(2))
      bar('hearts',s.heart/sim.stat(2))
      bar('guardLife',s.shield/sim.stat(3))
      bar('progress',carry?s.steps/sim.stat(19):((s.stage%5)+(s.wave+(1-s.hp/s.maximum))/s.waves)/5)
      text('crumbs',short(s.crumbs));text('spice',short(s.spice))
      $('spiceButton').hidden=s.farthest<1
      $('battle').classList.toggle('carrying',carry)
      if(!carry)text('foe',foes[s.foe])
      text('wave',carry?'Step '+Math.min(s.steps+1,sim.stat(19))+' / '+sim.stat(19):(s.foe>=9?'Boss · ':'Wave ')+(s.wave+1)+' / '+s.waves)
      $('encounter').classList.toggle('warning',!!s.signal)
      $('danger').hidden=!s.signal
      text('danger',s.signal?warnings[s.signal]+' · '+hazards[s.signal]:'')
      bar('life',carry?s.steps/sim.stat(19):s.hp/s.maximum)
      text('chain',s.combo+'× combo')
      $('chain').hidden=s.combo<3||carry
      const badge=$('afford')
      let count=0
      for(let i=0;i<90;i++)if(sim.offer(i)===0)count++
      badge.hidden=!count
      badge.textContent=count>9?'9+':String(count)
      $('rally').style.setProperty('--charge',s.burst+'%')
      $('rally').dataset.locked=(!s.farthest||carry).toString()
      $('rally').classList.toggle('lit',s.burst===100&&s.farthest>0&&!carry)
      $('rally').title=rallyTricks[sim.stat(20)][0]+' (R)'
      text('charge',!s.farthest||s.burst===100||carry?'Rally':s.burst+'%')
      text('rallyHelp',!s.farthest?'Available after course one':carry?'Ring disabled while carrying the plate':s.burst===100?'Ring the bell':'Rally charge')
      text('actionName',carry?'Steady':'Parry')
      $('watch').hidden=!sim.stat(12)
      text('watch',sim.stat(13)?'Auto + lanes':'Auto')
      const icon=carry?'plate':'swords'
      if(!$('blade').src.endsWith(icon+'.webp'))$('blade').src='../assets/art/'+icon+'.webp'
    }
    $('parry').classList.toggle('ready',ready)
    let hint=''
    const tap=this.mode==='pad'?'Press A':this.mode==='key'?'Press Space':'Tap Parry'
    if(s.recovery)hint='Regrouping… '+Math.ceil(s.recovery/50)+'s'
    else if(s.attacks===0&&s.wins===0)hint=ready?tap+' now!':'Parry when the pea reaches the ring'
    else if(s.stage===0&&!s.rest){
      if(!aligned)hint=this.mode==='pad'?'D-pad to the lit lane':this.mode==='key'?'↑ or ↓ to the lit lane':'Tap the lit lane to move'
      else if(s.crumbs>=sim.cost(0)&&!s.levels[0])hint='Open Recipes · Learn Double Bake'
      else if(s.wave<3)hint=perfect?tap+' now!':'Wait for the center for a perfect hit'
      else if(s.wave<6)hint=ready?tap+' now!':'Hold Parry for an easy catch'
    }else if(carry)hint=aligned?(ready?'Steady now!':'Catch the heart in the ring'):'Move to the heart’s lane'
    else if(s.signal&&!s.rest){
      if(innerWidth<980||innerHeight<640)hint=(s.burst===100?'Parry or rally':'Parry')+' · '+hazards[s.signal]
      else hint=s.burst===100?'Parry or ring Rally to interrupt':'Interrupt · Parry the red bite'
    }
    else if(s.farthest===1&&!s.levels[60]&&s.crumbs>=sim.cost(60))hint='Recipes · Watch Duty automates parries'
    else if(s.farthest>0&&s.farthest<=2&&s.burst===100&&!s.charge)hint='Your bell is full · Ring Rally'
    else if(s.levels[60]&&!s.levels[61]&&s.crumbs>=sim.cost(61)&&s.farthest<4)hint='Learn Lane Scout to move automatically'
    if(carry){
      const cue=aligned?(ready?'Steady now!':'Catch the heart'):'Move to '+lanes[s.target]
      text('foe',closeUp?cue:'Plate for Bea')
      if(closeUp)hint=''
    }
    const prompt=$('prompt')
    if(prompt.hidden===!!hint)prompt.hidden=!hint
    if(prompt.firstElementChild.textContent!==hint)prompt.firstElementChild.textContent=hint
    prompt.classList.toggle('ready',ready&&!!hint)
    const notice=lanes[s.target]+' lane'+(s.signal?', '+warnings[s.signal]:'')+(ready?(carry?', steady now':', parry now'):'')
    text('signal',notice)
    this.pages.live()
  }
  frame(now){
    const elapsed=Math.min(.10,Math.max(0,(now-this.last)/1000))
    this.last=now
    if(this.loading&&!document.hidden&&$('loading').querySelector('button'))this.controls.poll(now)
    if(!document.hidden&&!this.hiddenAt&&!this.loading){
      this.controls.poll(now)
      const paused=this.pages.paused
      if(!paused){
        if(this.freeze>0){this.freeze=Math.max(0,this.freeze-elapsed)}
        else {
          this.accum+=elapsed
          const ticks=Math.floor(this.accum*50)
          if(ticks>0){
            this.sim.step(ticks,this.controls.held(now))
            this.accum-=ticks/50
            this.process()
            this.follow()
          }
        }
        const fps=this.pages.camp?18:this.settings.quiet?30:60
        if(now-this.lastFrame>1000/fps-1){
          this.scene.paint(Math.min(.095,(now-this.lastFrame)/1000))
          this.lastFrame=now
        }
        if(now-this.lastSave>7000)this.persist()
      }else this.accum=0
    }
    requestAnimationFrame(t=>this.frame(t))
  }
}

async function boot(){
  const sim=await loadSimulation()
  const game=new Game(sim)
  await Promise.all([prepare(sim.state),document.fonts.ready])
  game.begin()
}
boot().catch(e=>{
  console.error(e)
  $('loadText').textContent='The table couldn’t be set. Check the connection and reload.'
  const a=document.createElement('a')
  a.href='./';a.textContent='Try again'
  $('loading').append(a)
})
