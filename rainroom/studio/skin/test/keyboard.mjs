import {city as labs} from '../../sources.mjs'
// All real keycap transforms, anatomical hand poses and single-key approach,
// contact, release and elbow follow-through, checked against the rig viewer.
import {readFileSync as read} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {bindKeyboard} from '../../web/keyboard.js'
import {packTracks} from '../../packing/adapter.mjs'
import {readTracks} from '../../web/motion.js'
import {bindSkin} from '../../web/skin.js'
import {controls} from '../../../deliverables/controls.mjs'

const root=fileURLToPath(new URL('../../',import.meta.url))
const text=p=>read(resolve(root,p),'utf8')
const T=await import(labs+'/node_modules/three/build/three.module.js')
const rig='../rowan/runtime/'
const weights=JSON.parse(text('rig/target/weights.json')).parts
const keys=text(labs+'/keys.js').replace(/^import .+$/m,'').replaceAll('export ','')
const anatomy=text('inputs/rowan/anatomy.js').replace(/^import .+$/m,'').replaceAll('export ','')
const {shapeThumb:shape,fitMount,seatBracelet}=new Function('T',anatomy+'\nreturn {shapeThumb,fitMount,seatBracelet}')(T)
const mount=JSON.parse(text(rig+'wrist.json'))
const source=text('inputs/rowan/keystrokes.js').replace(/^import .+$/gm,'').replaceAll('export ','')
const {fingers,keystrokes}=new Function('T','controls',source+'\nreturn {fingers,keystrokes}')(T,controls)
const group=(parent,name,x=0,y=0,z=0)=>{
 const o=new T.Group()
 o.name=name;o.position.set(x,y,z)
 parent?.add(o)
 return o
}
const laptop=group(null,'Notebook',.008,.0014,1.766)
laptop.scale.setScalar(.355)
const top=(p,x,y,z,w,h,mat,name)=>{
 const o=group(p,name,x,y,z)
 o.geometry=new T.PlaneGeometry(w,h)
 return o
}
const noop=()=>{}
new Function('group','top','paint','slab','cyl',keys+'\nreturn keyboard')(group,top,noop,noop,noop)(laptop)
group(laptop,'Screen_Mac').material={map:{image:{getContext:noop}}}
laptop.updateMatrixWorld(true)
const anchor=group(null,'SeatAnchor',0,-1.18+.5045+.345-.8495,2.46+.05)
anchor.scale.setScalar(1.57)
const model=group(anchor,'Rowan')
model.applyMatrix4(new T.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1))
anchor.updateMatrixWorld(true)
const data=read(resolve(root,rig+'rig.bin'))
const moving=[]
let off=data.byteOffset,stride=0
for(const [name,,n,nt,animated] of JSON.parse(text(rig+'rig.json'))){
 if(animated){
  if(/^(Hand • skin|Sleeve\.)/.test(name)){
   const rest=new Float32Array(data.buffer,off,n*3)
   if(name.startsWith('Hand'))shape(rest)
   if(name==='Hand • skin.L')seatBracelet(rest,mount[0])
   moving.push({name,rest,k:stride,faces:new Uint32Array(data.buffer,off+n*12,nt*3)})
  }
  stride+=3*n
 }
 off+=12*(n+nt)
}
const motion=read(resolve(root,rig+'motion.bin'))
const delta=new Int16Array(motion.buffer,motion.byteOffset,motion.length/2)
const {instance:{exports:M}}=await WebAssembly.instantiate(read(resolve(root,process.env.SKIN_WASM||'dist/skin.wasm')))
M.__wasm_call_ctors?.()
const {layout,blobs}=packTracks(resolve(root,rig),text('inputs/rowan/keystrokes.js'))
const previousFetch=globalThis.fetch
let track
try{
 globalThis.fetch=async name=>new Response(blobs.find(b=>b.name===name).bytes)
 track=await readTracks(M,layout)
}finally{globalThis.fetch=previousFetch}
const ptr=track.samples.byteOffset
// Exercise the actual ordering of the two watch castings and the keyboard.
// The castings reuse a dirty scratch allocation and can grow WASM memory.
const cutWatch=new Function(text('web/watch.js').replace(/^import .+$/gm,'').replaceAll('export ','')+'\nreturn cutWatch')()
const {profile,clasp}=JSON.parse(text('rig/target/bracelet.json'))
cutWatch(M,JSON.parse(text('rig/target/arms.json')).wrist)
cutWatch(M,{inner:profile,outer:profile,links:22,clasp})
M.memory.grow(1)
assert.equal(track.samples.buffer,M.memory.buffer)
assert.equal(track.samples.byteOffset,ptr)
let code,offset
globalThis.window={studioKeys:()=>({code,offset}),skinMotion:M}
const viewer=keystrokes(model,laptop,moving.filter(p=>p.name.startsWith('Hand')),delta,stride,weights)
const byCode=new Map()
const mounted={...M,typing_bind:(S,id,digit,travel,p,n)=>{
 byCode.set(viewer.codes[id-1],new Float64Array(M.memory.buffer,p,28*38).slice())
 return M.typing_bind(S,id,digit,travel,p,n)
}}
const live=bindKeyboard(T,controls,fingers,mounted,model,laptop,moving,track,stride,weights,mount.map(fitMount))
assert.deepEqual(viewer.codes,live.codes)
assert.equal(live.codes.length,78)
assert.equal(live.motion.length,layout.count)
assert.equal(live.motion.byteOffset,ptr)
M.memory.grow(1)
const watch=new T.Group()
let measured=0,worst=0,count=0
for(code of live.codes){
 viewer.play([code])
 const path=byCode.get(code)
 for(offset=0;offset<viewer.period;offset++){
  const ref=viewer.run(0)
  for(const side of ['L','R']){
   const a=ref[side],i=offset*28+(side==='R'?14:0)
   const values=[a.frame,a.yaw,a.c,a.s,...a.wrist.toArray(),a.x,a.y,a.z,...a.lag.toArray(),a.depth]
   values[0]=layout.tracks[side].frames.indexOf(a.frame)
   assert(values[0]>=0)
   const err=Math.max(...values.map((v,k)=>Math.abs(path[i+k]-v)))
   assert(err<1e-7,`${code} ${offset} ${side}: error ${err}`)
   worst=Math.max(worst,err)
   measured++
   if(path[i+13]===1)count++
  }
 }
}
assert.equal(count,78)
console.log(`All ${count} key contacts and ${measured} calibrated hand transforms matched, max error ${worst}`)

