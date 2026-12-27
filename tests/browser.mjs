import {journal,visibility,recovery} from './journal.mjs'
import {sound,controller,touch} from './inputs.mjs'
import {runner} from './fixtures.mjs'
import {site,video,coverPad} from './site.mjs'
import {budget} from './traffic.mjs'
import assert from 'node:assert/strict'
const qa=await runner(process.env.ENGINE||'chromium')
const suites={site,video,coverPad,sound,controller,touch,journal,visibility,recovery,budget}
const filters=process.argv.slice(2)
try{
  console.log(qa.browser.browserType().name(),qa.browser.version(),qa.root)
  for(const [name,test] of Object.entries(suites)){
    if(filters.length&&!filters.includes(name))continue
    await test(qa)
    assert.deepEqual(qa.errors,[])
  }
}finally{await qa.close()}
