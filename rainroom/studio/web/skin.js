// Allocate once, before publishing any views that could detach on memory.grow.
// Blood writes position, outline and lighting buffers directly in this heap.
export function bindSkin(M,moving,motion,stride,phone,contact,watch,mount,bindGlass){
 if(motion.buffer!==M.memory.buffer||!motion.length)throw Error('Invalid skin track')
 const delta=motion.byteOffset,count=motion.length
 const alloc=n=>{
   const ptr=M.blood_alloc(n,8)>>>0
   if(!ptr||ptr+n>M.memory.buffer.byteLength)throw Error('Cannot allocate skin buffer')
   // Castings share this heap. Recycled bytes must start at zero, including
   // the typed bool fields Blood validates at the ABI and unpainted weights.
   new Uint8Array(M.memory.buffer,ptr,n).fill(0)
   return ptr
 }
 const state=alloc(M.skin_state_size())
 M.skin_init(state)
 const rest=alloc(stride*4),shift=alloc(stride*4),weight=alloc(stride/3*4)
 const elbow=alloc(stride/3*4),gather=alloc(stride*4),pos=alloc(stride*4),outer=alloc(stride*4)
 const surfaces=[]
 for(const p of moving){
   const n=p.rest.length,k=p.k
   if(k%3||n%3||k+n>stride||k<0)throw Error('Invalid skin span '+p.name)
   const side=p.side==='L'?1:p.side==='R'?2:0
   const flags=(p.outer?1:0)|(p.weights?2:0)|(p.elbow?4:0)|(p.name.startsWith('Cuff')?8:0)
   p.channel=M.skin_add_part(state,side,flags,n/3,k)
   if(!p.channel||!M.skin_track(state,p.track,p.pitch,p.frames.length,count))throw Error('Invalid skin part '+p.name)
   if(!p.normals&&!(p.elbow&&p.name.startsWith('Sleeve')))continue
   const g=p.mesh.geometry
   if(!g.index||g.index.count%3||g.attributes.normal?.array.length!==n)throw Error('Invalid normal surface '+p.name)
   surfaces.push({p,g,triangles:alloc(g.index.count*4),normals:alloc(n*4)})
 }
 const strokes=[]
 const creases=moving.find(p=>p.name==='Creases.R')?.mesh
 for(const p of moving)for(const brush of [p.line,p.hatch]){
    if(!brush)continue
    const {pins,attr,dx,dz,line}=brush
    if(pins.length!==2*attr.array.length||pins.length%6)throw Error('Invalid stroke '+p.name)
    strokes.push({p,attr,dx,dz,line,etch:brush===p.hatch,src:pins,pins:alloc(pins.byteLength),dst:alloc(attr.array.byteLength)})
 }
 const knuckles=moving.find(p=>p.name==='Creases.L')?.mesh
 const palm=moving.find(p=>p.web)
 let net,work
 if(palm){
   const words=palm.grid
   if(!words?.[0]||words[0]>palm.n)throw Error('Invalid thumb stencil')
   net=alloc(words.byteLength)
   work=alloc(words[0]*24)
   new Uint32Array(M.memory.buffer,net,words.length).set(words)
 }
 const grip=phone?M.grip_floats(state):0
 const pattern=grip?alloc(grip*4):0
 const transform=grip?alloc(17*8):0
 const optics=phone&&bindGlass?alloc(26*4):0
 const finger=phone&&watch?M.index_floats(state):0
 const other=finger?alloc(finger*4):0,bracelet=finger?alloc(16*8):0
 const wrist=finger?new Float64Array(M.memory.buffer,bracelet,16):null
 let fitted=false,indexed=false,previous=0,pointing=false
 M.skin_set_buffers(state,rest,shift,weight,elbow,gather,delta,pos,outer,stride)
 const mem=M.memory.buffer
 const view=(ptr,n)=>new Float32Array(mem,ptr,n)
 for(const p of moving){
   const k=p.k*4,n=p.rest.length
   view(rest+k,n).set(p.rest)
   if(p.shift)view(shift+k,n).set(p.shift)
   if(p.weights)view(weight+k/3,n/3).set(p.weights)
   if(p.elbow)view(elbow+k/3,n/3).set(p.elbow)
   if(p.gather)view(gather+k,n).set(p.gather)
   const v=view(pos+k,n)
   v.set(p.position.array);p.position.array=v
   if(p.outer){
     const line=view(outer+k,n)
     line.set(p.outer.array);p.outer.array=line
   }
 }
 for(const {attr,src,pins,dst} of strokes){
   new Uint32Array(mem,pins,src.length).set(src)
   attr.array=view(dst,src.length/2)
 }
 for(const {p,g,triangles,normals} of surfaces){
   new Uint32Array(mem,triangles,g.index.count).set(g.index.array)
   const dst=view(normals,p.rest.length)
   dst.set(g.attributes.normal.array)
   g.attributes.normal.array=dst
 }
 if(optics)bindGlass(view(optics,26))
 const carrier=phone?new Float64Array(mem,transform,17):null
 const reduced=phone?matchMedia('(prefers-reduced-motion: reduce)'):null
 if(phone)window.rowanAirborne=ms=>!reduced.matches&&previous>=.999&&!!M.grip_airborne(state,ms)
 if(phone)window.rowanTouch=(kind,u=.5,v=.5)=>{
   if(kind!==4&&(reduced.matches||previous<.999))return false
   const accepted=M.grip_touch(state,kind,u,v)
   if(accepted)window.invalidateScene?.()
   return !!accepted
 }
 return function step(frame,hands,body,phase=0,dt=0){
   const channel=phone?M.grip_tick(state,dt,phase>.855&&!reduced.matches):0
   const changed=phase!==previous
   const movingPhone=phone&&(changed||channel&1)
   const movingIndex=!!(channel&2)||pointing&&changed
   if(movingIndex){
     if(!indexed){
       if(!M.index_fit(state,other,finger))throw Error('Invalid left-hand pattern')
       indexed=true
     }
     wrist.set(mount.elements)
     const pose=M.index_pose(state,other,finger,phase,bracelet,16)
     if(!pose)throw Error('Invalid index phase')
     pointing=pose===2
   }
   if(pointing){
     watch.matrix.fromArray(wrist)
     watch.matrixWorldNeedsUpdate=true
   }
   if(movingPhone){
     if(!fitted){
       if(!M.grip_fit(state,pattern,grip))throw Error('Invalid right-hand pattern')
       fitted=true
     }
     if(!M.grip_pose(state,pattern,grip,phase,transform,17))throw Error('Invalid grip phase')
     if(phase&&palm){
       const x=palm.position.array,v=palm.grid
       if(!M.grip_fair(state,phase,x.byteOffset,x.length,net,v.length,work,v[0]*2,transform,17))
         throw Error('Invalid thumb binding')
     }
     phone.matrix.fromArray(carrier)
     phone.matrix.decompose(phone.position,phone.quaternion,phone.scale)
     phone.matrixWorldNeedsUpdate=true
     contact.material.opacity=carrier[16]
     contact.visible=carrier[16]>0
     previous=phase
   }
   if(optics&&(movingPhone||movingIndex)&&!M.grip_optics(state,phase,transform,17,optics,26))
     throw Error('Invalid phone surface')
   const dirty=M.skin_live(state,frame,hands.byteOffset,40,body)|(movingPhone?20:0)|(movingIndex?10:0)
   if(!dirty)return 0
   if(phone)M.grip_desk(state,dirty)
   for(const {p,g,triangles,normals} of surfaces){
     if(!(dirty&p.channel))continue
     const n=p.rest.length
     if(!M.surface_vectors(p.position.array.byteOffset,n/3,triangles,g.index.count/3,normals,n/3))
       throw Error('Malformed triangle in '+p.name)
     if(p.outer&&(phase&&p.side==='R'||pointing&&p.side==='L')){
       if(!M.grip_line(p.position.array.byteOffset,n,normals,n,p.outer.array.byteOffset,n,p.normals ? .00095 : .0019))
         throw Error('Invalid carrier outline')
     }
     g.attributes.normal.needsUpdate=true
   }
   const reading=phase>.24
   if(creases)creases.visible=!reading
   if(knuckles)knuckles.visible=!pointing
   for(const {p,attr,dx,dz,line,etch,pins,dst} of strokes){
     if(!(dirty&p.channel))continue
     if(p.hatch){
       line.visible=etch===(p.side==='R'?reading:pointing)
       if(!line.visible)continue
     }
     const k=p.position.array.byteOffset,n=p.rest.length,r=attr.array.length
     const ok=etch?M.skin_etch(k,n,p.normals.array.byteOffset,n,pins,2*r,dst,r):M.skin_stitch(k,n,pins,2*r,dst,r,dx,dz)
     if(!ok)throw Error('Invalid binding on '+p.name)
     attr.needsUpdate=true
   }
   for(const p of moving){
     if(!(dirty&p.channel))continue
     if(p.batch)p.batch.needsUpdate=true
     else if(p.mesh)p.position.needsUpdate=true
     if(p.outer)p.outer.needsUpdate=true
   }
   return dirty
 }
}
