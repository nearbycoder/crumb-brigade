// Decode the deliverables and verify formats, levels, duration and seeking.
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {cues} from '../docs/play/captions.js'
import {storyboard} from '../tools/shot-list.mjs'
const stage=JSON.parse(readFileSync('docs/release.json'))
const encoding='utf8'
const probe=path=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams','-show_format',path],{encoding}))
const scan=(path,args)=>{
  const r=spawnSync('ffmpeg',['-nostdin','-hide_banner','-nostats','-v','info','-threads','2','-xerror','-i',path,...args,'-f','null','-'],{encoding})
  assert.equal(r.status,0,r.stderr)
  return r.stderr
}

function video(path,width,height,count,withSound=true){
  const {streams,format}=probe(path)
  const [v,a]=streams
  assert.equal(v.codec_name,'h264')
  assert.equal(v.pix_fmt,'yuv420p')
  assert.deepEqual([v.width,v.height,v.r_frame_rate,Number(v.nb_frames)],[width,height,'30/1',count])
  assert.equal(Number(format.duration),count/30)
  assert.equal(streams.length,withSound?2:1)
  const bytes=readFileSync(path)
  assert.ok(bytes.indexOf('moov')>0&&bytes.indexOf('moov')<bytes.indexOf('mdat'),'faststart')
  assert.ok(bytes.length<(withSound?95:12)*1000000)
  const report=scan(path,['-an','-vf','blackdetect=d=0.4:pix_th=0.05,freezedetect=n=-52dB:d=3'])
  assert.doesNotMatch(report,/black_start:|freeze_start:/)
  if(withSound){
    assert.equal(v.color_space,'bt709')
    assert.equal(a.codec_name,'aac')
    assert.equal(a.sample_rate,'48000')
    assert.equal(a.channels,2)
    assert.ok(Math.abs(Number(a.duration)-Number(format.duration))<.04)
    const levels=scan(path,['-vn','-af','ebur128=peak=true:framelog=verbose']).split('Summary:').pop()
    const loudness=Number(levels.match(/I:\s*(-?[\d.]+) LUFS/)?.[1])
    const peak=Number(levels.match(/Peak:\s*(-?[\d.]+) dB/)?.[1])
    assert.ok(loudness>=-18&&loudness<=-14,levels)
    assert.ok(peak<=-1,levels)
    console.log('✓',path,count,'frames,',loudness,'LUFS,',peak,'dBTP')
  }else console.log('✓ Silent press shot,',count,'frames,',bytes.length,'bytes')
}
assert.equal(storyboard().reduce((sum,clip)=>sum+clip.frames,0),1440)
video('docs/'+stage.trailerHD,1920,1080,1440)
video('docs/'+stage.trailer,1280,720,1440)
video('press/gameplay.mp4',1920,1080,216,false)
const press=JSON.parse(readFileSync('press/gameplay.json'))
assert.deepEqual(press.events.filter(c=>c.name==='crunch').map(c=>Math.round(c.at*30)),[28,99,170])
for(const path of [...stage.screenshots,stage.poster]){
  const [jpeg]=probe('docs/'+path).streams
  assert.deepEqual([jpeg.codec_name,jpeg.width,jpeg.height],['mjpeg',1920,1080])
}
const audio=readdirSync('docs/assets/audio').filter(f=>f.endsWith('.mp3'))
assert.equal(audio.length,50)
for(const file of audio){
  const path='docs/assets/audio/'+file
  const {streams,format}=probe(path)
  const key=file.replace('.mp3','')
  assert.equal(streams[0].codec_name,'mp3')
  assert.equal(streams[0].sample_rate,'48000')
  if(cues[key])assert.ok(Math.abs(Number(format.duration)*1000-cues[key][2])<100,key)
  const log=scan(path,['-af','volumedetect'])
  const level=Number(log.match(/max_volume: (-?[\d.]+) dB/)?.[1])
  assert.ok(level>-50&&level<=0,key+' '+level)
}
console.log('✓ Decoded all game audio files and checked dialogue lengths, stills, poster and impact frames')
