// Copy the Latin web fonts and their OFL notices without modifying them.
import {copyFileSync,mkdirSync} from 'node:fs'
const target='docs/assets/fonts'
mkdirSync(target,{recursive:true})
for(const [family,weight,output] of [
  ['fraunces','full','fraunces'],
  ['nunito','wght','nunito'],
  ['berkshire-swash','400','swash']
]){
  const source='node_modules/@fontsource'+(weight==='400'?'':'-variable')+'/'+family
  copyFileSync(`${source}/files/${family}-latin-${weight}-normal.woff2`,`${target}/${output}.woff2`)
  copyFileSync(`${source}/LICENSE`,`${target}/${family}.txt`)
}
