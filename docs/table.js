import {gallery} from './gallery.js'
import {cues} from './play/captions.js'
import {crew} from './play/tale.js'
import {loadImage,performer,shadow} from './play/paint.js'
import {wireController} from './table-pad.js'

const $=selector=>document.querySelector(selector)
const $$=selector=>Array.from(document.querySelectorAll(selector))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const film=$('#film'),voice=$('#castAudio'),sample=$('#sample')
const menu=$('#menu'),viewer=$('#viewer'),order=$('#order'),theatre=$('#theatre')
const actors=$$('[data-actor]')
wireController({trailer:theatre,viewer,film,slide})
const roles=[
  'Sourdough duelist · Turns a well-timed parry into a perfect hit.',
  'Butter privateer · Her knife leaves a slick for the rest of the crew.',
  'Strawberry escape artist · Catches slippery rivals in a jam trap.',
  'Peppercorn knight · A sneeze, a parry, then a bolt of fork lightning.'
]
let actor=0,frame=gallery.findIndex(s=>s.id==='soup'),playedAt=-1000
const stopVoice=()=>voice.pause()

function openDialog(dialog) {
  stopVoice()
  const previous=$('dialog[open]')
  if(previous)previous.close()
  dialog.showModal()
  dialog.scrollTop=0
}
for(const dialog of $$('dialog')){
  dialog.addEventListener('close',()=>{if(inView&&!$('dialog[open]'))paintStage()})
  dialog.querySelector('[data-close]').onclick=()=>dialog.close()
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  })
}
for(const item of $$('[data-watch]'))item.onclick=()=>{
  openDialog(theatre)
  film.play().catch(()=>{}) // Native controls remain available if autoplay is blocked.
}
// WebKit may leave even a default track disabled. Start with English on,
// then respect changes made either in this toolbar or in the native player.
const cc=$('#cc')
const english=film.querySelector('track').track
function updateCaptions(){cc.setAttribute('aria-pressed',english.mode==='showing')}
film.addEventListener('loadedmetadata',()=>{
  english.mode='showing'
  updateCaptions()
},{once:true})
film.textTracks.addEventListener('change',updateCaptions)
cc.onclick=()=>{
  english.mode=english.mode==='showing'?'disabled':'showing'
  updateCaptions()
}
theatre.addEventListener('close',()=>film.pause())
for(const item of $$('[data-credits]'))item.onclick=()=>openDialog($('#credits'))
addEventListener('pagehide',()=>{film.pause();stopVoice()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){film.pause();stopVoice()}
})

function slide(delta) {
  frame=(frame+gallery.length+delta)%gallery.length
  const {id,name,alt}=gallery[frame]
  for(const shot of $$('.shot')){
    shot.src='media/'+id+'.jpg'
    shot.alt=alt
  }
  for(const title of $$('.sceneName'))title.textContent=name
  for(const count of $$('.frameNumber'))count.textContent=`${frame+1} of ${gallery.length}`
}
$('[data-zoom]').onclick=()=>{slide(0);openDialog(viewer)}
for(const button of $$('[data-slide]'))button.onclick=()=>slide(Number(button.dataset.slide))
for(const container of [viewer,$('.album')])container.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();slide(e.key==='ArrowLeft'?-1:1)
  }
}
let startX,startY
viewer.ontouchstart=e=>{
  if(e.touches.length===1){
    startX=e.touches[0].clientX
    startY=e.touches[0].clientY
  }else startX=null
}
viewer.ontouchend=e=>{
  if(startX==null||e.touches.length)return
  const x=e.changedTouches[0].clientX-startX,y=e.changedTouches[0].clientY-startY
  if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)*1.6)slide(x<0?1:-1)
  startX=null
}

function voiceIcon(){
  const playing=!voice.paused&&!voice.ended
  sample.classList.toggle('playing',playing)
  sample.setAttribute('aria-label',(playing?'Stop ':'Play ')+crew[actor][0]+'’s voice')
}
function perform(index){
  stopVoice()
  actor=index
  actors.forEach((el,i)=>el.setAttribute('aria-pressed',actor===i))
  const id=crew[actor][1]+'0'
  $('#quote').textContent='“'+cues[id][1]+'”'
  $('#role').textContent=roles[actor]
  voice.src='assets/audio/'+id+'.mp3'
  playedAt=performance.now()
  voiceIcon()
  voice.play().catch(voiceIcon)
}
for(const name of ['playing','pause','ended','error'])voice.addEventListener(name,voiceIcon)
actors.forEach((el,i)=>el.onclick=()=>perform(i))
sample.onclick=()=>voice.paused?perform(actor):stopVoice()

