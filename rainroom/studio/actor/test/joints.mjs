// Measure the same bone junction from both adjacent matrices. A plausible
// looking sleeve can hide a displaced shoulder when the hand reaches out.
import {T,step,reset,pt,out,idx,vert,count} from './mesh.mjs'
import {studio} from '../../qa/browser.mjs'
import {writeFileSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const report={},trajectory={}
const arm=[[[.195,0,1.388],[.277954,.004669,1.136368],[.264,-.062,.845]],
 [[-.195,0,1.388],[-.293091,-.00415,1.139496],[-.264,-.062,.845]]]
const shoe=[[],[]],v=new T.Vector3()
for(let i=0;i<count;i++){
 const b=idx[i*4]
 if([45,46,49,50].includes(b))shoe[+(b>46)].push(i)
}
const ease=t=>t*t*(3-2*t)
let mode,tick,sceneTime,hz=60
const peak=(name,value,side)=>{
 const r=report[mode]??={}
 if(!r[name]||r[name].value<value)r[name]={value,t:sceneTime,side}
}
const {exports:c}=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(resolve(studio,'dist/camera.wasm'))))
const j=c.blood_alloc(c.journey_size(),8)
for(mode of ['entry','walk','chair','open','desk','couch','stand']){
 reset()
 c.begin(j,false)
 let last
 const duration={entry:7.5,walk:2,chair:2.08,open:1.32,desk:2,couch:2.12,stand:2.08}[mode]
 const frames=Math.ceil(duration*hz)
 for(tick=0;tick<=frames;tick++){
   const p=ease(tick/frames)
   sceneTime=tick/hz
   if(mode==='entry'){
     if(tick)c.advance(j,1/hz,0,0)
     const [time,x,z,yaw,stride,sit,lid,,,,walking,,,,couch]=Array.from({length:15},(_,i)=>c.value(j,i))
     sceneTime=time
     step({x,z,yaw,stride,sit,lid,walking,couch,time:time*1000})
   }else if(mode==='walk')step({x:0,z:0,yaw:0,walking:1,stride:tick/hz})
   else if(mode==='couch')step({x:-4.14-.75*p,z:6.24-.435*p,yaw:-Math.PI/2,couch:p})
   else step({sit:mode==='chair'?p:mode==='stand'?1-p:1,lid:mode==='chair'?0:mode==='open'?p:1})
   const pos=[[],[]]
   for(let side=0;side<2;side++){
     const n=side?25:6,[sh,e,w]=arm[side]
     const upper=pt(n,...sh),elbow=pt(n+1,...e),palm=pt(n+2,...w)
     peak('shoulder',upper.distanceTo(pt(2,...sh))*1000,side)
     peak('elbow',elbow.distanceTo(pt(n,...e))*1000,side)
     peak('wrist',palm.distanceTo(pt(n+1,...w))*1000,side)
     const k=43+4*side,s=side?-1:1
     const hip=pt(k,.106*s,0,.907),knee=pt(k,...(side?[-.125765,-.03325,.46396]:[.124847,-.033437,.46393])),ankle=pt(k+2,s*.132,0,.102)
     const angle=knee.clone().sub(hip).angleTo(ankle.clone().sub(knee))*180/Math.PI
     const head=pt(4,0,-.07,1.6)
     pos[side]={upper,elbow,palm,hip,knee,ankle,angle,head}
     if(last)for(const key of Object.keys(pos[side])){
       const q=pos[side][key],r=last[side][key]
       peak(key+'Speed',(key==='angle'?Math.abs(q-r):q.distanceTo(r))*hz,side)
     }
     if(mode==='entry'){
       let sole=Infinity
       for(const i of shoe[side])sole=Math.min(sole,vert(i,v).y+1.18)
       const t=sceneTime
       peak('penetration',-sole*1e3,side)
       if(t>2.75&&t<4.13)peak('readerStance',angle,side)
       if(t<2.3||t>4.3)peak('clearance',sole*1e3,side)
       if(t>=6.48&&t<=6.93&&last){
         peak('threshold',palm.distanceTo(last[side].palm)*hz,side)
         peak('thresholdShoe',ankle.distanceTo(last[side].ankle)*hz,side)
       }
       pos[side].sole=sole
       if(!side)trajectory[tick]=[t,out[0],out[2],out[3]]
       trajectory[tick].push(angle,sole,...ankle.toArray(),...palm.toArray(),hip.y)
     }
   }
   last=pos
 }
}
writeFileSync(resolve(studio,'target/joints.json'),JSON.stringify({report,trajectory}))
console.table(Object.fromEntries(Object.entries(report).map(([mode,row])=>[mode,Object.fromEntries(Object.entries(row).map(([k,{value}])=>[k,+value.toFixed(3)]))])))
console.log(report.entry)

// All positional bounds are millimetres. Rates are measured against wall
// time rather than the retimed director clock. The captured landing has
// a looser elbow tolerance than the analytic indoor poses.
for(const [phase,joints] of Object.entries(report)){
 const limits={shoulder:.002,elbow:phase==='entry'?.18:.05,wrist:.002,
   palmSpeed:phase==='entry'?4.35:2.5,headSpeed:2.05,hipSpeed:2.5,
   kneeSpeed:phase==='entry'?6.0:2.55,ankleSpeed:phase==='entry'?5.9:3.1,
   angleSpeed:phase==='entry'?553:405}
 for(const [key,limit] of Object.entries(limits)){
   const sample=joints[key]
   assert(sample.value<=limit,`${phase} ${key}: ${sample.value} at ${sample.t}s, limit ${limit}`)
 }
}
const {penetration,clearance,readerStance,threshold,thresholdShoe}=report.entry
assert(penetration.value<.12,'shoe below landing')
assert(clearance.value>50&&clearance.value<110,'unexpected landing swing height')
assert(readerStance.value<6.5,'permanent bend while presenting pass')
assert(threshold.value<3.8&&thresholdShoe.value<5.9,'discontinuous doorway blend')
