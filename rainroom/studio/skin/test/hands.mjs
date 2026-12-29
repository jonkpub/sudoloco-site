// Drive the release rig through the same zero-copy host used by the scene.
// Only the WebGL renderer and keyboard clock are omitted. Array offsets,
// weights, brush bindings and normal updates all come from the actual assets.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {readTracks} from '../../web/motion.js'
import {bindSkin} from '../../web/skin.js'
import {studio,city} from '../../qa/browser.mjs'

export async function hands({binary='dist/skin.wasm',profile=false}={}){
 const T=await import(pathToFileURL(resolve(city,'node_modules/three/build/three.module.js')))
 const read=name=>readFileSync(resolve(studio,'dist',name))
 const spec=JSON.parse(read('rig.json'))
 const data=gunzipSync(read('rig.bin.gz'))
 const bin=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)
 const {exports:wasm}=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(resolve(studio,binary))))
 wasm.__wasm_call_ctors?.()
 const layout=JSON.parse(read('tracks.js').toString().replace('export default ',''))
 let clip
 const fetch=globalThis.fetch
 try{
   globalThis.fetch=async name=>new Response(read(name))
   clip=await readTracks(wasm,layout)
 }finally{globalThis.fetch=fetch}
 const pair=wasm.blood_alloc(40*8,8)
 let stride=0
 const moving=spec.parts.map(p=>{
   const {offset,n,nt,name,cloth}=p
   const [side,start]=layout.parts[stride]
   const {pitch,frames}=layout.tracks[side]
   const rest=new Float32Array(bin,offset,n*3)
   const faces=new Uint32Array(bin,offset+rest.byteLength,nt*3)
   const position=new T.BufferAttribute(rest.slice(),3)
   const g=new T.BufferGeometry()
   g.setAttribute('position',position)
   g.setIndex(new T.BufferAttribute(faces,1))
   g.computeVertexNormals()
   const mesh=new T.Mesh(g)
   mesh.name=name
   const record={...p,rest,faces,position,mesh,k:stride,start:stride,side,track:start,pitch,frames}
   stride+=n*3
   if(p.web)record.grid=new Uint32Array(bin,...p.web)
   if(cloth!==undefined){
     record.weights=new Float32Array(bin,cloth,n)
     record.elbow=new Float32Array(bin,cloth+n*4,n)
     record.gather=new Float32Array(bin,cloth+n*8,3*n)
   }
   if(name.startsWith('Hand'))record.normals=g.attributes.normal
   if(p.key==='skin'||p.key==='coat'){
     record.outer=new T.BufferAttribute(rest.slice(),3)
     record.shift=g.attributes.normal.array.map(x=>x*(record.normals ? .00095 : .0019))
   }
   for(const [key,mark] of [['trace','line'],['etch','hatch']]){
     if(!p[key])continue
     const [at,count,,dx,dz]=p[key]
     const pins=new Uint32Array(bin,at,count*6)
     const attr=new T.BufferAttribute(new Float32Array(count*3),3)
     record[mark]={pins,attr,dx,dz,line:{visible:key==='trace'}}
   }
   return record
 })
 const watch=new T.Group(),phone=new T.Group()
 const mount=new T.Matrix4().fromArray(spec.mounts[0])
 const contact={material:{opacity:1}}
 const prefs={matches:false}
 globalThis.matchMedia=()=>prefs
 globalThis.window={}
 const measured={}
 let handle=0
 const m={...wasm,skin_init(s){handle=s;wasm.skin_init(s)}}
 // Permit a matched warm benchmark against the previous scalar ABI.
 if(profile&&!wasm.surface_vectors)m.surface_vectors=(p,n,i,k,d,r)=>wasm.surface_normals(p,n*3,i,k*3,d,r*3)
 if(profile&&!wasm.grip_fair)m.grip_fair=(s,t,p,n,v,r,b,k,q,z)=>wasm.grip_web(s,t,p,n,v,r,b,k*3,q,z)
 if(profile)for(const name of [...(wasm.grip_optics?['grip_optics']:[]),'grip_tick','grip_pose','grip_fair','grip_desk','skin_live','index_pose','grip_line','skin_etch','surface_vectors']){
   const times=measured[name]=[]
   const fn=m[name]
   m[name]=(...args)=>{
     const a=performance.now(),v=fn(...args)
     times.push(performance.now()-a)
     return v
   }
 }
 let optics
 const run=bindSkin(m,moving,clip.samples,stride,phone,contact,watch,mount,wasm.grip_optics?data=>{optics=data}:null)
 const mem=m.memory.buffer
 const arms=new Float64Array(mem,pair,40)
 arms[2]=arms[22]=1
 const dst=new Float32Array(mem,moving[0].position.array.byteOffset,stride)
 const part=name=>moving.find(p=>p.name===name)
 const contactInput=window.rowanTouch
 function step(dt=1/60,phase=1){
   watch.matrix.copy(mount)
   const dirty=run(0,arms,false,phase,dt)
   assert.equal(mem,m.memory.buffer)
   return dirty
 }
 step(0,0)
 const desk=dst.slice()
 step(1/60,1)
 const held=dst.slice()
 assert.equal(step(),0,'standing still should not re-skin either arm')
 const left=part('Hand • skin.L'),palm=part('Hand • skin.R')
 return {m:wasm,state:handle,desk,held,dst,part,moving,step,arms,touch:contactInput,watch,phone,mount,
   optics,contact,prefs,left,palm,measured,mat:phone.matrix.elements}
}

// Signed distance to the rounded case, side buttons and raised cameras.
// Input is in phone-local metres. The result is world millimetres.
export function distance(x,y,z){
 const u=Math.abs(x)-.1435,v=Math.abs(y)-.361
 const rim=Math.min(0,Math.max(u,v))+Math.hypot(Math.max(0,u),Math.max(0,v))-.067
 const solid=Math.max(rim,Math.abs(z-.0579)-.0294)
 const span=x>0?Math.abs(y-.1)-.07:Math.min(Math.abs(y-.009)-.043,Math.abs(y-.114)-.043,Math.abs(y-.219)-.024)
 const button=Math.max(Math.abs(x)-.219,span,Math.abs(z-.056)-.0115)
 const lens=Math.max(Math.abs(x-.082)-.104,Math.abs(y-.299)-.1065,Math.abs(z-.015)-.015)
 return Math.min(solid,button,lens)*365
}

// Convert to pattern millimetres, with the screen centre as the origin.
// Positive z points toward the viewer.
export function glass({mat,dst},i){
 const [A,B,C,,D,E,F,,Q,R,T,,x0,y0,z0]=mat,s=.365*.00157
 const X=-1.57*dst[i]-x0,Y=1.57*dst[i+2]-1.18-y0,Z=1.57*dst[i+1]+2.51-z0
 return [(A*X+B*Y+C*Z)/s,-(Q*X+R*Y+T*Z)/s,(D*X+E*Y+F*Z)/s]
}
