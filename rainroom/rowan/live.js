import {tailor} from './tailoring.js'
import {profile} from './profile.js'
import {seatBracelet,thumbFold,shapeThumb,wristBand,fitMount} from './anatomy.js'
import {arrival} from './arrival.js'
import {T,group,scene,shadow} from '../kit.js'
import {watch} from '../watch/model.js'
import {batch} from '../watch/batch.js'
const palette={cloth:0xf7f0de,coat:0xe1d7c4,denim:0xbabbb8,skin:0xffefd9,nail:0xfff6e8,leather:0xeee6d7,sole:0xcebea6,knit:0xdbcdb6,white:0xfffdf5,ink:0x121114,seam:0x453e36}
const get=n=>scene.getObjectByName(n)
import {keystrokes} from './keystrokes.js'
// Studio can preload studio/rig's Blood-compiled weights before rowan() runs:
// window.studioWeights may be weights.json, its parts map, a URL, or a promise.
async function loadStudioWeights(){
 const source=typeof window==='undefined'?null:window.studioWeights
 if(!source)return null
 const data=typeof source==='string'?await fetch(source).then(r=>{if(!r.ok)throw Error('studioWeights '+r.status);return r.json()}):await source
 const parts=data?.parts??data
 if(!parts||typeof parts!=='object')throw Error('studioWeights: expected rig weights')
 return parts
}
// Studio can preload the Blood-compiled seated skin solver. It owns one
// persistent state and buffer set inside skin.wasm; each step writes the
// animated positions and outlines directly into Three.js attribute arrays
// (zero-copy views over wasm memory). Non-studio builds keep the JS loop.
function skinSolver(moving,delta,stride){
 const M=typeof window==='undefined'?null:window.skinMotion
 if(!M)return null
 if(typeof M.skin_step!=='function'||typeof M.blood_alloc!=='function')throw Error('skinMotion: expected skin.wasm')
 const alloc=(bytes,align)=>M.blood_alloc(bytes,align)>>>0
 const shared=delta.buffer===M.memory.buffer
 const offset=delta.byteOffset
 const S=alloc(M.skin_state_size(),8)
 M.skin_init(S)
 const rest=alloc(stride*4,4),shift=alloc(stride*4,4),weights=alloc(stride/3*4,4)
 const elbow=alloc(stride/3*4,4),gather=alloc(stride*4,4),deltaPtr=shared?offset:alloc(delta.length*2,2)
 const pos=alloc(stride*4,4),outer=alloc(stride*4,4)
 // Create views only after every allocation so memory.grow cannot stale them.
 const mem=M.memory.buffer
 const restFlat=new Float32Array(mem,rest,stride),shiftFlat=new Float32Array(mem,shift,stride)
 const weightsFlat=new Float32Array(mem,weights,stride/3).fill(1)
 const elbowFlat=new Float32Array(mem,elbow,stride/3),gatherFlat=new Float32Array(mem,gather,stride)
 const posFlat=new Float32Array(mem,pos,stride),outerFlat=new Float32Array(mem,outer,stride)
 if(!shared)new Int16Array(mem,deltaPtr,delta.length).set(delta)
 const styled=[]
 for(const p of moving){
  const n=p.rest.length
  restFlat.set(p.rest,p.k)
  if(p.shift)shiftFlat.set(p.shift,p.k)
  if(p.weights)weightsFlat.set(p.weights,p.k/3)
  if(p.elbow)elbowFlat.set(p.elbow,p.k/3)
  if(p.gather)gatherFlat.set(p.gather,p.k)
  posFlat.set(p.position.array,p.k)
  if(p.outer)outerFlat.set(p.outer.array,p.k)
  const flags=(p.outer?1:0)|(p.weights?2:0)|(p.elbow?4:0)
  const side=p.side==='L'?1:p.side==='R'?2:0
  M.skin_add_part(S,side,flags,n/3,p.k)
 }
 M.skin_set_buffers(S,rest,shift,weights,elbow,gather,deltaPtr,pos,outer,stride)
 for(const p of moving){
  p.position.array=new Float32Array(mem,pos+p.k*4,p.rest.length)
  if(p.outer)p.outer.array=new Float32Array(mem,outer+p.k*4,p.rest.length)
  if(p.normals||(p.elbow&&p.mesh.name.startsWith('Sleeve')))styled.push(p)
 }
 function step(frame,hands){
  const L=hands.L,R=hands.R
  M.skin_step(S,frame,L?1:0,L?L.frame|0:0,L?L.c:1,L?L.s:0,L?L.x:0,L?L.y:0,L?L.z:0,L?L.dx:0,L?L.dy:0,L?L.dz:0,L?L.roll:0,
   R?1:0,R?R.frame|0:0,R?R.c:1,R?R.s:0,R?R.x:0,R?R.y:0,R?R.z:0,R?R.dx:0,R?R.dy:0,R?R.dz:0,R?R.roll:0)
  for(const p of styled)p.mesh.geometry.computeVertexNormals()
  for(const p of moving){p.position.needsUpdate=true;if(p.outer)p.outer.needsUpdate=true}
 }
 return {step}
}
export async function rowan(){
 const [[info,bin,motion,mount],studioWeights]=await Promise.all([
  Promise.all(['rig.json','rig.bin','motion.bin','wrist.json'].map(n=>fetch(n).then(r=>n.endsWith('json')?r.json():r.arrayBuffer()))),
  loadStudioWeights()
 ])
 const root=group(get('SeatAnchor'),'Rowan seated',0,-.8495,0)
 get('Desk chair').position.z=2.46
 get('Writing desk').scale.set(.66,1,.55);get('Writing desk').position.z=1.094
 get('SeatLift').position.y=.5045
 root.scale.setScalar(1.57)
 const axes=new T.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1)
 const model=group(root,'Rowan');model.applyMatrix4(axes)
 const folds=[],moving=[],delta=motion instanceof Int16Array?motion:new Int16Array(motion)
 let offset=0,stride=0
 for(const [name,key,n,nt,animated,groups=[]] of info){
  const rest=new Float32Array(bin,offset,n*3);offset+=12*n
  const tint=name.startsWith('Hand • skin')?new T.BufferAttribute(new Float32Array(rest.length).fill(1),3):null
  if(tint||/^(Creases|Nail)/.test(name))shapeThumb(rest,tint)
  const idx=new Uint32Array(bin,offset,nt*3);offset+=12*nt
  const geo=new T.BufferGeometry()
  if(tint){
   if(name==='Hand • skin.L'){
    const contact=seatBracelet(rest,mount[0]).array
    for(let i=0;i<contact.length;i++)tint.array[i]*=contact[i]
   }
   geo.setAttribute('color',tint)
  }
  const position=new T.BufferAttribute(rest.slice(),3)
  geo.setIndex(new T.BufferAttribute(idx,1));geo.setAttribute('position',position);geo.computeVertexNormals()
  const color=palette[key]??0xfffaec
  let offsetTri=0
  const materials=groups.map(([m,count],i)=>{
   geo.addGroup(offsetTri,count*3,i);offsetTri+=count*3
   return new T.MeshBasicMaterial({color:palette[m]??palette.ink,side:T.DoubleSide})
  })
  const mesh=new T.Mesh(geo,groups.length?materials:new T.MeshBasicMaterial({color,side:T.DoubleSide}));model.add(mesh);mesh.name=name
  if(geo.attributes.color)mesh.material.vertexColors=true
  if(name.startsWith('Hand • skin'))folds.push(thumbFold(mesh,name.slice(-1)))
  const line=!['ink','seam'].includes(key)&&!/^Nails|Catchlight|Sclera/.test(name)
  let outer,shift
  if(line){
   const g=new T.BufferGeometry(),normal=geo.attributes.normal.array
   const r=/Hand|Nasal|Nose|Chin|Ala|Auricle/.test(name)?.00095:.0019
   shift=normal.map(f=>f*r)
   outer=new T.BufferAttribute(rest.map((v,i)=>v+shift[i]),3)
   g.setIndex(geo.index);g.setAttribute('position',outer)
   const contour=new T.Mesh(g,new T.MeshBasicMaterial({color:0x151313,side:T.BackSide}));mesh.add(contour)
  }
  if(animated){
   const normals=name.startsWith('Hand • skin')?geo.attributes.normal:null
   moving.push({mesh,name,position,outer,shift,rest,k:stride,normals})
   stride+=n*3
  }
 }
 const casio=watch(wristBand);batch(casio);model.add(casio)
 casio.matrixAutoUpdate=false
 const props=[['Notebook',.355,.008,.0014,1.766],['Phone',.365,.496,.001,1.793],['Desk tequila',.42,-.635,.002,1.33],['Desk caballito',.41,-.478,.002,1.675],['Reflected MacBook',.355,.008,.036,-6.16]]
 for(const [n,s,x,y,z] of props){const a=get(n);a.scale.setScalar(s);a.position.set(x,y,z)}
 for(const n of ['Seated reader','Seated reader • secondary']){const o=get(n);o.scale.multiplyScalar(.57);o.position.y=.78}
 for(const x of [-.269,.269])shadow(root,x/1.57,.004,-.54,.135,.304,.17)
 scene.updateMatrixWorld(true)
 const typing=keystrokes(model,get('Notebook'),moving,delta,stride,studioWeights)
 const cloth=tailor(model,moving),portrait=profile(model,moving)
 // tailoring.cutSleeve replaces the sleeve weights with its wrist-to-shoulder
 // follow field; restore the anatomical forearm/elbow skin and its elbow lag.
 for(const part of moving)if(part.anatomicalWeights){part.weights=part.anatomicalWeights;part.elbow=part.anatomicalLag}
 const skin=skinSolver(moving,delta,stride)
 let last=-1,start=0
 const wristMount=mount.map(fitMount)
 function play(codes){
  typing.play(codes)
  window.hits=typing.events.map(e=>'Cap_'+e.code)
  last=-1;start=null
 }
 window.rowanTyping={codes:typing.codes.slice(),play,select(all){
  if(all||window.keysPreview)play(all?typing.codes:undefined)
  window.keysPreview=all
 }}
 window.hits=typing.events.map(e=>'Cap_'+e.code)
 if(window.keysPreview)play(typing.codes)
 return {arrival:arrival(),run(t){
  const tick=Math.floor(t*24+.00001)
  if(tick===last)return
  last=tick
  if(start===null)start=tick
  const frame=(tick%72+72)%72
  const hands=typing.run(tick-start)
  cloth.move(hands,t)
  const arm=hands.L
  casio.matrix.makeRotationZ(arm.yaw).setPosition(arm.x,arm.y,arm.z).multiply(wristMount[arm.frame])
  casio.matrixWorldNeedsUpdate=true
  if(root.visible){
   if(skin)skin.step(frame,hands)
   else{
   for(const {position,outer,shift,rest,k,side,weights,normals,elbow,gather,mesh} of moving){
    const hand=hands[side]
    const j=(hand?hand.frame:frame)*stride+k
    if(hand){
     const {c,s,x,y,z}=hand
     const a=position.array
     for(let i=0;i<rest.length;i+=3){
      const w=weights?weights[i/3]:1
      const u=rest[i]+delta[j+i]*.00001,v=rest[i+1]+delta[j+i+1]*.00001
      a[i]=u+w*((c-1)*u-s*v+x)
      a[i+1]=v+w*(s*u+(c-1)*v+y)
      a[i+2]=rest[i+2]+delta[j+i+2]*.00001+w*z
      if(elbow){
       const e=elbow[i/3]
       a[i]+=hand.dx*e+hand.roll*gather[i]
       a[i+1]+=hand.dy*e+hand.roll*gather[i+1]
       a[i+2]+=hand.dz*e+hand.roll*gather[i+2]
      }
      if(outer){
       outer.array[i]=a[i]+shift[i]+w*((c-1)*shift[i]-s*shift[i+1])
       outer.array[i+1]=a[i+1]+shift[i+1]+w*(s*shift[i]+(c-1)*shift[i+1])
       outer.array[i+2]=a[i+2]+shift[i+2]
      }
     }
    }else for(let i=0;i<rest.length;i++){
     const v=rest[i]+delta[j+i]*.00001
     position.array[i]=v;if(outer)outer.array[i]=v+shift[i]
    }
    if(elbow&&mesh.name.startsWith("Sleeve"))mesh.geometry.computeVertexNormals()
    if(normals)mesh.geometry.computeVertexNormals()
    position.needsUpdate=true;if(outer)outer.needsUpdate=true
   }
   }
   for(const fold of folds)fold()
   portrait(t)
  }
  cloth.stitch()
 }}
}
