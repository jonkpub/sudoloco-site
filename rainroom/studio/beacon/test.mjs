import {district} from '../sources.mjs'
// Keep the independent city artist's original Three.js equations as a
// numerical oracle only. Neither the ray brushes nor the old per-vertex
// loops are bundled into the apartment.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {city,studio} from '../qa/browser.mjs'
import {createBeam,parts} from './host.js'
import {occlusionSource} from './adapter.mjs'
const T=await import(pathToFileURL(resolve(city,'node_modules/three/build/three.module.js')))
const read=name=>readFileSync(resolve(name==='giant'||name==='beard'?district:city,name+'.js'),'utf8').replace(/^import .+$/gm,'').replaceAll('export ','')
const relief=new Function(read('visage')+'\nreturn relief')()
const add=(p,o,x=0,y=0,z=0,name='')=>{p.add(o);o.name=name;o.position.set(x,y,z);return o}
const group=(p,name,x=0,y=0,z=0)=>add(p,new T.Group(),x,y,z,name)
const expression=new Function('T','add','relief','window',read('expression')+'\nreturn expression')(T,add,relief,{})
const root=new T.Group(),animation=[]
const frames=[]
let jaw=0,blue=0
const pencil=new Function('T','add','group','paint',read('beard')+'\nreturn beard')(T,add,group,()=>new T.MeshBasicMaterial())
const beard=(head,live)=>{
 const h=pencil(head,live)
 return {mat:h.mat,pose(...p){[jaw,blue]=p;h.pose(...p)}}
}
const portrait=(parent)=>add(parent,new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial()))
const depth=readFileSync(resolve(city,'occlusion.js'),'utf8')
const ready=occlusionSource(depth)
assert(ready.includes('if(!figure?.visible)return;'))
assert(ready.includes('figure=root;'))
assert(ready.includes('${optics.contour}'))
assert.throws(()=>occlusionSource(depth.replace(',.98,contour)',',.92,contour)')),/Projection adapter needs updating/)
const source=read('giant')
const reference=new Function('T','group','add','expression','beard','portrait','registerFigure',
  source.slice(source.indexOf('const clamp='),source.indexOf('function portrait('))+'\n'+
  source.slice(source.indexOf('function plasma('),source.indexOf('function giant('))+'\nreturn {puppet,tear,tint}')
  (T,group,add,expression,beard,portrait,()=>{})
reference.puppet(root,(_,fn)=>animation.push(fn),()=>{})
const vertices=parts.map(([name])=>root.getObjectByName('Beacon • '+name))
assert(vertices.every(Boolean))
const file=resolve(studio,process.env.BEACON_WASM||'dist/beacon.wasm')
const m=new WebAssembly.Module(readFileSync(file))
assert.deepEqual(WebAssembly.Module.imports(m),[])
const w=new WebAssembly.Instance(m).exports
w.__wasm_call_ctors?.()
const beam=createBeam(T,w)
const meta=beam.meta
const buffer=w.memory.buffer
const peaks={position:0,normal:0,uv:0,head:0,body:0,tear:0,color:0,lamps:0,fibre:0,centre:0}
const counts={}
function compare(k,a,b,limit=1e-6){
 assert.equal(a.length,b.length)
 let high=0
 for(let i=0;i<a.length;i++){
   const diff=Math.abs(a[i]-b[i])
   if(!(diff<=limit))throw Error(`${k}: t=${time}, offset=${i}, original=${a[i]}, wasm=${b[i]}, diff=${diff}`)
   high=Math.max(high,diff)
 }
 peaks[k]=Math.max(peaks[k],high)
 counts[k]=(counts[k]||0)+a.length
}
let time=0
const origin=n=>root.getObjectByName('Beacon • '+n)
const body=origin('ribs'),head=origin('gaze')
let refTime=0,liveTime=0
for(let i=0;i<=540;i++)frames.push(i/30)
frames.push(...[.001,3.61,8.47,9.63,11.12,12.38,14.91,17.99,78.55,560.97,11111.05])
for(time of frames){
 const a=performance.now()
 for(const animate of animation)animate(time)
 const b=performance.now()
 beam.sample(time)
 const c=performance.now()
 const lamp=beam.light(time+0.125)
 assert(lamp[23]>=.95&&lamp[23]<=1)
 compare('lamps',beam.light(time).subarray(23),meta.subarray(23),0)
 for(const [i,sheet] of beam.sheets.entries()){
   const source=origin(i?'beard underside':'beard').geometry
   if(time===0){
     assert.deepEqual(sheet.index.array,source.index.array)
     compare('uv',sheet.attributes.uv.array,source.attributes.uv.array,0)
   }
   compare('fibre',source.attributes.position.array,sheet.attributes.position.array)
 }
 refTime+=b-a;liveTime+=c-b
 assert.equal(buffer,w.memory.buffer)
 compare('body',[...body.position.toArray(),...body.rotation.toArray().slice(0,3)],meta.subarray(0,6))
 compare('head',[...head.position.toArray(),...head.rotation.toArray().slice(0,3),head.scale.y],meta.subarray(6,13))
 compare('tear',reference.tear.value.toArray(),meta.subarray(14,18),.000008)
 compare('color',[blue,reference.tint.value.getHex(),jaw],[meta[13],meta[18],meta[19]])
 for(const [j,o] of vertices.entries()){
   const target=beam.geometry[j],g=o.geometry
   if(time===0){
     assert.deepEqual(Array.from(target.index.array),Array.from(g.index.array),o.name)
     if(g.attributes.uv)compare('uv',g.attributes.uv.array,target.attributes.uv.array,0)
   }
   try{
     compare('position',g.attributes.position.array,target.attributes.position.array)
     compare('centre',g.boundingSphere.center.toArray(),target.boundingSphere.center.toArray())
     assert(target.boundingSphere.radius>=g.boundingSphere.radius-1e-6)
     if(target.attributes.normal)compare('normal',g.attributes.normal.array,target.attributes.normal.array,.00003)
   }catch(e){console.error(o.name);throw e}
 }
}
console.table(Object.entries(peaks).map(([field,peak])=>({field,peak,checked:counts[field]})))
console.log(`${frames.length} poses: Three.js ${(refTime/frames.length).toFixed(3)} ms, Blood WASM ${(liveTime/frames.length).toFixed(3)} ms`)
