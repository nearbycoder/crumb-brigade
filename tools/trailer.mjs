// 30 fps, 1440 frames. The edit is defined by the in-game shot list and
// these normalized camera rectangles. Captions are a separate WebVTT track.
import {execFileSync} from 'node:child_process'
import {storyboard} from './shot-list.mjs'
import './trailer/mix.mjs'
import './trailer/titles.mjs'

const shots=storyboard()
const scratch='.work/edit/'
const frames=shots.reduce((n,s)=>n+s.frames,0)
const inputs=[]
const filters=[]
const fps=30
const wide=[0,0,1]
function move([x,y,w],[xx,yy,ww],a,b,cut=false){
  // Cubic sampling supports subpixel camera moves on 4:4:4 source footage.
  const u=cut?`between(on,${a},${b})`:`(.5-.5*cos(PI*clip((on-${a})/${b-a},0,1)))`
  const p=(v,d,dim)=>`'${dim}*(${v}+(${d-v})*${u})'`
  const l=p(x,xx,'W'),r=p(x+w,xx+ww,'W'),t=p(y,yy,'H'),bottom=p(y+w,yy+ww,'H')
  return `,perspective=x0=${l}:y0=${t}:x1=${r}:y1=${t}:x2=${l}:y2=${bottom}:x3=${r}:y3=${bottom}:interpolation=cubic:eval=frame`
}
const cameras={
  appetizer:move([.068,.321,.525],[.097,.322,.451],0,86),
  learn:move(wide,[.196,.282,.608],14,46),
  upgrade:move([.12,.329,.511],[.121,.155,.516],14,23),
  butter:move([.296,.113,.408],wide,36,49),
  jam:move(wide,[.601,.275,.396],35,62,true),
  kitchen:move(wide,[.196,.268,.601],15,46),
  chair:move([.3,.115,.424],[.354,.109,.301],0,110),
  cloche:move([.57,.31,.42],wide,33,119,true),
  title:move([.027,.109,.754],[.015,.105,.766],0,164)
}
const clips=[]
shots.forEach(({name,frames,source},i)=>{
  const path=source||'.work/footage/'+name+'.mkv'
  const count=Number(execFileSync('ffprobe',['-v','error','-count_packets','-select_streams','v:0','-show_entries','stream=nb_read_packets','-of','csv=p=0',path]))
  if(count<frames)throw Error(path+' needs '+frames+' frames, found '+count)
  inputs.push('-threads','2','-i',path)
  let filter=`[${i}:v]trim=end_frame=${frames},settb=1/${fps},setpts=N,setsar=1,format=yuv444p`+(cameras[name]||'')
  if(name==='title'){
    // Transparent, hand-lettered end title over the real walk home.
    filter+=`[walk];[${shots.length}:v]format=yuva444p,fade=t=in:d=0.46:alpha=1[ink];[walk][ink]overlay=0:'24*pow(max(0,1-t/.6),3)':shortest=1:format=yuv444`
  }
  if(name==='appetizer')filter+=',fade=t=in:n=6'
  filters.push(filter+`[${name}]`)
  clips.push('['+name+']')
})
inputs.push('-loop','1','-framerate','30','-t','5.5','-i',scratch+'title.png','-i',scratch+'mix.wav')
filters.push(clips.join('')+`concat=n=${shots.length}:v=1:a=0,settb=1/${fps},setpts=N,split=2[big][small]`)
const exportArgs=[]
for(const [id,width,height,crf,bitrate,suffix] of [['big',1920,1080,18,'192k',''],['small',1280,720,20,'160k','-720p']]){
  filters.push(`[${id}]scale=${width}:${height}:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p[out${id}]`)
  exportArgs.push('-map','[out'+id+']','-map',String(shots.length+1)+':a','-map_metadata','-1',
    '-c:v','libx264','-threads','4','-preset','medium','-crf',String(crf),'-g','60','-r','30',
    '-frames:v',String(frames),'-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
    '-c:a','aac','-ar','48000','-b:a',bitrate,'-movflags','+faststart',
    '-metadata','title=Crumb Brigade · Gameplay trailer','-metadata','artist=NearbyCoder','docs/media/trailer'+suffix+'.mp4')
}
execFileSync('ffmpeg',['-y','-hide_banner','-loglevel','warning','-stats','-filter_complex_threads','4',...inputs,'-filter_complex',filters.join(';'),...exportArgs],{stdio:'inherit'})
