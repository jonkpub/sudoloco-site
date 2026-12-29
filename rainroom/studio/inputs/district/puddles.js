import {T,add} from './kit.js'
import {residents,routeAt} from './footpaths.js'
import cast from './art/streetcast.json' with {type:'json'}

const tau=2*Math.PI
const rand=n=>{const v=Math.sin(n*12.9898)*43758.5453;return v-Math.floor(v)}
// Water, wave fronts and airborne drops share one transparent draw call.
// Signed road coordinates keep the surface on its own side of each curb.
export function puddles(base){
 const pools=[],hits=[],tri=[]
 function pool(x,z,w,d,raised=false){
  const y=raised?.116:.006
  pools.push({x,y,z,w,d,raised})
  for(let i=0;i<Math.ceil(w*4);i++)hits.push({x,y,z,w,d})
 }
 for(const x of [-23,-18,-12,-10,-7.9,-5.47,-3.6,-1.47,1.6,4.5,6.1,9.4,11.68,19,23]){
  pool(x,-9.39,.49+.27*rand(x),.21,true)
  pool(x+.31,-8.59,.62+.39*rand(x+4),.29)
 }
 for(const x of [-24,-15,-11,-8.9,-6,-3.5,.4,3,6,11,14,19,24]){
  pool(x,-6.48+rand(x)*.76,.88,.38)
  pool(x-.6,-3.92,.68,.22)
  pool(x+.36,-3.13,.59,.23,true)
 }
 for(const x of [-15,15])for(const z of [-10.5,-13,-16,-19])pool(x+.46,z,.58,.31)

 const geo=new T.BufferGeometry()
 const silver=new T.Color(0xd5e4f3),slate=new T.Color(0x14202f)
 const steps=20,edge=48,drops=5
 const count=pools.length*(2*edge+1)+(hits.length+residents.length)*(4*steps+4*drops)
 const xyz=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const rgba=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',xyz);geo.setAttribute('color',rgba)
 let cursor=0
 function vertex(x,y,z,a,c=silver){
  xyz.setXYZ(cursor,x,y,z);rgba.setXYZW(cursor++,c.r,c.g,c.b,a)
 }
 function strip(n,start){
  for(let i=0;i<n;i++){
   const a=start+2*i,b=start+2*((i+1)%n)
   tri.push(a,a+1,b,b,b+1,a+1)
  }
 }
 // Uneven, low-contrast pools with broken glints along the meniscus.
 for(const {x,y,z,w,d,raised} of pools){
  const start=cursor
  vertex(x,y,z,raised?.39:.22,slate)
  for(let i=0;i<edge;i++){
   const a=tau*i/edge
   const r=.91+.08*Math.sin(3*a+x)+.07*Math.cos(5*a+z)+.047*Math.sin(11*a)
   const u=w*Math.cos(a),v=d*Math.sin(a)
   vertex(x+u*r,y,z+v*r,.12+.09*Math.sin(4*a+x))
   vertex(x+u*(r+.04),y,z+v*(r+.04),.035,slate)
   tri.push(start,start+1+2*i,start+1+2*((i+1)%edge))
  }
  strip(edge,start+1)
 }
 const offset=cursor,poolIndices=tri.length,impactIndices=6*(2*steps+drops)
 for(let i=0;i<hits.length+residents.length;i++){
  const start=offset+i*(steps*4+drops*4)
  strip(steps,start);strip(steps,start+2*steps)
  for(let k=0;k<drops;k++){
   const a=start+4*steps+k*4
   tri.push(a,a+1,a+2,a+2,a+3,a)
  }
 }
 geo.setIndex(tri)
 geo.boundingSphere=new T.Sphere(new T.Vector3(0,0,-10),30)
 const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false})
 material.forceSinglePass=true
 const water=add(base,new T.Mesh(geo,material),0,0,0,'Rain • pooled water')
 water.renderOrder=-1
 const angles=Array.from({length:steps},(_,i)=>[Math.cos(tau*i/steps),Math.sin(tau*i/steps)])
 function impact(x,y,z,age,size,seed){
  for(let j=0;j<2;j++){
   const u=Math.max(0,age-j*.16)
   const r=size*(.015+.166*u),width=size*(.011-.006*u)
   const strength=.68*(1-u)**1.6*(j?.48:1)*Math.min(1,24*u)
   for(const [dx,dz] of angles){
    const alpha=strength*(.72+.28*dz)
    vertex(x+r*dx,y+.001,z+r*dz,alpha)
    vertex(x+(r+width)*dx,y+.001,z+(r+width)*dz,alpha*.45)
   }
  }
  // Short ballistic jets break away from the crown before the first ring fades.
  for(let i=0;i<drops;i++){
   const a=seed+tau*i/drops,u=Math.min(1,age*(2.8+.48*Math.sin(a)))
   const px=x+size*(.018+.089*u)*Math.cos(a),pz=z+size*(.018+.089*u)*Math.sin(a)
   const py=y+size*u*(1-u)*(.21+.087*Math.cos(3*a))
   const b=size*.009*(1-u),h=b*2.6
   vertex(px,py+h,pz,.93);vertex(px+b,py,pz+b*.53,.79)
   vertex(px,py-h,pz,.52);vertex(px-b,py,pz-b*.53,.79)
  }
 }
 return t=>{
  cursor=offset
  let active=hits.length
  for(let i=0;i<hits.length;i++){
   const {x,y,z,w,d}=hits[i]
   const tick=t*(1.42+.66*rand(i))+rand(i+31),cycle=Math.floor(tick)
   const key=cycle+173*i,a=tau*rand(key),r=.67*Math.sqrt(rand(key+29))
   impact(x+w*r*Math.cos(a),y,z+d*r*Math.sin(a),tick-cycle,.56+.56*rand(key+71),a)
  }
  // Place a larger impact at the planted shoe and leave it behind as the walker moves on.
  for(const [id,path,offset,speed] of residents){
   const [x,z,yaw,d]=routeAt(id,path,offset,speed,t)
   const half=(id===7?cast[id].jogStride:cast[id].stride)*.5,step=Math.floor(d/half)
   const along=.09-(d-step*half),side=step%2?.056:-.056
   const px=x+along*Math.cos(yaw)+side*Math.sin(yaw),pz=z-along*Math.sin(yaw)+side*Math.cos(yaw)
   if(pools.some(p=>p.raised&&((p.x-px)/p.w)**2+((p.z-pz)/p.d)**2<.79)){
    active++
    impact(px,.117,pz,d/half-step,1.49,id+step)
   }
  }
  geo.setDrawRange(0,poolIndices+active*impactIndices)
  xyz.needsUpdate=rgba.needsUpdate=true
 }
}
