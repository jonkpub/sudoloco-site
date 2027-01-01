// Contact against the actual reduced release mesh. All distances are in
// world metres. The hinge shells are nested, with different radial extents
// and thicknesses. Measuring only the display plane misses the front rim.
import {T,step,reset,pt,count,out,vert,idx,tris,pattern} from './mesh.mjs'
import assert from 'node:assert/strict'

const p=new T.Vector3()
const hands=[[],[]],soles=[],legs=[[],[]]
for(let j=0;j<count;j++){
 const b=idx[4*j]
 if(b>=8&&b<24)hands[0].push(j)
 if(b>=27&&b<43)hands[1].push(j)
 if(b===45||b===46||b===49||b===50)soles.push(j)
}
for(let j=0;j<tris.length;j+=3){
 const a=tris[j],b=tris[j+1],c=tris[j+2],k=idx[4*a]
 if(pattern[a*4]===10&&(k===43||k===47)&&k===idx[4*b]&&k===idx[4*c])legs[+(k===47)].push([a,b,c])
}
const ease=u=>u*u*(3-2*u)
const shells=[[1.165,.0175],[1.1665,.013],[1.1545,.02],[1.1565,.019]].map(v=>v.map(n=>n*.355))
const metrics={desk:0,stand:0,couch:0,lid:0,near:1,far:0,feet:0,palm:[],deskY:1,bedY:1,wristSpeed:0}
function display(lid){
 const c=Math.cos(1.69*lid),s=Math.sin(1.69*lid)
 let closest=1
 for(const hand of hands)for(const j of hand){
   const {x,y,z}=vert(j,p)
   if(z<2.037&&z>1.5)metrics.deskY=Math.min(metrics.deskY,y)
   if(Math.abs(x-.008)>.302)continue
   if(z<1.97&&z>1.565)metrics.bedY=Math.min(metrics.bedY,y-.035)
   const r=(z-1.56365)*c+(y-.03761)*s
   const d=Math.abs((y-.03761)*c-(z-1.56365)*s)
   if(r<0||r>.5||d>.055)continue
   for(const [radius,half] of shells){
     const a=r-radius,b=d-half
     const dist=a<0&&b<0?Math.max(a,b):Math.hypot(Math.max(a,0),Math.max(b,0))
     closest=Math.min(closest,dist)
   }
 }
 metrics.near=Math.min(closest,metrics.near)
 if(out[10]>.9999&&lid<=.80)metrics.far=Math.max(metrics.far,closest)
}
function lap(side){
 const vertices=new Map()
 function position(j){
   if(!vertices.has(j))vertices.set(j,vert(j,new T.Vector3()))
   return vertices.get(j)
 }
 const triangles=legs[side].map(f=>f.map(position)).filter(f=>f.some(v=>v.y>-.35))
 const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
 const hit=new T.Vector3()
 let nearest=1
 for(const j of hands[side]){
   const hand=vert(j,p)
   ray.origin.set(hand.x,1,hand.z)
   for(const [a,b,c] of triangles){
     if(!ray.intersectTriangle(a,b,c,false,hit))continue
     nearest=Math.min(nearest,hand.y-hit.y)
   }
 }
 return nearest
}
for(const [mode,duration] of [['desk',2.08],['lid',1.32],['stand',2.08],['couch',2.12]]){
 reset()
 let prev
 const n=Math.ceil(duration*60)
 for(let i=0;i<=n;i++){
   const progress=ease(i/n),couch=mode==='couch'?progress:0
   const sit=mode==='desk'?progress:mode==='lid'?1:mode==='stand'?1-progress:0,lid=mode==='lid'?progress:mode==='stand'?1:0
   step(mode==='couch'?{x:-4.14-.75*couch,z:6.24-.435*couch,yaw:-Math.PI/2,couch}:{sit,lid})
   const hand=pt(27,-.264,-.062,.845)
   if(prev)metrics.wristSpeed=Math.max(metrics.wristSpeed,hand.distanceTo(prev)*n/duration)
   prev=hand
   metrics[mode]++
   let low=1
   for(const j of soles)low=Math.min(low,vert(j,p).y)
   metrics.feet=Math.max(metrics.feet,Math.abs(low-(mode==='couch'?-1.156:-1.18)))
   if(mode!=='couch')display(lid)
   if(couch===1)metrics.palm=[lap(0),lap(1)]
 }
}
console.log('Release contact sweep',JSON.stringify(metrics,(k,x)=>typeof x==='number'?+x.toFixed(6):x))
assert(metrics.near>=-.0001&&metrics.far<.003,'fingers must track the rim without entering the screen')
assert(metrics.deskY>0&&metrics.bedY>0,'fingers hit the desk or keyboard during the reach')
assert(metrics.wristSpeed<3,'discontinuous wrist')
assert(metrics.feet<.003,'shoe missing the floor')
assert(metrics.palm.length===2&&metrics.palm.every(x=>x>=-.0005&&x<.006),'hand missing lap')
