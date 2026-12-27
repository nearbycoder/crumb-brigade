const pages=['book','kitchen','party','map']
const all='button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled)'
const directionKeys={ArrowUp:0,ArrowDown:1,ArrowLeft:2,ArrowRight:3}
export class Controls {
  constructor(game) {
    this.g=game
    this.down=new Set()
    this.live=new Set()
    this.previous=[]
    this.nextRepeat=0
    this.engaged=false
    this.connected=false
    this.holdTime=0
    this.lastAction=0
    this.hotkeys={KeyB:'book',KeyT:'party',KeyK:'kitchen',KeyM:'map',KeyR:'rally',KeyV:'mute',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',KeyP:'pause',Escape:'pause',Space:'parry'}
    if(navigator.maxTouchPoints>0)this.mode('touch')
    this.bind()
  }
  mode(next){
    if(next===this.g.mode)return
    this.g.mode=next
    for(const mode of ['pad','touch','key','mouse'])document.body.classList.toggle(mode,mode===next)
    if(next!=='pad')for(const b of document.querySelectorAll('.padFocus'))b.classList.remove('padFocus')
    const wrap=document.querySelector('#dock')
    const keys=next==='pad'?['Y','RB','↑','↓','A','X','LB','View']:['B','K','W','S','Space','R','T','M']
    wrap.querySelectorAll('kbd').forEach((el,i)=>el.textContent=keys[i])
    this.g.dirty=true
  }
  press(id){
    if(!this.down.size)this.holdTime=performance.now()
    this.down.add(id)
  }
  held(now){return this.down.size>0&&now-this.holdTime>=165}
  release(){
    this.down.clear()
    this.live.clear()
    this.holdTime=0
    this.swipe=null
    document.querySelectorAll('.pressed').forEach(e=>e.classList.remove('pressed'))
  }
  focus(el){
    if(!el)return
    for(const b of document.querySelectorAll('.padFocus'))b.classList.remove('padFocus')
    if(this.g.mode==='pad')el.classList.add('padFocus')
    el.focus({preventScroll:true})
    el.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  next(delta){
    const nodes=[...this.g.pages.el.querySelectorAll(all)].filter(n=>n.getClientRects().length)
    const index=nodes.indexOf(document.activeElement)
    this.focus(nodes[(index+nodes.length+delta)%nodes.length])
  }
  nav(dir){
    const panel=this.g.pages.el
    const targets=[...panel.querySelectorAll(all)].filter(b=>b.getClientRects().length)
    const from=document.activeElement
    if(!targets.includes(from)){this.focus(targets[0]);return}
    const horizontal=dir>=2,forward=dir%2===1
    const delta=forward?1:-1
    if(horizontal&&(from.tagName==='SELECT'||from.type==='range')){
      if(from.tagName==='SELECT'){
        const branch=(from.selectedIndex+delta+from.length)%from.length
        this.g.pages.pickBranch(branch)
        this.focus(panel.querySelector('select'))
      }else {
        from.value=Number(from.value)+Number(from.step)*delta
        from.dispatchEvent(new Event('input',{bubbles:true}))
      }
      return
    }
    // Positions are relative to the unscrolled sheet so that even a small
    // landscape phone can reach entries below a sticky header/footer.
    const paper=panel.querySelector('.paper')
    // A long story or help page can be read a viewport at a time with the D-pad.
    if(!horizontal&&paper&&['story','ending','credits','help'].includes(this.g.pages.kind)){
      const end=paper.scrollHeight-paper.clientHeight
      if(forward?paper.scrollTop<end-1:paper.scrollTop>1){
        paper.scrollTop+=delta*paper.clientHeight*.68
        return
      }
    }
    const scroller=from.closest('.treeScroller,.foods')
    if(scroller&&!horizontal){
      // Scrollable recipe grids have links above/below the visible rows.
      const list=[...scroller.querySelectorAll('button')]
      const idx=list.indexOf(from)
      const columns=scroller.matches('.foods')?(getComputedStyle(scroller).display==='grid'?2:1):2
      const tree=scroller.matches('.treeScroller')
      const n=idx+delta*(tree&&((idx===0&&forward)||(idx===9&&!forward))?1:columns)
      if(list[n]){this.focus(list[n]);return}
      if(tree&&(forward&&idx===8||!forward&&idx===1)){this.focus(list[forward?9:0]);return}
      this.focus(forward?(panel.querySelector('[data-primary]:enabled,.detail button:enabled')||targets.at(-1)):
        panel.querySelector('.chooseBranch select,.tabs .on'))
      return
    }
    const center=e=>{
      const b=e.getBoundingClientRect()
      let y=b.top+b.height/2
      if(paper?.contains(e))y+=paper.scrollTop
      if(e.closest('.bookFoot'))y+=paper.scrollHeight-paper.clientHeight
      return [b.left+b.width/2,y]
    }
    const origin=center(from)
    let pick=null,best=Infinity
    for(const el of targets){
      if(el===from)continue
      const xy=center(el)
      const dx=xy[0]-origin[0],dy=xy[1]-origin[1]
      const toward=(horizontal?dx:dy)*delta
      const across=Math.abs(horizontal?dy:dx)
      if(toward<5)continue
      const score=toward+across*(across>35?2:.65)
      if(score<best){pick=el;best=score}
    }
    if(!pick)pick=targets[(targets.indexOf(from)+delta+targets.length)%targets.length]
    this.focus(pick)
  }
  bind(){
    const g=this.g,battle=document.querySelector('#battle')
    const canvas=g.scene.canvas
    addEventListener('pointerdown',e=>{
      g.audio.unlock()
      this.mode(e.pointerType==='touch'?'touch':'mouse')
    },{capture:true})
    battle.addEventListener('pointerdown',e=>{
      if(e.button!==0||g.pages.kind)return
      const control=e.target.closest('[data-do]')
      if(control && ['parry','up','down','rally'].includes(control.dataset.do)){
        e.preventDefault()
        control.setPointerCapture?.(e.pointerId)
        this.live.add(e.pointerId)
        if(control.dataset.do==='parry')this.press(e.pointerId)
        g.do(control.dataset.do)
      }else if(e.target===canvas){
        e.preventDefault()
        canvas.setPointerCapture?.(e.pointerId)
        const lane=g.scene.pointLane(e.clientY)
        this.swipe={y:e.clientY,pointer:e.pointerId}
        const same=lane===g.s.lane
        if(!same)g.act(1,lane)
        if(same||g.sim.stat(15)){g.act(0);this.press(e.pointerId)}
      }
    })
    battle.addEventListener('pointermove',e=>{
      if(this.swipe?.pointer!==e.pointerId||e.target!==canvas||g.pages.kind)return
      const distance=e.clientY-this.swipe.y
      if(Math.abs(distance)>Math.max(27,g.scene.h*.095)){
        g.do(distance>0?'down':'up')
        this.swipe.y=e.clientY
      }
    })
    const up=e=>{
      this.down.delete(e.pointerId)
      this.live.delete(e.pointerId)
      if(e.pointerId===this.swipe?.pointer)this.swipe=null
    }
    addEventListener('pointerup',up)
    addEventListener('pointercancel',up)
    battle.addEventListener('click',e=>{
      const el=e.target.closest('[data-do]')
      if(!el||g.pages.kind)return
      const cmd=el.dataset.do
      if(e.detail!==0 && ['parry','up','down','rally'].includes(cmd))return
      g.audio.unlock();g.do(cmd)
    })
    addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return
      this.mode('key')
      g.audio.unlock()
      if(g.pages.kind){
        if(e.key==='Escape'||e.key==='Backspace'){
          e.preventDefault()
          if(!e.repeat)g.pages.back()
        }else if(e.target.type!=='range'&&e.target.tagName!=='SELECT'&&e.key in directionKeys){
          e.preventDefault();this.nav(directionKeys[e.key])
        }else if(e.key==='Enter'&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='A'&&e.target.tagName!=='SELECT'){
          e.preventDefault()
          if(!e.repeat)g.pages.el.querySelector('[data-primary]')?.click()
        }else if((e.code==='Space'||e.key==='Enter')&&e.repeat)e.preventDefault()
        else if(g.pages.camp&&pages.includes(this.hotkeys[e.code])&&!e.repeat)g.pages.open(this.hotkeys[e.code])
        return
      }
      const cmd=this.hotkeys[e.code]
      if(!cmd)return
      e.preventDefault()
      if(e.repeat)return
      if(cmd==='parry')this.press('key')
      g.do(cmd)
    })
    addEventListener('keyup',e=>{if(e.code==='Space')this.down.delete('key')})
    addEventListener('blur',()=>this.release())
    addEventListener('gamepaddisconnected',e=>{
      if(e.gamepad.index===this.padId)this.lostPad()
    })
  }
  lostPad(){
    this.previous=[]
    this.release()
    if(this.engaged&&!this.g.pages.paused)this.g.do('pause')
    if(this.engaged){
      if(this.g.pages.kind)this.g.pages.note('Controller disconnected. Touch, mouse or keyboard still work.')
      else this.g.toast('Controller disconnected.')
    }
    this.engaged=false
    this.connected=false
    this.mode(navigator.maxTouchPoints>0?'touch':'key')
  }
  poll(now){
    if(!navigator.getGamepads)return
    let pads
    try{pads=navigator.getGamepads()}catch{return}
    const pad=Array.from(pads).find(p=>p&&p.connected!==false&&p.buttons?.length>=10)
    if(!pad){if(this.connected)this.lostPad();return}
    this.connected=true
    this.padId=pad.index
    const held=i=>!!pad.buttons[i]?.pressed||pad.buttons[i]?.value>.55
    const b=[held(12)||pad.axes[1]<-.55,held(13)||pad.axes[1]>.55,held(14)||pad.axes[0]<-.55,held(15)||pad.axes[0]>.55,...[0,1,2,3,4,5,9,8,6,7].map(held)]
    if(this.g.pages.kind&&Math.abs(pad.axes[3])>.2){
      this.g.pages.el.querySelector('.paper').scrollTop+=pad.axes[3]*12
    }
    if(!b[4])this.down.delete('pad')
    for(let i=0;i<b.length;i++)if(b[i]&&(!this.previous[i]||(i<4&&now>=this.nextRepeat))){
      this.mode('pad');this.engaged=true
      this.g.audio.unlock()
      this.nextRepeat=now+(this.previous[i]?160:350)
      this.padCommand(i)
      break
    }
    this.previous=b
  }
  padCommand(i){
    const g=this.g,p=g.pages
    if(g.loading){
      if(i===4)document.querySelector('#loading button')?.click()
      return
    }
    if(!p.kind){
      if(i>11)return
      if(i===4)this.press('pad')
      const cmd=['up','down','up','down','parry','pause','rally','book','party','kitchen','pause','map'][i]
      g.do(cmd)
      return
    }
    if(i<4){this.nav(i);return}
    if(i===12||i===13){this.next(i===12?-1:1);return}
    const el=document.activeElement
    if(i===4){
      if(el?.tagName==='SELECT'){this.nav(3);return}
      if(p.el.contains(el)&&el!==p.el&&el?.matches('a,button'))el.click()
      else p.el.querySelector('[data-primary]')?.click()
    }
    if(i===5||i===10)p.back()
    if((i===8||i===9)&&p.camp)p.open(pages[(pages.indexOf(p.kind)+(i===8?3:1))%4])
    if(i===7&&p.camp)p.open('book')
    if(i===11&&p.camp)p.open('map')
    if(i===6&&p.kind==='book')p.el.querySelector('[data-go="buy"]:not(:disabled)')?.click()
  }
}
