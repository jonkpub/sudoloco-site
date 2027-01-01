// Track real joint pins, ankle roll, ground contact and skinning across the
// entire gait, both seat transitions and a stop on either leg. Flexion is
// measured in degrees from a straight leg, distances in world metres.
import {T,reset,pt,step,idx,vert,count,mat} from './mesh.mjs'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {studio} from '../../qa/browser.mjs'
const shoes=[[],[]],v=new T.Vector3()
const hip=[[.106,0,.907],[-.106,0,.907]],knee=[[.124847,-.033437,.46393],[-.125765,-.03325,.46396]],ankle=[[.132,0,.102],[-.132,0,.102]]
for(let i=0;i<count;i++){
 const b=idx[i*4]
 if(b===45||b===46||b===49||b===50)shoes[+(b>46)].push(i)
}
const peaks={},angles=[],steps=240
function note(label,value,f,side){
 if(peaks[label]?.value>=value)return
 peaks[label]={value,frame:f,side}
}
function observe(side,frame,ground,scan=true){
 const i=43+4*side
 const h=pt(0,...hip[side]),k=pt(i,...knee[side]),a=pt(i+2,...ankle[side])
 const m=h.clone().lerp(a,.55)
 const orientation=new T.Vector3(0,1,0).applyMatrix4(mat[0]).sub(pt(0,0,0,0))
 const angle=k.clone().sub(h).angleTo(a.clone().sub(k))*180/Math.PI
 note('pinError',Math.max(h.distanceTo(pt(i,...hip[side])),k.distanceTo(pt(i+1,...knee[side])),a.distanceTo(pt(i+1,...ankle[side]))),frame,side)
 note('boneError',Math.max(Math.abs(h.distanceTo(k)-.44473*1.56),Math.abs(k.distanceTo(a)-.36354*1.56)),frame,side)
 note('hyperextension',Math.max(0,k.clone().sub(m).dot(orientation)),frame,side)
 let sole=Infinity
 if(scan)for(const j of shoes[side])sole=Math.min(sole,vert(j,v).y-ground)
 return {h,k,a,angle,sole}
}
const ease=t=>t*t*(3-2*t)
const coord={x:0,z:0,yaw:0}
for(let side=0;side<2;side++){
 reset()
 step(coord)
 note('idle',observe(side,-1,-1.18).angle,-1,side)
 reset()
 let prev
 for(let frame=0;frame<=steps;frame++){
   const stride=frame/steps+(side?.5:0)
   step({...coord,z:-1.4*stride,stride,walking:1,dt:1/steps})
   const q=observe(side,frame,-1.18)
   const u=frame/steps
   if(prev){
     note('kneeRate',Math.abs(q.angle-prev.angle)*steps,frame,side)
     note('kneeSpeed',q.k.distanceTo(prev.k)*steps,frame,side)
     note('hipSpeed',Math.abs(q.h.y-prev.h.y)*steps,frame,side)
     if(u>.09&&u<.35)note('slip',q.a.distanceTo(prev.a)*steps,frame,side)
   }
   if(u<=.535||u===1)note('contact',Math.abs(q.sole),frame,side)
   note('below',Math.max(0,-q.sole),frame,side)
   note('swing',q.sole,frame,side)
   if(frame===0)note('heel',q.angle,frame,side)
   if(u>.24&&u<.325)note('midstance',q.angle,frame,side)
   if(u<.35)note('load',q.angle,frame,side)
   if(u>.54)note('swingFlex',q.angle,frame,side)
   if(!side)angles.push([frame,q.angle,q.h.y,q.k.z+1.4*stride,q.a.z+1.4*stride,q.sole])
   prev=q
 }
}
for(const seat of [0,1])for(const direction of [-1,1]){
 reset()
 for(let i=0;i<=90;i++){
   const p=ease(direction===1?i/90:1-i/90)
   step(seat?{x:-4.14-.75*p,z:6.24-.435*p,yaw:-Math.PI/2,couch:p}:{sit:p})
   for(let side=0;side<2;side++){
     const q=observe(side,i,seat?-1.156:-1.18,false)
     if(!p)note('stand',q.angle,i,side)
     if(p===1)note(seat?'sofa':'chair',q.angle,i,side)
   }
 }
}
for(let stop=0;stop<16;stop++){
 reset()
 const stride=1+stop/16
 step({...coord,stride,walking:1})
 for(let i=1;i<=45;i++){
   step({...coord,stride})
   for(let side=0;side<2;side++){
     const q=observe(side,i,-1.18,i%3===0)
     if(i%3===0)note('stopBelow',Math.max(0,-q.sole),i,side)
     if(i===45)note('stop',q.angle,i,side)
   }
 }
}
const round=(k,x)=>typeof x==='number'?+x.toFixed(6):x
writeFileSync(resolve(studio,'target/gait.json'),JSON.stringify({peaks,angles},round))
console.table(Object.fromEntries(Object.entries(peaks).map(([k,d])=>[k,{...d,value:round('',d.value)}])))

const metric=k=>peaks[k].value
for(const k of ['stand','idle','stop'])assert(metric(k)<4.5,`${k}: legs still crouched`)
assert(metric('heel')<6&&metric('midstance')<6,'support knee never extends')
assert(metric('load')>10&&metric('load')<17,'missing shock absorption')
assert(metric('swingFlex')>47&&metric('swingFlex')<65,'swing leg must bend')
assert(metric('below')<.0003&&metric('contact')<.0004&&metric('stopBelow')<.0004,'shoe lost contact')
assert(metric('slip')<.001&&metric('swing')>.05,'sliding sole')
assert(metric('pinError')<.0001&&metric('boneError')<.0001,'joint separation or leg stretch')
assert(metric('hyperextension')<.0001,'knee bent backwards')
assert(metric('kneeRate')<500&&metric('hipSpeed')<.6,'knee or pelvis snapped')
assert(metric('chair')>75&&metric('sofa')>65,'seat flexion')
