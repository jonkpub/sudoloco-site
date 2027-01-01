import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {open,studio,address,controlClock} from '../../qa/browser.mjs'
const tag=process.env.TAG||'walk'
if(!/^[a-z0-9-]+$/.test(tag))throw Error(tag)
const dir=resolve(studio,'target',tag)
mkdirSync(dir,{recursive:true})
const browser=await open(),errors=[]
try{
 const page=await browser.newPage({viewport:{width:1400,height:1050},reducedMotion:'reduce'})
 page.setDefaultTimeout(90000)
 await controlClock(page)
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(address)
 await page.waitForFunction(()=>window.take&&window.nextFrame)
 const pictures=await page.evaluate(()=>{
   let now=performance.now()
   take.reset(true)
   nextFrame(now)
   const {c,j,state}=take
   const img={}
   function record(name,target,eye,fov=78){
     const [x,y,z]=eye,[tx,ty,tz]=target
     const yaw=Math.atan2(x-tx,z-tz),pitch=Math.atan2(ty-y,Math.hypot(x-tx,z-tz))
     const lens=[x,y,z,pitch,yaw,-1.69,fov]
     roomVisibility(lens,state[0])
     shoot(...lens,4)
     img[name]=document.querySelector('#viewport>canvas').toDataURL('image/jpeg',.95).split(',')[1]
   }
   // Looking straight across the window, as in the reported side view.
   const x=.05,z=-1.48,yaw=-Math.PI/2
   let time=18
   function frame(stride,walk){
     state.set([time+=1/60,x,z,yaw,stride,0,1,0,0,0,+walk,0,0,0,0])
     stageActor(state)
     walker.root.updateMatrixWorld(true)
   }
   for(let k=0;k<60;k++)frame(0,false)
   const target=[x,.225,z],eye=[x-.15,.59,z+2.04]
   record('idle',target,eye)
   for(let k=-90;k<48;k++){
     frame(k/48+2,true)
     if(k>=0&&k%3===0)record('step-'+String(k).padStart(2,'0'),target,eye)
   }
   for(let k=0;k<90;k++)frame(3,false)
   record('end',target,eye)
   return img
 })
 for(const [name,data] of Object.entries(pictures))writeFileSync(resolve(dir,`${name}.jpg`),Buffer.from(data,'base64'))
 assert.deepEqual(errors,[])
 console.log('Side profile frames',tag,Object.keys(pictures).length)
}finally{await browser.close()}
