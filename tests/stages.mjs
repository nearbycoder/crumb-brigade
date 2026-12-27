// Geometry checks use earned states with a crowded late-game roster. The
// rendering harness can also keep the images for visual review with SNAPS=1.
import {runner,checkpoint} from './fixtures.mjs'
import {snap} from './site.mjs'
import assert from 'node:assert/strict'
const sizes=[[1440,900],[1280,720],[1024,768],[820,1180],[768,1024],[844,390],[667,375],[568,320],[430,932],[390,844],[375,667],[360,640],[320,568]]
const qa=await runner(process.env.ENGINE||'chromium')
let count=0
const issues=[]
async function inspect(p,name){
  const problems=await p.evaluate(()=>{
    const warnings=[]
    const active=document.querySelector('dialog[open]')||document.querySelector('#battle')
    const nodes=selector=>[...active.querySelectorAll(selector)].filter(e=>e.getClientRects().length)
    const box=n=>n.getBoundingClientRect()
    const msg=n=>n.id||n.dataset.go||n.dataset.do||n.className||n.tagName
    for(const el of nodes('#dock button,#hud button,.binding,.nameLine,#foe,#encounter,#prompt,#caption,button,.item,select,.funds,.bookHead h1,.prose h2,h2,.recap,.notice')){
      const b=box(el)
      if(b.right>innerWidth+.5||b.left<-.5)warnings.push('outside width '+msg(el)+' '+Math.round(b.right))
      if((el.matches('.binding,#battle button,.nameLine,#foe,#encounter,#prompt,#caption'))&&(b.bottom>innerHeight+1||b.top< -1))warnings.push('outside height '+msg(el))
      if(el.scrollWidth>el.clientWidth+3&&el.matches('.binding,.nameLine,.item,.funds,.bookHead h1,.prose h2,h2,.notice,button:not(.tool,.route,#rally,#parry)'))warnings.push('text wider than '+msg(el)+' by '+(el.scrollWidth-el.clientWidth))
    }
    const paper=active.querySelector('.paper')
    if(paper){
      const visible=box(paper)
      for(const el of nodes('.book .detail [data-primary],.kitchen .actions button,.epilogue [data-primary]')){
        const b=box(el)
        if(b.top<visible.top-1||b.bottom>visible.bottom+1)warnings.push('off page '+msg(el)+' by '+Math.ceil(b.bottom-visible.bottom))
      }
    }
    if(active.matches('.carrying')&&window.scene){
      const {heroX,u,plate}=window.scene
      const x=heroX+u*(plate*.70/window.sim.stat(19)+.132),y=window.scene.y(window.scene.lane)
      const tray={left:x-.705*u,right:x+.705*u,top:y-2.29*u,bottom:y-1.31*u}
      for(const el of nodes('.status,#hud button,#encounter,#prompt')){
        const box2=box(el)
        if(tray.left<box2.right&&tray.right>box2.left&&tray.top<box2.bottom&&tray.bottom>box2.top)warnings.push('plate under '+msg(el))
      }
    }
    const targets=nodes('.status,#hud button,#dock button,#encounter,#chain,#prompt,#caption,.tabs button,.bookHead .close,.funds,.bookFoot .return,.bookHead h1')
    for(let i=0;i<targets.length;i++){
      const a=box(targets[i])
      for(const next of targets.slice(i+1)){
        const b=box(next)
        const x=Math.min(a.right,b.right)-Math.max(a.left,b.left)
        const y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)
        if(Math.min(x,y)>2)warnings.push('overlap '+msg(targets[i])+' / '+msg(next)+' '+Math.round(x)+'×'+Math.round(y))
      }
    }
    return [...new Set(warnings)]
  })
  count++
  if(problems.length)issues.push([name,problems])
  await snap(p,name)
}
async function resize(p,width,height){
  await p.setViewportSize({width,height})
  await p.waitForFunction(()=>Math.abs(document.querySelector('#world').getBoundingClientRect().width-innerWidth)<1)
  await p.waitForTimeout(65)
  await p.evaluate(()=>window.frame(0))
}
try{
  for(const item of ['serpent','cloche','plate','credits']){
    const [stage,style,until]={
      serpent:[9,'storm',s=>s.foe===10&&s.signal&&s.timer>60],
      cloche:[19,'armor',s=>s.foe===12&&s.signal&&s.timer>60],
      plate:[20,'sword',s=>s.steps>4&&s.target===0&&s.lane===0&&s.timer>12],
      credits:[21,'trap']
    }[item]
    const g=checkpoint(stage,style,until)
    if(item!=='plate'){
      // Refund the purse on one path, and bank a capped offline award
      // for tallies in the tens of thousands in the shop and HUD.
      if(item==='cloche')for(const branch of [1,2,3,7,9])g.call('respec',branch)
      g.call('offline',9600)
    }
    const p=await qa.open({width:1280,height:720,manual:true,save:g,touch:true,preferences:{master:false,quiet:true}})
    const hit=what=>p.locator('[data-go="'+what+'"]').first().tap()
    const key=async k=>{await p.keyboard.press(k);await p.evaluate(()=>window.frame(0))}
    if(item==='plate')await p.evaluate(async()=>{
      const {Scene}=await import('./scene.js')
      const paint=Scene.prototype.paint
      Scene.prototype.paint=function(...args){window.scene=this;return paint.apply(this,args)}
    })
    await hit('resume');await p.evaluate(()=>window.frame())
    if(stage===21)await p.locator('#panel.ending').waitFor()
    for(const [width,height] of sizes){
      const prefix=item+'-'+width
      await resize(p,width,height)
      await inspect(p,prefix)
      if(item==='cloche'&&[1440,820,844,667,568,390,320].includes(width)){
        for(const [k,id] of [['b','tree'],['k','cook'],['t','team'],['m','journey'],['b','training']]){
          await key(k)
          if(id==='training')await hit('mode:1')
          await inspect(p,prefix+'-'+id)
        }
        await key('Escape')
      }
    }
    if(item==='credits'){
      for(let i=0;i<3;i++){await hit('nextPage');await inspect(p,'end-'+i)}
      await hit('back')
      await inspect(p,'remix-320')
      await hit('remix:2')
      await p.evaluate(()=>window.frame(30,15))
      await inspect(p,'remix-run-320')
    }
    assert.ok(await p.evaluate(()=>sim.call('validate')))
    await p.close()
  }
  console.log('Checked',count,'frames across',sizes.length,'viewport sizes.')
  assert.deepEqual(qa.errors,[])
  if(issues.length)console.error(JSON.stringify(issues,null,1))
  assert.equal(issues.length,0)
}finally{await qa.close()}
