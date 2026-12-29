// All geometry offsets refer to the immutable room bundle. Keep the animated
// copies in disjoint buffer attributes so the same pedestrian can be walking
// and sitting at different moments in different parts of the street.
import * as T from 'three'
import cast from './art/streetcast.json' with {type:'json'}

const clips=['walk','jog','idle']
const cache=new Map(),phases=new Map()
const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
material.name='Night shift • painted cloth'
const alloc=bytes=>{
  const ptr=window.crowdMotion.blood_alloc(Math.max(8,bytes),8)>>>0
  if(!ptr)throw Error('Crowd memory unavailable')
  return ptr
}
function copy([off,bytes],dest=alloc(bytes)){
  new Uint8Array(window.crowdMotion.memory.buffer,dest,bytes).set(new Uint8Array(window.roomGeometry,off,bytes))
  return dest
}

// One temporary arena for all members, including their painted normals.
// Keep offsets, not WASM views, while allocating subsequent performers.
let arena
function scratch(){
  if(!arena){
    const people=Object.values(cast)
    const channels=Math.max(...people.map(r=>r.rgb[1]))
    arena={
      packed:alloc(channels*2),base:alloc(channels),index:alloc(Math.max(...people.map(r=>r.idx[1]))),
      fringe:alloc(channels/3*8),light:alloc(channels*4),posed:alloc(channels*4),bones:alloc(window.crowdMotion.rig_size())
    }
  }
  return arena
}
function prepare(id){
  if(cache.has(id))return cache.get(id)
  const raw=cast[id],m=window.crowdMotion
  if(!raw)throw Error('Missing street model '+id)
  const {packed,base,index,fringe,light}=scratch()
  const count=raw.rgb[1],bytes=count*4
  if(!count||count%3||count!==raw.weight[1]||count*2!==raw.xyz[1]||raw.idx[1]%6)
    throw Error('Malformed street geometry')
  const xyz=alloc(bytes),weight=copy(raw.weight)
  const clipsAt=clips.map(key=>{
    const [,poses,hands]=raw[key]
    return [copy(poses),poses[1]/2,copy(hands),hands[1]/2]
  })
  copy(raw.xyz,packed)
  copy(raw.rgb,base)
  const used=m.cast_ink(id,packed,count,weight,count,base,count,xyz,count,fringe,count/3*2)
  if(used<0)throw Error('Invalid street colours')
  const spring=used?alloc(used*4):0
  if(used)new Float32Array(m.memory.buffer,spring,used).set(new Float32Array(m.memory.buffer,fringe,used))
  const model={id,count,clipsAt,xyz,weight,spring,used}
  const rest=perform(model,0,2)
  copy(raw.idx,index)
  if(!m.cast_light(rest.posed,count/3,index,raw.idx[1]/2,base,count,light,count/3))
    throw Error('Invalid street faces')
  model.colors=new Float32Array(m.memory.buffer,light,count).slice()
  model.rest=new Float32Array(m.memory.buffer,rest.posed,count).slice()
  model.hand=new Float32Array(m.memory.buffer,rest.bones+252*4,3).slice()
  model.indices=new T.BufferAttribute(new Uint16Array(window.roomGeometry,raw.idx[0],raw.idx[1]/2),1)
  cache.set(id,model)
  return model
}
function perform({id,count,clipsAt,xyz,weight,spring,used},phase,clip){
  const m=window.crowdMotion
  const {bones,posed}=arena
  if(!m.palette(bones,...clipsAt[clip],phase,id,clip)||!m.deform(bones,xyz,count,weight,count,posed,count))
    throw Error('Invalid pedestrian pose')
  if(used)m.sway(posed,count,spring,used,phase,id,clip)
  return arena
}
export function streetPhases(){return Object.fromEntries(Array.from(phases,([name,row])=>[name,row.slice()]))}
export function streetActor(parent,id,name){
  const model=prepare(id)
  const {stride,jogStride}=cast[id]
  const root=new T.Group()
  root.name=name||'Pedestrian '+id
  parent.add(root)
  const g=new T.BufferGeometry()
  const pos=new T.BufferAttribute(model.rest.slice(),3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',pos)
  g.setAttribute('color',new T.BufferAttribute(model.colors.slice(),3))
  g.setIndex(model.indices)
  g.boundingSphere=new T.Sphere(new T.Vector3(0,.45,0),.71)
  const mesh=new T.Mesh(g,material)
  mesh.name=root.name+' • '+cast[id].name
  root.add(mesh)
  const hand=new T.Vector3().fromArray(model.hand)
  const sample=[id,0,2]
  phases.set(mesh.name,sample)
  function pose(phase,kind='walk'){
    if(!root.visible||!root.parent?.visible||!root.parent.parent?.visible)return
    const clip=clips.indexOf(kind)
    const normalized=phase-Math.floor(phase)
    const {bones,posed}=perform(model,normalized,clip)
    const mem=window.crowdMotion.memory.buffer
    hand.fromArray(new Float32Array(mem,bones+252*4,3))
    pos.array.set(new Float32Array(mem,posed,model.count))
    pos.needsUpdate=true
    sample[1]=normalized
    sample[2]=clip
  }
  return {root,mesh,hand,pose,stride,jogStride}
}
