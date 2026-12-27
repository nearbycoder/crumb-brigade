// Automated WCAG checks of interactive states, including visible values and keycaps.
import assert from 'node:assert/strict'
import {runner,checkpoint} from './fixtures.mjs'
import {createRequire} from 'node:module'
const axe=createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const qa=await runner(process.env.ENGINE||'chromium')
const checks=[]
let total=0
async function check(page,state){
  total++
  if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:axe})
  await page.waitForTimeout(225)
  const result=await page.evaluate(async ()=>{
    const test=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
    return test.violations.map(v=>[v.id,v.nodes.slice(0,5).map(n=>n.target.join(' ')+' '+n.failureSummary)])
  })
  if(result.length){
    checks.push({state,result})
    console.error(state,JSON.stringify(result))
  }else console.log('✓',state)
}
try{
  for(const width of [1440,320]){
    const page=await qa.open({width,height:width===320?568:900,preferences:{master:false},manual:true})
    await page.evaluate(()=>window.frame(80,25))
    await check(page,'First pea '+width)
    await page.keyboard.press('Space')
    await page.evaluate(()=>window.frame(30,24))
    await check(page,'First victory '+width)
    await page.close()
  }
  const page=await qa.open({width:1366,height:768,save:checkpoint(12,'trap'),manual:true,preferences:{master:false}})
  const advance=async key=>{await page.keyboard.press(key);await page.evaluate(()=>window.frame(40,2))}
  await check(page,'Resume')
  await advance('Enter')
  await check(page,'Chapter note')
  await advance('Enter')
  await check(page,'Veteran brigade')
  for(const [key,title] of [['b','Skill tree'],['k','Kitchen'],['t','Brigade'],['m','Journey'],['b','Recipes']]){
    await advance(key);await check(page,title)
  }
  await page.locator('[data-go="mode:1"]').click()
  await check(page,'Training')
  await advance('Escape');await advance('Escape')
  await check(page,'Pause')
  for(const kind of ['options','data','help','credits']){
    await page.locator('[data-go="open:'+kind+'"]').click()
    await check(page,kind)
    await advance('Escape')
  }
  await page.close()
  for(const width of [320,667]){
    const trip=checkpoint(19,'armor',s=>s.foe===12&&s.signal)
    trip.call('offline',7200)
    const p=await qa.open({touch:true,width,height:width===320?568:375,save:trip,manual:true,preferences:{master:false,quiet:true}})
    const hit=code=>p.locator('[data-go="'+code+'"]').first().tap()
    await hit('resume')
    await p.evaluate(()=>window.frame())
    await check(p,'Boss warning '+width)
    await p.locator('#recipes').tap()
    await check(p,'High balance '+width)
    await hit('open:party')
    await hit('record')
    await check(p,'Saved formation '+width)
    await p.close()
  }
  const carry=await qa.open({width:390,height:844,touch:true,manual:true,preferences:{master:false},save:checkpoint(20,'trap',s=>s.steps===5)})
  await carry.locator('[data-go=resume]').tap()
  await carry.evaluate(()=>window.frame())
  await check(carry,'Carry')
  await carry.close()
  const ending=await qa.open({width:568,height:320,touch:true,manual:true,preferences:{master:false},save:checkpoint(21,'storm')})
  const hit=code=>ending.locator('[data-go="'+code+'"]').first().tap()
  await hit('resume')
  await check(ending,'Ending')
  for(let i=0;i<3;i++)await hit('nextPage')
  await check(ending,'Final credits')
  await hit('back')
  await check(ending,'Remix list')
  await ending.close()
  if(process.argv.includes('--site')){
    const site=await qa.open({home:true})
    await check(site,'Home')
    await site.setViewportSize({width:375,height:667})
    await check(site,'Home mobile')
    await site.locator('[data-menu]').click()
    await check(site,'Tonight’s menu')
    for(const food of ['toast','jam','butter','pea'])await site.locator('[data-food='+food+']').click()
    await check(site,'Hidden order')
    await site.keyboard.press('Escape')
    await site.locator('[data-zoom]').click()
    await check(site,'Gallery')
    await site.keyboard.press('Escape')
    await site.locator('footer [data-credits]').click()
    await check(site,'Site credits')
    await site.keyboard.press('Escape')
    await site.locator('[data-watch]').first().click()
    await check(site,'Trailer')
  }
  assert.deepEqual(qa.errors,[])
  assert.equal(checks.length,0,'States with violations')
  console.log('Checked',total,'states.')
}finally{await qa.close()}
