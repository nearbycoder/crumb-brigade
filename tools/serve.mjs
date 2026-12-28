// Local static server for development and test. Mirrors the Pages project prefix.
import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve, extname, sep } from 'node:path'
const base=fileURLToPath(new URL('../docs/',import.meta.url))
const mime={'.wasm':'application/wasm','.js':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg','.vtt':'text/vtt','.mp4':'video/mp4','.txt':'text/plain','.jpg':'image/jpeg'}
export function serve(port=0){
  const server=createServer((req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost')
      const rel=decodeURIComponent(url.pathname).replace(/^\/(crumb-brigade\/)?/,'')
      const path=resolve(base,rel||'.')
      if(!path.startsWith(base) && path+sep!==base)throw Error()
      const isDir=statSync(path).isDirectory()
      if(isDir&&!url.pathname.endsWith('/')){res.writeHead(302,{Location:url.pathname+'/'+url.search});res.end();return}
      const file=isDir?resolve(path,'index.html'):path
      const {size}=statSync(file)
      const headers={'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'}
      let start=0,end=size-1
      const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
      if(match){
        start=Number(match[1]);end=Math.min(size-1,Number(match[2]||size-1))
        if(start>end){res.writeHead(416);res.end();return}
        headers['Content-Range']='bytes '+start+'-'+end+'/'+size
      }
      res.writeHead(match?206:200,{...headers,'Content-Length':end-start+1})
      if(req.method==='HEAD'||size===0){res.end();return}
      createReadStream(file,{start,end}).pipe(res)
    }catch{if(!res.headersSent)res.writeHead(404);res.end('Not found')}
  })
  return new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',()=>ok(server)))
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const server=await serve(Number(process.env.PORT||43877))
 console.log('http://127.0.0.1:'+server.address().port+'/crumb-brigade/')
}
