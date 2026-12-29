// Run the room clock in 25 ms increments while clicking through the real
// display. Chromium delivers trusted contacts; only the timebase is fixed.
import {open,controlClock,address,mode,session,glass,studio} from './browser.mjs'
import {tap,phonePage,appPage,appTap} from './setup.mjs'
import {resolve} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await open()
const errors=[]
const folder=resolve(studio,'target',process.env.TAKE||'landing')
mkdirSync(folder,{recursive:true})
try{
 const p=await browser.newPage({viewport:{width:1360,height:920},reducedMotion:'reduce'})
 p.setDefaultTimeout(75000)
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await controlClock(p)
 await p.goto(address+'#phone',{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.nextFrame&&window.take&&document.querySelector('#viewport').dataset.session==='9')
 await p.evaluate(()=>{
    window.simTime=performance.now()
    performance.now=()=>window.simTime
    nextFrame(simTime)
 })
 await session(p,9)
 await mode(p,'phone')
 const shot=async label=>{
   const jpeg=await p.evaluate(()=>{
      const canvas=document.querySelector('#viewport>canvas')
      return canvas.toDataURL('image/jpeg',.95).split(',')[1]
   })
   writeFileSync(resolve(folder,label+'.jpg'),Buffer.from(jpeg,'base64'))
 }
 const step=async (n=1)=>p.evaluate(async n=>{
    for(let i=0;i<n;i++)nextFrame(window.simTime+=25)
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const v=document.querySelector('#viewport').dataset
    return [Number(v.page),v.landing||'',!!window.rowanAirborne?.(0)]
 },n)
 const at=async (n,stage='',airborne=false)=>assert.deepEqual(await step(0),[n,stage,airborne])
 const rest=async n=>{await step(19);await step(1);await at(n)}
 const motion=async value=>{await p.emulateMedia({reducedMotion:value});await step()}
 await p.keyboard.press('ArrowUp')
 await phonePage(p,1);await rest(1)
 await motion('no-preference')
 await tap(p,203,759)
 await at(1,'glass',true)
 // An early following click must not activate the search bar underneath.
 await tap(p,180,763)
 assert.deepEqual(await step(7),[1,'glass',true])
 await shot('thumb-before')
 assert.deepEqual(await step(),[2,'',false])
 await shot('thumb-land')
 await rest(2)
 await tap(p,60,181)
 await at(2,'glass',true)
 await step(7);await shot('index-mid')
 assert.deepEqual(await step(6),[2,'glass',true])
 await shot('index-before')
 assert.deepEqual(await step(),[4,'',false])
 await shot('index-land')
 await appPage(p,'install')
 await rest(4)
 console.log('First visible page change on the 200 ms thumb and 350 ms index contact frames')
 await tap(p,111,762);await at(4,'glass',true)
 await step(3);await motion('reduce')
 await at(5)
 await tap(p,194,321);await at(6)
 await tap(p,180,671);await at(7)
 await tap(p,342,94);await at(1)
 await tap(p,324,761);await at(8);await appPage(p,'unpaired')
 await motion('no-preference');await rest(8)
 await appTap(p,'Pair a computer')
 await at(8,'app',true)
 const air=await step(1)
 assert.equal(air[1],'app')
 await step(14);await appPage(p,'pair')
 await rest(8)
 await appTap(p,'Pair via QR Code')
 await at(8,'app',true)
 await step(14)
 await phonePage(p,9);await rest(9)
 // No stale authorization can follow a lost contact, an exit, or a hand
 // that moved while the user switched on reduced motion.
 const allow=await glass(p,'phone',.58,447/827)
 await p.mouse.move(...allow);await p.mouse.down()
 await step(2);await p.mouse.move(13,22)
 await p.mouse.up();await rest(9)
 await p.mouse.move(...allow);await p.mouse.down()
 await step(2);await motion('reduce');await p.mouse.up()
 await at(9)
 await tap(p,190,501);await at(8)
 await session(p,9)
 assert(await p.isDisabled('#shell'))
 assert.deepEqual(errors,[])
 console.log('Rapid taps, Rune, interruption, changing motion preference and camera denial verified')
}finally{await browser.close()}
