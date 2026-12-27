// A controller can launch the game from the cover and operate each dialog.
// Only poll while a pad is connected. A mouse, touch or key takes over at once.
export function wireController({trailer,viewer,film,slide}){
  if(!navigator.getGamepads)return
  const start=document.querySelector('.hero a')
  const hint=document.querySelector('#padHints')
  let task=0,previous=[],repeatAt=0,marked=null
  const clear=()=>{
    marked?.classList.remove('padFocus')
    marked=null
    hint.hidden=true
  }
  const mark=el=>{
    if(!el)return
    clear()
    hint.hidden=false
    marked=el
    el.focus({preventScroll:true})
    el.classList.add('padFocus')
    el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
  }
  const pause=()=>{
    clear()
    previous=[]
    cancelAnimationFrame(task)
    task=0
  }
  function operate(i){
    const modal=document.querySelector('dialog[open]')
    const inScope=modal||document
    const targets=[...inScope.querySelectorAll('a:not(.skip),button,video')].filter(e=>e.getClientRects().length&&!e.disabled)
    const focused=targets.includes(document.activeElement)?document.activeElement:modal?targets[0]:start
    if(i===1){
      modal?.close()
      mark(modal&&targets.includes(document.activeElement)?start:
        document.activeElement?.matches('a,button')?document.activeElement:start)
      return
    }
    if(i===2&&modal===trailer){document.querySelector('#cc').click();return}
    if(i===3&&!modal){document.querySelector('.hero [data-watch]').click();mark(film);return}
    if(i===9&&!modal){start.click();return}
    if(i===0){
      if(focused===film){
        if(film.paused)film.play().catch(()=>{})
        else film.pause()
        return
      }
      mark(focused)
      focused.click()
      const next=document.querySelector('dialog[open]')
      if(next!==modal){
        mark(next===trailer?film:next?.querySelector('a,button')||document.activeElement)
      }else if(focused.hash?.startsWith('#')&&focused.getAttribute('href').startsWith('#')){
        mark(document.querySelector(focused.hash)?.querySelector('button,a')||start)
      }
      return
    }
    const delta=[4,6,12,14].includes(i)?-1:1
    if((i===14||i===15)&&modal===viewer){slide(delta);return}
    if((i===14||i===15)&&focused===film){
      if(Number.isFinite(film.duration))film.currentTime=Math.max(0,Math.min(film.duration,film.currentTime+5*delta))
      return
    }
    mark(targets[(targets.indexOf(focused)+delta+targets.length)%targets.length])
  }
  function read(now){
    let pad
    try{pad=Array.from(navigator.getGamepads()).find(p=>p&&p.connected!==false&&p.buttons?.length>=10)}catch{}
    if(!pad){pause();return}
    task=requestAnimationFrame(read)
    const b=pad.buttons.map(btn=>!!btn.pressed||btn.value>.55)
    b[12]||=pad.axes[1]<-.55;b[13]||=pad.axes[1]>.55
    b[14]||=pad.axes[0]<-.55;b[15]||=pad.axes[0]>.55
    const i=[0,1,2,3,4,5,6,7,9,12,13,14,15].find(i=>b[i]&&(!previous[i]||i>=12&&now>=repeatAt))
    if(i!==undefined){
      repeatAt=now+(previous[i]?155:365)
      operate(i)
    }
    previous=b
  }
  function resume(){if(!task)task=requestAnimationFrame(read)}
  for(const name of ['keydown','pointerdown'])addEventListener(name,clear,true)
  addEventListener('gamepadconnected',resume)
  addEventListener('pagehide',pause)
  addEventListener('pageshow',resume)
  resume()
}
