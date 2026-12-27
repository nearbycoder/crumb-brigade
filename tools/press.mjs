// Clean opening for the arcade reel. 7.2 continuous seconds, 30 fps. The
// operator deliberately waits until the pea touches the heart of the ring.
import {mkdir} from 'node:fs/promises'
import {shoot} from './camera.mjs'
await mkdir('press',{recursive:true})
await shoot([{name:'press',warm:27,frames:216,press:true,perfect:6,options:{width:1440,height:810,deviceScaleFactor:4/3}}])