// The animation is driven by a live queue, not the isolated poses above.
// Use the compiled adapter and the same zero-copy geometry buffers as WebGL.
const tailor=text('inputs/rowan/tailoring.js').replace(/^import .+$/gm,'')
const cut=new Function('T',tailor.slice(0,tailor.indexOf('// The seated trouser'))+'\nreturn p=>cutSleeve(p,p.mesh,sections(p.rest))')(T)
for(const p of moving){
 p.position=new T.BufferAttribute(p.rest.slice(),3)
 p.mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial())
 p.mesh.name=p.name
 p.mesh.geometry.setAttribute('position',p.position)
 p.mesh.geometry.setIndex(new T.BufferAttribute(p.faces,1))
 p.mesh.geometry.computeVertexNormals()
 if(p.name.startsWith('Hand'))p.normals=p.mesh.geometry.attributes.normal
 if(p.name.startsWith('Sleeve')){
  cut(p)
  p.weights=p.anatomicalWeights;p.elbow=p.anatomicalLag
 }
}
const skin=bindSkin(M,moving,live.motion,stride)
const {keys:caps}=controls(laptop,T)
for(const k of caps.values())k.position.y=.006
const inv=new T.Matrix4().copy(laptop.getObjectByName('Keyboard').matrixWorld).invert().multiply(model.matrixWorld)
const fingersByCode=new Map(fingers.flatMap(([side,finger,,keys])=>keys.split(' ').map(k=>[k,{side,finger}])))
const hands={},sleeves={},rest={}
for(const side of ['L','R']){
 hands[side]=moving.find(p=>p.name==='Hand • skin.'+side)
 sleeves[side]=moving.find(p=>p.name==='Sleeve.'+side)
 rest[side]=rings(sleeves[side].rest)
}
function rings(arr){
 return Array.from({length:11},(_,i)=>{
  const v=new T.Vector3()
  for(let j=0;j<32;j++){
   const k=(i*32+j)*3
   v.x+=arr[k];v.y+=arr[k+1];v.z+=arr[k+2]
  }
  return v.divideScalar(32)
 })
}
function bend(r){
 const shaft=r[10].clone().sub(r[0]).normalize(),mid=r[6].clone().sub(r[0])
 return mid.addScaledVector(shaft,-shaft.dot(mid)).length()
}
const v=new T.Vector3(),mat=new T.Matrix4(),prev={}
let time=0,frames=0
const stats={maxPair:0,maxStretch:0,bend:0,minGap:Infinity,maxGap:-Infinity,contact:0,maxSpeed:0,peakYaw:0,minSeparation:Infinity,clear:Infinity,pressed:0}
function measure(side,h,dt,held){
 const r=rings(sleeves[side].position.array),b=rest[side]
 for(let i=0;i<10;i++)for(let j=i+1;j<=10;j++){
  const a=r[i].distanceTo(r[j]),d=b[i].distanceTo(b[j])
  stats.maxPair=Math.max(stats.maxPair,Math.abs(a-d))
  if(j===i+1)stats.maxStretch=Math.max(stats.maxStretch,Math.abs(a/d-1))
 }
 stats.bend=Math.max(stats.bend,Math.abs(bend(r)-bend(b)))
 if(dt&&prev[side]){
  stats.maxSpeed=Math.max(stats.maxSpeed,prev[side].p.distanceTo(r[0])/dt)
  stats.peakYaw=Math.max(stats.peakYaw,Math.abs(h.yaw-prev[side].yaw)/dt)
 }
 prev[side]={p:r[0],yaw:h.yaw}
 const data=hands[side],arr=data.position.array,sign=side==='L'?1:-1
 let edge=Infinity,high=-Infinity,y=Infinity,x,z,id
 if(side==='L')mat.copy(watch.matrix).invert()
 for(let i=0;i<arr.length;i+=3){
  edge=Math.min(edge,sign*arr[i])
  if(side==='L'&&data.rest[i+1]>-.407){
   v.fromArray(arr,i).applyMatrix4(mat)
   if(Math.abs(v.x)<.015&&Math.abs(v.z)<.021)high=Math.max(high,v.y)
  }
  if(data.rest[i+1]>-.405)continue
  v.fromArray(arr,i).applyMatrix4(inv)
  if(v.z>.31||v.z<-.30||Math.abs(v.x)>.73)continue
  if(v.y<y){x=v.x;y=v.y;z=v.z;id=i}
 }
 if(side==='L'){
  const gap=20.57-high*1000
  stats.minGap=Math.min(stats.minGap,gap)
  stats.maxGap=Math.max(stats.maxGap,gap)
 }
 if(h.depth>0){
  const [key]=held,code=key.name.slice(4)
  const note=fingersByCode.get(code)
  assert.equal(note.side,side)
  const digit=['thumb','index','middle','ring','pinky'][[.030,.052,.074,.099,Infinity].findIndex(d=>Math.abs(data.rest[id])<d)]
  assert.equal(digit,note.finger,code+' digit')
  const pos=key.position
  const err=Math.max(code==='Space'?Math.max(0,Math.abs(x-pos.x)-.23):Math.abs(x-pos.x),
   Math.abs(y-pos.y-(code==='Power'?.0094:.008)),Math.abs(z-pos.z))
  stats.contact=Math.max(stats.contact,err)
  if(h.depth===1)stats.pressed++
 }else stats.clear=Math.min(stats.clear,y-.014)
 return edge
}
function tick(dt){
 time+=dt
 const rows=live.run(dt,time,watch)
 const h={L:{yaw:rows[1],depth:rows[13]},R:{yaw:rows[21],depth:rows[33]}}
 const dirty=skin(frames++%72,rows,false)
 assert.equal(dirty&1,0)
 if(frames%137===1){
   for(const p of moving){
     const g=p.mesh.geometry
     assert.equal(p.position.array.buffer,M.memory.buffer)
     assert(p.position.version>0 && g.attributes.normal.version>0)
     const copy=new T.BufferGeometry()
     copy.setAttribute('position',p.position)
     copy.setIndex(g.index)
     copy.computeVertexNormals()
     const expected=copy.attributes.normal.array,actual=g.attributes.normal.array
     assert.equal(actual.buffer,M.memory.buffer)
     for(let i=0;i<actual.length;i++)if(expected[i]!==actual[i])throw Error('Normal changed: '+p.name+' '+i)
   }
 }
 const held=[...caps.values()].filter(k=>k.position.y<.006)
 assert.equal(held.length,Number(h.L.depth+h.R.depth>0))
 const sep=measure('L',h.L,dt,held)+measure('R',h.R,dt,held)
 stats.minSeparation=Math.min(stats.minSeparation,sep)
 if(h.L.depth===1||h.R.depth===1)return held[0].name.slice(4)
}
const sequence=['Escape','Space','KeyB','KeyY','KeyT','ArrowRight','Power','KeyQ','KeyQ','ShiftLeft','Enter']
for(const [rate,codes] of [[60,live.codes],[120,sequence],[30,sequence],[12,sequence]]){
 const pressed=[]
 const queue=codes.slice()
 live.rest()
 tick(0)
 let n=0
 for(let i=0;queue.length||live.active();i++){
  assert(i<5000)
  if(queue.length&&n<6){live.press(queue.shift());n++}
  const hit=tick(1/rate)
  if(hit){n--;pressed.push(hit)}
 }
 assert.deepEqual(pressed,codes)
 assert.equal([...caps.values()].filter(k=>k.position.y<.006).length,0)
}
// Retarget a wrist partway home and cancel in the middle of a press.
live.press('Space')
while(tick(1/60)!=='Space'){}
for(let i=0;i<5;i++)tick(1/60)
live.press('Escape')
while(tick(1/60)!=='Escape'){}
live.rest()
tick(0)
assert.equal(live.active(),false)
console.log('Measured rendered arms',frames,'frames',stats)
assert(stats.minGap>=0&&stats.maxGap<1,'bracelet clearance in millimetres')
assert(stats.maxPair<.002&&stats.maxStretch<.03&&stats.bend<.001,'forearm rigidity')
assert(stats.contact<.001,'finger / cap alignment')
assert(stats.minSeparation>.0058,'palm clearance')
assert(stats.clear>-.0001,'free hand dipped into the keyboard')
assert(stats.maxSpeed<3.2&&stats.peakYaw<12,'wrist discontinuity')
