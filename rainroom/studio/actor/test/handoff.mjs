// Render both sides of each mask change at the identical lens pose. Freeze
// the light maps for these pairs: they can legitimately change off-camera.
// The visible pixels should be the same with either actor pass enabled.
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {open,studio,address,controlClock} from '../../qa/browser.mjs'
const root=resolve(studio,'target/handoff')
mkdirSync(root,{recursive:true})
const browser=await open(),errors=[]
try{
 const p=await browser.newPage({viewport:{width:1360,height:1050},reducedMotion:'no-preference'})
 p.setDefaultTimeout(90000)
 p.on('pageerror',e=>errors.push(e.message))
 await controlClock(p)
 await p.goto(address)
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 const report=await p.evaluate(()=>{
   let now=performance.now()
   take.reset(true)
   nextFrame(now)
   const {c,s,j,pose,state}=take
   const canvas=document.querySelector('#viewport>canvas')
   const gl=canvas.getContext('webgl2')
   const a=new Uint8Array(canvas.width*canvas.height*4),b=new Uint8Array(a.length)
   const {width,height}=canvas
   const samples=[],images={}
   function draw(v,out,name){
     stageActor(v)
     roomVisibility(pose,v[0])
     shoot(...pose,7.24)
     gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,out)
     if(name)images[name]=canvas.toDataURL('image/jpeg',.93).split(',')[1]
   }
   // Read each actual boundary via the public camera function. Only the test
   // copies change the foreground state; the optical samples are identical.
   const route=new Float64Array(c.memory.buffer,j,12)
   const shadow=window.shadowFrame
   try{
     window.shadowFrame=()=>0
     for(const id of ['desk','window']){
       const desk=id==='desk',value=desk?7:9
       if(!desk){c.destination(j,3,0,0);c.settle(j)}
       for(let k=0;k<15;k++)state[k]=c.value(j,k)
       let start=0,end=1
       for(let i=0;i<40;i++){
         const t=(start+end)*.5
         if(c.first_person(desk?t:0,desk?0:t))end=t
         else start=t
       }
       for(const delta of [-.015,0,.015]){
         route[desk?9:11]=end+delta
         c.compose(s,j,state[1],state[2])
         for(let k=0;k<7;k++)pose[k]=c.camera_get(s,k)
         const name=delta===0?id:''
         state[value]=0
         draw(state,a,name&&name+'-body')
         state[value]=1
         draw(state,b,name&&name+'-pov')
         let pixels=0,peak=0,sum=0
         for(let i=0;i<a.length;i+=4){
           const err=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
           peak=Math.max(peak,err)
           if(err>3)pixels++
           sum+=err
         }
         samples.push({id,progress:+(end+delta).toFixed(4),pixels,peak,mean:sum/(width*height)})
       }
     }
   }finally{window.shadowFrame=shadow}
   return {samples,images}
 })
 for(const [name,data] of Object.entries(report.images))writeFileSync(resolve(root,name+'.jpg'),Buffer.from(data,'base64'))
 writeFileSync(resolve(root,'pixels.json'),JSON.stringify(report.samples,null,2))
 console.table(report.samples)
 assert.deepEqual(errors,[])
 assert(report.samples.every(s=>s.pixels<10),'visible mesh change during camera handoff')
}finally{await browser.close()}
