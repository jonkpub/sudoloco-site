// The geometry and its topology live in a single fixed WASM arena. The
// names, render order and materials are shared with the city depth pass.
export const parts=[['mantle'],...['near','far'].flatMap(side=>[
 [side+' forearm'],...Array.from({length:5},(_,k)=>[side+' digit '+k])
]),['lip opening',0x300d2c,.028,.88],['lids and lips',0xffe7d8,.053,1],
 ['irises',0x77eaff,.04,1],['pupils',0x171932,.048,.93],['grin',0xfff4db,.045,1]]

export function createBeam(T,w){
 const vertices=5828,strokes=1200
 const count=3*(vertices*2+strokes),tri=37008,header=4*parts.length
 function alloc(bytes){
   const at=w.blood_alloc(bytes,8)>>>0
   if(!at||at+bytes>w.memory.buffer.byteLength)throw Error('Cannot allocate projection data')
   return at
 }
 const table=alloc(header*4),faces=alloc(tri*2),uv=alloc(vertices*8)
 const points=alloc(count*4),time=alloc(64*8)
 const lightBuffer=alloc(64*8)
 const locks=241*65,indices=240*64*6
 const rest=alloc(locks*8*4),wind=alloc(locks*6*4)
 const wrap=alloc(locks*2*4),border=alloc(indices*2*2)
 const boxes=alloc(header*8)
 const mem=w.memory.buffer
 const bounds=new Float64Array(mem,boxes,header)
 if(!w.beacon_brush(rest,locks*8,wrap,locks*2,border,indices*2))throw Error('Invalid fibre layout')
 const sheets=[0,1].map(side=>{
   const g=new T.BufferGeometry()
   g.setIndex(new T.BufferAttribute(new Uint16Array(mem,border+side*indices*2,indices),1))
   g.setAttribute('uv',new T.BufferAttribute(new Float32Array(mem,wrap,locks*2),2))
   const points=new Float32Array(mem,wind+side*locks*12,locks*3)
   g.setAttribute('position',new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage))
   return g
 })
 if(!w.beacon_layout(table,header,faces,tri,uv,vertices*2))throw Error('Invalid projection layout')
 const layout=new Uint32Array(mem,table,header)
 const meta=new Float64Array(mem,time,64)
 const geometry=parts.map((_,part)=>{
   const [start,n,at,length]=layout.subarray(part*4,part*4+4)
   const g=new T.BufferGeometry()
   g.setIndex(new T.BufferAttribute(new Uint16Array(mem,faces+at*2,length),1))
   const vector=(k)=>new T.BufferAttribute(new Float32Array(mem,points+k*12,n*3),3).setUsage(T.DynamicDrawUsage)
   if(part<13){
     g.setAttribute('uv',new T.BufferAttribute(new Float32Array(mem,uv+start*8,n*2),2))
     g.setAttribute('normal',vector(start+vertices))
   }
   g.setAttribute('position',vector(part<13?start:start+vertices))
   return g
 })
 let last=-1
 function sample(t){
   if(t===last)return meta
   if(!w.beacon_frame(time,64,points,count,t))throw Error('Invalid projection frame')
   if(!w.beacon_fibres(time,64,rest,locks*8,wind,locks*6))throw Error('Invalid fibre motion')
   for(const g of sheets)g.attributes.position.needsUpdate=true
   last=t
   if(!w.beacon_bounds(points,count,table,header,boxes,header))throw Error('Invalid projection bounds')
   for(let i=0;i<geometry.length;i++){
     const g=geometry[i],k=i*4
     g.attributes.position.needsUpdate=true
     if(g.attributes.normal)g.attributes.normal.needsUpdate=true
     const sphere=g.boundingSphere??=new T.Sphere()
     sphere.center.fromArray(bounds,k)
     sphere.radius=bounds[k+3]
   }
   return meta
 }
 // Shafts and the roof can remain in view after the figure leaves the
 // window. Their independent track does not force an offscreen solve.
 const lamps=new Float64Array(mem,lightBuffer,64)
 let lit=-1
 function light(t){
   if(t===last)return meta
   if(t===lit)return lamps
   if(!w.beacon_light(lightBuffer,64,t))throw Error('Invalid light cue')
   lit=t
   return lamps
 }
 return {geometry,sheets,meta,sample,light}
}

// Bind the cutout, plasma and ink materials once. The facial ribbons are
// head-local; hands and mantle are in the common projector coordinate space.
export function bindFigure(T,beam,add,root,head,skin,flesh){
 for(let i=0;i<parts.length;i++){
   const [name,color,z=0,opacity=1]=parts[i]
   const face=i>=13,digit=!face&&i!==0&&i!==1&&i!==7
   const m=face?new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide,opacity}):digit?flesh:skin
   if(face)m.forceSinglePass=true
   const o=add(face?head:root,new T.Mesh(beam.geometry[i],m),0,0,z,'Beacon • '+name)
   o.renderOrder=face?9+z*100:digit?8:4
   o.frustumCulled=false
   o.userData.loft=true
 }
}
