import * as T from 'three'
import cast from './art/streetcast.json' with {type:'json'}

// Keep three short bone palettes per pedestrian instead of hundreds of posed
// vertex buffers. Every mesh has one draw call and can be exported as posed.
const decoded=new Map(), phases=new Map()
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const coords=s=>Float32Array.from(new Int16Array(bytes(s).buffer),q=>q/8192)
const clips=['walk','jog','idle']
// Art-space head pose in metres (Z up). Pivot just above the collar so
// the hat, locks and facial ink all travel with the same rigid skull.
function glance(m,phase,id,idle){
 const t=phase*Math.PI*2+id*2.4
 const yaw=(idle?.133:.039)*Math.sin(t),pitch=(idle?.038:.019)*Math.sin(t*2-.6)
 const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
 for(let i=4*12;i<5*12;i+=4){
  const x=m[i],y=m[i+1],z=m[i+2],l=y*c-x*s
  m[i]=x*c+y*s;m[i+1]=l*a+z*b;m[i+2]=z*a-l*b
  m[i+3]+=(y-m[i+1])*(-.025)+(z-m[i+2])*1.536
 }
}
// Preserve the source palette and pen lines. Paint the warm face planes,
// cool reflected light and broken highlights once on the rest mesh.
function portrait({xyz,colors,weights},id){
 const beard=id===3||id===8,stubble=id===1||id===11||id===13
 const loose=id===5||id===6||id===7||id===9||id===10
 const spring=[]
 for(let k=0;k<xyz.length;k+=3){
  if(weights[k]!==4)continue
  const x=xyz[k],u=Math.abs(x),y=xyz[k+1],z=xyz[k+2]
  if(colors[k]===225&&colors[k+1]===199){
   const blush=Math.exp(-((u-.055)**2/.0007+(z-1.586)**2/.00036))*Math.min(1,Math.max(0,-y*12))
   const shade=Math.min(1,Math.max(0,(1.55-z)*23))*(stubble?.31:.14)
   colors[k]-=Math.round(125*shade)
   colors[k+1]-=Math.round(93*shade+25*blush)
   colors[k+2]-=Math.round(47*shade+12*blush)
   continue
  }
  const chin=beard&&z<1.56&&y<-.02
  const hair=z>1.667||y>.015||u>.078&&z>1.584
  if(!chin&&!hair)continue
  if(colors[k]===17&&colors[k+1]===18){
   const angle=Math.atan2(x,-y-.03)
   const flow=Math.sin(21*angle+z*57+1.3*Math.sin(4*angle))
   const arc=(chin?1.506:1.696)+.023*Math.cos(3*angle+id)+.007*flow
   const glint=Math.exp(-(((z-arc)/.018)**2))*(.62+.38*flow)
   const rim=Math.max(0,Math.sin(angle+id*1.7))**5
   const value=Math.round(29*glint+14*rim)
   colors[k]+=value;colors[k+1]+=value;colors[k+2]+=Math.round(1.22*value)
  }
  if(loose&&(colors[k]===255||colors[k]<85)){
   const weight=id===9?Math.min(1,Math.max(0,(1.67-z)*7)):Math.min(1,Math.max(0,(z-1.65)*9))
   if(weight>0)spring.push(k,weight)
  }
 }
 return spring
}
function getCast(id){
 if(decoded.has(id))return decoded.get(id)
 const raw=cast[id]
 if(!raw)throw new RangeError('Invalid street cast member '+id)
 const {name,stride,jogStride,joints}=raw
 const data={name,stride,jogStride,joints,xyz:coords(raw.xyz),weights:bytes(raw.weight),
             index:new Uint16Array(bytes(raw.idx).buffer),colors:bytes(raw.rgb)}
 data.spring=portrait(data,Number(id))
 data.cycles=clips.map(key=>{
  const [count,poses,hands]=raw[key]
  return {count,poses:coords(poses),hands:coords(hands)}
 })
 decoded.set(id,data)
 return data
}
export function streetPhases(){
 return Object.fromEntries(phases)
}
const linear=Float32Array.from({length:256},(_,v)=>new T.Color(v/255,0,0).convertSRGBToLinear().r)
const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
material.name='Night shift • painted cloth'
export function streetActor(parent,id,name){
 const {xyz,weights,index,colors,spring,cycles,joints,stride,jogStride,name:person}=getCast(id)
 const root=new T.Group()
 root.name=name||'Pedestrian '+id
 parent.add(root)
 const geo=new T.BufferGeometry(),pos=new Float32Array(xyz.length)
 geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage))
 geo.setIndex(new T.BufferAttribute(index,1))
 geo.boundingSphere=new T.Sphere(new T.Vector3(0,.45,0),.71)
 const mesh=new T.Mesh(geo,material)
 mesh.name=root.name+' • '+person
 root.add(mesh)
 const matrices=new Float32Array(joints*12)
 const hand=new T.Vector3()
 function pose(phase,kind='walk'){
  const clip=clips.indexOf(kind)
  const {count,poses,hands}=cycles[clip]
  const normalized=phase-Math.floor(phase)
  const sample=normalized*count,i=Math.floor(sample),j=(i+1)%count
  const b=sample-i,a=1-b,n=matrices.length
  hand.set(...[0,1,2].map(k=>a*hands[3*i+k]+b*hands[3*j+k]))
  for(let k=0;k<n;k++)matrices[k]=a*poses[i*n+k]+b*poses[j*n+k]
  glance(matrices,normalized,id,kind==='idle')
  for(let k=0;k<pos.length;k+=3){
   const x=xyz[k],y=xyz[k+1],z=xyz[k+2],w=weights[k+2]/255
   let u=weights[k]*12,v=weights[k+1]*12
   for(let c=0;c<3;c++,u+=4,v+=4){
    const main=matrices[u]*x+matrices[u+1]*y+matrices[u+2]*z+matrices[u+3]
    pos[k+c]=w===1?main:w*main+(1-w)*(matrices[v]*x+matrices[v+1]*y+matrices[v+2]*z+matrices[v+3])
   }
  }
  // A little opposing travel on free ends, never on the scalp or hats.
  const sway=(clip===1?.0021:clip===0?.0012:.00052)*Math.sin(2*Math.PI*normalized+id*2.4-.7)
  for(let k=0;k<spring.length;k+=2)pos[spring[k]+2]+=spring[k+1]*sway
  geo.attributes.position.needsUpdate=true
  phases.set(mesh.name,[id,normalized,clip])
 }
 pose(0,'idle')
 // Soft directional cel values in the rest pose read under the street lamps.
 geo.computeVertexNormals()
 const rgb=new Float32Array(colors.length),norm=geo.attributes.normal.array
 for(let k=0;k<rgb.length;k+=3){
  const light=.735+.26*norm[k+1]-.075*norm[k+2]
  for(let c=0;c<3;c++)rgb[k+c]=light*linear[colors[k+c]]
 }
 geo.deleteAttribute('normal')
 geo.setAttribute('color',new T.BufferAttribute(rgb,3))
 return {root,mesh,hand,pose,stride,jogStride}
}