// Reuse the game's articulated sprites, only painting while the cast is in view.
const stage=$('.actors')
let ready=false,inView=false,lastDraw=0,raf=0
async function paintStage(){
  if(!ready){
    try{await Promise.all(['party','gear'].map(key=>loadImage(key)))}catch{return}
    if(ready)return
    ready=true
    for(const sprite of $$('.sprite')){
      const canvas=document.createElement('canvas')
      canvas.width=538;canvas.height=504
      canvas.setAttribute('aria-hidden','true')
      sprite.replaceChildren(canvas)
    }
  }
  if(!raf)raf=requestAnimationFrame(draw)
}
function draw(now){
  raf=0
  if(!inView||$('dialog[open]'))return
  if(!reduced.matches)raf=requestAnimationFrame(draw)
  if(!reduced.matches&&now-lastDraw<1000/30)return
  lastDraw=now
  const t=reduced.matches?0:now/1000
  actors.forEach((button,i)=>{
    const c=button.querySelector('canvas').getContext('2d')
    c.clearRect(0,0,538,504)
    const leap=i===actor&&!reduced.matches?Math.sin(Math.max(0,Math.min(1,(now-playedAt)/430))*Math.PI):0
    const x=[262,268,269,241][i],u=[208,242,245,225][i]
    const y=442
    shadow(c,x,y,292,.94-leap*.48)
    performer(c,i,x,y,u,t*.51,{calm:reduced.matches,jump:leap*.15,guard:i===actor,scarf:.99})
  })
}
new IntersectionObserver(([entry])=>{
  inView=entry.isIntersecting
  if(inView)paintStage()
}).observe(stage)
reduced.addEventListener('change',()=>{if(inView)paintStage()})

const touchGuide=$('#controlList').innerHTML
const guides={
  key:[['Move','↑ ↓ or W S'],['Parry','Tap or hold Space'],['Rally','R'],['Recipes / kitchen','B / K'],['Brigade / map','T / M'],['Pause / mute','Esc or P / V'],['Menus','Tab or arrows · Enter · Esc']],
  pad:[['Move','D-pad or left stick'],['Parry','Tap or hold A'],['Rally','X'],['Recipes / kitchen','Y / RB'],['Brigade / map','LB / View'],['Pause','Start'],['Menus','A confirms · B backs out'],['Focus / scroll','Triggers / right stick']]
}
for(const tab of $$('[data-input]'))tab.onclick=()=>{
  for(const other of $$('[data-input]'))other.setAttribute('aria-pressed',tab===other)
  const guide=guides[tab.dataset.input]
  $('#controlList').innerHTML=guide?guide.map(([act,key])=>`<div><dt>${act}</dt><dd>${key}</dd></div>`).join(''):touchGuide
}

const sequence=['toast','jam','butter','pea']
const ticket=$('#ticket')
let taken=[]
function resetTicket(note){
  for(const el of taken)delete el.dataset.place
  taken=[]
  ticket.textContent=note
}
$('[data-menu]').onclick=()=>{
  resetTicket('Tap the ingredients in order.')
  openDialog(menu)
}
for(const link of $$('#menu a'))link.addEventListener('click',()=>menu.close())
for(const item of $$('[data-food]'))item.onclick=()=>{
  if(item.dataset.food!==sequence[taken.length]){
    resetTicket('The waiter sneezes. Start with the throne.')
    return
  }
  taken.push(item)
  item.dataset.place=taken.length
  ticket.textContent=taken.map(x=>x.textContent.trim()).join(' → ')+' …'
  if(taken.length===sequence.length){
    $('#royalArt').src='assets/art/order.webp'
    openDialog(order)
    const chime=new Audio('assets/audio/chime.mp3')
    chime.volume=.48
    chime.play().catch(()=>{})
  }
}

for(let i=0;i<20;i++){
  const mote=document.createElement('i')
  mote.style.cssText=`left:${(i*53.75+5)%94}%;animation-duration:${9+(i*7%5)}s;animation-delay:-${(i*7.4)%13}s;scale:${.5+(i%8)/9}`
  $('.floaters').append(mote)
}
