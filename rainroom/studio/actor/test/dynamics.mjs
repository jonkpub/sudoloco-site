// Track the real joint palette and optical axis, including turns at routing
// corners. Position differences use world metres per second at the scene clock.
import {T,step,reset,pt,out} from './mesh.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {studio} from '../../qa/browser.mjs'
const c=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(resolve(studio,process.env.CAMERA_WASM||'dist/camera.wasm')))).exports
const s=c.blood_alloc(c.camera_state_size(),8),j=c.blood_alloc(c.journey_size(),8)
const v=new Float64Array(15)
const samples={},routes=[]
let walked=0
const round=n=>+n.toFixed(5)
function note(key,value,state){
 if(!samples[key]||samples[key].peak<value)samples[key]={peak:value,...state()}
}
const axis=(p,h)=>new T.Vector3(-Math.sin(h)*Math.cos(p),Math.sin(p),-Math.cos(h)*Math.cos(p))
function run(from,to,hz,orbit=0){
 reset()
 c.begin(j,from!==0)
 if(from){c.destination(j,from,0,0);c.settle(j);if(orbit)c.look(j,orbit*250,orbit*115)}
 let prev,frames=0,wristSpeed=0,lensSpeed=0,turnSpeed=0
 for(let tick=-1;tick<hz*25;tick++){
   if(tick===0)c.destination(j,to,0,0)
   if(tick>=0)c.advance(j,1/hz,0,0)
   for(let k=0;k<15;k++)v[k]=c.value(j,k)
   const [t,x,z,yaw,stride,sit,lid,lean,phone,glass,walking,goal,pan,tilt,couch]=v
   if(t<6.5)continue
   step({x,z,yaw,stride,sit,lid,couch,walking,time:t*1e3})
   c.compose(s,j,x,z)
   const cam=Array.from({length:7},(_,i)=>c.camera_get(s,i))
   const [a,b,d,p,h]=cam
   const eye=new T.Vector3(a,b,d),aim=axis(p,h)
   const wrist=[pt(27,-.264,-.062,.845),pt(8,.264,-.062,.845)]
   const head=pt(4,0,-.105,1.595),root=new T.Vector3(...out.slice(0,3))
   const phase=couch>0?'sofa':sit>0&&sit<1?'chair':lid>0&&lid<1?'opening':walking?'walk':'still'
   if(prev){
     const state=()=>({from,to,hz,orbit,tick,phase,journey:Array.from(v,round),eye:cam.map(round)})
     const hand=Math.max(...wrist.map((q,i)=>q.distanceTo(prev.wrist[i])))*hz
     const speed=eye.distanceTo(prev.eye)*hz
     const turn=aim.angleTo(prev.aim)*hz
     note(phase+'Hand',hand,state)
     note('lens',speed,state)
     note('aim',turn,state)
     note('head',head.distanceTo(prev.head)*hz,state)
     note('body',root.distanceTo(prev.root)*hz,state)
     lensSpeed=Math.max(lensSpeed,speed)
     wristSpeed=Math.max(wristSpeed,hand)
     turnSpeed=Math.max(turnSpeed,turn)
     walked+=+walking
   }
   prev={eye,aim,wrist,head,root}
   frames++
   if(c.room_mode(j)===to&&tick>=0)break
 }
 assert.equal(c.room_mode(j),to,`destination ${from}→${to}`)
 routes.push({from,to,hz,orbit,frames,lens:round(lensSpeed),wrist:round(wristSpeed),turn:round(turnSpeed)})
}
for(const hz of [30,60]){
 run(0,1,hz)
 for(let i=1;i<=10;i++)for(let k=1;k<=10;k++)if(i!==k)run(i,k,hz)
 for(let i=1;i<=10;i++)for(const angle of [-1.42,1.42])if(i!==3)run(3,i,hz,angle)
}
writeFileSync(resolve(studio,'target/dynamics.json'),JSON.stringify({walked,samples,routes},null,2))
console.table(Object.fromEntries(Object.entries(samples).map(([key,{peak,from,to,hz,orbit,phase,journey}])=>[key,{peak:round(peak),from,to,hz,orbit,phase,t:journey[0]}])))
console.log(`Checked ${routes.length} directed transitions, ${walked} walking frames`)

assert.equal(routes.length,218)
assert(walked>36000,'truncated route sweep')
for(const [key,limit] of Object.entries({walkHand:4.35,stillHand:4.48,chairHand:2.3,openingHand:2.46,
                                      sofaHand:1.45,lens:6.85,aim:3.55,head:2.12,body:1.95})){
 const {peak,from,to,hz}=samples[key]
 assert(peak<=limit,`${key}: ${peak} on ${from} -> ${to} at ${hz} Hz, limit ${limit}`)
}
