// Nondestructive cue sheet in seconds. Rerun after editing the production masters.
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
const out='docs/assets/audio/'
fs.mkdirSync(out,{recursive:true})
const dialogue={
  pip:[
    [0.17,3.41,'They called me the heel. So I ran!'],
    [3.86,5.84,'En garde, garden pea!'],
    [6.16,8.09,'Ha! Have a crunch!'],
    [8.5,10.53,'Brigade! To me!'],
    [10.9,14.69,'This is a perfectly respectable sword.'],
    [15.13,18.08,'Who sets a place for nobody?'],
    [18.52,21.39,'Then we’ll take supper to her.'],
    [21.76,25.02,'There’s always room for one more.']
  ],
  pat:[
    [1.63,6.34,'Pat. Captain Pat. I commandeered this knife!'],
    [6.79,7.96,'Mind the butter!'],
    [8.04,9.41,'Next stop, jam!'],
    [10.13,13.11,'First time I’ve sailed anything bigger than toast.'],
    [14.23,16.89,'Truth is, I melt a bit when I’m scared.'],
    [17.9,20.86,'Look at that! I made us a way across!']
  ],
  jam:[
    [0.13,4.61,'I’m Bramble. And I am very hard to get rid of.'],
    [4.98,6.26,'Stick around!'],
    [6.65,9.25,'Butter them up, I’ll do the rest!'],
    [10.28,13.33,'They put me in a jar to keep me good.'],
    [13.78,16.17,'I was good. Just bored.'],
    [16.69,20.29,'Hold on, sugar. Nobody slips through the cracks.']
  ],
  pepper:[
    [0.18,4.4,'Seer Pepper, knight of the four-pronged fork.'],
    [5.25,7.28,'It’s only a little sneeze.'],
    [7.65,9.49,'By fork and thunder!'],
    [9.8,13.66,'One sneeze, and out went all the birthday candles.'],
    [16.5,18.14,'It wasn’t even my birthday.'],
    [19.15,21.97,'I suppose a little noise can be a wonderful thing.']
  ]
}
const effects={
  foley:{crunch:[.153,.62,7],snap:[.757,1.28,6],parry:[1.53,2.14,6],bounce:[4.08,4.74,2],knock:[8.07,8.61,2],slide:[10.015,11.32,11],coins:[12.07,12.92,7],slam:[13.97,15.8,3]},
  kitchen:{swish:[0,.5,3],dash:[2.052,2.49,1],splat:[5.98,7.42,7],bite:[9.98,10.32,2],rustle:[10.47,10.88,2],bubble:[11.97,14.99,7],chime:[15.97,17.22,10]},
  specials:{zap:[.134,1.16,1],forks:[4.16,5.6,5],sneeze:[8.4,8.91,5],clang:[10.77,11.73,9],sparkle:[12.86,14.18,21],marching:[15.21,16.17,23]}
}
function write(src,dest,start,end,options,rate='128k') {
  const length=(end-start).toFixed(3)
  const filters=options+',afade=t=in:d=0.006,afade=t=out:st='+Math.max(0,length-0.07).toFixed(3)+':d=0.07'
  execFileSync('ffmpeg',['-y','-loglevel','error','-i','source/sound/'+src+'.flac','-af','atrim='+start+':'+end+',asetpts=PTS-STARTPTS,'+filters,'-map_metadata','-1','-ar','48000','-ac',rate==='160k'?'2':'1','-c:a','libmp3lame','-b:a',rate,out+dest+'.mp3'])
}
const subtitles={}
for (const [who,cues] of Object.entries(dialogue)) {
  cues.forEach(([start,end,words],id)=>{
    write(who,who+id,start,end,'highpass=f=75,loudnorm=I=-17:LRA=9:TP=-2')
    subtitles[who+id]=[who,words,Math.round((end-start)*1000)]
  })
}
for(const [source,cues] of Object.entries(effects))
  for(const [name,[start,end,gain]] of Object.entries(cues))
    write(source,name,start,end,'volume='+gain+'dB,alimiter=limit=0.68:level=0:latency=1','96k')
for(const [name,length] of [['march',80],['duel',66],['embers',64]]){
  write(name,name,0,length,'loudnorm=I=-20:TP=-2:LRA=12,afade=t=out:st='+(length-1.5)+':d=1.5','160k')
}
fs.writeFileSync('docs/play/captions.js','// Generated from tools/sound.mjs\nexport const cues = '+JSON.stringify(subtitles,null,2)+'\n')
