import {vault} from './sources.mjs'
import {computer} from './computer.mjs'
import {createHash} from 'node:crypto'
import {readFileSync as read,writeFileSync as write,copyFileSync as copy,unlinkSync,globSync,mkdirSync,existsSync,cpSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
const release='0.3.0-261211-8c60aa6'
const hash=(data,algo='sha256',enc='hex')=>createHash(algo).update(data).digest(enc)
export async function guest(){
 const kit=resolve(process.env.UNKERNEL_SDK||join(vault,'worker/mesh/volumes/node_modules/unkernel'))
 const alpine=resolve(process.env.ALPINE_IMAGE||'target/alpine.erofs')
 if(JSON.parse(read(join(kit,'package.json'))).version!==release)throw Error('Expected unkernel '+release)
 if(hash(read(alpine))!=='562fe5903b78ff621cb06ba89c16a07a62eb951fbbad3a2873975a09541c28bc')throw Error('Unexpected Alpine image')
 mkdirSync('dist/guest',{recursive:true})
 copy(alpine,'dist/guest/alpine.erofs')
 for(const name of ['LICENSE','LICENSE-MIT','THIRD-PARTY.md'])copy(join(kit,name),'dist/guest/'+name)
 await computer(kit)
 const app=resolve(vault,'crates/app/web')
 copy(process.env.SUDOLOCO_ICON||join(app,'icon-192x192.png'),'dist/icon.png')
 copy(join(app,'jsQR.js'),'dist/jsQR.js')
 copy(join(app,'jsQR.LICENSE'),'dist/jsQR.LICENSE')
 copy('phone/art/receiver.webp','dist/art/receiver.webp')
 copy('linux/host.sh','dist/guest/host.sh')
 for(const name of ['loco','site_phone']){
   const path='linux/target/'+name
   if(!existsSync(path)&&process.env.SCENE_ONLY)continue
   const elf=read(path)
   if(!elf.subarray(0,4).equals(Buffer.from([127,69,76,70]))||elf.readUInt16LE(18)!==183)throw Error('Expected ARM64 Linux '+name)
   const data=gzipSync(elf,{level:9})
   if(data.length>25*1024*1024)throw Error('Guest binary oversized')
   write('dist/guest/'+name+'.gz',data)
 }
 if(existsSync('phone/dist/index.html')){
   cpSync('phone/dist','dist/phone',{recursive:true})
   const wasm='dist/phone/phone_bg.wasm'
   write(wasm+'.gz',gzipSync(read(wasm)))
   unlinkSync(wasm)
   // Publish frame completions only inside the disposable demo build.
   // This avoids continuously reading the phone canvas when Rune is idle.
   for(const name of ['cpu_canvas','cpu_canvas_gl']){
     const sources=globSync(`dist/phone/snippets/rune-*/src/platform/web/${name}.js`)
     if(sources.length!==1)throw Error('Check phone canvas backend: '+name)
     const path=sources[0],code=read(path,'utf8')
     const anchor=name==='cpu_canvas'?'    return true;\n}':'gl.drawArrays(gl.TRIANGLES, 0, 3);'
     const offset=code.lastIndexOf(anchor)
     if(offset<0)throw Error('Check Rune frame completion: '+name)
     const hook=`globalThis.dispatchEvent(new Event('studio-present'));`
     const replacement=name==='cpu_canvas'?hook+'\n'+anchor:anchor+'\n'+hook
     write(path,code.slice(0,offset)+replacement+code.slice(offset+anchor.length))
   }
   // Rune is mounted full-screen inside its own document, and its renderer
   // tries to focus itself on first paint. The room assigns keyboard focus
   // after a deliberate visit to the handset. Preserve its normal input and
   // IME paths once the user gets there.
   const bridges=globSync('dist/phone/snippets/rune-*/src/platform/web/bridge.js')
   if(bridges.length!==1)throw Error('Check phone bridge')
   const bridge=read(bridges[0],'utf8')
   const autofocus='if (!h.disposed && !embedded && !page && !h.clickThroughEmpty && !h.preserveHostFocus && document.activeElement === document.body)'
   if(bridge.split(autofocus).length!==2)throw Error('Check Rune initial focus')
   write(bridges[0],bridge.replace(autofocus,autofocus.replace('if (','if (window === window.top && ')))
   const runtime='dist/phone/runtime.js'
   const source=read('phone/web/runtime.js','utf8')
   if(!source.includes('await init();'))throw Error('Check phone initializer')
   write(runtime,source.replace('await init();',`const response=await fetch('./phone_bg.wasm.gz')
    if(!response.ok)throw Error('Phone download failed')
    const wasm=new Response(response.body.pipeThrough(new DecompressionStream('gzip')),{
      headers:{'Content-Type':'application/wasm'}
    })
    await init({module_or_path:wasm});`))
 }
 else if(!process.env.SCENE_ONLY)throw Error('Build phone/dist first')
}
