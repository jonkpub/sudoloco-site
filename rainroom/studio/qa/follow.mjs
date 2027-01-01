// Exercise real keys, pointer capture and WASM framing, advancing the studio
// clock deterministically. Project the actual skinned surface, including the
// cap and shoes, into the image saved at each point along the route.
import {open,address,controlClock,studio} from './browser.mjs'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
const dir=resolve(studio,'target',process.env.TAKE||'follow')
mkdirSync(dir,{recursive:true})
const browser=await open()
const errors=[],poses={}
const baseline=process.env.BASELINE==='1'
try{
 const p=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'})
 p.setDefaultTimeout(65000)
 await controlClock(p)
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(address+'#laptop',{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 await p.evaluate(()=>{
   const {reset,c,j,pose,state}=take
   const canvas=document.querySelector('#viewport>canvas')
   let now=performance.now()
   performance.now=()=>now
   nextFrame(now)
   const render=window.shoot
   // Only rasterize frames that are inspected. Keep the actor, animation
   // clocks, transitions and composition at the same rate for all frames.
   window.shoot=()=>{}
   window.step=n=>{
     for(let i=0;i<n;i++)nextFrame(now+=1000/60)
   }
   window.floorStart=([x,z])=>{
     reset(true)
     c.destination(j,0,x,z)
     c.settle(j)
     step(12)
   }
   window.capture=()=>{
     const [a,b,d,pitch,yaw,,fov]=pose
     render(...pose,now/1000)
     const url=canvas.toDataURL('image/jpeg',.95)
     const {mesh,root}=walker
     const v=root.position.clone(),half=Math.tan(Math.PI*fov/360)
     const aspect=canvas.clientWidth/canvas.clientHeight
     let left=1,right=0,top=1,bottom=0
     const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
     for(let i=0;i<mesh.geometry.attributes.position.count;i++){
       mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
       const x=v.x-a,y=v.y-b,z=v.z-d
       const back=x*sy+z*cy
       const scale=.5/((sp*y-cp*back)*half)
       const u=.5+(x*cy-z*sy)*scale/aspect
       const t=.5-(cp*y+sp*back)*scale
       left=Math.min(left,u);right=Math.max(right,u)
       top=Math.min(top,t);bottom=Math.max(bottom,t)
     }
     return {pose:[...pose],state:[...state],bounds:[left,top,right,bottom],jpg:url.split(',')[1]}
   }
 })
 const step=n=>p.evaluate(n=>step(n),n)
 const start=(x,z)=>p.evaluate(pt=>floorStart(pt),[x,z])
 const snap=async(name,n=0)=>{
   if(n)await step(n)
   const {jpg,...data}=await p.evaluate(()=>capture())
   poses[name]=data
   writeFileSync(resolve(dir,name+'.jpg'),Buffer.from(jpg,'base64'))
   return data
 }
 await start(-2.12,4.26)
 await snap('standing')
 await p.keyboard.down('d')
 await snap('start',12)
 await snap('cross',46)
 await snap('stride',42)
 await p.keyboard.up('d')
 await snap('brake',10)
 await snap('pause',90)
 await snap('settled',90)
 await p.keyboard.down('a')
 await snap('reverse',30)
 await snap('return',37)
 await p.keyboard.up('a')
 await step(80)
 await start(-4.36,-1.8)
 await p.evaluate(()=>{
   const {c,j}=take
   c.orbit_grab(j,true)
   c.look(j,(-.28-c.value(j,12))*250,-4)
   c.orbit_grab(j,false)
 })
 await snap('palm-slide',120)
 await snap('palm-rest',60)
 await start(-1.65,6.52)
 await p.evaluate(()=>take.choose('floor',3.92,-1.23))
 for(let i=0;i<=10;i++)await snap('route-'+String(i).padStart(2,'0'),i?32:16)
 await start(-3.1,6.42)
 await snap('sofa')
 await start(-1.75,7.96)
 await snap('door')
 await start(5.84,7.2)
 await snap('corner')
 await start(-4.06,-1.33)
 await snap('palm')
 await start(-2.12,4.26)
 await p.keyboard.down('d')
 await snap('moving',45)
 await p.mouse.move(260,235)
 await p.mouse.down()
 await p.mouse.move(430,273,{steps:8})
 await snap('orbit',1)
 await snap('holding',64)
 await p.mouse.up()
 await snap('grace',15)
 await snap('resume',49)
 await p.keyboard.up('d')
 await snap('still',89)
 await snap('rest',105)
 await p.setViewportSize({width:390,height:844})
 // setViewportSize updates layout before ResizeObserver delivers the new
 // size. With the scene clock paused, step until the drawing buffer has
 // actually adopted the portrait framing before beginning the walk.
 await p.waitForFunction(()=>{
   step(1)
   const canvas=document.querySelector('#viewport>canvas')
   const {width,height}=canvas.getBoundingClientRect()
   return width<height&&Math.abs(canvas.height-Math.round(canvas.width*height/width))<=1
 },null,{timeout:8000})
 await start(-2.12,4.26)
 await p.keyboard.down('d')
 await snap('portrait',64)
 await p.keyboard.up('d')
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 await start(-2.12,4.26)
 await p.keyboard.down('d')
 await snap('reduced',64)
 await p.keyboard.up('d')
 const report=Object.fromEntries(Object.entries(poses).map(([name,{state,pose,bounds}])=>[
   name,[...state.slice(1,3),pose[4],pose[6],...bounds].map(n=>+n.toFixed(3))
 ]))
 writeFileSync(resolve(dir,'poses.json'),JSON.stringify(poses,null,2))
 console.table(report)
 assert.deepEqual(errors,[])
 if(!baseline){
   const yaw=k=>poses[k].pose[4]
   const centre=k=>(poses[k].bounds[0]+poses[k].bounds[2])/2
   const height=k=>poses[k].bounds[3]-poses[k].bounds[1]
   assert(yaw('cross')<-.45&&yaw('return')>yaw('pause')+.35,'turn into travel')
   assert(centre('cross')<.46&&centre('return')>.54,'leave room ahead of Rowan')
   assert(poses.stride.pose[6]>poses.pause.pose[6]+1.5,'widen at speed')
   assert(Math.abs(poses.stride.state[2]-poses.standing.state[2])<1e-5,'held direction curved')
   assert.deepEqual(poses['palm-slide'].pose,poses['palm-rest'].pose,'palm drift')
   assert(poses['palm-slide'].pose[0]>-4.5,'fronds obscure Rowan by the window')
   assert.deepEqual(poses.pause.pose,poses.settled.pose,'drift at rest')
   assert.deepEqual(poses.still.pose,poses.rest.pose,'drift after orbit')
   assert(Math.abs(yaw('orbit')-yaw('moving'))>.40,'manual drag delayed')
   for(const k of ['orbit','holding','grace']){
     assert(Math.abs(poses[k].state[12]-.68)<1e-5&&Math.abs(poses[k].state[13]-.152)<1e-5,'manual orbit overridden')
   }
   assert(poses.resume.state[13]<.14,'travel did not resume')
   assert(height('corner')>.45&&height('door')>.45,'boom stuck above cap')
   assert(yaw('portrait')<-.35&&poses.portrait.pose[6]>poses.reduced.pose[6]+1,'portrait lead')
   assert(poses.reduced.state[1]>0&&Math.abs(yaw('reduced'))<.16,'reduced motion walk')
   for(const [name,{bounds:[left,top,right,bottom]}] of Object.entries(poses)){
     assert(Math.min(left,top,1-right,1-bottom)>=.015,'clipped '+name)
   }
 }
}finally{await browser.close()}
