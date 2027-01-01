import {open,address,visit} from './qa/browser.mjs'
import assert from 'node:assert/strict'
const browser=await open()
try{
 const p=await browser.newPage({viewport:{width:1360,height:1050}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(90000)
 await p.goto(address)
 await p.waitForFunction(()=>window.ready&&document.querySelector('#load').hidden)
 await p.evaluate(()=>{
   const actor=window.stageActor,shoot=window.shoot
   window.framesSeen=[]
   window.shots=[]
   window.stageActor=data=>{framesSeen.push([...data]);return actor(data)}
   window.shoot=(...args)=>{shots.push(args);shoot(...args)}
 })
 const mode=name=>p.waitForFunction(name=>document.querySelector('#viewport').dataset.mode===name,name)
 await mode('laptop')
 const take=await p.evaluate(()=>({frames:framesSeen,shots}))
 assert(take.frames.some(f=>f[0]<6.5))
 assert(take.frames.some(f=>f[5]>0&&f[5]<1))
 assert(take.frames.some(f=>f[6]>0&&f[6]<1&&f[5]===1))
 assert(take.frames.some(f=>f[7]>0&&f[7]<1))
 const step=Math.max(...take.shots.slice(1).map((p,i)=>Math.hypot(...p.slice(0,3).map((v,j)=>v-take.shots[i][j]))))
 console.log('Arrival frames',take.frames.length,'maximum camera step',step)
 assert(step<1)
 const view=await p.locator('#viewport').boundingBox()
 await p.mouse.click(view.x+view.width*.5,view.y+view.height*.04)
 await mode('window')
 assert(await p.evaluate(()=>framesSeen.some(f=>f[6]===1&&f[5]>0&&f[5]<1)&&framesSeen.some(f=>f[2]<0&&f[10]===1)))
 const axis=await p.evaluate(()=>shots.at(-1)[4])
 await p.mouse.move(view.x+300,view.y+220)
 await p.mouse.down()
 await p.mouse.move(view.x+425,view.y+246,{steps:6})
 await p.mouse.up()
 await p.waitForFunction(axis=>Math.abs(shots.at(-1)[4]-axis)>.2,axis)
 await visit(p,'laptop')
 await mode('laptop')
 assert.deepEqual(errors,[])
 console.log('Continuous entry, chair, lid, seated POV, window walk, look and return passed.')
}finally{await browser.close()}