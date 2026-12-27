import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {crew} from '../docs/play/tale.js'
import {cues} from '../docs/play/captions.js'
import {gallery} from '../docs/gallery.js'
import {node} from '../docs/play/schema.js'
const file=id=>readFileSync('docs/'+id)
const release=JSON.parse(file('release.json'))

test('the integration manifest resolves to the shipped gallery, voice, game and video',()=>{
  const r=release
  assert.equal(r.slug,'crumb-brigade')
  assert.equal(r.title,'Crumb Brigade')
  assert.equal(r.repo,'https://github.com/nearbycoder/'+r.slug)
  assert.equal(r.play,'play/')
  assert.equal(r.wasm,r.play+'game.wasm')
  assert.equal(r.upgradeCount,node.length)
  assert.equal(r.upgradeCount,JSON.parse(file('upgrades.json')).upgrades.length)
  assert.equal(r.voiceName,crew[0][0])
  assert.equal(r.voiceText,cues.pip1[1])
  assert.equal(r.voice,'assets/audio/pip1.mp3')
  assert.deepEqual(r.screenshots,gallery.map(({id})=>'media/'+id+'.jpg'))
  assert.ok(gallery.length>=5&&gallery.every(s=>s.alt&&s.name))
  const shots=[r.cover,r.poster,...r.screenshots]
  const hashes=shots.map(id=>createHash('sha256').update(file(id)).digest('hex'))
  assert.equal(new Set(hashes).size,shots.length)
  for(const path of [...shots,r.play+'index.html',r.wasm,r.trailer,r.trailerHD,r.captions,r.transcript,r.voice]){
    assert.match(path,/^[a-z\d][a-z\d/-]*\.[a-z0-9]+$/)
    assert.ok(statSync('docs/'+path).size>0,path)
  }
  const page=file('index.html').toString()
  for(const s of [r.tagline,r.cover,r.poster,r.play,r.trailer,r.trailerHD,r.captions,r.transcript,r.repo,'https://buymeacoffee.com/nearbycoder']){
    assert.ok(page.includes(s),s)
  }
})

test('timed English captions are ordered, readable, and match the transcript',()=>{
  const raw=file(release.captions).toString().trim().split(/\r?\n\r?\n/)
  assert.equal(raw.shift(),'WEBVTT')
  assert.ok(raw.length>=20)
  const transcript=file(release.transcript).toString().replace(/\s+/g,' ')
  const stamp=s=>Date.parse('2000-01-01T'+s+'Z')-Date.UTC(2000,0)
  let last=0
  for(const [i,block] of raw.entries()){
    const [index,times,...lines]=block.split(/\r?\n/)
    const [a,,b]=times.split(' ')
    const start=stamp(a),end=stamp(b)
    assert.equal(Number(index),i+1)
    assert.ok(start>=last&&end>start&&end<=48000)
    last=end
    const value=lines.join(' ')
    assert.ok(lines.length<=2&&lines.every(line=>line.length<=44),value)
    assert.ok(1000*value.length/(end-start)<=20,value)
    assert.ok(transcript.includes(value),value)
  }
})

test('browser assets are local, named consistently and within deployment size limits',()=>{
  const names=readdirSync('docs',{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
  for(const file of names){
    const path=file.parentPath+'/'+file.name
    assert.ok(statSync(path).size<100*1024**2,path)
    if(!/\.(css|html|js)$/.test(path))continue
    const text=readFileSync(path,'utf8')
    assert.doesNotMatch(text,/(?:src|poster)="(?:\/|https?:)|(?:fetch\(|url\()['"]?(?:https?:|\/)|(?:href|src)="file:/,path)
    assert.doesNotMatch(text,/\b(?:localhost|127\.0\.0\.1|Pip)\b|\.work\//,path)
  }
  assert.equal(Object.keys(cues).length,26)
  for(const key of Object.keys(cues))assert.ok(file('assets/audio/'+key+'.mp3').length>2000,key)
  for(const name of ['fraunces','nunito','berkshire-swash'])assert.match(file('assets/fonts/'+name+'.txt').toString(),/SIL Open Font License/i)
})
