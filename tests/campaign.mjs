// Five independent browser journeys. We drive real buttons and inspect the
// simulation read-only. Advancing the animation clock shortens the test, without
// shortening a Blood turn or skipping any combat, prices, unlocks or story.
import assert from 'node:assert/strict'
import {runner} from './fixtures.mjs'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
const padKeys={up:12,down:13,pause:9,book:3,kitchen:5,party:4,map:8,back:1,parry:0,rally:2}
const kb={up:'ArrowUp',down:'ArrowDown',pause:'Escape',book:'b',kitchen:'k',party:'t',map:'m',back:'Escape',parry:'Space',rally:'r'}
const layout={key:[1280,720],mouse:[1366,768],touch:[390,844],tablet:[820,1180],pad:[1140,680]}
export class Driver{
  constructor(page,method){this.page=page;this.method=method}
  async pad(index){
    return this.page.evaluate(i=>{
      const b=pad.buttons[i]
      b.pressed=true;b.value=1;window.frame()
      b.pressed=false;b.value=0;window.frame()
    },index)
  }
  async press(command){
    if(this.method==='key')return this.page.keyboard.press(kb[command])
    if(this.method==='pad')return this.pad(padKeys[command])
    if(command==='back')return this.hit('#panel [data-go="back"]')
    return this.hit('#battle [data-do="'+command+'"]')
  }
  async hit(css){
    const p=this.page
    const button=p.locator(css).filter({visible:true}).first()
    assert.ok(await button.count(),'no button '+css+' on '+await p.locator('#panel').getAttribute('class'))
    assert.ok(await button.isEnabled(),'disabled '+css)
    if(this.method==='mouse'){await button.click();return}
    if(this.method==='touch'||this.method==='tablet'){await button.tap();return}
    for(let n=0;n<55;n++){
      if(await button.evaluate(el=>el===document.activeElement)){
        if(this.method==='key')await p.keyboard.press('Enter')
        else await this.pad(0)
        return
      }
      // Tab or a controller trigger cycles the actual interactive elements.
      if(this.method==='key')await p.keyboard.press('Tab')
      else await this.pad(7)
    }
    throw Error('focus never reached '+css+' ('+await p.evaluate(()=>document.activeElement.outerHTML.slice(0,140))+')')
  }
  async menu(command){return this.hit('#panel [data-go="'+command+'"]')}
  async primary(){return this.hit('#panel [data-primary]')}
  async learn(id){
    const target=Math.floor(id/10)
    const p=this.page
    for(let i=0;i<9;i++){
      const branch=Number(await p.locator('.chooseBranch select').inputValue())
      if(branch===target)break
      await this.menu('branch:'+((branch+((target+9-branch)%9<5?1:8))%9))
    }
    if(!await p.locator('[data-node="'+id+'"].chosen').count())await this.menu('node:'+id)
    await this.menu('buy')
    assert.equal(await p.evaluate(i=>window.sim.state.levels[i],id),1,'learn '+id)
  }
  async align(s){
    if(s.target!==s.lane)await this.press(s.target===(s.lane+1)%3?'down':'up')
  }
}
export async function journey(qa,method){
  const [width,height]=layout[method]
  const page=await qa.open({width,height,manual:true,touch:['touch','tablet'].includes(method),pad:method==='pad',preferences:{master:false}})
  const d=new Driver(page,method)
  const shop=[0,60,61,63,62,65,50,70,10,20,21,71,30,31,40,42,64,66,67,69,1,2,3,5,43,44,46,48,49,22,23,25,27,33,35,37,75,80,82,84,86,88,89,73,74,76,78,79,77,72,68,52,54,56,58,59,51,53,55,57]
  let bought=0,watch=0,visits=[],ranked=0,party=false,dish=false,manual=0,remixed=false
  try{
    await page.evaluate(()=>window.frame(100,20))
    assert.equal(await page.evaluate(()=>window.sim.state.timer),6)
    if(method==='pad'){
      await d.press('up')
      assert.equal(await page.locator('#parry kbd').textContent(),'A')
      await d.press('down')
      await page.evaluate(()=>{window.pad.connected=false;window.frame()})
      assert.ok(await page.locator('#panel.pause').count())
      assert.match(await page.locator('#pageTip').innerText(),/disconnected/)
      await page.evaluate(()=>{window.pad.connected=true;window.frame()})
      await d.primary()
    }
    await d.press('parry')
    assert.equal(await page.evaluate(()=>window.sim.state.perfects),1)
    await d.press('pause')
    await d.menu('open:options')
    await d.menu('simopt:3')
    await d.menu('setting:flashes')
    await d.press('back');await d.press('back')
    assert.equal(await page.evaluate(()=>window.sim.state.assist),1)
    let lastShop=0,course=-1,tries=0
    while(tries++<1800){
      const s=await page.evaluate(({lastShop,first,ids,crew})=>{
        const g=window.sim,s=g.state
        let frames=0
        while(document.querySelector('#loading').hidden&&!document.querySelector('#panel').open&&frames++<260){
          if(s.rest===0&&!s.recovery){
            if(s.burst===100&&s.farthest>0&&s.stage<20&&(!g.stat(17)||s.signal)&&(!g.stat(14)||!s.charge))break
            if(s.timer<=g.stat(5)+1&&(!g.stat(12)||!g.stat(13)||s.stage===20))break
          }
          if(first&&s.crumbs>=g.cost(0)||s.farthest>=1&&!s.levels[60]&&s.crumbs>=g.cost(60)||
             s.levels[60]&&!s.levels[61]&&g.offer(61)===0||
             s.farthest>=3&&!crew||s.stage<20&&s.played>lastShop+1600&&s.crumbs>=60)break
          window.frame(99)
        }
        return {
          loading:!document.querySelector('#loading').hidden,
          panel:document.querySelector('#panel').open?document.querySelector('#panel').className:'',
          stage:s.stage,waiting:s.waiting,played:s.played,crumbs:s.crumbs,spice:s.spice,farthest:s.farthest,
          wins:s.wins,allies:s.allies,timer:s.timer,lane:s.lane,target:s.target,burst:s.burst,signal:s.signal,
          watch:s.levels[60],scout:s.levels[61],charge:s.charge,guards:s.guards,rest:s.rest,recovery:s.recovery,
          available:ids.filter(i=>g.offer(i)===0),hp:s.hp,threshold:g.stat(5)+1,cost:g.cost(0),price:g.cost(60)
        }
      },{lastShop,first:!bought,ids:shop,crew:party})
      if(s.loading){
        // The synthetic clock may advance a chapter faster than the network.
        // Read the new story or combat state only after the scene is ready.
        await page.locator('#loading').waitFor({state:'hidden',timeout:30000})
        continue
      }
      if(s.stage!==course){
        visits.push(s.stage)
        course=s.stage
        if(process.env.QA_VERBOSE)console.log(method,'course',course+1,Math.floor(s.played/50),'s',s.crumbs,'crumbs ·',bought,'nodes')
      }
      if(s.panel==='story'){await d.primary();continue}
      if(s.panel==='ending'){
        for(let i=0;i<3;i++)await d.primary()
        assert.ok(await page.locator('#panel.credits').count())
        await d.primary()
        assert.ok(await page.locator('#panel.post').count())
        await d.menu('remix:1')
        assert.equal(await page.evaluate(()=>window.sim.state.remix),1)
        remixed=true
        break
      }
      assert.equal(s.panel,'')
      if(s.farthest>=3&&!party){
        await d.press('party')
        await d.menu('member:1');await d.menu('move:1')
        await d.menu('record');await d.menu('move:0');await d.menu('equip')
        assert.equal(await page.evaluate(()=>window.sim.state.team[1]),1)
        await d.menu('move:0')
        await d.press('back')
        party=true
        continue
      }
      if(!dish&&s.spice>=4&&s.allies){
        await d.press('kitchen')
        await d.menu('cook')
        assert.equal(await page.evaluate(()=>window.sim.state.meal),1)
        await d.press('back')
        dish=true;continue
      }
      if(s.stage<20&&((!bought&&s.crumbs>=s.cost)||s.allies&&!s.watch&&s.crumbs>=s.price||
        s.watch&&!s.scout&&s.available.includes(61)||s.played>lastShop+1600&&s.scout&&s.crumbs>=60)){
        lastShop=s.played
        await d.press('book')
        for(const i of s.available){
          if(!await page.evaluate(i=>window.sim.offer(i)===0,i))continue
          await d.learn(i)
          if(i===60)watch=s.played
          bought++
          if(!s.scout)break
        }
        if(s.scout&&await page.evaluate(()=>window.sim.state.crumbs>50)){
          await d.menu('mode:1')
          await d.menu('batch:5')
          for(const i of [1,0,4,3,2,5]){
            const pay=page.locator('[data-go="rank:'+i+'"]:enabled')
            if(!await pay.count())continue
            await d.menu('rank:'+i)
            ranked++
          }
        }
        await d.press('back')
        continue
      }
      if(!s.rest&&!s.recovery){
        if(s.farthest&&s.burst===100&&s.stage<20){await d.press('rally');continue}
        if(s.timer<=s.threshold){
          await d.align(s)
          await d.press('parry')
          manual++
        }
      }
      await page.evaluate(()=>window.frame(20))
    }
    const result=await page.evaluate(()=>{
      const g=window.sim,s=g.state
      return {course:s.stage+1,delivery:s.delivery,auto:s.guards,perfects:s.perfects,links:s.links,seconds:Math.round(s.played/50),valid:g.call('validate'),saved:!!localStorage.getItem('crumb-brigade:v1')}
    })
    console.log(method,{bought,ranked,watch:watch/50,party,dish,manual,remixed,...result})
    assert.equal(new Set(visits).size,22)
    assert.ok(result.valid&&result.delivery===1&&result.auto>0&&result.saved&&party&&dish&&ranked&&remixed)
    assert.ok(bought>=20)
  }catch(e){
    await mkdir('.work/errors',{recursive:true})
    await page.screenshot({path:'.work/errors/'+method+'.png'})
    console.error(method,await page.evaluate(()=>[document.activeElement?.outerHTML.slice(0,180),document.querySelector('#panel')?.className,window.sim?.state.stage]))
    throw e
  }finally{await page.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const qa=await runner(process.env.ENGINE||'chromium')
 try{
   const methods=process.argv.slice(2)
   for(const method of methods.length?methods:['mouse','key','touch','tablet','pad'])await journey(qa,method)
   assert.deepEqual(qa.errors,[])
 }finally{await qa.close()}
}
