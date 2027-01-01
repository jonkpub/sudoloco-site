import {open,address,controlClock,studio} from './browser.mjs'
import {resolve} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const folder=resolve(studio,'target',process.env.HELD||'handheld')
mkdirSync(folder,{recursive:true})
const browser=await open()
try{
 const p=await browser.newPage({viewport:{width:1420,height:960},reducedMotion:'reduce'})
 p.setDefaultTimeout(100000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.name);console.log(e.message.slice(0,200))})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
 await controlClock(p)
 await p.goto(address,{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 const scene=await p.evaluate(()=>{
   nextFrame(performance.now())
   const sc=walker.root.parent
   const get=n=>sc.getObjectByName(n)
   const {j,c,s,state,pose}=take
   c.destination(j,2,0,0)
   const phone=get('Phone'),hand=get('Hand • skin.R')
   const V=hand.position.clone()
   const location=()=>V.set(0,0,0).applyMatrix4(phone.matrixWorld).toArray()
   const canvas=document.querySelector('#viewport>canvas')
   size(1420,960)
   window.expose=(time,lens)=>{
     while(take.read(8)<time-1e-8)c.advance(j,Math.min(.04,(time-take.read(8))*1.8),0,0)
     c.frame_actor(state.byteOffset,j)
     const root=stageActor(state)
     c.frame_pose(state.byteOffset,s,j,root.x,root.z)
     c.frame_gate(state.byteOffset,j,1420/960,960)
     const shot=lens||pose
     roomVisibility(shot,12,j)
     shoot(...shot,7+1.8*time)
     const pt=location()
     return {eye:[...shot].map(x=>+x.toFixed(4)),phone:pt.map(x=>+x.toFixed(4)),phase:+take.read(8).toFixed(4),jpg:canvas.toDataURL('image/jpeg',.96).split(',')[1]}
   }
   return {phone:location(),state:[...state.slice(5,9)]}
 })
 console.log('rest',scene)
 const stills=[]
 const frames=process.env.STILLS?.split(',').map(Number)??[0,.075,.15,.2,.25,.3,.35,.4,.44,.48,.52,.56,.6,.64,.68,.72,.76,.80,.86,.92,1]
 async function save(t,lens){
   const {jpg,...info}=await p.evaluate(([t,lens])=>expose(t,lens),[t,lens])
   writeFileSync(resolve(folder,(lens?'ex-':'')+String(stills.length).padStart(2,'0')+'.jpg'),Buffer.from(jpg,'base64'))
   stills.push(info)
   assert(Math.abs(t-info.phase)<.001)
 }
 for(const t of frames)await save(t)
 if(frames.at(-1)===1){
   for(const lens of [[.698,.37,2.37,-.17,.78,-1.69,42],[-.17,.33,2.39,-.09,-.76,-1.69,43],[.92,.71,2.48,-.48,.91,-1.69,42],[.38,.76,1.63,-.87,2.74,-1.69,47],[.44,.39,2.4,-.35,.29,-1.69,46]]){
      await save(1,lens)
   }
 }
 writeFileSync(resolve(folder,'poses.json'),JSON.stringify(stills,null,2))
 console.log(stills[frames.length-1])
 assert.deepEqual(errors,[])
}finally{await browser.close()}
