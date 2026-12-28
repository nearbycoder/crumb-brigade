// Check the actual published files over HTTP. QA_BASE can point at a deployment.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {join,relative,extname} from 'node:path'
import {serve} from '../tools/serve.mjs'
const local=process.env.QA_BASE?null:await serve()
const root=process.env.QA_BASE||'http://127.0.0.1:'+local.address().port+'/crumb-brigade/'
assert.ok(root.endsWith('/'),'QA_BASE must include the trailing slash')
const media={
  '.wasm':'application/wasm','.js':/(?:text|application)\/javascript/,'.json':'application/json','.webmanifest':'application/manifest+json',
  '.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml',
  // Pages serves MP3 as audio/mp3. The development server uses audio/mpeg.
  '.woff2':/(?:font\/woff2|application\/font-woff2)/,'.mp3':/^audio\/(?:mp3|mpeg)$/,'.vtt':'text/vtt',
  '.mp4':'video/mp4','.jpg':'image/jpeg','.txt':'text/plain'
}
try{
  const paths=(await readdir('docs',{recursive:true,withFileTypes:true}))
    .filter(e=>e.isFile()&&e.name!=='.nojekyll')
    .map(e=>relative('docs',join(e.parentPath,e.name)).replaceAll('\\','/'))
  let files=0,bytes=0
  async function file(id){
    const url=new URL(id.replace(/index\.html$/,''),root)
    const [data,response]=await Promise.all([readFile('docs/'+id),fetch(url,{redirect:'error'})])
    assert.equal(response.status,200,id+' status '+response.status)
    const type=response.headers.get('content-type')?.split(';')[0]
    const expect=media[extname(id)]
    if(expect instanceof RegExp)assert.match(type,expect,id)
    else assert.equal(type,expect,id+' MIME')
    const copy=Buffer.from(await response.arrayBuffer())
    assert.ok(copy.equals(data),id+' differs from the checkout')
    files++
    bytes+=data.length
    if(extname(id)==='.mp4'){
      const start=data.length-1024
      const partial=await fetch(url,{headers:{Range:'bytes='+start+'-'}})
      assert.equal(partial.status,206,id+' must support seeking')
      assert.equal(partial.headers.get('content-range'),`bytes ${start}-${data.length-1}/${data.length}`)
      assert.ok(Buffer.from(await partial.arrayBuffer()).equals(data.subarray(start)),id)
    }
  }
  // Avoid a burst of parallel requests to the published server.
  const pool=Array.from({length:3},async()=>{while(paths.length)await file(paths.shift())})
  await Promise.all(pool)
  console.log('✓',files,'files,',bytes,'bytes served unchanged at',root)
  console.log('✓ Content types, document routes, and range seeking on both videos')
}finally{local?.close()}
