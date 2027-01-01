// Local release preview. Serve only dist; the guest reads disk ranges.
import {createServer} from 'node:http'
import {createReadStream,realpathSync,statSync} from 'node:fs'
import {extname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=realpathSync(fileURLToPath(new URL('dist',import.meta.url)))
const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
  '.html':'text/html','.wasm':'application/wasm','.svg':'image/svg+xml',
  '.json':'application/json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'}
const port=Number(process.env.PORT||52930)
const cache=process.env.STUDIO_CACHE==='1'?'private,max-age=0,must-revalidate':'no-store'
createServer((req,res)=>{
  const reject=(status,headers={})=>res.writeHead(status,headers).end()
  if(req.method!=='GET'&&req.method!=='HEAD')return reject(405,{Allow:'GET, HEAD'})
  let file,size
  try{
    const url=new URL(req.url,'http://localhost')
    let path=decodeURIComponent(url.pathname)
    if(/^\/(?:demo|about|security|developers(?:\/cli)?|docs(?:\/(?:linux|macos|troubleshooting))?)$/.test(path)){
      return reject(308,{Location:path+'/'+url.search})
    }
    if(path.endsWith('/'))path+='index.html'
    file=realpathSync(resolve(root,'.'+path))
    if(!file.startsWith(root+sep))return reject(404)
    const info=statSync(file)
    if(!info.isFile())return reject(404)
    size=info.size
  }catch{return reject(404)}
  const headers={'Content-Type':types[extname(file)]||'application/octet-stream',
    'Accept-Ranges':'bytes','Cache-Control':cache}
  let start=0,end=size-1
  const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'')
  if(range){
    start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]))
    if(range[1]&&range[2])end=Math.min(end,Number(range[2]))
    if(start>end)return reject(416,{'Content-Range':`bytes */${size}`})
    headers['Content-Range']=`bytes ${start}-${end}/${size}`
  }
  res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1})
  if(req.method==='HEAD'||size===0)return res.end()
  createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res)
}).listen(port,'127.0.0.1',()=>console.log(`Rain Room: http://127.0.0.1:${port}/`))
