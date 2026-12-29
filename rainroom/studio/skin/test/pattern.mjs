// Compare all cut vertices and every surface-registered stroke with the
// original non-interactive viewer. The reference raycaster runs only here.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {city,studio} from '../../qa/browser.mjs'

const T=await import(pathToFileURL(resolve(city,'node_modules/three/build/three.module.js')))
const read=name=>readFileSync(resolve(studio,name))
const json=name=>JSON.parse(read(name))
const input='../rowan/runtime/'
const raw=read(input+'rig.bin')
const deltas=read(input+'motion.bin')
const source=name=>String(read('inputs/rowan/'+name+'.js')).replace(/^import .*$/gm,'').replaceAll('export ','')
const {shapeThumb,seatBracelet,fitMount,thumbFold,wristBand}=new Function('T',
 source('anatomy')+'\nreturn {shapeThumb,seatBracelet,fitMount,thumbFold,wristBand}')(T)
const {cutSleeve,sections}=new Function('T',source('tailoring')+'\nreturn {cutSleeve,sections}')(T)
const stitch=new Function('T',source('stitching')+'\nreturn stitching')(T)
const mounts=json(input+'wrist.json')
const rig=json('rig/target/arms.json')
const bin=read('rig/target/arms.bin')
assert.equal(rig.bytes,bin.length)
assert.deepEqual(rig.wrist,wristBand)
const weights=json('rig/target/weights.json').parts
const {exports:m}=new WebAssembly.Instance(new WebAssembly.Module(read(process.env.SKIN_WASM||'dist/skin.wasm')))
m.__wasm_call_ctors?.()
const view=(Type,k,n)=>new Type(bin.buffer,bin.byteOffset+k,n)
const errors={},checks={}
function compare(name,a,b,tolerance){
 assert.equal(a.length,b.length,name)
 let max=0
 for(let i=0;i<a.length;i++)max=Math.max(max,Math.abs(a[i]-b[i]))
 assert(max<=tolerance,`${name}: maximum difference ${max}, limit ${tolerance}`)
 errors[name]=Math.max(errors[name]||0,max)
 checks[name]=(checks[name]||0)+a.length
}
mounts.forEach((pose,i)=>compare('mount',fitMount(pose).toArray(),rig.mounts[i],1e-14))
const model=new T.Group(),parts=[],hands={},sleeves={},folds=[]
let stride=0,offset=0
for(const [name,,n,t,moves] of json(input+'rig.json')){
 const k=stride
 if(moves)stride+=n*3
 const start=offset
 offset+=12*(n+t)
 if(!moves||! /^(Sleeve|Drape|Hand • skin|Cuff|Creases|Nail)/.test(name))continue
 const p=rig.parts[parts.length]
 assert.equal(p.name,name)
 const rest=new Float32Array(raw.buffer,raw.byteOffset+start,n*3).slice()
 const idx=new Uint32Array(raw.buffer,raw.byteOffset+start+n*12,t*3)
 compare('indices',idx,view(Uint32Array,p.offset+n*12,t*3),0)
 const hand=name.startsWith('Hand'),side=rest[0]>0?'L':'R'
 const tint=hand?new T.BufferAttribute(new Float32Array(rest.length).fill(1),3):undefined
 if(hand||/^(Nail|Creases)/.test(name))shapeThumb(rest,tint)
 if(hand){
   if(side==='L'){
     const contact=seatBracelet(rest,mounts[0]).array
     for(let i=0;i<contact.length;i++)tint.array[i]*=contact[i]
   }
   // Sample the Blood pigment independently at every calibrated vertex.
   const bell=x=>Math.exp(-x*x)
   for(let j=0;j<rest.length;j+=3){
     const x=Math.abs(rest[j])*1000,y=-rest[j+1]*1000,z=rest[j+2]*1000
     const heat=.185*bell((x-18)/19)*bell((y-443)/20)*bell((z-790)/18)+.12*bell((x-34)/17)*bell((y-420)/13)*bell((z-799)/17)
       +.055*bell((x-53)/34)*bell((y-385)/29)*bell((z-805)/21)+.14*T.MathUtils.smoothstep(y,482,516)*bell((z-790)/22)
     tint.array[j+1]*=1-heat
     tint.array[j+2]*=1-heat*.97
   }
   compare('skin pigment',tint.array,Float32Array.from(view(Uint8Array,p.tint,n*3),x=>x/255),.00197)
 }
 if(name.startsWith('Nails.')){
   assert.equal(p.tint%4,0)
   const rgb=view(Uint8Array,p.tint,3*n)
   assert(rgb.some((x,j)=>j%3===1&&x<203))
   assert(rgb.some((x,j)=>j%3===1&&x>237))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(rest.slice(),3))
 g.setIndex(new T.BufferAttribute(idx,1))
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
 mesh.name=name
 model.add(mesh)
 const part={name,rest,mesh,k,side,p}
 if(hand){
   hands[side]=part
   folds.push(thumbFold(mesh,side))
 }
 if(name.startsWith('Sleeve')){
   sleeves[side]=part
   compare('unpressed sleeve',rest,view(Float32Array,p.smooth,3*n),0)
 }
 parts.push(part)
}
assert.equal(parts.length,100)
const update=stitch(model)
const curves={L:sections(sleeves.L.rest),R:sections(sleeves.R.rest)}
const work=[]
for(const part of parts){
 const {p,rest,side,name,mesh}=part,n=p.n
 if(/^(Drape|Sleeve)/.test(name)){
   cutSleeve(part,mesh,curves[side])
   compare('gather',part.gather,view(Float32Array,p.cloth+n*8,n*3),1e-7)
   compare('weights',new Float32Array(weights[name].weights),view(Float32Array,p.cloth,n),0)
   compare('lag',new Float32Array(weights[name].lag),view(Float32Array,p.cloth+n*4,n),0)
 }
 compare('shaped mesh',rest,view(Float32Array,p.offset,3*n),1e-7)
 if(!p.trace)continue
 const [start,count,len,dx,dz]=p.trace
 const src=m.blood_alloc(rest.byteLength,8),pins=m.blood_alloc(count*24,8),dst=m.blood_alloc(count*12,8)
 new Uint32Array(m.memory.buffer,pins,6*count).set(view(Uint32Array,start,count*6))
 work.push({part,src,pins,dst,count,dx,dz,index:view(Uint32Array,start+count*24,len)})
}
assert.equal(work.length,4)
const line=model.getObjectByName('Canvas • seams and pressure folds').geometry
const seamOrder=[sleeves.R,sleeves.L].map(p=>work.find(w=>w.part===p))
compare('stitch index',line.index.array,[...seamOrder[0].index,...seamOrder[1].index.map(i=>i+seamOrder[0].count)],0)
for(let frame=0;frame<72;frame++){
 for(const {part:{k,rest,mesh},src} of work){
    const dst=mesh.geometry.attributes.position.array
    for(let j=0;j<dst.length;j++)dst[j]=rest[j]+.00001*deltas.readInt16LE(2*(frame*stride+k+j))
    new Float32Array(m.memory.buffer,src,dst.length).set(dst)
 }
 update()
 folds.forEach(f=>f())
 for(const w of work){
   const {part:{p,mesh},src,pins,dst,count,dx,dz,index}=w
   assert(m.skin_stitch(src,p.n*3,pins,count*6,dst,count*3,dx,dz))
   const actual=new Float32Array(m.memory.buffer,dst,count*3)
   if(dx){
     const at=w===seamOrder[0]?0:seamOrder[0].count*3
     compare('sleeve stroke',actual,line.attributes.position.array.subarray(at,at+3*count),1.3e-7)
   }else{
     const fold=mesh.children[0].geometry
     compare('thumb index',fold.index.array,index,0)
     compare('thumb stroke',actual,fold.attributes.position.array,1.3e-7)
   }
 }
}
console.table(Object.fromEntries(Object.keys(errors).map(k=>[k,{values:checks[k],peak:errors[k]}])))
