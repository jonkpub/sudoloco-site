import {city as sourceCity,district} from './sources.mjs'
// Browser adapter for the expanded Rain Room source and the site rig.
import {readFileSync as read,writeFileSync as write,copyFileSync as copy,mkdirSync,existsSync} from 'node:fs'
import {resolve,dirname,join,basename} from 'node:path'
import {createRequire} from 'node:module'
import {armRig,keyboardRig} from './skin/adapter.mjs'
import {giantSource,beardSource,occlusionSource} from './beacon/adapter.mjs'
import {citySource,skyKit} from './city/adapter.mjs'
import {geometry} from './geometry.mjs'
import {optimize} from './renderer.mjs'
import {packTracks} from './packing/adapter.mjs'
import {optimizeWasm} from './optimize-wasm.mjs'
import {guest} from './guest.mjs'
import {furnish,arrange} from './floor.mjs'
import {gallery,galleryImages,hangPrints} from './gallery.mjs'
import {gzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

process.chdir(dirname(fileURLToPath(import.meta.url)))
const city=resolve(process.argv[2] || sourceCity)
const rig=resolve('..')
const {build}=createRequire(join(city,'package.json'))('esbuild')
const text=path=>read(path,'utf8')
function patch(source,find,replacement){
  if(!source.includes(find))throw Error(`Rain Room adapter needs updating: ${find}`)
  return source.replace(find,replacement)
}
// The viewer's paint() builds a canvas for every sign, keycap atlas, etc.
// Scale the context before the first path, so even temporary canvases are
// small. Sampling, scanline UVs and pixel filters use paintPixels directly.
function paintKit(source){
  const marker='export function paint(w,h,draw,trans=false){'
  const kit=patch(source,marker,`export function paint(w,h,draw,trans=false){
 const scale=window.studioMobile?window.studioMotion.paint_scale(w,h):1
 if(scale===1)return paintPixels(w,h,draw,trans)
 const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
 return paintPixels(width,height,ctx=>{
   ctx.scale(width/w,height/h)
   draw(ctx,w,h)
 },trans)
}
export function paintPixels(w,h,draw,trans=false){`)
  return patch(patch(kit,"draw(c.getContext('2d'),w,h)",
    "draw(c.getContext('2d',window.studioMobile?{willReadFrequently:true}:undefined),w,h)"),
    'return paint(w,h,q=>{','return paintPixels(w,h,q=>{')
}
function pixelGrid(source,anchor){
  return "import {paintPixels} from './kit.js'\n"+patch(source,anchor+'paint(',anchor+'paintPixels(')
}
mkdirSync('target',{recursive:true})
execFileSync(process.execPath,['paths.mjs'],{stdio:'inherit'})
execFileSync('blood',['run','studio.main'],{stdio:'inherit'})
execFileSync('blood',['run','--release','rig.main'],{cwd:'rig',stdio:'inherit'})
execFileSync('blood',['run','--release','handset.main'],{cwd:'handset',stdio:'inherit'})
const modules=['handset','session','actor','camera','crowd','objects','skin','city','portal','beacon','sound']
for(const name of modules){
  const cwd=name==='session'?'.':name
  const entry=['handset','session','actor','objects'].includes(name)?[]:[name]
  execFileSync('blood',['build',...entry,'--release','--opt','3','--lto','full','--target','wasm32','--emit','cdylib','-o',resolve(`dist/${name}.wasm`)],{cwd,stdio:'inherit'})
}
const cityHost=text('city/adapter.mjs').split('// Source transforms.')[0]
write('dist/city.js',cityHost)
copy('dimmer/host.js','dist/dial.js')
copy('sound/host.js','dist/sound.js')
copy('sound/apartment.js','dist/apartment.js')
for(const name of ['site.js','wasm.js','motion.js'])copy('web/'+name,'dist/'+name)
const runtime=join(rig,'rowan/runtime')
const {blobs,layout,info,bind}=packTracks(runtime,text('inputs/rowan/keystrokes.js'),'dist/skin.wasm',true)
const arms=read('rig/target/arms.bin')
write('dist/rig.json',JSON.stringify(armRig(JSON.parse(text('rig/target/arms.json')),arms,info,bind)))
write('dist/rig.bin.gz',gzipSync(arms,{level:6}))
for(const {name,bytes} of blobs)write('dist/'+name,bytes)
write('dist/tracks.js',`export default ${JSON.stringify(layout)}\n`)
console.log('Rowan motion',layout.count*2,'bytes;',blobs.reduce((n,b)=>n+b.bytes.length,0),'gzip')
gallery()
copy('target/catalog.json','dist/catalog.json')
const metadata=await geometry(city)
const renderer=patch(optimize(text(join(district,'main.js'))),'viewDoor();demo.arrival?.(t);','').replace(/   const r=name.endsWith[^\n]+\n   const val=[^\n]+/,'   const val=window.studioMotion.neon(t)')
if(!renderer.includes('studioMotion.neon'))throw Error('Check scene animation adapter')
const visible=patch(renderer,'rain(t);drive(t);district.run(t);','if(window.apartmentExterior!==false){rain(t);if(window.streetLevel!==false)drive(t);district.run(t)}')
const source=patch(patch(patch(visible,'renderFigureDepth(renderer,camera)','if(window.apartmentExterior!==false)renderFigureDepth(renderer,camera)'),'Promise.all([loaded','window.studioReady=Promise.all([loaded'),'const demo=typing()',`const demo=await rowan()
window.sampleSeat=demo.run;const finish=await connect(renderer,scene,camera,T,demo,stage,renderFigureDepth)`)
// Drop the source viewer's export, replay and sample endpoints. The first
// GPU frame is the real landing (or a requested destination). Rendering a
// second, discarded apartment angle also compiled a full set of shaders.
const end=source.indexOf('window.sampleBeacon=')
if(end<0||!source.includes('window.shoot=pose'))throw Error('Check scene output hooks')
const view=patch(source.slice(0,end),'preserveDrawingBuffer:true','preserveDrawingBuffer:!window.studioMobile')
const scene=patch(view,'renderer.setSize(1400,1050)','if(!window.studioMobile)renderer.setSize(1120,840)')+`
window.shoot=(...args)=>{pose(...args);finish()}
window.size=(w,h,aspect=w/h,resize=true)=>{
 camera.aspect=aspect
 if(resize&&(renderer.domElement.width!==w||renderer.domElement.height!==h))renderer.setSize(w,h,false)
 camera.updateProjectionMatrix()
}
window.ready=true
})
`
const entry="import {rowan} from './rowan/live.js'\nimport {connect} from 'studio:display'\n"+
 patch(scene,'document.body.appendChild(renderer.domElement)',"document.querySelector('#viewport').appendChild(renderer.domElement)")
const result=await build({stdin:{contents:entry,resolveDir:city},nodePaths:[join(city,'node_modules')],bundle:true,write:false,format:'esm',minify:true,
 loader:{'.png':'dataurl','.webp':'dataurl'},plugins:[{name:'studio',setup(b){
  // The expanded streets and the shared apartment import a single kit.
  // Route local district imports here; all other modules stay in the viewer.
  b.onResolve({filter:/^\.\//},({path,resolveDir})=>{
    if(resolveDir!==city&&resolveDir!==district)return
    const local=resolve(district,path)
    if(existsSync(local))return {path:local}
    if(resolveDir===district)return {path:resolve(city,path)}
  })
  b.onResolve({filter:/^\.\/keystrokes\.js$/},()=>({path:join(city,'rowan/keystrokes.js')}))
  b.onLoad({filter:/\/devices\.js$/},({path})=>{
    if(path!==join(city,'devices.js'))return
    // The glass is a live texture from construction. Do not rasterize
    // the old mock phone and computer, then discard them on first use.
    const live=id=>`new T.MeshBasicMaterial({map:new T.CanvasTexture(document.getElementById('${id}'))})`
    let s=patch(text(path),' slab(p,0,.088,.389,.108,.001,.005,.002,ink)','')
    s=pixelGrid(s,'const sticker=')
    s=patch(s,'const screen=activity()',`const screen=${live('phone')}`)
    s=patch(s,'const display=desktop()',`const display=${live('laptop')}`)
    // Paint the inset on the two existing speaker textures. Their layout
    // and the live keyboard still come from the shared notebook.
    const {grille}=JSON.parse(text('target/optics.json'))
    s=patch(s,"const grill=paint(96,920,(q)=>{\n      q.fillStyle='#85827e'",`const grill=paint(96,920,(q,w,h)=>{
      q.fillStyle=${JSON.stringify(grille.metal)}
      q.fillRect(0,0,w,h)
      q.fillStyle=${JSON.stringify(grille.bore)}`)
    s=patch(s,'q.fillRect(x,y,3,3)',`q.fillRect(x,y,${grille.width},${grille.width})`)
    return {contents:s,loader:'js'}
  })
  b.onLoad({filter:/\/kit\.js$/},({path})=>path===join(city,'kit.js')?{contents:paintKit(skyKit(galleryImages(text(path)))),loader:'js'}:undefined)
  b.onLoad({filter:/\/ruin\.js$/},({path})=>({contents:pixelGrid(text(path),'const tube='),loader:'js'}))
  b.onResolve({filter:/^studio:cutting$/},()=>({path:resolve('target/cutting.json')}))
  b.onLoad({filter:/\/joinery\.js$/},({path})=>path===join(city,'joinery.js')?{contents:arrange(text(path)),loader:'js'}:undefined)
  b.onLoad({filter:/\/apartment\.js$/},({path})=>path===join(city,'apartment.js')?{contents:hangPrints(furnish(text(path))),loader:'js'}:undefined)
  b.onLoad({filter:/\.(png|webp)$/},({path})=>{
    const photo=/\/(closed|pointing)\.png$/.test(path)
    const dest='art/'+(photo?basename(path,'.png')+'.webp':basename(path))
    mkdirSync('dist/art',{recursive:true})
    if(photo)execFileSync('cwebp',['-q','94','-m','5','-sharp_yuv','-quiet',path,'-o','dist/'+dest])
    else copy(path,'dist/'+dest)
    return {contents:`export default ${JSON.stringify('./'+dest)}`,loader:'js'}
  })
  b.onLoad({filter:/\/art\/streetcast\.json$/},()=>({contents:JSON.stringify(metadata.cast),loader:'json'}))
  b.onLoad({filter:/\/(city|street|tokyo|arcade|tequila|projection|railway)\.js$/},({path})=>(dirname(path)===city||dirname(path)===district)?{contents:citySource(path.endsWith('/city.js')?pixelGrid(text(path),'sky='):text(path),path),loader:'js'}:undefined)
  b.onLoad({filter:/\/streetcast\.js$/},({path})=>({contents:text('crowd/host.js'),loader:'js'}))
  b.onLoad({filter:/\/scuffle\.js$/},({path})=>({contents:patch(text(path),'Uint8Array.from(atob(cast[id].weight),c=>c.charCodeAt(0))','new Uint8Array(window.roomGeometry,...cast[id].weight)'),loader:'js'}))
  b.onResolve({filter:/^studio:beacon$/},()=>({path:resolve('beacon/host.js')}))
  b.onLoad({filter:/\/(giant|beard)\.js$/},({path})=>{
    if(!path.startsWith(district+'/'))return
    const adapt=path.endsWith('/giant.js')?giantSource:beardSource
    const body=path.endsWith('/giant.js')?pixelGrid(text(path),'const mat='):text(path)
    return {contents:adapt(body),loader:'js'}
  })
  b.onResolve({filter:/^studio:projection$/},()=>({path:resolve('web/projection.js')}))
  b.onResolve({filter:/^studio:optics$/},()=>({path:resolve('target/optics.json')}))
  b.onResolve({filter:/^studio:skin$/},()=>({path:resolve('web/skin.js')}))
  b.onResolve({filter:/^studio:keyboard$/},()=>({path:resolve('web/keyboard.js')}))
  b.onResolve({filter:/^studio:catalog$/},()=>({path:resolve('target/catalog.json')}))
  b.onResolve({filter:/^studio:display$/},()=>({path:resolve('web/display.js')}))
  b.onLoad({filter:/\/reflections\.js$/},({path})=>{
    const s=pixelGrid(text(path),'return '),from=s.indexOf(' const pix=q.getImageData'),to=s.indexOf(' q.putImageData(pix',from)
    if(from<0||to<0)throw Error('Check reflection adapter')
    return {contents:s.slice(0,from)+` const pix=q.getImageData(0,0,w,h)
 window.cityMotion.glazing(pix,w,h,r)
`+s.slice(to),loader:'js'}
  })
  b.onLoad({filter:/\/entry\.js$/},({path})=>{
    if(path!==join(city,'entry.js'))return
    // The original viewer casts into every mesh in the apartment on every
    // click. The landing lock is driven by the keycard, and studio does its
    // own hit testing. Apply the lantern colour in this same loader.
    const s=citySource(text(path),path),controls=s.indexOf('export function doorControls')
    const from=s.indexOf(' const ray=new T.Raycaster()',controls)
    if(controls<0||from<0||!s.slice(controls,from).includes('window.apartmentDoor='))throw Error('Check door adapter')
    return {contents:s.slice(0,from)+'}\n',loader:'js'}
  })
  b.onLoad({filter:/\/occlusion\.js$/},({path})=>({contents:occlusionSource(text(path)),loader:'js'}))
  b.onLoad({filter:/\/weather\.js$/},({path})=>{
    const weather=text(path)
    const start=weather.indexOf(' // The outer blocks lie')
    if(start<0||!weather.includes('let f=t%14'))throw Error('Check weather adapter')
    return {contents:patch(weather.slice(0,start),'transparent:true,opacity:.59-layer*.054,depthWrite:false',
      'transparent:true,depthWrite:false,forceSinglePass:true')+`
      window.updateRain(t,front.children)
      const {swift}=window.studioMotion
      bird.position.set(swift(t,0),swift(t,1),swift(t,2))
      for(const side of [-1,1])bird.getObjectByName('Wing_'+side).rotation.x=side*swift(t,3)
    }
    }`,loader:'js'}
  })
  b.onResolve({filter:/^studio:drape$/},()=>({path:resolve('actor/drape.js')}))
  b.onResolve({filter:/^studio:actor$/},()=>({path:resolve('actor/host.js')}))
  b.onLoad({filter:/\/lighting\.js$/},({path})=>{
    let source=patch(text(path),"if(!o.isMesh||o.name.startsWith('Screen_')","if(!o.isMesh||o.userData.print||o.name.startsWith('Screen_')")
    // Match the filter radius to the shadow texel size to keep contact
    // shadows from banding on the larger, half-resolution texels.
    source=patch(source,'s.mapSize.set(res,res)',`const scale=window.studioMobile ? .5 : 1
  s.mapSize.set(res*scale,res*scale)`)
    source=patch(source,'s.radius=3','s.radius=3*scale')
    source=patch(source,'switches[zone]=!!changes[zone]','switches[zone]=Number(changes[zone])')
    source=patch(source,'ambient.intensity=.115+.3*Desk+.24*Kitchen+.25*Lounge+.84*Gallery',`ambient.intensity=window.studioMotion.ambient(Desk,Kitchen,Lounge,Gallery)
  const changes=window.shadowFrame(t)
  sky.shadow.autoUpdate=false
  if((changes&1)||!sky.shadow.map)sky.shadow.needsUpdate=true`)
    source=patch(source,'if(l.castShadow)l.shadow.autoUpdate=l.intensity>.001&&(zone!=="Kitchen"&&zone!=="Lounge"||!l.shadow.map)',`if(l.castShadow){
    const flag=zone==='Desk'?2:zone==='Kitchen'?4:zone==='Lounge'?8:16
    l.shadow.autoUpdate=false
    if(changes&flag)l.userData.dirty=true
    if(l.intensity>.001&&(l.userData.dirty||!l.shadow.map)){
      l.shadow.needsUpdate=true
      l.userData.dirty=false
    }
   }`)
    return {contents:source,loader:'js'}
  })
  // Resolve all imports in the city's module graph, including a single Three.js scene.
  b.onLoad({filter:/\/(rowan|watch)\/[^/]+\.js$/},({path})=>{
    if(!path.startsWith(city+'/'))return
    let body
    if(path.endsWith('/arrival.js'))body=text('actor/view.js')
    else if(path.endsWith('/watch/model.js'))body=text('web/watch.js')
    else if(path.endsWith('/keystrokes.js'))body=keyboardRig(text('inputs/rowan/keystrokes.js'))
    else if(path.endsWith('/live.js'))body=text('web/arms.js')
    else if(path.endsWith('/watch/face.js'))body=text('inputs/watch/face.js')
    else throw Error(`Unexpected rig import ${basename(path)}`)
    return {contents:body,loader:'js',resolveDir:dirname(path)}
  })
  b.onLoad({filter:/\/art\/arrival\.json$/},()=>({contents:JSON.stringify(metadata.arrival),loader:'json'}))
}}]})
const packed=gzipSync(result.outputFiles[0].contents,{level:6})
if(packed.length>25*1024*1024)throw Error('Scene exceeds Workers asset limit')
write('dist/scene.js.gz',packed)
execFileSync(process.execPath,['policy/build.mjs'],{stdio:'inherit'})
copy('policy/target/policy.wasm','dist/policy.wasm')
copy('simulation/vendor/LICENSES.txt','dist/psychoscript-licenses.txt')
for(const name of [...modules,'policy']){
  const path=`dist/${name}.wasm`
  const report=optimizeWasm(path)
  if(!report.verified||report.imports.length)throw Error(`${name} must run without host imports`)
  if(report.bytesSaved)write(path,report.bytes)
  console.log(`${name}: release -O3 full LTO, ${report.optimizedSize} bytes, ${report.exports.length} exports, zero imports`)
}
await guest()
