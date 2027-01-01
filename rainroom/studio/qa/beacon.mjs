import {open,controlClock,studio,address} from './browser.mjs'
import {resolve} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await open(),errors=[]
const output=resolve(studio,'target',process.env.BEAM_SHOTS||'beacon')
mkdirSync(output,{recursive:true})
try{
 const p=await browser.newPage({viewport:{width:1320,height:940},reducedMotion:'reduce'})
 p.setDefaultTimeout(75000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 await controlClock(p)
 await p.goto(address)
 await p.waitForFunction(()=>window.take&&window.nextFrame)
 await p.evaluate(()=>{
   const t=performance.now()
   nextFrame(t);take.choose('window');nextFrame(t+50)
   window.size(1300,930)
   window.portrait=(time,wide)=>{
     const a=wide?[-.4,1.0,-1.85,.09,.50,-1.69,66]:[-1.36,1.0,-2.06,.267,.674,-1.69,38]
     roomVisibility(a,20)
     shoot(...a,time)
     const figure=walker.root.parent.getObjectByName('Beacon • figure')
     if(!figure.visible)throw Error('Hidden sculpture')
     return document.querySelector('#viewport>canvas').toDataURL().split(',')[1]
   }
   portrait(0,false)
 })
 const times=[0,2.91,5.09,7.68,8.87,10.7,11.68,12.36,13.19,14.49,16.44,17.5]
 for(const [i,t] of times.entries()){
   const png=await p.evaluate(([t,wide])=>portrait(t,wide),[t,i%4===0])
   writeFileSync(resolve(output,i+'.png'),Buffer.from(png,'base64'))
 }
 assert.deepEqual(errors,[])
 console.log('Captured twelve release poses of the projection: arm, blink, rest, turn, laugh and return')
}finally{await browser.close()}
