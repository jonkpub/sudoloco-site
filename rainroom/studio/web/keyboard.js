// Read the physical keyboard once. Blood owns the targets, dynamic strokes,
// arm follow-through and strap animation. Only cap and buffer updates need
// the Three.js objects. Index zero is reserved for the released keyboard.
export function bindKeyboard(T,controls,fingers,M,model,laptop,moving,clip,stride,weights,mounts){
 const {samples:delta,parts,tracks}=clip
 const {keys,press}=controls(laptop,T)
 const codes=[...keys.keys()],index=new Map(codes.map((code,i)=>[code,i+1]))
 const pads={}
 for(const part of moving){
  const {name,rest}=part
  const [group,start]=parts[part.k]
  const {pitch,frames}=tracks[group]
  part.track=start;part.pitch=pitch;part.frames=frames
  if(group==='body')continue
  part.side=group
  if(name.startsWith('Hand • skin'))pads[part.side]=part
  if(!/^(Sleeve|Drape)/.test(name))continue
  const skin=weights[name],n=rest.length/3
  if(skin?.weights?.length!==n||skin?.lag?.length!==n)throw Error('Invalid arm weights: '+name)
  part.weights=part.anatomicalWeights=new Float32Array(skin.weights)
  part.anatomicalLag=new Float32Array(skin.lag)
 }
 if(delta.buffer!==M.memory.buffer)throw Error('Keyboard needs the shared motion track')
 if(mounts.length!==72||stride!==(tracks.body?.pitch??0)+tracks.L.pitch+tracks.R.pitch)throw Error('Invalid rig timeline')
 mounts=tracks.L.frames.map(i=>mounts[i])
 const samples=delta.byteOffset,count=delta.length
 const poseSize=20,poses=poseSize*32,path=38*28
 const alloc=bytes=>{
   const p=M.blood_alloc(bytes,8)>>>0
   if(!p)throw Error('Cannot allocate keyboard buffer')
   new Uint8Array(M.memory.buffer,p,bytes).fill(0)
   return p
 }
 const scratch=alloc(Math.max(pads.L.rest.length,pads.R.rest.length)*4)
 const table=alloc(poses*8),trajectory=alloc(path*8)
 const state=alloc(M.typing_size()),out=alloc(58*8)
 const strap=alloc(mounts.length*16*8)
 M.typing_init(state)
 const frames=new Float64Array(M.memory.buffer,strap,16*mounts.length)
 mounts.forEach((m,i)=>m.toArray(frames,16*i))
 const local=model.matrixWorld.clone().invert()
 const v=(...values)=>new T.Vector3(...values)
 function measure(side,index,tick){
  const {track,pitch,frames,rest}=pads[side]
  const indexInClip=frames.indexOf(tick)
  new Float32Array(M.memory.buffer,scratch,rest.length).set(rest)
  if(indexInClip<0||!M.measure_palm(scratch,rest.length,samples,count,track,pitch,indexInClip,side==='L',table+index*poseSize*8,poseSize))
    throw Error('Invalid '+side+' hand pose at '+tick)
 }
 measure('L',0,0)
 measure('R',1,0)
 const bound=new Set()
 for(const [digit,[side,,peak,letters]] of fingers.entries()){
  for(let d=0;d<3;d++)measure(side,2+digit*3+d,peak-1-d)
  for(const code of letters.split(' ')){
   const key=keys.get(code),parent=key.parent
   const p=key.getObjectByName('Legend_'+code).getWorldPosition(v()).applyMatrix4(local)
   const depth=parent.localToWorld(v(0,key.userData.travel,0)).applyMatrix4(local)
       .distanceTo(parent.localToWorld(v()).applyMatrix4(local))
   const special=code==='Space'?1:code==='Power'?2:code==='Enter'?3:0
   if(bound.has(code)||!M.bind_key(table,poses,trajectory,path,digit,key.position.z<-.2,p.x,p.y,p.z,depth,special)||
      !M.typing_bind(state,index.get(code),digit,depth,trajectory,28))throw Error('Cannot bind '+code)
   bound.add(code)
  }
 }
 if(codes.length!==78||bound.size!==codes.length)throw Error('Incomplete finger mapping')
 let rows,down
 function sink(code,depth){
  press(code,depth)
  keys.get(code).userData.sink?.(depth)
 }
 function release(){
  if(down)sink(down,0)
  down=null
 }
 function run(dt,t,watch){
  const id=M.typing_step(state,table,poses,out,42,dt,t)
  if(!M.watch_mount(strap,mounts.length*16,out,20,out+42*8,16))throw Error('Invalid watch frame')
  // bindSkin creates the output arrays after binding and may grow memory.
  if(rows?.buffer!==M.memory.buffer)rows=new Float64Array(M.memory.buffer,out,58)
  watch.matrix.fromArray(rows,42)
  watch.matrixWorldNeedsUpdate=true
  const depth=rows[13]+rows[33],code=codes[id-1]
  if(down&&(!depth||down!==code))release()
  if(depth){
    if(!down)window.capSound?.(keys.get(code).position.x,code==='Space'||code==='Enter'?1.13:.78)
    sink(code,depth);down=code
  }
  return rows
 }
 return {
  run,codes,
  press(code){M.typing_press(state,index.get(code==='NumpadEnter'?'Enter':code)??0)},
  rest(){release();M.typing_rest(state)},
  active(){return !!M.typing_active(state)},
  get motion(){return new Int16Array(M.memory.buffer,samples,count)}
 }
}