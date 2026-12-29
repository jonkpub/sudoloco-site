// Drive the actual orbit input through both sides of ±π, near the cabinet,
// sofa and paper palm. Project the walking silhouette *after* frame_gate.
// Use the public ABI; the layout of the internal Follow state may change.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {studio} from '../sources.mjs'
import {obstacles} from '../floor.mjs'
const c=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(resolve(studio,process.env.CAMERA_WASM||'dist/camera.wasm')))).exports
const j=c.blood_alloc(c.journey_size(),8),s=c.blood_alloc(c.camera_state_size(),8),f=c.blood_alloc(c.frame_size(),8)
c.camera_init(s)
c.frame_init(f)
const p=new Float64Array(c.memory.buffer,f+120,7)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const anchors=[]
for(let x=-6.04;x<=6.04;x+=.39){
 for(const z of [-1.80,-1.6,-1.22,1.6,4.45,4.7,5.94,6.63,7.23,7.46,7.75,8.2,8.48])anchors.push([x,z])
}
for(let z=-1.8;z<=8.48;z+=.4)for(const x of [-6.04,-5.94,5.98,6.04])anchors.push([x,z])
for(const z of [7.46,7.65,8,8.12,8.33,8.48])for(const x of [-1.12,-.75,-.50,-.35,-.25,-.23])anchors.push([x,z])
for(const x of [-5.69,-5.63,-4.38,-4.23,-4.05])for(const z of [-1.4,-.6,.54,.86,1.42])anchors.push([x,z])
const max={}
let samples=0,turns=0
function note(metric,value,context){
 assert(Number.isFinite(value),metric)
 if(!max[metric]||max[metric].value<value)max[metric]={value,at:context(),pose:[...p]}
}
function delta(pitch,yaw,P,Y){
 return Math.acos(Math.min(1,Math.max(-1,Math.sin(pitch)*Math.sin(P)+Math.cos(pitch)*Math.cos(P)*Math.cos(yaw-Y))))
}
const bodies=[[1.64,.18,'cap'],[1.05,.39,'sleeve'],[-1.15,.34,'shoe']]
const step=Math.PI/180
for(const [x,z] of anchors){
 if(obstacles.some(([l,r,t,b])=>x>l&&x<r&&z>t&&z<b))continue
 c.begin(j,true)
 c.destination(j,0,x,z)
 c.settle(j)
 c.orbit_grab(j,true)
 for(const tilt of [-.84,0,.80]){
   const aspect=tilt===0?.35:390/844
   c.framing(j,aspect,false)
   c.look(j,0,(tilt-c.value(j,13))*250)
   const at=()=>({x,z,pan:c.value(j,12),tilt,aspect})
   let previous=0,covered=0,pan=c.value(j,12)
   while(covered<Math.PI*2){
     c.look(j,step/.004,0)
     const a=c.value(j,12)
     const d=wrap(a-pan)
     assert(d>step*.32&&d<=step*1.001,'orbit stalled or accelerated')
     covered+=d
     pan=a
     c.frame_pose(f,s,j,x,z)
     c.frame_gate(f,j,aspect,844)
     const [cx,cy,cz,pitch,yaw,,field]=p
     const X=x-cx,Z=z-cz,C=Math.cos(yaw),S=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
     if(previous){
       const [xx,yy,zz,P,Y]=previous
       note('response',delta(pitch,yaw,P,Y)/step,at)
       note('travel',Math.hypot(cx-xx,cy-yy,cz-zz)/step,at)
     }
     const span=Math.tan(field*Math.PI/360)
     for(const [height,radius,name] of bodies){
       const h=height-cy,depth=sp*h-cp*(X*S+Z*C)
       assert(depth>.1,'camera inside silhouette')
       note(name,Math.max((Math.abs(X*C-Z*S)+radius)/aspect,Math.abs(cp*h+sp*(X*S+Z*C)))/(depth*span),at)
     }
     previous=[...p]
     samples++
   }
 }
}
// Interrupted arrivals once jumped between the two signed yaws while
// interpolating the desk shot. Keep the drag active long enough to wrap.
for(const from of [1,2,3,4,5,6,7,8,9,10])for(const to of [0,1,3,5,6,8,9,10]){
 if(from===to)continue
 for(const dx of [-14,14])for(const start of [0,30,100,231,360]){
   c.begin(j,true)
   c.destination(j,from,0,0)
   c.settle(j)
   c.destination(j,to,4.4,.8)
   let last
   for(let i=0;i<start+340;i++){
     if(i===start)c.orbit_grab(j,true)
     if(i===start+160)c.orbit_grab(j,false)
     if(i>=start&&i<start+160)c.look(j,dx,Math.cos(i/60))
     c.advance(j,1/60,0,0)
     c.frame_pose(f,s,j,c.value(j,1),c.value(j,2))
     if(last)note('interrupt',60*delta(p[3],p[4],last[3],last[4]),()=>({from,to,dx,start,i}))
     last=[...p]
     turns++
   }
 }
}
writeFileSync(resolve(studio,'target/orbit.json'),JSON.stringify({samples,turns,max},null,2))
console.log(samples,'floor poses and',turns,'frames during interrupted arrivals')
console.table(Object.fromEntries(Object.entries(max).map(([k,{value}])=>[k,+value.toFixed(5)])))
for(const [k,limit] of Object.entries({cap:.975,sleeve:.975,shoe:.975,response:2.4,travel:6.6,interrupt:9})){
 assert(max[k].value<limit,`${k}: ${JSON.stringify(max[k])}`)
}
