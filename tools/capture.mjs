import {shoot} from './camera.mjs'
import {storyboard} from './shot-list.mjs'
const args=process.argv.slice(2)
const names=args.filter(s=>!s.startsWith('--'))
const list=storyboard().filter(s=>!s.source&&(!names.length||names.includes(s.name)))
if(!args.includes('--probe'))for(const s of list)delete s.probe
await shoot(list)
