// Exercise the released WASM as a visitor would. Keep the renderer and the
// layout of Journey out of this test; only use the public control/pose ABI.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {studio} from '../sources.mjs'
const bytes=readFileSync(resolve(studio,process.env.CAMERA_WASM||'dist/camera.wasm'))
const c=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
const j=c.blood_alloc(c.journey_size(),8),s=c.blood_alloc(c.camera_state_size(),8)
const f=c.blood_alloc(c.frame_size(),8),keys=c.blood_alloc(c.inputs_size(),8)
c.camera_init(s)
c.frame_init(f)
const state=new Float64Array(c.memory.buffer,f,15)
const pose=new Float64Array(c.memory.buffer,f+120,7)
const wrap=t=>Math.atan2(Math.sin(t),Math.cos(t))
const records=[],Hz=[30,60,120],gates=[.35,390/844,4/3,16/9,32/9]
const close=(a,b,tolerance,why)=>assert(Math.abs(a-b)<=tolerance,`${why}: ${a} vs ${b}`)
for(const aspect of gates)for(const hz of Hz){
 const dt=1/hz
 const record={aspect,hz,frames:0,lens:0,aim:0,field:0,edge:0}
 let prev
 function inspect(){
   c.frame_actor(f,j)
   const [,x,z]=state
   c.frame_pose(f,s,j,x,z)
   c.frame_gate(f,j,aspect,920)
   const [a,b,d,p,y,,fov]=pose
   assert(pose.every(Number.isFinite))
   assert(b<3.12&&fov>=60&&fov<=105)
   const cp=Math.cos(p),sp=Math.sin(p),cy=Math.cos(y),sy=Math.sin(y)
   if(prev){
     const [X,Y,Z,P,A,,F]=prev
     const dot=sp*Math.sin(P)+cp*Math.cos(P)*Math.cos(y-A)
     record.aim=Math.max(record.aim,Math.acos(Math.max(-1,Math.min(1,dot)))*hz)
     record.lens=Math.max(record.lens,Math.hypot(a-X,b-Y,d-Z)*hz)
     record.field=Math.max(record.field,Math.abs(fov-F)*hz)
   }
   // Envelope of cap, shoulders and shoes in the final responsive gate.
   // No footfall phase is allowed to change the aim point.
   const u=(x-a)*cy-(z-d)*sy,back=(x-a)*sy+(z-d)*cy,tan=Math.tan(fov*Math.PI/360)
   for(const [h,radius] of [[1.64,.18],[1.05,.39],[-1.15,.34]]){
     const depth=(h-b)*sp-back*cp
     assert(depth>0)
     const side=(Math.abs(u)+radius)/(depth*tan*aspect)
     const vertical=Math.abs((h-b)*cp+back*sp)/(depth*tan)
     record.edge=Math.max(record.edge,side,vertical)
   }
   prev=[...pose]
   record.frames++
 }
 function start(x,z){
   c.begin(j,true)
   c.framing(j,aspect,false)
   c.destination(j,0,x,z)
   c.settle(j)
   c.input_clear(keys)
   prev=null
   inspect()
   close(state[1],x,.001,'start x')
   close(state[2],z,.001,'start z')
 }
 function go(x,z){
   const before=[...pose]
   c.destination(j,0,x,z)
   inspect()
   before.forEach((v,i)=>close(i===4?wrap(v-pose[i]):v-pose[i],0,1e-7,'retarget continuity'))
 }
 function tick(){
   c.input_step(keys,dt)
   c.advance(j,dt,c.input_side(keys),c.input_forward(keys))
   inspect()
 }
 const run=seconds=>{for(let i=0;i<Math.round(seconds*hz);i++)tick()}
 const key=(k,on)=>c.input_key(keys,k,on)
 function arrive(){
   const x=c.walk_target(j,0),z=c.walk_target(j,1)
   for(let n=0;n<20*hz;n++){
     tick()
     if(!state[10]&&Math.hypot(state[1]-x,state[2]-z)<.001)return
   }
   throw Error('Unreachable destination: '+[x,z])
 }
 start(-2.12,4.26)
 key(3,true)
 run(1)
 close(state[2],4.26,1e-8,'straight strafe')
 assert(state[1]>-.04&&pose[4]<-.42&&pose[6]>65)
 record.sweep=pose[4]
 key(3,false)
 key(2,true)
 run(.9)
 key(2,false)
 run(2)
 const idle=[...pose]
 run(.8)
 assert.deepEqual([...pose],idle,'idle drift')
 start(-2.19,5.4)
 key(0,true)
 run(1.3)
 close(state[1],-2.19,1e-8,'straight walk')
 assert(state[2]<3)
 record.forward=pose[3]
 key(0,false)
 key(1,true)
 run(1.2)
 key(1,false)
 run(2)
 start(-2.12,4.26)
 key(3,true)
 run(.6)
 c.orbit_grab(j,true)
 c.look(j,82,-17)
 prev=null
 inspect()
 run(.9)
 close(state[12],.328,1e-8,'pointer')
 close(state[13],-.068,1e-8,'tilt')
 c.orbit_grab(j,false)
 run(.5)
 close(state[13],-.068,1e-8,'release grace')
 run(.8)
 assert(Math.abs(state[13])<.04,'automatic tilt did not return')
 key(3,false)
 run(2)
 start(-1.65,6.52)
 go(3.92,-1.23)
 run(2.6)
 go(-4.11,6.69)
 run(.9)
 key(0,true)
 key(3,true)
 run(.7)
 key(0,false)
 key(3,false)
 run(.4)
 for(const point of [[-1.75,7.96],[-.25,8.42],[5.84,7.2],[5.9,-1.7],[-4.06,-1.33],[-3.1,6.42],[.08,4.42]]){
   go(...point)
   arrive()
   run(1.85)
 }
 start(5.8,2.9)
 key(3,true)
 run(2.2)
 close(state[1],6.04,1e-8,'wall')
 close(state[2],2.9,1e-8,'blocked key redirected')
 const stopped=[...pose]
 run(1)
 assert.deepEqual([...pose],stopped,'blocked drift')
 key(3,false)
 start(-2.12,4.26)
 c.framing(j,aspect,true)
 key(3,true)
 run(.75)
 key(3,false)
 run(.5)
 close(pose[4],0,1e-7,'reduced motion')
 record.reduced=pose[6]
 records.push(record)
}
writeFileSync(resolve(studio,'target/tracking.json'),JSON.stringify(records,null,2))
console.table(records.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,+v.toFixed(4)]))))
for(const row of records){
 assert(row.edge<.975,'walking envelope cropped')
 assert(row.lens<6.85,'lens speed')
 assert(row.aim<3.55,'aim speed')
 const ref=records.find(r=>r.aspect===row.aspect&&r.hz===60)
 close(row.sweep,ref.sweep,.035,'frame-rate dependent strafe')
 close(row.forward,ref.forward,.025,'frame-rate dependent pitch')
}
console.log(records.reduce((a,r)=>a+r.frames,0),'frames at',Hz.join('/'),'Hz across',gates.length,'aspect ratios')
