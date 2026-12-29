// Reproduce a fixed set of reading silhouettes with a live phone screen.
// These pose stills complement the real trusted mesh clicks in landing.mjs.
import {open,controlClock,address,mode,session,studio} from './browser.mjs'
import {phonePage} from './setup.mjs'
import {resolve} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await open()
const errors=[]
const folder=resolve(studio,'target',process.env.TAKE||'reach')
mkdirSync(folder,{recursive:true})
try{
 const p=await browser.newPage({viewport:{width:1540,height:1024},reducedMotion:'reduce'})
 p.setDefaultTimeout(90000)
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 await controlClock(p)
 await p.goto(address+'#phone',{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.nextFrame&&window.take&&document.querySelector('#viewport').dataset.session==='9')
 await p.evaluate(()=>{
   window.now=performance.now()
   nextFrame(now)
   window.advance=async n=>{
     for(let i=0;i<n;i++)nextFrame(window.now+=40)
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   }
 })
 await session(p,9);await mode(p,'phone')
 await p.keyboard.press('ArrowUp');await phonePage(p,1)
 await p.emulateMedia({reducedMotion:'no-preference'})
 await p.evaluate(()=>advance(2))
 const sample=async (name,steps=1)=>{
   const jpeg=await p.evaluate(async n=>{
     await advance(n)
     return document.querySelector('#viewport>canvas').toDataURL('image/jpeg',.97).split(',')[1]
   },steps)
   writeFileSync(resolve(folder,name+'.jpg'),Buffer.from(jpeg,'base64'))
 }
 const touch=async (kind,u,v)=>assert(await p.evaluate(([k,x,y])=>window.rowanTouch(k,x,y),[kind,u,v]))
 await sample('00')
 const targets=[
   ['01',.94,.28],['02',.58,.41],['03',.63,.80],['04',.99,.33],['07',.51,.93],['08',.77,.36],['09',.95,.096],
   ['10',.51,.065],['11',.66,.45],['12',.77,.97],['13',.99,.99],
   ['left-a',.14,.47],['left-b',.10,.14],['left-c',.32,.83],['left-d',.49,.48],['left-e',.15,.05]
 ]
 const selected=process.env.STILLS?.split(',')
 for(const [name,x,y] of targets){
    if(selected&&!selected.includes(name))continue
    await touch(1,x,y)
    if(name==='left-a'||name==='03'){
       await sample(name+'-approach',x<.5?5:3)
    }
    await sample(name,x<.5?9:5)
    await touch(3,x,y)
    await p.evaluate(n=>advance(n),x<.5?11:8)
 }
 await sample('release')
 assert.deepEqual(errors,[])
 console.log('Captured reading, reaching, and release silhouettes')
}finally{await browser.close()}
