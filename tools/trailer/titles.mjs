import {runner} from '../../tests/fixtures.mjs'
import {mkdir} from 'node:fs/promises'
const qa=await runner()
await mkdir('.work/edit',{recursive:true})
try{
  const page=await qa.browser.newPage({viewport:{width:1920,height:1080}})
  const plate=async cls=>{
    await page.setContent(`<!doctype html><html lang="en"><head>
    <base href="${qa.root}"><link rel="stylesheet" href="type.css">
    <style>
      :root{background:transparent}
      body{width:1920px;height:1080px;overflow:hidden}
      h1{position:absolute}
      h1 img{width:100%;filter:drop-shadow(0 14px 11px #02161ebf)}
      .poster{background:#102e32}
      .poster::before,.poster::after{content:"";position:absolute;inset:0}
      .poster::before{background:url('assets/art/feast.webp') 92% center/cover;mask-image:linear-gradient(90deg,transparent,#000 13%)}
      .poster::after{background:linear-gradient(90deg,#021a22bf,transparent 54%),radial-gradient(ellipse at 60% center,transparent 54%,#03162066);box-shadow:inset 0 0 85px #200f15a3}
      .poster h1{z-index:1;top:99px;left:33px;width:770px;transform:rotate(-5deg)}
      .poster p{display:none}
      .title{background:radial-gradient(ellipse 63% 81% at 81% 50%,#031b23 0%,#04202afe 47%,transparent 80%),linear-gradient(90deg,transparent 43%,#011924dc 95%)}
      .title h1{top:148px;left:922px;width:911px}
      .title p{position:absolute;left:937px;width:900px;top:734px;text-align:center;font:750 48px/1.23 Fraunces;letter-spacing:-1px;color:#ffefc4;text-shadow:0 4px 4px #01171e,0 0 18px #01171e}
      .title p::before,.title p::after{display:inline-block;content:"";vertical-align:middle;width:16px;height:16px;background:#ffd06a;transform:rotate(45deg);margin:0 22px 6px}
    </style></head>
    <body class="${cls}"><h1><img src="assets/art/crest.webp" alt="Crumb Brigade"></h1><p>Play free in your browser</p></body></html>`)
    await page.evaluate(async()=>{await document.fonts.ready;await document.querySelector('img').decode()})
  }
  await plate('poster')
  await page.screenshot({path:'docs/media/poster.jpg',quality:95})
  await plate('title')
  await page.screenshot({path:'.work/edit/title.png',omitBackground:true})
}finally{await qa.close()}
