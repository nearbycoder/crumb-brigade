// Deterministic stereo edit at 48 kHz. The simulation's exact hit frames,
// randomized gameplay pitch and timing offsets come from each capture log.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {storyboard} from '../shot-list.mjs'
import {spoken,writeScript} from './script.mjs'
const hz=48000, frames=hz*48, cache=new Map()
const channels=2
const samples=new Float32Array(frames*channels)
const dir='.work/edit/'
mkdirSync(dir,{recursive:true})
function read(name){
  if(cache.has(name))return cache.get(name)
  const file=name==='narration'?'source/sound/narration.flac':'docs/assets/audio/'+name+'.mp3'
  const filters=name==='narration'?['-af','highpass=f=80,loudnorm=I=-16.2:TP=-2.5:LRA=8']:[]
  const data=run('ffmpeg',['-loglevel','error','-i',file,...filters,'-ac','2','-ar',String(hz),'-f','f32le','-'],{maxBuffer:48*1024**2})
  const audio=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
  cache.set(name,audio)
  return audio
}
const smooth=x=>x<0?0:x>=1?1:x*x*(3-2*x)
const duck=new Float32Array(frames)
for(const [a,b] of spoken){
  for(let i=Math.floor((a-.21)*hz);i<Math.min(frames,(b+.41)*hz);i++){
    const t=i/hz
    duck[i]=Math.max(duck[i],smooth((t-a+.21)/.19)*smooth((b+.41-t)/.39))
  }
}
function add(name,start,gain,{length=48,offset=0,attack=.002,tail=.035,pitch=1,pan=0,under=0}={}){
  const data=read(name)
  const count=Math.min(Math.floor((data.length/2-2-offset*hz)/pitch),Math.round(hz*length))
  const first=Math.round(start*hz)
  const l=Math.sqrt(1-pan),r=Math.sqrt(1+pan)
  for(let i=0;i<count&&i+first<frames;i++){
    const v=i+first
    const g=gain*smooth(i/(attack*hz))*smooth((count-i)/(tail*hz))*(1-under*duck[v])
    const j=i*pitch+offset*hz,s=Math.floor(j),f=j-s
    samples[v*2]+=g*l*(data[s*2]*(1-f)+data[s*2+2]*f)
    samples[v*2+1]+=g*r*(data[s*2+1]*(1-f)+data[s*2+3]*f)
  }
}
add('narration',0,1)
add('march',0,.91,{length:20.44,tail:.80,under:.56})
add('duel',20.15,.94,{length:14.74,attack:.05,tail:.42,under:.53})
add('embers',34.58,.72,{offset:29.1,length:7.87,attack:.48,tail:.74,under:.4})
add('embers',42.39,.95,{offset:52.34,length:5.61,attack:.25,tail:.93,under:.43})
// The dome announces its return. A kitchen chime hangs over the last word.
add('slam',38.379,.45,{pitch:1.02,under:.52})
add('chime',42.55,.44,{pitch:1.28,under:.35})
add('chime',46.48,.37,{pitch:1,under:.3})
const levels={appetizer:1.03,pea:.98,swap:.87,learn:1.4,upgrade:1.15,butter:1.15,jam:1,pepper:.96,watch:1.12,kitchen:1.12,soup:.87,pastry:.88,chair:.055,cloche:1.08,title:.45}
const detail={forks:.58,swish:.85,coins:.96,dash:.82,slide:1.26,splat:1.20,clang:.52,crunch:.98,sneeze:1.05,bubble:1.03,sparkle:1.36}
const pans={splat:.26,slide:-.33,coins:.20,swish:-.20,forks:.22,clang:.36,parry:-.14,sneeze:-.25,zap:.28,dash:-.24}
for(const {name,sound,frames,start} of storyboard()){
  const captured=JSON.parse(readFileSync(sound||'.work/footage/'+name+'.json','utf8'))
  if(captured.frames<frames)throw Error('Capture is incomplete for '+name)
  const records=[]
  for(const e of captured.events){
    if(e.at>=frames/30)continue
    const twin=records.find(r=>r.name===e.name&&Math.abs(r.at-e.at)<.074)
    if(!twin)records.push(e)
    else if(twin.volume<e.volume)Object.assign(twin,e)
  }
  for(const e of records){
    const at=start/30+e.at+e.delay
    const headroom=(start+frames)/30-at
    if(headroom<-.005)continue
    const transition=name==='pastry'||name==='cloche'?.29:.64
    const gain=.45*levels[name]*(detail[e.name]??1)*e.volume
    add(e.name,at,gain,{pitch:e.pitch,under:.37,pan:pans[e.name]??0,length:headroom+transition,tail:.18})
  }
}
writeFileSync(dir+'timeline.f32',new Uint8Array(samples.buffer))
run('ffmpeg',['-y','-loglevel','error','-f','f32le','-ar','48000','-ac','2','-i',dir+'timeline.f32','-af','alimiter=level=0:limit=.82:attack=5:release=65:latency=1','-c:a','pcm_s24le',dir+'mix.wav'])
writeScript()
console.log('Narration, score and captured sound cues rendered to 48 kHz stereo.')
