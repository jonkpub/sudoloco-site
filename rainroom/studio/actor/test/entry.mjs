// The textured card and the grab handle live in the room, but the fingers
// belong to the 51-joint palette. Test their relative movement at the real
// director time, including the curved sweep as the door opens.
import {T,step,reset,idx,count,vert,extra,mat} from './mesh.mjs'
import assert from 'node:assert/strict'
const pass=new T.Object3D()
pass.scale.setScalar(1/1.56)
pass.quaternion.set(.5,.5,.5,.5)
pass.rotateX(.156)
const hands=[[],[]]
for(let i=0;i<count;i++){
 const b=idx[i*4]
 if(b>=8&&b<24)hands[0].push(i)
 if(b>=27&&b<43)hands[1].push(i)
}
const point=new T.Vector3()
const offsets=[]
for(const x of [-.067,.067])for(const y of [-.042,.042])for(const z of [-.0017,.0017])offsets.push(new T.Vector3(x,y,z))
function sweep(hz){
 reset()
 const {min,max,abs}=Math
 let stow=0,previousAngle=0,read=0,touch=0
 const m={card:Infinity,center:0,reader:Infinity,pull:Infinity,contact:0,release:0}
 for(let frame=0;frame<=6.45*hz;frame++){
   const time=frame/hz
   step({time:time*1000})
   const angle=extra[0]
   assert(angle+1e-6>=previousAngle,'door reversed during approach')
   previousAngle=angle
   assert(extra[6]>=stow&&extra[6]<=1,'pass left the pocket')
   assert.equal(extra[4],+(stow<1&&time<5.96))
   stow=extra[6]
   if(time>=2.5&&time<=3.9){
     pass.position.fromArray(extra,12)
     pass.updateMatrix()
     const pose=pass.matrix.clone().premultiply(mat[27])
     const center=new T.Vector3().setFromMatrixPosition(pose)
     const d=min(...offsets.map(v=>point.copy(v).applyMatrix4(pose).z-9.187))
     m.card=min(m.card,1000*d)
     if(time>3.05&&time<3.37){
       m.center=max(m.center,1000*Math.hypot(center.x+.59,center.y-.4))
       assert(d<.043,'card outside the reader field')
       read++
     }
     for(const i of hands[1]){
       const {x,y,z}=vert(i,point)
       m.reader=min(m.reader,1000*max(abs(x+.59)-.087,abs(y-.4)-.138,z-9.187))
     }
   }
   if(time<3.86||time>5.4)continue
   const s=Math.sin(angle),c=Math.cos(angle)
   const x=-2.62+1.46*c+.268*s,z=8.94-1.46*s+.268*c
   let gap=Infinity
   for(const i of hands[0]){
     const v=vert(i,point),a=v.x-x,b=v.z-z
     const u=abs(a*c-b*s)-.023,w=abs(b*c+a*s)-.0375,h=abs(v.y-.38)-.62
     gap=min(gap,1000*max(u,w,h))
   }
   m.pull=min(m.pull,gap)
   if(time>=4.32&&time<=4.56){m.contact=max(m.contact,gap);touch++}
   if(time>=4.83&&time<4.86)m.release=max(m.release,gap)
 }
 console.log(hz,'Hz, in mm',Object.fromEntries(Object.entries(m).map(([k,v])=>[k,+v.toFixed(3)])))
 assert(stow===1&&previousAngle>1.48,'incomplete opening')
 assert(m.card>15&&m.card<41&&m.center<24&&m.reader>5&&read>=Math.floor(hz*.29),'pass/reader clearance')
 assert(m.pull>.2&&m.contact<3.1&&touch>=Math.floor(hz*.22)&&m.release>190,'finger/door clearance')
}
for(const hz of [30,60,120])sweep(hz)
